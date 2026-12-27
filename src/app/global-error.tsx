'use client';

/** Shown only when the page frame itself fails, so it cannot rely on the site's styles. */
export default function GlobalError({ reset }: { reset: () => void }) {
  return (
    <html lang="en-IN"><body style={{ margin: 0, minHeight: '100vh', display: 'grid', placeItems: 'center', background: '#14110e', color: '#f3ead6', fontFamily: 'Georgia, serif' }}>
      <div style={{ maxWidth: '30rem', padding: '2rem' }}><title>AZEEL is not available</title><h1 style={{ fontWeight: 400, fontSize: '2.4rem', margin: 0 }}>AZEEL is not available</h1><p style={{ fontSize: '1.15rem', lineHeight: 1.5 }}>The site could not start this page. Please try again in a moment.</p><button type="button" onClick={reset} style={{ font: 'inherit', padding: '.8rem 1.4rem', background: '#c79a45', color: '#14110e', border: 0, borderRadius: 3, cursor: 'pointer' }}>Try again</button></div>
    </body></html>
  );
}
