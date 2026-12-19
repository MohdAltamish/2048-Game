'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { RefreshCw, Search, Trophy, X } from 'lucide-react';
import {
  CloudPlayerProfile,
  fetchLeaderboardPlayers,
} from '@/lib/cloud-sync';
import { getTileBadgeClasses } from '@/lib/game-engine';
import { GameModeId, MODE_CONFIGS } from '@/lib/types';
import { useGame } from './GameProvider';

type BoardFilterMode = 'overall' | GameModeId;
type SortMetric = 'score' | 'tile' | 'wins' | 'games';

const MODE_FILTERS: Array<{ id: BoardFilterMode; label: string }> = [
  { id: 'overall', label: 'Overall' },
  { id: 'classic', label: '4×4 Classic' },
  { id: 'sprint', label: '3×3 Sprint' },
  { id: 'marathon', label: '5×5 Marathon' },
  { id: 'time_attack', label: 'Time Attack' },
  { id: 'daily', label: 'Daily' },
];

const SORT_OPTIONS: Array<{ id: SortMetric; label: string }> = [
  { id: 'score', label: 'Score' },
  { id: 'tile', label: 'Max Tile' },
  { id: 'wins', label: 'Wins' },
  { id: 'games', label: 'Games' },
];

function getScoreForMode(
  player: CloudPlayerProfile,
  mode: BoardFilterMode
): number {
  switch (mode) {
    case 'classic':
      return player.bestClassic;
    case 'sprint':
      return player.bestSprint;
    case 'marathon':
      return player.bestMarathon;
    case 'time_attack':
      return player.bestTimeAttack;
    case 'daily':
      return player.bestDaily;
    default:
      return player.bestScore;
  }
}

function getTileForMode(
  player: CloudPlayerProfile,
  mode: BoardFilterMode
): number {
  switch (mode) {
    case 'classic':
      return player.bestClassicTile;
    case 'sprint':
      return player.bestSprintTile;
    case 'marathon':
      return player.bestMarathonTile;
    case 'time_attack':
      return player.bestTimeAttackTile;
    case 'daily':
      return player.bestDailyTile;
    default:
      return player.highestTile;
  }
}

function formatUpdatedDate(iso?: string): string {
  if (!iso) return 'Recently active';
  try {
    return new Intl.DateTimeFormat(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    }).format(new Date(iso));
  } catch {
    return 'Recently active';
  }
}

function AvatarBadge({
  photoURL,
  name,
  large = false,
}: {
  photoURL: string;
  name: string;
  large?: boolean;
}) {
  const cls = large ? 'w-11 h-11 text-base' : 'w-7 h-7 text-xs';
  const initial = (name.trim()[0] || 'P').toUpperCase();
  if (photoURL) {
    return (
      <img
        src={photoURL}
        alt={name}
        referrerPolicy="no-referrer"
        className={`${cls} rounded-full object-cover border border-outline-variant shrink-0`}
      />
    );
  }
  return (
    <span
      aria-hidden="true"
      className={`${cls} rounded-full bg-surface-container border border-outline-variant text-on-surface font-tile font-bold inline-flex items-center justify-center shrink-0`}
    >
      {initial}
    </span>
  );
}

