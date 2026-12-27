import type { Metadata, Viewport } from 'next';
import { Aref_Ruqaa, Barlow_Condensed, Gloock, Newsreader, Noto_Serif_Tamil, Sofia_Sans_Extra_Condensed } from 'next/font/google';
import type { ReactNode } from 'react';
import { CompanionDock } from '@/components/companion/CompanionDock';
import { Footer } from '@/components/Footer';
import { GarageSync } from '@/components/garage';
import { Header } from '@/components/Header';
import { Glint } from '@/components/motion/Glint';
import { SoundSync } from '@/components/sound/controls';
import { Toast } from '@/components/Toast';
import { getUser } from '@/lib/auth';
import { env } from '@/lib/env';
import './globals.css';

const gloock = Gloock({ weight: '400', subsets: ['latin'], variable: '--font-gloock' });
const newsreader = Newsreader({ subsets: ['latin'], style: ['normal', 'italic'], axes: ['opsz'], variable: '--font-newsreader' });
const sofia = Sofia_Sans_Extra_Condensed({ subsets: ['latin'], variable: '--font-sofia', adjustFontFallback: false });
/** Sofia Sans has no rupee sign. This stands in for that one character and is only fetched for it. */
const rupee = Barlow_Condensed({ weight: '600', subsets: ['latin-ext'], variable: '--font-rupee', preload: false, adjustFontFallback: false });
const aref = Aref_Ruqaa({ weight: '700', subsets: ['arabic'], variable: '--font-aref' });
const tamil = Noto_Serif_Tamil({ subsets: ['tamil'], weight: '500', variable: '--font-tamil-serif', preload: false });

export const metadata: Metadata = {
  metadataBase: new URL(env.siteUrl),
  title: { default: 'AZEEL | The Art of Pure Motorcycling', template: '%s | AZEEL' },
  description: 'Explore every Royal Enfield in 3D, compare them honestly, and find a verified showroom anywhere in Tamil Nadu.',
  openGraph: { type: 'website', siteName: 'AZEEL', locale: 'en_IN' },
};
export const viewport: Viewport = { themeColor: '#14110e' };

export default async function RootLayout({ children }: { children: ReactNode }) {
  const user = await getUser();
  return (
    <html lang="en-IN" className={[gloock, newsreader, sofia, rupee, aref, tamil].map((f) => f.variable).join(' ')} data-scroll-behavior="smooth">
      <body>
        <a href="#main" className="btn btn-plain sr-only z-50 focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:px-6">Skip to content</a>
        <GarageSync signedIn={Boolean(user)} />
        <SoundSync />
        <Glint />
        <Header user={user && { firstName: user.fullName.split(' ')[0] || 'Account', admin: user.role === 'admin' }} />
        <main id="main" tabIndex={-1} className="outline-none">{children}</main>
        <Footer />
        <Toast />
        <CompanionDock />
      </body>
    </html>
  );
}
