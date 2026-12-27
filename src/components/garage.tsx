'use client';
import { useEffect, useSyncExternalStore } from 'react';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { setGarageItem, syncGarage, type GarageItem } from '@/lib/commerce/actions';

/**
 * Cart, wishlist, comparison and chosen town. Visitors keep theirs in this browser; signing in merges it into the account,
 * and from then on the database copy is the one that counts.
 */
interface GarageState {
  cart: GarageItem[]; wishlist: GarageItem[]; compare: string[]; city: string; signedIn: boolean; notice: { text: string; href?: string; action?: string; id: number } | null;
  toggle: (list: 'cart' | 'wishlist', item: GarageItem, present?: boolean) => void;
  toggleCompare: (slug: string) => void; setCity: (city: string) => void; say: (text: string, href?: string, action?: string) => void; hush: () => void; emptyCart: () => void;
}
const same = (a: GarageItem, b: GarageItem) => a.slug === b.slug && a.colourId === b.colourId;
let n = 0;

export const useGarageStore = create<GarageState>()(persist((set, get) => ({
  cart: [], wishlist: [], compare: [], city: '', signedIn: false, notice: null,
  toggle: (list, item, present) => {
    const has = get()[list].some((x) => same(x, item)), want = present ?? !has;
    if (want === has) return;
    set({ [list]: want ? [...get()[list], item] : get()[list].filter((x) => !same(x, item)) } as Partial<GarageState>);
    if (get().signedIn) void setGarageItem(list, item, want).catch(() => get().say('That change was not saved to your account. Check your connection.'));
  },
  toggleCompare: (slug) => {
    const c = get().compare;
    if (c.includes(slug)) set({ compare: c.filter((s) => s !== slug) });
    else if (c.length >= 3) get().say('You can compare three at a time. Remove one first.', `/compare?m=${c.join(',')}`, 'Open comparison');
    else set({ compare: [...c, slug] });
  },
  setCity: (city) => set({ city }),
  say: (text, href, action) => set({ notice: { text, href, action, id: ++n } }),
  hush: () => set({ notice: null }),
  emptyCart: () => set({ cart: [] }),
}), {
  name: 'azeel-garage', storage: createJSONStorage(() => localStorage), skipHydration: true,
  partialize: ({ cart, wishlist, compare, city }) => ({ cart, wishlist, compare, city }),
}));

const subscribe = (f: () => void) => useGarageStore.persist.onFinishHydration(f);
/** False during server render and the first paint, so saved items never cause a mismatch. */
export const useGarageReady = () => useSyncExternalStore(subscribe, () => useGarageStore.persist.hasHydrated(), () => false);

export function GarageSync({ signedIn }: { signedIn: boolean }) {
  useEffect(() => {
    let live = true;
    void (async () => {
      await useGarageStore.persist.rehydrate();
      useGarageStore.setState({ signedIn });
      if (!signedIn) return;
      const { cart, wishlist } = useGarageStore.getState();
      const merged = await syncGarage({ cart, wishlist }).catch(() => null);
      if (live && merged) useGarageStore.setState(merged);
    })();
    return () => { live = false; };
  }, [signedIn]);
  return null;
}