export function LeaderboardPanel() {
  const { user, authReady, leaderboardVersion, signIn, authBusy } = useGame();

  const [players, setPlayers] = useState<CloudPlayerProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filterMode, setFilterMode] = useState<BoardFilterMode>('overall');
  const [sortBy, setSortBy] = useState<SortMetric>('score');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedUid, setSelectedUid] = useState<string | null>(null);

  const loadPlayers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await fetchLeaderboardPlayers(50);
      setPlayers(list);
    } catch {
      setError('Could not load leaderboard rankings right now.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetchLeaderboardPlayers(50)
      .then((list) => {
        if (!cancelled) {
          setPlayers(list);
          setError(null);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setError('Could not load leaderboard rankings right now.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [leaderboardVersion]);

  const rankedPlayers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    const sorted = [...players].sort((a, b) => {
      if (sortBy === 'tile') {
        const diff = getTileForMode(b, filterMode) - getTileForMode(a, filterMode);
        if (diff !== 0) return diff;
      } else if (sortBy === 'wins') {
        const diff = b.totalWins - a.totalWins;
        if (diff !== 0) return diff;
      } else if (sortBy === 'games') {
        const diff = b.totalGames - a.totalGames;
        if (diff !== 0) return diff;
      }
      const scoreDiff =
        getScoreForMode(b, filterMode) - getScoreForMode(a, filterMode);
      if (scoreDiff !== 0) return scoreDiff;
      return b.highestTile - a.highestTile;
    });

    const withRank = sorted.map((p, idx) => ({
      ...p,
      rank: idx + 1,
      displayScore: getScoreForMode(p, filterMode),
      displayTile: getTileForMode(p, filterMode),
    }));

    if (!q) return withRank;
    return withRank.filter((p) => p.displayName.toLowerCase().includes(q));
  }, [players, filterMode, sortBy, searchQuery]);

  const selectedPlayer = useMemo(() => {
    if (!selectedUid) return null;
    return rankedPlayers.find((p) => p.uid === selectedUid) ?? null;
  }, [selectedUid, rankedPlayers]);

  const myRanking = useMemo(() => {
    if (!user) return null;
    return rankedPlayers.find((p) => p.uid === user.uid) ?? null;
  }, [user, rankedPlayers]);

  const modeLabel =
    filterMode === 'overall'
      ? 'Overall'
      : MODE_CONFIGS[filterMode].shortLabel;

  return (
    <section
      id="leaderboard"
      aria-label="Overall player leaderboard"
      className="flex flex-col gap-4"
    >
      {/* Header Row */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-3">
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2">
            <Trophy className="w-5 h-5 text-primary" aria-hidden="true" />
            <h2 className="font-headline text-[20px] md:text-[24px] font-bold tracking-[-0.3px] text-on-surface">
              Overall Leaderboard
            </h2>
          </div>
          <p className="font-body text-sm text-on-surface-variant">
            Live rankings across all signed-in players. Select any player to inspect their full mode breakdown.
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {myRanking && (
            <span className="font-metric text-xs font-semibold tabular-nums text-tertiary whitespace-nowrap">
              Your rank: #{myRanking.rank}
            </span>
          )}
          <button
            type="button"
            disabled={loading}
            onClick={() => {
              void loadPlayers();
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[8px] border border-outline-variant bg-surface-lowest text-xs font-semibold text-on-surface hover:bg-surface-container transition-colors cursor-pointer disabled:opacity-60"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            Refresh
          </button>
        </div>
      </div>

      {/* Interactive Filter Toolbar */}
      <div className="flex flex-col gap-3">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {MODE_FILTERS.map((item) => {
            const active = filterMode === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setFilterMode(item.id)}
                className={`px-3 py-1.5 rounded-[6px] font-label text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  active
                    ? 'bg-primary text-on-primary'
                    : 'bg-surface-container text-on-surface-variant hover:text-on-surface'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          {/* Search Input */}
          <div className="relative flex-1 max-w-sm">
            <Search
              className="w-4 h-4 text-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search players by name..."
              aria-label="Search players by name"
              className="w-full pl-9 pr-3 py-2 text-sm bg-surface-lowest border border-outline-variant rounded-[8px] text-on-surface placeholder:text-on-surface-variant/70 focus:outline-none focus:border-primary"
            />
          </div>

          {/* Sort Segmented Control */}
          <div
            role="group"
            aria-label="Sort leaderboard"
            className="inline-flex items-center gap-1 p-1 bg-surface-container border border-outline-variant rounded-[8px] self-start sm:self-auto"
          >
            {SORT_OPTIONS.map((opt) => {
              const active = sortBy === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setSortBy(opt.id)}
                  className={`px-2.5 py-1 rounded-[4px] font-label text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                    active
                      ? 'bg-surface-lowest text-on-surface border border-outline-variant'
                      : 'text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Interactive Table + Side Detail Inspector */}
      <div
        className={`grid grid-cols-1 gap-4 items-start ${
          selectedPlayer ? 'lg:grid-cols-12' : ''
        }`}
      >
        <div
          className={`bg-surface-lowest border border-outline-variant rounded-[8px] overflow-hidden ${
            selectedPlayer ? 'lg:col-span-8' : ''
          }`}
        >
          {loading ? (
            <div className="p-8 text-center text-sm text-on-surface-variant">
              Loading live rankings for {modeLabel}...
            </div>
          ) : error ? (
            <div className="p-8 flex flex-col items-center gap-3 text-center">
              <p className="text-sm text-error">{error}</p>
              <button
                type="button"
                onClick={() => {
                  void loadPlayers();
                }}
                className="px-4 py-2 rounded-[8px] border border-outline-variant bg-surface-container text-sm font-semibold text-on-surface cursor-pointer"
              >
                Try Again
              </button>
            </div>
          ) : rankedPlayers.length === 0 ? (
            <div className="p-8 flex flex-col items-center gap-3 text-center">
              <p className="font-body text-sm text-on-surface-variant max-w-md">
                {searchQuery.trim()
                  ? `No players found matching "${searchQuery.trim()}".`
                  : 'No players have published scores yet. Sign in and finish a game to claim the #1 spot.'}
              </p>
              {!searchQuery.trim() && authReady && !user && (
                <button
                  type="button"
                  disabled={authBusy}
                  onClick={() => {
                    void signIn();
                  }}
                  className="px-4 py-2 min-h-[40px] bg-primary text-on-primary border-2 border-primary rounded-[8px] font-label text-sm font-semibold cursor-pointer disabled:opacity-60"
                >
                  Sign In with Google
                </button>
              )}
            </div>
          ) : (
            <>
              {/* Desktop Table */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-outline-variant bg-surface-low">
                      <th className="px-5 py-2.5 font-label text-xs font-semibold uppercase tracking-[0.5px] text-on-surface-variant">
                        Rank
                      </th>
                      <th className="px-5 py-2.5 font-label text-xs font-semibold uppercase tracking-[0.5px] text-on-surface-variant">
                        Player
                      </th>
                      <th className="px-5 py-2.5 font-label text-xs font-semibold uppercase tracking-[0.5px] text-on-surface-variant">
                        Max Tile
                      </th>
                      <th className="px-5 py-2.5 font-label text-xs font-semibold uppercase tracking-[0.5px] text-on-surface-variant">
                        Wins / Games
                      </th>
                      <th className="px-5 py-2.5 font-label text-xs font-semibold uppercase tracking-[0.5px] text-on-surface-variant text-right">
                        {modeLabel} Best
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-outline-variant">
                    {rankedPlayers.map((player) => {
                      const isMe = user?.uid === player.uid;
                      const isSelected = selectedUid === player.uid;
                      return (
                        <tr
                          key={player.uid}
                          onClick={() =>
                            setSelectedUid(isSelected ? null : player.uid)
                          }
                          className={`cursor-pointer transition-colors ${
                            isSelected
                              ? 'bg-primary-container/25'
                              : isMe
                              ? 'bg-surface-variant'
                              : 'hover:bg-surface-low'
                          }`}
                        >
                          <td
                            className={`px-5 py-3.5 font-metric text-sm font-semibold tabular-nums ${
                              player.rank <= 3 || isMe
                                ? 'text-primary'
                                : 'text-on-surface-variant'
                            }`}
                          >
                            #{player.rank}
                          </td>
                          <td className="px-5 py-3.5">
                            <div className="flex items-center gap-2.5 min-w-0">
                              <AvatarBadge
                                photoURL={player.photoURL}
                                name={player.displayName}
                              />
                              <span
                                className={`text-sm text-on-surface truncate ${
                                  isMe ? 'font-semibold' : 'font-medium'
                                }`}
                              >
                                {player.displayName}
                                {isMe && (
                                  <span className="ml-1.5 text-xs text-primary font-semibold">
                                    (You)
                                  </span>
                                )}
                              </span>
                            </div>
                          </td>
                          <td className="px-5 py-3.5">
                            {player.displayTile > 0 ? (
                              <span
                                className={`inline-flex items-center px-2 py-0.5 rounded-[4px] font-metric text-xs font-bold tabular-nums ${getTileBadgeClasses(
                                  player.displayTile
                                )}`}
                              >
                                {player.displayTile}
                              </span>
                            ) : (
                              <span className="font-metric text-xs text-on-surface-variant">
                                —
                              </span>
                            )}
                          </td>
                          <td className="px-5 py-3.5 font-metric text-xs tabular-nums text-on-surface-variant">
                            {player.totalWins} / {player.totalGames}
                          </td>
                          <td className="px-5 py-3.5 font-metric text-sm font-semibold tabular-nums text-on-surface text-right">
                            {player.displayScore.toLocaleString()}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Mobile Stacked List */}
              <div className="md:hidden divide-y divide-outline-variant">
                {rankedPlayers.map((player) => {
                  const isMe = user?.uid === player.uid;
                  const isSelected = selectedUid === player.uid;
                  return (
                    <button
                      key={player.uid}
                      type="button"
                      onClick={() =>
                        setSelectedUid(isSelected ? null : player.uid)
                      }
                      className={`w-full text-left flex items-center justify-between gap-3 px-4 py-3 transition-colors ${
                        isSelected
                          ? 'bg-primary-container/25'
                          : isMe
                          ? 'bg-surface-variant'
                          : 'active:bg-surface-low'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className={`font-metric text-sm font-semibold tabular-nums min-w-[28px] ${
                            player.rank <= 3 || isMe
                              ? 'text-primary'
                              : 'text-on-surface-variant'
                          }`}
                        >
                          #{player.rank}
                        </span>
                        <AvatarBadge
                          photoURL={player.photoURL}
                          name={player.displayName}
                        />
                        <div className="min-w-0">
                          <p
                            className={`text-sm text-on-surface truncate ${
                              isMe ? 'font-semibold' : 'font-medium'
                            }`}
                          >
                            {player.displayName}
                            {isMe ? ' (You)' : ''}
                          </p>
                          <p className="font-metric text-[11px] tabular-nums text-on-surface-variant">
                            {player.totalWins}W · {player.totalGames} games
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {player.displayTile > 0 && (
                          <span
                            className={`inline-flex items-center px-1.5 py-0.5 rounded-[4px] font-metric text-[11px] font-bold tabular-nums ${getTileBadgeClasses(
                              player.displayTile
                            )}`}
                          >
                            {player.displayTile}
                          </span>
                        )}
                        <span className="font-metric text-sm font-semibold tabular-nums text-on-surface">
                          {player.displayScore.toLocaleString()}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </>
          )}
        </div>

        {/* Interactive Selected Player Detail Panel */}
        <AnimatePresence>
          {selectedPlayer && (
            <motion.aside
              key={selectedPlayer.uid}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 6 }}
              transition={{ duration: 0.16, ease: [0.2, 0, 0, 1] }}
              aria-label="Selected player details"
              className="lg:col-span-4 bg-surface-lowest border-2 border-on-surface rounded-[8px] p-5 flex flex-col gap-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <AvatarBadge
                    photoURL={selectedPlayer.photoURL}
                    name={selectedPlayer.displayName}
                    large
                  />
                  <div className="min-w-0">
                    <p className="font-metric text-xs font-bold text-primary tabular-nums">
                      Rank #{selectedPlayer.rank}
                    </p>
                    <h3 className="font-headline text-lg font-bold text-on-surface truncate">
                      {selectedPlayer.displayName}
                    </h3>
                    <p className="text-xs text-on-surface-variant">
                      Updated {formatUpdatedDate(selectedPlayer.updatedAtIso)}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedUid(null)}
                  aria-label="Close player details"
                  className="inline-flex items-center justify-center w-8 h-8 rounded-[6px] border border-outline-variant text-on-surface-variant hover:text-on-surface cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

              <div className="grid grid-cols-3 gap-2 py-3 border-y border-outline-variant text-center">
                <div>
                  <p className="text-[11px] font-semibold uppercase text-on-surface-variant">
                    Games
                  </p>
                  <p className="font-metric text-base font-bold tabular-nums text-on-surface">
                    {selectedPlayer.totalGames}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-semibold uppercase text-on-surface-variant">
                    Win Rate
                  </p>
                  <p className="font-metric text-base font-bold tabular-nums text-tertiary">
                    {selectedPlayer.totalGames > 0
                      ? `${Math.round(
                          (selectedPlayer.totalWins / selectedPlayer.totalGames) *
                            100
                        )}%`
                      : '—'}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-semibold uppercase text-on-surface-variant">
                    Streak
                  </p>
                  <p className="font-metric text-base font-bold tabular-nums text-primary">
                    {selectedPlayer.dailyStreak}d
                  </p>
                </div>
              </div>

              <div className="flex flex-col gap-2">
                <h4 className="font-label text-xs font-semibold uppercase tracking-[0.5px] text-on-surface-variant">
                  Best by Mode
                </h4>
                <div className="divide-y divide-outline-variant border border-outline-variant rounded-[6px] overflow-hidden">
                  {(
                    [
                      ['Classic 4×4', selectedPlayer.bestClassic, selectedPlayer.bestClassicTile],
                      ['3×3 Sprint', selectedPlayer.bestSprint, selectedPlayer.bestSprintTile],
                      ['5×5 Marathon', selectedPlayer.bestMarathon, selectedPlayer.bestMarathonTile],
                      ['Time Attack', selectedPlayer.bestTimeAttack, selectedPlayer.bestTimeAttackTile],
                      ['Daily Challenge', selectedPlayer.bestDaily, selectedPlayer.bestDailyTile],
                    ] as Array<[string, number, number]>
                  ).map(([label, score, tile]) => (
                    <div
                      key={label}
                      className="flex items-center justify-between gap-2 px-3 py-2 bg-surface-low text-xs"
                    >
                      <span className="font-label font-medium text-on-surface">
                        {label}
                      </span>
                      <div className="flex items-center gap-2 shrink-0">
                        {tile > 0 && (
                          <span
                            className={`inline-flex items-center px-1.5 py-0.5 rounded-[4px] font-metric text-[11px] font-bold tabular-nums ${getTileBadgeClasses(
                              tile
                            )}`}
                          >
                            {tile}
                          </span>
                        )}
                        <span className="font-metric font-semibold tabular-nums text-on-surface min-w-[54px] text-right">
                          {score.toLocaleString()}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </motion.aside>
          )}
        </AnimatePresence>
      </div>
    </section>
  );
}
