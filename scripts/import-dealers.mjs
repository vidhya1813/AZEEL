#!/usr/bin/env node
/**
 * Imports Royal Enfield's own published dealer directory for Tamil Nadu into data/dealers.json.
 *
 *   node scripts/import-dealers.mjs                 fetch the live directory page
 *   node scripts/import-dealers.mjs saved-page.html read a page you saved earlier
 *
 * Only facts an owner would publish are kept: name, address, position, phone and hours.
 * Reviews and marketing copy are left behind. Stock is NOT part of this source and is never inferred.
 */
import { readFile, writeFile, stat } from 'node:fs/promises';

const ORIGIN = 'https://dealers.royalenfield.com';
const SOURCE = `${ORIGIN}/tamil-nadu`;
const MERGE = { Sivagangai: 'Sivaganga', Tuticorin: 'Thoothukudi' };
/** Sales pages are listed as paths, service pages as full addresses. Anything off the official site falls back to the directory. */
const official = (link) => { const u = new URL(link || '', ORIGIN); return /(^|\.)royalenfield\.com$/.test(u.hostname) && u.protocol === 'https:' ? u.href : SOURCE; };
const DAYS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];

const file = process.argv[2];
let html, capturedAt;
if (file) {
  html = await readFile(file, 'utf8');
  capturedAt = (await stat(file)).mtime.toISOString().slice(0, 10);
} else {
  const res = await fetch(SOURCE, { headers: { 'user-agent': 'dealer-directory-import/1.0' } });
  if (!res.ok) throw new Error(`Directory returned ${res.status}`);
  html = await res.text();
  capturedAt = new Date().toISOString().slice(0, 10);
}

const json = html.match(/<script id="__NEXT_DATA__"[^>]*>(.*?)<\/script>/s)?.[1];
if (!json) throw new Error('The directory page no longer carries the data block this importer reads.');
const cities = JSON.parse(json).props.pageProps.storeData.cityStateMap['Tamil Nadu'];

const clean = (s) => String(s ?? '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
const num = (s) => { const n = parseFloat(String(s).replace(/[^\d.\-]/g, '')); return Number.isFinite(n) ? +n.toFixed(6) : null; };
/** Kept as ten digits. The directory often adds a trunk zero, which breaks +91 dialling. */
const phone = (s) => clean(s).split(/[,/;]/).map((p) => p.replace(/\D/g, '').replace(/^(?:0|91)(?=\d{10}$)/, '')).filter((p) => p.length >= 8);
const hours = (h) => {
  if (!h) return null;
  return DAYS.map((d) => (h[`${d}OpenTime`] && h[`${d}CloseTime`] ? [h[`${d}OpenTime`], h[`${d}CloseTime`]] : null));
};

const seen = new Set();
const out = [];
for (const [rawCity, list] of Object.entries(cities)) {
  const city = MERGE[rawCity] ?? rawCity;
  for (const o of list) {
    if (seen.has(o.dealerId)) continue;
    seen.add(o.dealerId);
    const lat = num(o.latitude), lng = num(o.longitude);
    const inState = lat > 7.9 && lat < 13.7 && lng > 76.1 && lng < 80.5;
    const pin = clean(o.pincode).replace(/\D/g, '');
    out.push({
      id: o.dealerId, name: clean(o.name), type: o.type.toLowerCase(), city, area: clean(o.area).replace(/^[a-z]/, (l) => l.toUpperCase()),
      address: clean(o.address), pincode: /^6\d{5}$/.test(pin) ? pin : null,
      lat: inState ? lat : null, lng: inState ? lng : null,
      phone: phone(o.phoneNumber)[0] ?? null, hours: hours(o.dealerOperationHours),
      sourceUrl: official(o.storePageUrl), mapUrl: /^https:\/\/(maps|www)\.google\.com\//.test(o.gmbMapUrl ?? '') ? o.gmbMapUrl : null,
    });
  }
}
out.sort((a, b) => a.city.localeCompare(b.city) || a.type.localeCompare(b.type) || a.name.localeCompare(b.name));
const target = new URL('../data/dealers.json', import.meta.url);
await writeFile(target, JSON.stringify({ source: 'Royal Enfield dealer directory', sourceUrl: SOURCE, capturedAt, dealers: out }, null, 1) + '\n');
const count = (t) => out.filter((d) => d.type === t).length;
console.log(`${out.length} outlets in ${new Set(out.map((d) => d.city)).size} towns: ${count('sales')} sales, ${count('service')} service, ${count('spares')} spares.`);
console.log(`Without coordinates: ${out.filter((d) => d.lat === null).length}. Without PIN code: ${out.filter((d) => !d.pincode).length}. Without phone: ${out.filter((d) => !d.phone).length}.`);
