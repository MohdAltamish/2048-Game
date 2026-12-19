import type { Metadata } from 'next';
import { Plus_Jakarta_Sans, Geist, Geist_Mono } from 'next/font/google';
import './globals.css';
import { GameProvider } from '@/components/GameProvider';
import { AppShell } from '@/components/AppShell';

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['600', '700', '800'],
  variable: '--font-plus-jakarta-sans',
  display: 'swap',
});

const geistSans = Geist({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-geist-sans',
  display: 'swap',
});

const geistMono = Geist_Mono({
  subsets: ['latin'],
  weight: ['600', '700'],
  variable: '--font-geist-mono',
  display: 'swap',
});

export const metadata: Metadata = {
  title: '2048 Studio — Tactile Puzzle Game',
  description:
    'A modern, tactile 2048 puzzle studio with Daily Challenges, Classic 4×4, 3×3 Sprint, 5×5 Marathon, Time Attack, power-ups, and personal leaderboard stats.',
  openGraph: {
    title: '2048 Studio',
    description:
      'Play Classic 4×4, 3×3 Sprint, 5×5 Marathon, Time Attack, and today’s seeded Daily Challenge.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: '2048 Studio',
    description:
      'Play Classic 4×4, 3×3 Sprint, 5×5 Marathon, Time Attack, and today’s seeded Daily Challenge.',
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      className={`${plusJakartaSans.variable} ${geistSans.variable} ${geistMono.variable}`}
      suppressHydrationWarning
    >
      <body suppressHydrationWarning className="min-h-screen bg-surface text-on-surface antialiased">
        <GameProvider>
          <AppShell>{children}</AppShell>
        </GameProvider>
      </body>
    </html>
  );
}
