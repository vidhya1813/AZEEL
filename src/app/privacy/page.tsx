import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { PageHead } from '@/components/ui';
import { env, localMode } from '@/lib/env';

export const metadata: Metadata = { title: 'Privacy', description: 'What AZEEL keeps, why, and for how long.' };
export const dynamic = 'force-dynamic';
const Part = ({ id, title, children }: { id?: string; title: string; children: ReactNode }) => <section id={id} className="border-t-[3px] border-ink pt-6"><h2 className="t-2">{title}</h2><div className="mt-4 grid max-w-[44rem] gap-4 text-[1.12rem]">{children}</div></section>;

export default function Page() {
  return (
    <>
      <PageHead title="Privacy"><p>We keep what we need to answer you and follow a booking. There are no advertising cookies and no trackers.</p></PageHead>
      <div className="shell grid gap-14 pb-28">
        <Part title="Before you sign in">
          <p>Your wishlist, cart, comparison, chosen town and sound setting stay in your own browser. If you press “Nearest to me”, your browser works out the distances. Your location is never sent to us.</p>
        </Part>
        <Part title="With an account">
          <p>We store your name, email, phone number and town if you give it, your wishlist and cart, your bookings, and the test rides and stock questions you ask for. Our administrators can see them. To answer you, they may give a showroom your name, phone number and what you asked.</p>
          <p>Your password is stored only as a one-way hash{localMode ? '' : ' by Supabase, which hosts our database and accounts'}. {env.paymentProvider === 'razorpay' ? 'Payments are handled by Razorpay. Your card details never reach us.' : 'No payment details are collected.'}</p>
        </Part>
        <Part id="companion" title="The AZEEL Companion">
          <p>What you type is saved so the conversation can continue. Press “Start over” to delete it. Otherwise it is deleted after 30 days without use.</p>
          <p>When the AI is connected, your messages and what the Companion looks up for you are sent to Anthropic, which runs the Claude model that writes the answers. If you are signed in and ask about your bookings, those details are included. Your name, email and phone number are not sent unless you type them. When the AI is not connected, answers come from a guide on our own server and nothing is sent anywhere.</p>
          <p>Please do not type card numbers, passwords or identity numbers into the chat.</p>
        </Part>
        <Part title="Cookies and limits">
          <p>We set one cookie to keep you signed in and one to connect you to your own chat. To stop abuse, we count requests against a scrambled form of your internet address. Those counts are cleared after about two days.</p>
        </Part>
        <Part title="Changing or removing your details">
          <p>You can change your name, phone number and town in your account. {env.contactEmail ? <>To have your account and bookings removed, write to <a className="link" href={`mailto:${env.contactEmail}`}>{env.contactEmail}</a>.</> : 'To have your account and bookings removed, contact whoever gave you the link to this site.'}</p>
        </Part>
      </div>
    </>
  );
}
