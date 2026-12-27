import type { SVGProps } from 'react';

const Icon = ({ children, ...p }: SVGProps<SVGSVGElement>) => (
  <svg viewBox="0 0 24 24" width="1.25em" height="1.25em" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...p}>{children}</svg>
);
type P = SVGProps<SVGSVGElement>;
export const Heart = ({ filled, ...p }: P & { filled?: boolean }) => <Icon {...p} fill={filled ? 'currentColor' : 'none'}><path d="M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.2 4.3 4.3 0 0 1 19.500 10c0 5.400-7.500 10-7.500 10Z" /></Icon>;
export const Bag = (p: P) => <Icon {...p}><path d="M5 8.500h14l-1 11H6l-1-11ZM8.500 8.500V7a3.500 3.500 0 0 1 7 0v1.500" /></Icon>;
export const Person = (p: P) => <Icon {...p}><circle cx="12" cy="8" r="3.500" /><path d="M5 20c.6-3.900 3.400-6 7-6s6.400 2.100 7 6" /></Icon>;
export const Menu = (p: P) => <Icon {...p}><path d="M4 7.500h16M4 16.500h16" /></Icon>;
export const Close = (p: P) => <Icon {...p}><path d="m6 6 12 12M18 6 6 18" /></Icon>;
export const Arrow = (p: P) => <Icon {...p}><path d="M4 12h15M13.500 6.500 19 12l-5.500 5.500" /></Icon>;
export const Phone = (p: P) => <Icon {...p}><path d="M6 4h3l1.500 4.500L8.500 10a11 11 0 0 0 5.500 5.500l1.500-2L20 15v3a2 2 0 0 1-2 2A14 14 0 0 1 4 6a2 2 0 0 1 2-2Z" /></Icon>;
export const Pin = (p: P) => <Icon {...p}><path d="M12 21s6.500-6 6.500-11a6.500 6.500 0 0 0-13 0c0 5 6.500 11 6.500 11Z" /><circle cx="12" cy="10" r="2.300" /></Icon>;
export const Check = (p: P) => <Icon {...p}><path d="m5 12.500 4.500 4.500L19 7.500" /></Icon>;
export const Lamp = (p: P) => <Icon {...p}><path d="M10 5c-3.500 0-5.500 3-5.500 7s2 7 5.500 7c1.500 0 2.500-3 2.500-7S11.500 5 10 5ZM16 8l4-1.500M16.500 12H21M16 16l4 1.500" /></Icon>;
export const Turn = (p: P) => <Icon {...p}><path d="M20 12a8 3.600 0 1 1-4-3.100M16.500 5.500l-.300 3.700 3.700.300" /></Icon>;
export const Send = (p: P) => <Icon {...p}><path d="M5 12 4 4.500 20.500 12 4 19.500 5 12Zm0 0h7" /></Icon>;
export const External = (p: P) => <Icon {...p}><path d="M9 6H5v13h13v-4M13 5h6v6M19 5l-8.500 8.500" /></Icon>;
export const Plus = (p: P) => <Icon {...p}><path d="M12 5v14M5 12h14" /></Icon>;
export const Horn = (p: P) => <Icon {...p}><path d="M4 10v4l3 .5 8 4V5.500l-8 4L4 10ZM18 9.500a4 4 0 0 1 0 5" /></Icon>;
export const Speaker = ({ off, ...p }: P & { off?: boolean }) => <Icon {...p}><path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500H4Z" />{off ? <path d="m16 9.500 5 5M21 9.500l-5 5" /> : <path d="M15.500 9a4.200 4.200 0 0 1 0 6M18 6.500a7.800 7.800 0 0 1 0 11" />}</Icon>;
export const Ignition = (p: P) => <Icon {...p}><path d="M12 4v7M7.300 6.700a7.300 7.300 0 1 0 9.400 0" /></Icon>;
export const Revs = (p: P) => <Icon {...p}><path d="M5.200 18a8.500 8.500 0 1 1 13.600 0M12 13l4-4.500" /><circle cx="12" cy="13" r="1.300" /></Icon>;
