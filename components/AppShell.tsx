'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  BarChart3,
  Grid2x2,
  LayoutGrid,
  LogIn,
  Moon,
  RotateCcw,
  Sun,
} from 'lucide-react';
import { useGame } from './GameProvider';
import { MODE_CONFIGS } from '@/lib/types';

function PlayerAvatar({
  photoURL,
  name,
  size = 'sm',
}: {
  photoURL: string | null | undefined;
  name: string;
  size?: 'sm' | 'md';
}) {
  const dim = size === 'md' ? 'w-8 h-8 text-xs' : 'w-6 h-6 text-[11px]';
  const initial = (name.trim()[0] || 'P').toUpperCase();

  if (photoURL) {
    return (
      <img
        src={photoURL}
        alt={name}
        referrerPolicy="no-referrer"
        className={`${dim} rounded-full object-cover border border-outline-variant shrink-0`}
      />
    );
  }
  return (
    <span
      aria-hidden="true"
      className={`${dim} rounded-full bg-secondary text-on-secondary font-tile font-bold inline-flex items-center justify-center shrink-0`}
    >
      {initial}
    </span>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const {
    activeMode,
    dailyProgress,
    startNewGame,
    theme,
    toggleTheme,
    authReady,
    user,
    authBusy,
    playerName,
    signIn,
  } = useGame();

  const isPlay = pathname === '/play';
  const isModes = pathname === '/';
  const isStats = pathname === '/stats';
  const isPoki = pathname === '/poki';

  if (isPoki) {
    return (
      <div className="min-h-screen flex flex-col bg-surface text-on-surface transition-colors duration-200">
        {children}
      </div>
    );
  }

  const handleNewGame = () => {
    startNewGame(activeMode);
    if (!isPlay) {
      router.push(`/play?mode=${activeMode}`);
    }
  };

  const streakLabel = `${dailyProgress.streak}d Streak`;

  return (
    <div className="relative min-h-screen flex flex-col bg-surface text-on-surface transition-colors duration-200 overflow-x-hidden">
      {/* Subtle Ambient Depth Backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 overflow-hidden"
      >
        <div className="absolute -top-36 -left-28 w-[420px] h-[420px] rounded-full bg-primary/8 blur-[95px]" />
        <div className="absolute -bottom-36 -right-28 w-[460px] h-[460px] rounded-full bg-tertiary/8 blur-[105px]" />
      </div>

      {/* Desktop Header */}
      <header className="hidden md:block sticky top-0 z-20 bg-surface/90 backdrop-blur-md border-b border-outline-variant">
        <div className="max-w-[1120px] mx-auto px-8 h-[68px] flex items-center justify-between gap-6">
          <Link
            href="/"
            className="flex items-center gap-2 whitespace-nowrap shrink-0 focus-visible:outline-2 rounded"
          >
            <span className="inline-flex items-center justify-center px-2 py-1 bg-primary text-on-primary rounded-[4px] font-tile text-sm font-bold tabular-nums leading-none">
              2048
            </span>
            <span className="font-headline text-[20px] font-bold tracking-[-0.2px] text-on-surface">
              Fusion
            </span>
          </Link>

          <nav aria-label="Primary navigation" className="flex items-center gap-2">
            <Link
              href={`/play?mode=${activeMode}`}
              aria-current={isPlay ? 'page' : undefined}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-[8px] text-sm font-semibold whitespace-nowrap shrink-0 transition-colors duration-120 ${
                isPlay
                  ? 'bg-primary text-on-primary'
                  : 'bg-surface-container text-on-surface-variant hover:text-on-surface'
              }`}
            >
              <LayoutGrid className="w-[17px] h-[17px]" aria-hidden="true" />
              <span>Play</span>
            </Link>
            <Link
              href="/"
              aria-current={isModes ? 'page' : undefined}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-[8px] text-sm font-semibold whitespace-nowrap shrink-0 transition-colors duration-120 ${
                isModes
                  ? 'bg-primary text-on-primary'
                  : 'bg-surface-container text-on-surface-variant hover:text-on-surface'
              }`}
            >
              <Grid2x2 className="w-[17px] h-[17px]" aria-hidden="true" />
              <span>Modes</span>
            </Link>
            <Link
              href="/stats"
              aria-current={isStats ? 'page' : undefined}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-[8px] text-sm font-semibold whitespace-nowrap shrink-0 transition-colors duration-120 ${
                isStats
                  ? 'bg-primary text-on-primary'
                  : 'bg-surface-container text-on-surface-variant hover:text-on-surface'
              }`}
            >
              <BarChart3 className="w-[17px] h-[17px]" aria-hidden="true" />
              <span>Stats</span>
            </Link>
          </nav>

          <div className="flex items-center gap-2.5 shrink-0">
            <span className="hidden lg:inline font-metric text-xs font-semibold tabular-nums text-tertiary whitespace-nowrap">
              {streakLabel}
            </span>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={
                theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'
              }
              className="inline-flex items-center justify-center w-9 h-9 rounded-[8px] border border-outline-variant bg-surface-lowest text-on-surface-variant hover:text-on-surface hover:bg-surface-container transition-colors duration-120 cursor-pointer"
            >
              {theme === 'dark' ? (
                <Sun className="w-4 h-4" aria-hidden="true" />
              ) : (
                <Moon className="w-4 h-4" aria-hidden="true" />
              )}
            </button>

            {authReady &&
              (user ? (
                <Link
                  href="/stats"
                  title="Account & Stats"
                  className="inline-flex items-center gap-2 px-2.5 h-9 rounded-[8px] border border-outline-variant bg-surface-lowest text-on-surface hover:bg-surface-container transition-colors duration-120 whitespace-nowrap shrink-0"
                >
                  <PlayerAvatar photoURL={user.photoURL} name={playerName} />
                  <span className="font-label text-xs font-semibold max-w-[96px] truncate">
                    {playerName}
                  </span>
                </Link>
              ) : (
                <button
                  type="button"
                  disabled={authBusy}
                  onClick={() => {
                    void signIn();
                  }}
                  className="inline-flex items-center gap-1.5 px-3 h-9 rounded-[8px] border border-outline-variant bg-surface-lowest text-on-surface hover:bg-surface-container transition-colors duration-120 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
                >
                  <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Sign In</span>
                </button>
              ))}

            <button
              type="button"
              onClick={handleNewGame}
              className="inline-flex items-center justify-center gap-2 px-4 py-2 min-h-[40px] bg-primary text-on-primary border-2 border-primary rounded-[8px] text-sm font-semibold hover:bg-primary-container hover:text-on-primary-container transition-colors duration-120 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>New Game</span>
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Top Bar (compact to stay well under 15% sticky cap with bottom nav) */}
      <header className="md:hidden sticky top-0 z-20 bg-surface border-b border-outline-variant px-4 h-[52px] flex items-center justify-between gap-2">
        <Link
          href="/"
          className="flex items-center gap-2 whitespace-nowrap shrink-0"
        >
          <span className="inline-flex items-center justify-center px-1.5 py-0.5 bg-primary text-on-primary rounded-[4px] font-tile text-xs font-bold tabular-nums">
            2048
          </span>
          <span className="font-headline text-[18px] font-bold tracking-[-0.2px] text-on-surface">
            Fusion
          </span>
        </Link>

        <div className="flex items-center gap-2 shrink-0">
          {isPlay ? (
            <>
              <span className="font-label text-xs font-semibold text-tertiary whitespace-nowrap">
                {MODE_CONFIGS[activeMode].shortLabel}
              </span>
              <button
                type="button"
                onClick={() => startNewGame(activeMode)}
                aria-label="Restart game"
                className="inline-flex items-center justify-center w-9 h-9 bg-surface-lowest text-on-surface border border-outline-variant rounded-[8px] active:bg-surface-container"
              >
                <RotateCcw className="w-4 h-4" aria-hidden="true" />
              </button>
            </>
          ) : (
            <>
              {authReady &&
                (user ? (
                  <Link
                    href="/stats"
                    aria-label="Account and stats"
                    className="inline-flex items-center justify-center w-9 h-9 rounded-[8px] border border-outline-variant bg-surface-lowest"
                  >
                    <PlayerAvatar photoURL={user.photoURL} name={playerName} />
                  </Link>
                ) : (
                  <button
                    type="button"
                    disabled={authBusy}
                    onClick={() => {
                      void signIn();
                    }}
                    className="inline-flex items-center gap-1 px-2.5 h-9 rounded-[8px] border border-outline-variant bg-surface-lowest text-on-surface text-xs font-semibold whitespace-nowrap disabled:opacity-60"
                  >
                    <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Sign In</span>
                  </button>
                ))}
              <button
                type="button"
                onClick={toggleTheme}
                aria-label={
                  theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'
                }
                className="inline-flex items-center justify-center w-9 h-9 bg-surface-lowest text-on-surface-variant border border-outline-variant rounded-[8px]"
              >
                {theme === 'dark' ? (
                  <Sun className="w-4 h-4" aria-hidden="true" />
                ) : (
                  <Moon className="w-4 h-4" aria-hidden="true" />
                )}
              </button>
            </>
          )}
        </div>
      </header>

      {/* Main Route Content */}
      <div className="flex-1 flex flex-col pb-[72px] md:pb-0">{children}</div>

      {/* Main App Footer (full studio & owner links) */}
      <footer className="hidden md:block border-t border-outline-variant bg-surface-low">
        <div className="max-w-[1120px] mx-auto px-8 py-4 flex flex-wrap items-center justify-between gap-3 text-xs text-on-surface-variant">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <span>
              By{' '}
              <a
                href="https://www.linkedin.com/company/zoryx-studios"
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-on-surface hover:text-primary underline decoration-outline-variant underline-offset-2"
              >
                Zoryx Studios
              </a>
            </span>
            <a
              href="https://zoryx-studios.vercel.app/"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-primary font-medium"
            >
              Website
            </a>
            <a
              href="https://github.com/MohdAltamish/2048-Game"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-primary font-medium"
            >
              Repo
            </a>
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <span>
              Owner:{' '}
              <strong className="text-on-surface font-semibold">
                Mohd Altamish
              </strong>
            </span>
            <a
              href="https://www.linkedin.com/in/mohd-altamish/"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-primary font-medium"
            >
              LinkedIn
            </a>
            <a
              href="https://github.com/MohdAltamish"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-primary font-medium"
            >
              GitHub
            </a>
            <Link
              href="/privacy"
              className="hover:text-primary font-medium underline decoration-outline-variant underline-offset-2"
            >
              Privacy Policy
            </Link>
          </div>
        </div>
      </footer>

      {/* Mobile Fixed Bottom Navigation (56px height) */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-surface-lowest border-t border-outline-variant px-4 py-1.5"
      >
        <div className="grid grid-cols-3 gap-2">
          <Link
            href={`/play?mode=${activeMode}`}
            aria-current={isPlay ? 'page' : undefined}
            className={`flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-[8px] transition-colors ${
              isPlay
                ? 'bg-surface-variant text-primary'
                : 'text-on-surface-variant hover:text-on-surface'
            }`}
          >
            <LayoutGrid className="w-[20px] h-[20px]" aria-hidden="true" />
            <span className="text-[11px] font-semibold leading-tight">Play</span>
          </Link>
          <Link
            href="/"
            aria-current={isModes ? 'page' : undefined}
            className={`flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-[8px] transition-colors ${
              isModes
                ? 'bg-surface-variant text-primary'
                : 'text-on-surface-variant hover:text-on-surface'
            }`}
          >
            <Grid2x2 className="w-[20px] h-[20px]" aria-hidden="true" />
            <span className="text-[11px] font-semibold leading-tight">Modes</span>
          </Link>
          <Link
            href="/stats"
            aria-current={isStats ? 'page' : undefined}
            className={`flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-[8px] transition-colors ${
              isStats
                ? 'bg-surface-variant text-primary'
                : 'text-on-surface-variant hover:text-on-surface'
            }`}
          >
            <BarChart3 className="w-[20px] h-[20px]" aria-hidden="true" />
            <span className="text-[11px] font-semibold leading-tight">Stats</span>
          </Link>
        </div>
      </nav>
    </div>
  );
}
