import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Privacy Policy — 2048 Fusion',
  description: 'Privacy Policy for 2048 Fusion by Zoryx Studios and Mohd Altamish.',
};

export default function PrivacyPolicyPage() {
  return (
    <main className="flex-1 max-w-[760px] w-full mx-auto px-4 sm:px-6 py-8 sm:py-12 flex flex-col gap-6 text-on-surface">
      <header className="flex flex-col gap-2 border-b border-outline-variant pb-5">
        <div className="flex items-center justify-between gap-3">
          <h1 className="font-headline text-2xl sm:text-3xl font-extrabold tracking-[-0.4px]">
            Privacy Policy
          </h1>
          <Link
            href="/poki"
            className="px-3 py-1.5 rounded-[8px] bg-surface-container border border-outline-variant text-xs font-bold hover:bg-surface-high transition-colors shrink-0"
          >
            Back to Game
          </Link>
        </div>
        <p className="text-xs text-on-surface-variant">
          2048 Fusion · Last updated: December 20, 2026
        </p>
      </header>

      <section className="flex flex-col gap-2 text-sm leading-relaxed text-on-surface-variant">
        <h2 className="font-headline text-base font-bold text-on-surface">
          1. Overview
        </h2>
        <p>
          <strong className="text-on-surface">2048 Fusion</strong> is a casual puzzle
          game created by{' '}
          <a
            href="https://www.linkedin.com/in/mohd-altamish/"
            target="_blank"
            rel="noopener noreferrer"
            className="text-primary underline underline-offset-2"
          >
            Mohd Altamish
          </a>{' '}
          under{' '}
          <a
            href="https://www.linkedin.com/company/zoryx-studios"
            target="_blank"
            rel="noopener noreferrer"
            className="text-primary underline underline-offset-2"
          >
            Zoryx Studios
          </a>
          . You can play all game modes without creating an account or signing in.
        </p>
      </section>

      <section className="flex flex-col gap-2 text-sm leading-relaxed text-on-surface-variant">
        <h2 className="font-headline text-base font-bold text-on-surface">
          2. Data Stored Locally (No Account Needed)
        </h2>
        <p>
          When you play as a guest, your game progress, high scores, theme
          preference, sound setting, and optional display name are stored solely in
          your browser&apos;s <code className="font-mono text-xs">localStorage</code>.
          We do not send guest gameplay data to our servers.
        </p>
      </section>

      <section className="flex flex-col gap-2 text-sm leading-relaxed text-on-surface-variant">
        <h2 className="font-headline text-base font-bold text-on-surface">
          3. Optional Google Sign-In &amp; Cloud Sync
        </h2>
        <p>
          On the main web app, if you choose to sign in with Google, we store your
          basic account profile (email, display name, profile photo URL) and game
          scores/history in Google Firebase Firestore solely to sync your progress
          and display the global leaderboard. We never sell or share your personal
          information with third parties.
        </p>
      </section>

      <section className="flex flex-col gap-2 text-sm leading-relaxed text-on-surface-variant">
        <h2 className="font-headline text-base font-bold text-on-surface">
          4. Chat, Kids &amp; Safety
        </h2>
        <p>
          2048 Fusion contains no chat features, user-generated messaging, or
          age-restricted content. It is designed to be safe and welcoming for players
          of all ages.
        </p>
      </section>

      <section className="flex flex-col gap-2 text-sm leading-relaxed text-on-surface-variant">
        <h2 className="font-headline text-base font-bold text-on-surface">
          5. Deleting Your Data &amp; Contact
        </h2>
        <p>
          To delete local data, clear your browser&apos;s site data. To request
          deletion of cloud account or leaderboard data, email{' '}
          <a
            href="mailto:altamishofficial@gmail.com"
            className="text-primary underline underline-offset-2"
          >
            altamishofficial@gmail.com
          </a>
          .
        </p>
      </section>
    </main>
  );
}
