'use client';
import dynamic from 'next/dynamic';

/** three.js is only downloaded on pages that show it, and only in the browser. */
export const HomeStage = dynamic(() => import('./HomeStage'));
export const Viewer = dynamic(() => import('./Viewer'));
export const Showroom = dynamic(() => import('./Showroom'), { ssr: false, loading: () => <div className="night grid h-svh place-items-center"><p className="plate text-[1.3rem] text-gold-pale">Opening the showroom</p></div> });
