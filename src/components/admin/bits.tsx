import type { ReactNode } from 'react';
import { cx } from '@/lib/format';

export const Title = ({ children, aside }: { children: ReactNode; aside?: ReactNode }) => <div className="mb-7 flex flex-wrap items-end justify-between gap-4"><h1 className="t-2">{children}</h1>{aside}</div>;
export function Table({ head, children, empty }: { head: string[]; children: ReactNode[]; empty: string }) {
  if (!children.length) return <p className="sheet p-6">{empty}</p>;
  return (
    <div className="relative overflow-x-auto" role="region" tabIndex={0} aria-label="Table"><table className="w-full min-w-[40rem] border-collapse text-[1.02rem]">
      <thead><tr className="border-b-[3px] border-ink">{head.map((h) => <th key={h} scope="col" className="plate py-2 pr-4 text-left text-[1.05rem]">{h}</th>)}</tr></thead>
      <tbody className="[&_td]:py-3 [&_td]:pr-4 [&_td:last-child]:pr-0 [&_td]:align-top [&_tr]:border-b [&_tr]:border-ink/20">{children}</tbody>
    </table></div>
  );
}
export function Field({ label, name, value, type = 'text', hint, className, ...rest }: { label: string; name: string; value?: string | number | null; type?: string; hint?: string; className?: string } & Omit<React.InputHTMLAttributes<HTMLInputElement>, 'value'>) {
  return <div className={cx('field', className)}><label htmlFor={`f-${name}`}>{label}</label><input id={`f-${name}`} name={name} type={type} defaultValue={value ?? ''} className="input" {...rest} />{hint && <p className="hint">{hint}</p>}</div>;
}
export const Tick = ({ label, name, on, hint }: { label: string; name: string; on: boolean; hint?: string }) => <label className="flex items-start gap-3"><input type="checkbox" name={name} defaultChecked={on} className="mt-1 size-5 shrink-0 accent-bronze" /><span>{label}{hint && <span className="hint block">{hint}</span>}</span></label>;
export const Filters = ({ children, button = 'Show' }: { children: ReactNode; button?: string }) => <form className="mb-7 flex flex-wrap items-end gap-3">{children}<button className="btn btn-small min-h-12">{button}</button></form>;
export const Choose = ({ label, name, value, options, className }: { label: string; name: string; value?: string; options: (readonly [string, string])[]; className?: string }) => <div className={cx('field', className)}><label htmlFor={`f-${name}`}>{label}</label><select id={`f-${name}`} name={name} defaultValue={value ?? ''} className="input">{options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></div>;
