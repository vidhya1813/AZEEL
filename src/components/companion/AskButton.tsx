'use client';
import { cx } from '@/lib/format';
import { Arrow } from '../icons';
import { useCompanion } from './store';

/** Opens the companion with a question already asked. */
export function AskButton({ text, className, plain }: { text: string; className?: string; plain?: boolean }) {
  const ask = useCompanion((s) => s.ask);
  return plain ? <button type="button" className={className} onClick={() => void ask(text)}>{text}</button> : (
    <button type="button" onClick={() => void ask(text)} className={cx('group flex w-full items-center justify-between gap-4 border-b border-current/30 py-4 text-left text-[1.2rem] leading-snug hover:text-gold-pale', className)}>
      <span>{text}</span><Arrow className="shrink-0 transition-transform group-hover:translate-x-1" />
    </button>
  );
}
