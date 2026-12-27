<a href="https://azeel-motorcycling.vercel.app">
  <img src="docs/readme-banner.svg" width="100%" alt="AZEEL: a Classic 350 switches on its headlamp, lights the name behind it, then changes through four of its colours">
</a>

# AZEEL (أصيل)

**The Art of Pure Motorcycling.** Born original. Built timeless.

**Live site: [azeel-motorcycling.vercel.app](https://azeel-motorcycling.vercel.app)**

[Motorcycles](https://azeel-motorcycling.vercel.app/motorcycles) · [3D showroom](https://azeel-motorcycling.vercel.app/showroom) · [Compare](https://azeel-motorcycling.vercel.app/compare) · [Showrooms in Tamil Nadu](https://azeel-motorcycling.vercel.app/tamil-nadu)

A Royal Enfield showroom for Tamil Nadu: 17 motorcycles in 3D, 94 colours, comparison, 342 official showroom and service listings, booking with tracking, an AI companion and an admin dashboard.

AZEEL is an independent project. It is not owned by, endorsed by or an agent of Royal Enfield.

## Sound

Nothing plays until a visitor presses **Start the engine** or the speaker in the header. That switch silences everything, and the choice is remembered in the browser.

- `public/audio/engine.js` works out the engine sound live from cylinders, displacement and peak-power speed. There are no recordings, so there is nothing to license.
- `src/lib/sound/voice.ts` turns a motorcycle's specification into those settings. Change idle speed, pipe length and brightness there to retune the tone.
- `src/lib/sound/effects.ts` draws the small sounds: headlamp switch, colour, footstep and counter bell.
- `src/components/sound/` holds the player and the buttons.

To use real recordings instead, get written permission first, then replace the engine node in `player.ts`.

## Start it

You need Node 22 or newer.

```bash
npm install
npm run dev
```

Open <http://localhost:3000>. With nothing configured, AZEEL runs in **local mode**: a real Postgres engine inside the app, saved in `.data/`, with local accounts. The first start builds that database, so give it up to half a minute. Delete `.data/` to start again.

To see the admin dashboard, copy `.env.example` to `.env.local`, put your email in `ADMIN_EMAILS`, create an account with that email on the site and open `/admin`.

| Command | What it does |
| --- | --- |
| `npm run dev` | Development server |
| `npm test` | Tests, against an in-memory copy of the database |
| `npm run typecheck` | TypeScript |
| `npm run build` then `npm start` | Production build. Add `AZEEL_LOCAL_MODE=1` to try it without Supabase |

## What is real and what is a demonstration

| | Source | Shown as |
| --- | --- | --- |
| Prices, specifications, colour names | Royal Enfield's model pages, read on 27 December 2026 | Fact, with source and date |
| Showroom addresses, phones, hours | Royal Enfield's dealer directory | Fact, with source and date |
| On-road price | Published life tax, an insurer's table, and our own assumptions for the rest | Estimate, always a range |
| Stock, delivery time, test ride availability | Nothing, until an administrator records what a showroom confirmed | "Stock not confirmed" until then |
| Sample stock | Invented, in a separate table (`demo_inventory`) | Hidden. If demonstration mode is on, every row is marked "Sample" |
| Bookings | Demonstration, unless all four payment conditions below are met | Marked "Demonstration" everywhere |
| 3D models and pictures | Built in Blender for AZEEL from published dimensions | Described as our interpretation |

The database enforces the stock rule. A row in `inventory` cannot be saved without a source, the person who recorded it, a time and an expiry. It is never seeded.

## Put it online

### 1. Supabase

1. Create a project in the Mumbai region (`ap-south-1`).
2. Copy the *transaction pooler* string from Connect into `DATABASE_URL` in `.env.local`, then fill the database:

   ```bash
   node --env-file=.env.local scripts/push-db.mjs
   ```

   It adds the tables, the security rules and the published data. It never sends sample stock, it refuses a database that belongs to another project, and it is safe to run again.
3. In Authentication, URL configuration, set the site URL and add `https://YOUR_SITE/auth/**` to the redirect URLs. Sign-up and password emails both come back through there.
4. Keep email confirmation switched on. Administrators are recognised by a confirmed address.
5. In Authentication, Emails, add your own SMTP service. Supabase's built-in one [only writes to members of your Supabase team](https://supabase.com/docs/guides/auth/auth-smtp), so without this nobody else can finish signing up.

A free Supabase project is paused after a week without use, and the site cannot open while it is paused.

### 2. Vercel

Import the repository or run `npx vercel`, then add the variables from `.env.example`. These are needed: `NEXT_PUBLIC_SITE_URL`, `DATABASE_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `ADMIN_EMAILS` and `CONTACT_EMAIL`. Mark `DATABASE_URL` as sensitive. If you [link the two in Supabase](https://supabase.com/docs/guides/integrations/vercel-preview-branches) instead, it fills in `POSTGRES_URL`, which works in place of `DATABASE_URL`. Without a database a deployed site refuses to start, so it can never run on local accounts by accident.

`vercel.json` runs the server in Mumbai, next to the database. `.vercelignore` leaves out the Blender sources and the tests. Vercel's free Hobby plan is for [personal or non-commercial use](https://vercel.com/legal/terms), so a site that sells needs Pro.

### 3. The AI companion

The companion calls Claude (`claude-opus-5-6`) from the server. The browser never sees a key. On your own machine:

```bash
ant auth login   # or set ANTHROPIC_API_KEY, ant CLI: https://platform.claude.com/docs/en/cli-sdks-libraries/cli/quickstart
```

On Vercel, add `ANTHROPIC_API_KEY` as a sensitive variable. This model needs an organisation with 30-day data retention. If the model declines a message, Anthropic's refusal fallback retries it on another Claude model. To turn that off, remove `fallbacks` and its beta header from `src/lib/companion/engine.ts`.

Without credentials the companion still works. A built-in guide answers common questions from the database and says that no AI is connected. `COMPANION_OFFLINE=1` always uses the guide.

### 4. Real deposits

AZEEL takes real money only when **all four** of these are true. Otherwise every booking is a demonstration.

1. `PAYMENT_PROVIDER=razorpay`
2. All three `RAZORPAY_` values are set, with a webhook at `https://YOUR_SITE/api/payments/razorpay` for `payment.captured` and `refund.processed`
3. `COMMERCE_AUTHORISED=1`, once you hold written permission to take bookings
4. The showroom is marked as authorised in `/admin/dealers`, which asks where that permission is kept

## How it fits together

```
src/app/                pages and route handlers
src/components/three/   the motorcycle, home film, viewer and showroom (React Three Fiber, GSAP)
src/components/shop/    collection, details, comparison, towns, cart, booking
src/lib/db/             one interface over Supabase Postgres and the local engine
src/lib/commerce/       bookings, payments, order steps
src/lib/companion/      prompt, tools, AI engine and built-in guide
src/lib/admin/          every administrator change, each written to an activity log
supabase/               schema, row-level security, seed data
data/                   the curated JSON the seed is built from
blender/                the motorcycle builder
```

**Security.** Each request from a signed-in person runs under their own database role, so row-level security decides what they can read. Prices and deposits are worked out on the server. Customers cannot write orders, payments or statuses. Payment signatures are checked, and each payment is recorded once. Administrator changes and their log entries are saved together, and the log cannot be edited.

**3D performance.** Models are Meshopt-compressed with a lighter version for phones and the showroom floor. Rendering stops when the scene is off screen, resolution adapts to the device, and reduced-motion settings are respected. Without WebGL, visitors get pictures.

## Update the facts

| To change | Do this |
| --- | --- |
| One price, colour or showroom | Use `/admin` |
| The whole dealer directory | `node scripts/import-dealers.mjs`, then `node scripts/build-seed.mjs` |
| The catalogue | Edit `scripts/build-catalogue.py`, run it, then `node scripts/build-seed.mjs` |
| A 3D model | Edit `blender/`, then `bash scripts/render-previews.sh glb` and `node scripts/optimise-models.mjs` |
| The pictures | `bash scripts/render-previews.sh public/images/bikes 1400x896 side --colours` |

On a deployed site the pages catch up with a new seed within an hour. Running the seed again refreshes a row only if the published figures were read more recently, so changes made in `/admin` are kept. The image command needs Blender 5 and takes over an hour on a laptop.
