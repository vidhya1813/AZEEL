'use client';
import { useState, useTransition, type ReactNode } from 'react';
import type { Result } from '@/lib/commerce/actions';
import { cx } from '@/lib/format';

/** Keeps what was typed when the server says no, and reports what happened next to the button. */
export function AdminForm({ action, children, button, done = 'Saved.', confirm, clear, className, small }: { action: (f: FormData) => Promise<Result>; children?: ReactNode; button: string; done?: string; confirm?: string; clear?: boolean; className?: string; small?: boolean }) {
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null), [sure, setSure] = useState(false), [busy, go] = useTransition();
  return (
    <form className={cx('grid gap-4', className)} onSubmit={(e) => {
      e.preventDefault(); const el = e.currentTarget;
      if (confirm && !sure) { setSure(true); return; }
      setSure(false); setMsg(null);
      go(async () => { const r = await action(new FormData(el)).catch(() => ({ ok: false as const, error: 'The server did not answer. Try again.' })); setMsg(r.ok ? { ok: true, text: done } : { ok: false, text: r.error }); if (r.ok && clear) el.reset(); });
    }}>
      {children}
      <div className="flex flex-wrap items-center gap-3">
        <button className={cx('btn', small && 'btn-small')} disabled={busy} aria-busy={busy}>{busy ? 'Saving' : sure ? 'Yes, go ahead' : button}</button>
        {sure && <><button type="button" className="btn btn-line btn-small" onClick={() => setSure(false)}>No</button><span className="plate text-[1.08rem]">{confirm}</span></>}
        <span role="status" className={cx(msg && (msg.ok ? 'plate text-[1.08rem] text-racing' : 'error'))}>{msg?.text}</span>
      </div>
    </form>
  );
}
