'use client';
import { cx } from '@/lib/format';
import { useGarageReady, useGarageStore } from '../garage';
import { Bag, Check, Heart, Plus } from '../icons';
import { play } from '../sound/player';

type Item = { slug: string; colourId: string };
const has = (l: Item[], i: Item) => l.some((x) => x.slug === i.slug && x.colourId === i.colourId);

export function WishButton({ item, name, className, label }: { item: Item; name: string; className?: string; label?: boolean }) {
  const ready = useGarageReady(), on = useGarageStore((s) => has(s.wishlist, item)) && ready;
  const toggle = useGarageStore((s) => s.toggle), say = useGarageStore((s) => s.say);
  return (
    <button type="button" aria-pressed={on} aria-label={label ? undefined : `${on ? 'Remove' : 'Save'} ${name}`} className={cx(label ? 'btn btn-line' : 'grid size-11 place-items-center rounded-[3px] hover:bg-current/10', on && !label && 'text-oxblood', className)}
      onClick={() => { toggle('wishlist', item); say(on ? 'Removed from your wishlist.' : 'Saved to your wishlist.', on ? undefined : '/account#wishlist', 'View'); }}>
      <Heart filled={on} />{label && (on ? 'Saved' : 'Save')}
    </button>
  );
}

export function CartButton({ item, className }: { item: Item; className?: string }) {
  const ready = useGarageReady(), on = useGarageStore((s) => has(s.cart, item)) && ready;
  const toggle = useGarageStore((s) => s.toggle), say = useGarageStore((s) => s.say);
  return (
    <button type="button" className={cx('btn btn-line', className)} aria-pressed={on} onClick={() => { toggle('cart', item); if (!on) play('bell'); say(on ? 'Removed from your cart.' : 'Added to your cart.', on ? undefined : '/cart', 'View cart'); }}>
      {on ? <Check /> : <Bag />}{on ? 'In your cart' : 'Add to cart'}
    </button>
  );
}

export function CompareButton({ slug, className }: { slug: string; className?: string }) {
  const ready = useGarageReady(), on = useGarageStore((s) => s.compare.includes(slug)) && ready;
  const toggle = useGarageStore((s) => s.toggleCompare);
  return <button type="button" aria-pressed={on} onClick={() => toggle(slug)} className={cx('plate inline-flex min-h-11 items-center gap-1.5 rounded-[3px] px-2 text-[1.1rem] hover:underline underline-offset-4', className)}>{on ? <Check /> : <Plus />}{on ? 'Comparing' : 'Compare'}</button>;
}
