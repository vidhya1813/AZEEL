import { cx } from '@/lib/format';

/** The tank badge: Arabic أصيل ("of true lineage") inside a scored ring. */
export function Roundel({ className }: { className?: string }) {
  return (
    <span className={cx('relative inline-grid aspect-square place-items-center rounded-full border-[1.5px] border-current', className)} aria-hidden="true">
      <span className="absolute inset-[7%] rounded-full border border-current opacity-45" />
      <span lang="ar" dir="rtl" className="font-arabic translate-y-[-6%] text-[0.42em] leading-none">أصيل</span>
    </span>
  );
}

export function Wordmark({ className }: { className?: string }) {
  return (
    <span className={cx('inline-flex items-center gap-2.5', className)}>
      <Roundel className="text-[2.45rem] size-[1em]" />
      <span className="font-display text-[1.62rem] leading-none tracking-[0.11em]">AZEEL</span>
    </span>
  );
}
