'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { motion } from 'motion/react';
import {
  Check,
  Cloud,
  LogIn,
  LogOut,
  Pencil,
  Trash2,
  X,
} from 'lucide-react';
import { useGame } from './GameProvider';
import { formatTimeMMSS, getTileBadgeClasses } from '@/lib/game-engine';
import { ALL_MODES_ORDER, GameModeId, MODE_CONFIGS } from '@/lib/types';
import { LeaderboardPanel } from './LeaderboardPanel';

type OutcomeFilter = 'all' | 'won' | 'finished';

function formatRunDate(iso: string): string {
  try {
    return new Intl.DateTimeFormat(undefined, {
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    }).format(new Date(iso));
  } catch {
    return '';
  }
}

export function StatsView() {
  const {
    hydrated,
    authReady,
    user,
    authBusy,
    authError,
    syncStatus,
    bestScores,
    bestTiles,
    runs,
    dailyProgress,
    playerName,
    signIn,
    signOutAccount,
    clearAuthError,
    setPlayerName,
    resetAllStats,
  } = useGame();

  const [editingName, setEditingName] = useState(false);
  const [draftName, setDraftName] = useState(playerName);
  const [confirmReset, setConfirmReset] = useState(false);
  const [historyMode, setHistoryMode] = useState<'all' | GameModeId>('all');
  const [outcomeFilter, setOutcomeFilter] = useState<OutcomeFilter>('all');

  const overallBestScore = useMemo(() => {
    if (!hydrated) return 0;
    return Math.max(0, ...Object.values(bestScores));
  }, [hydrated, bestScores]);

  const overallHighestTile = useMemo(() => {
    if (!hydrated) return 0;
    return Math.max(0, ...Object.values(bestTiles));
  }, [hydrated, bestTiles]);

  const winRate = useMemo(() => {
    if (!hydrated || runs.length === 0) return 0;
    const wins = runs.filter((r) => r.won).length;
    return Math.round((wins / runs.length) * 100);
  }, [hydrated, runs]);

  const filteredRuns = useMemo(() => {
    return runs.filter((run) => {
      if (historyMode !== 'all' && run.mode !== historyMode) return false;
      if (outcomeFilter === 'won' && !run.won) return false;
      if (outcomeFilter === 'finished' && run.won) return false;
      return true;
    });
  }, [runs, historyMode, outcomeFilter]);

  const handleSaveName = () => {
    setPlayerName(draftName);
    setEditingName(false);
  };

  return (
    <main className="flex-1 max-w-[1120px] w-full mx-auto px-4 md:px-8 py-6 md:py-8 flex flex-col gap-6 md:gap-8">
      {/* Page Intro */}
      <motion.section
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2, ease: [0.2, 0, 0, 1] }}
        className="flex flex-col sm:flex-row sm:items-end justify-between gap-4"
      >
        <div className="flex flex-col gap-1">
          <h1 className="font-display text-[28px] leading-[34px] md:text-[40px] md:leading-[44px] font-extrabold tracking-[-0.75px] text-on-surface">
            Stats &amp; Leaderboard
          </h1>
          <p className="font-body text-sm md:text-base text-on-surface-variant">
            {hydrated
              ? `Your personal records across ${runs.length} ${
                  runs.length === 1 ? 'game' : 'games'
                } and live global rankings.`
              : 'Loading personal records and rankings...'}
          </p>
        </div>

        <a
          href="#leaderboard"
          className="inline-flex items-center justify-center px-4 py-2 min-h-[40px] rounded-[8px] border border-outline-variant bg-surface-lowest text-sm font-semibold text-on-surface hover:bg-surface-container transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          Jump to Leaderboard
        </a>
      </motion.section>

      {/* Firebase Account & Cloud Sync Card */}
      <section
        aria-label="Account and cloud sync"
        className="bg-surface-lowest border-2 border-on-surface rounded-[8px] p-5 md:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4"
      >
        {!authReady ? (
          <p className="text-sm text-on-surface-variant">
            Checking account session...
          </p>
        ) : user ? (
          <>
            <div className="flex items-center gap-3.5 min-w-0">
              {user.photoURL ? (
                <img
                  src={user.photoURL}
                  alt={playerName}
                  referrerPolicy="no-referrer"
                  className="w-11 h-11 rounded-full object-cover border border-outline-variant shrink-0"
                />
              ) : (
                <span
                  aria-hidden="true"
                  className="w-11 h-11 rounded-full bg-secondary text-on-secondary font-tile text-base font-bold inline-flex items-center justify-center shrink-0"
                >
                  {(playerName.trim()[0] || 'P').toUpperCase()}
                </span>
              )}

              <div className="min-w-0 flex flex-col gap-0.5">
                {editingName ? (
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      value={draftName}
                      onChange={(e) => setDraftName(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') handleSaveName();
                        if (e.key === 'Escape') setEditingName(false);
                      }}
                      maxLength={40}
                      aria-label="Player display name"
                      autoFocus
                      className="w-44 px-2.5 py-1 text-sm bg-surface-lowest border border-primary rounded-[6px] text-on-surface focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={handleSaveName}
                      aria-label="Save display name"
                      className="inline-flex items-center justify-center w-7 h-7 rounded-[6px] bg-primary text-on-primary cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingName(false)}
                      aria-label="Cancel edit"
                      className="inline-flex items-center justify-center w-7 h-7 rounded-[6px] border border-outline-variant text-on-surface-variant cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center gap-2">
                    <h2 className="font-headline text-lg font-bold text-on-surface truncate">
                      {playerName}
                    </h2>
                    <button
                      type="button"
                      onClick={() => {
                        setDraftName(playerName);
                        setEditingName(true);
                      }}
                      aria-label="Edit display name"
                      className="text-on-surface-variant hover:text-on-surface cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-on-surface-variant">
                  {user.email && <span className="truncate">{user.email}</span>}
                  {user.email && <span aria-hidden="true">·</span>}
                  <span
                    className={`inline-flex items-center gap-1 font-semibold ${
                      syncStatus === 'error'
                        ? 'text-error'
                        : syncStatus === 'synced'
                        ? 'text-tertiary'
                        : 'text-on-surface-variant'
                    }`}
                  >
                    <Cloud className="w-3.5 h-3.5" aria-hidden="true" />
                    {syncStatus === 'syncing'
                      ? 'Syncing games...'
                      : syncStatus === 'error'
                      ? 'Sync paused — retry on next game'
                      : 'Cloud synced'}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={authBusy}
                onClick={() => {
                  void signOutAccount();
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] rounded-[8px] border border-outline-variant bg-surface-container text-on-surface text-sm font-semibold hover:bg-surface-variant transition-colors cursor-pointer disabled:opacity-60"
              >
                <LogOut className="w-4 h-4" aria-hidden="true" />
                Sign Out
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="flex flex-col gap-1 max-w-[60ch]">
              <h2 className="font-headline text-lg font-bold text-on-surface">
                Optional Player Account
              </h2>
              <p className="font-body text-sm text-on-surface-variant">
                Sign in with Google to save all your games and stats to the cloud, sync across devices, and appear on the overall leaderboard.
              </p>
              {authError && (
                <div className="flex items-center gap-2 mt-1 text-xs text-error">
                  <span>{authError}</span>
                  <button
                    type="button"
                    onClick={clearAuthError}
                    className="underline font-semibold cursor-pointer"
                  >
                    Dismiss
                  </button>
                </div>
              )}
            </div>

            <button
              type="button"
              disabled={authBusy}
              onClick={() => {
                void signIn();
              }}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 min-h-[44px] bg-primary text-on-primary border-2 border-primary rounded-[8px] font-label text-sm font-semibold hover:bg-primary-container hover:text-on-primary-container transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
            >
              <LogIn className="w-4 h-4" aria-hidden="true" />
              <span>{authBusy ? 'Signing in...' : 'Sign In with Google'}</span>
            </button>
          </>
        )}
      </section>

      {/* 4-Up Personal Metrics */}
      <section
        aria-label="Personal metrics"
        className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4 items-stretch"
      >
        <article className="h-full bg-surface-lowest border border-outline-variant rounded-[8px] p-4 md:p-6 flex flex-col gap-1">
          <h2 className="font-label text-[11px] md:text-xs font-semibold uppercase tracking-[0.5px] text-on-surface-variant">
            Best Score
          </h2>
          <p className="font-metric text-[22px] md:text-[24px] leading-[28px] font-bold tracking-[-0.5px] tabular-nums text-on-surface">
            {overallBestScore.toLocaleString()}
          </p>
        </article>

        <article className="h-full bg-surface-lowest border border-outline-variant rounded-[8px] p-4 md:p-6 flex flex-col gap-1">
          <h2 className="font-label text-[11px] md:text-xs font-semibold uppercase tracking-[0.5px] text-on-surface-variant">
            Highest Tile
          </h2>
          <p className="font-metric text-[22px] md:text-[24px] leading-[28px] font-bold tracking-[-0.5px] tabular-nums text-primary">
            {overallHighestTile > 0 ? overallHighestTile : '—'}
          </p>
        </article>

        <article className="h-full bg-surface-lowest border border-outline-variant rounded-[8px] p-4 md:p-6 flex flex-col gap-1">
          <h2 className="font-label text-[11px] md:text-xs font-semibold uppercase tracking-[0.5px] text-on-surface-variant">
            Win Rate
          </h2>
          <p className="font-metric text-[22px] md:text-[24px] leading-[28px] font-bold tracking-[-0.5px] tabular-nums text-on-surface">
            {runs.length > 0 ? `${winRate}%` : '—'}
          </p>
        </article>

        <article className="h-full bg-surface-lowest border border-outline-variant rounded-[8px] p-4 md:p-6 flex flex-col gap-1">
          <h2 className="font-label text-[11px] md:text-xs font-semibold uppercase tracking-[0.5px] text-on-surface-variant">
            Daily Streak
          </h2>
          <p className="font-metric text-[22px] md:text-[24px] leading-[28px] font-bold tracking-[-0.5px] tabular-nums text-tertiary">
            {hydrated ? `${dailyProgress.streak} days` : '—'}
          </p>
        </article>
      </section>

      {/* Per-Mode Best Records Strip */}
      <section aria-label="Best scores by mode" className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
        {ALL_MODES_ORDER.map((m) => {
          const cfg = MODE_CONFIGS[m];
          const score = hydrated ? bestScores[m] : 0;
          const tile = hydrated ? bestTiles[m] : 0;
          return (
            <Link
              key={m}
              href={`/play?mode=${m}`}
              className="bg-surface-low border border-outline-variant rounded-[8px] p-3.5 flex flex-col gap-1.5 hover:border-primary transition-colors"
            >
              <span className="font-label text-xs font-semibold text-on-surface-variant truncate">
                {cfg.shortLabel}
              </span>
              <div className="flex items-center justify-between gap-2">
                <span className="font-metric text-sm font-bold tabular-nums text-on-surface">
                  {score.toLocaleString()}
                </span>
                {tile > 0 && (
                  <span
                    className={`inline-flex items-center px-1.5 py-0.5 rounded-[4px] font-metric text-[11px] font-bold tabular-nums ${getTileBadgeClasses(
                      tile
                    )}`}
                  >
                    {tile}
                  </span>
                )}
              </div>
            </Link>
          );
        })}
      </section>

      {/* Your Completed Games Section */}
      <section aria-label="Your games history" className="flex flex-col gap-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-col gap-0.5">
            <h2 className="font-headline text-[18px] md:text-[20px] font-bold tracking-[-0.2px] text-on-surface">
              Your Games
            </h2>
            <p className="text-xs text-on-surface-variant">
              {user
                ? 'Synced privately to your account across devices.'
                : 'Stored locally in this browser. Sign in to back them up to the cloud.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {hydrated && runs.length > 0 && (
              <>
                <select
                  value={historyMode}
                  onChange={(e) =>
                    setHistoryMode(e.target.value as 'all' | GameModeId)
                  }
                  aria-label="Filter games by mode"
                  className="px-2.5 py-1.5 rounded-[6px] border border-outline-variant bg-surface-lowest text-xs font-semibold text-on-surface focus:outline-none focus:border-primary"
                >
                  <option value="all">All Modes</option>
                  {ALL_MODES_ORDER.map((m) => (
                    <option key={m} value={m}>
                      {MODE_CONFIGS[m].shortLabel}
                    </option>
                  ))}
                </select>

                <select
                  value={outcomeFilter}
                  onChange={(e) =>
                    setOutcomeFilter(e.target.value as OutcomeFilter)
                  }
                  aria-label="Filter games by outcome"
                  className="px-2.5 py-1.5 rounded-[6px] border border-outline-variant bg-surface-lowest text-xs font-semibold text-on-surface focus:outline-none focus:border-primary"
                >
                  <option value="all">All Outcomes</option>
                  <option value="won">Won</option>
                  <option value="finished">Finished</option>
                </select>

                {confirmReset ? (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        resetAllStats();
                        setConfirmReset(false);
                      }}
                      className="px-2.5 py-1.5 rounded-[6px] bg-error text-on-error text-xs font-semibold cursor-pointer"
                    >
                      Confirm Reset
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmReset(false)}
                      className="px-2.5 py-1.5 rounded-[6px] border border-outline-variant bg-surface-lowest text-xs font-semibold text-on-surface cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmReset(true)}
                    className="inline-flex items-center gap-1 px-2 py-1.5 text-xs font-label font-semibold text-on-surface-variant hover:text-error transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    Reset
                  </button>
                )}
              </>
            )}
          </div>
        </div>

        {hydrated && filteredRuns.length > 0 ? (
          <div className="bg-surface-lowest border border-outline-variant rounded-[8px] divide-y divide-outline-variant overflow-hidden">
            {filteredRuns.slice(0, 15).map((run) => (
              <div
                key={run.id}
                className="flex flex-wrap items-center justify-between gap-3 px-4 md:px-6 py-3"
              >
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 min-w-0">
                  <span className="font-label text-sm font-semibold text-on-surface">
                    {MODE_CONFIGS[run.mode].shortLabel}
                    {run.dailyNumber ? ` #${run.dailyNumber}` : ''}
                  </span>
                  <span aria-hidden="true" className="text-outline">
                    ·
                  </span>
                  <span className="font-metric text-xs tabular-nums text-on-surface-variant">
                    {run.moves} moves
                  </span>
                  <span aria-hidden="true" className="text-outline">
                    ·
                  </span>
                  <span className="font-metric text-xs tabular-nums text-on-surface-variant">
                    {formatTimeMMSS(run.durationSec)}
                  </span>
                  <span aria-hidden="true" className="text-outline">
                    ·
                  </span>
                  <span
                    className={`font-label text-xs font-semibold ${
                      run.won ? 'text-tertiary' : 'text-on-surface-variant'
                    }`}
                  >
                    {run.won ? 'Won' : 'Finished'}
                  </span>
                  <span className="hidden sm:inline text-xs text-on-surface-variant">
                    · {formatRunDate(run.completedAt)}
                  </span>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <span
                    className={`inline-flex items-center px-2 py-0.5 rounded-[4px] font-metric text-xs font-bold tabular-nums ${getTileBadgeClasses(
                      run.maxTile
                    )}`}
                  >
                    {run.maxTile}
                  </span>
                  <span className="font-metric text-sm font-semibold tabular-nums text-on-surface min-w-[68px] text-right">
                    {run.score.toLocaleString()}
                  </span>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="bg-surface-lowest border border-outline-variant rounded-[8px] p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <p className="font-body text-sm text-on-surface-variant">
              {runs.length > 0
                ? 'No games match the current filter.'
                : 'Complete your first game to record your score history and stats.'}
            </p>
            <Link
              href="/play?mode=classic"
              className="inline-flex items-center justify-center px-4 py-2 min-h-[40px] bg-primary text-on-primary border-2 border-primary rounded-[8px] font-label text-sm font-semibold whitespace-nowrap hover:bg-primary-container hover:text-on-primary-container transition-colors"
            >
              Play Classic 4×4
            </Link>
          </div>
        )}
      </section>

      {/* Interactive Overall Leaderboard Panel */}
      <LeaderboardPanel />
    </main>
  );
}
