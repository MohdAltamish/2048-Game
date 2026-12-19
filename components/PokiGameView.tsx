'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeftRight,
  ChevronDown,
  Delete,
  Flame,
  HelpCircle,
  Moon,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Sun,
  Timer,
  Trophy,
  Undo2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useGame } from './GameProvider';
import {
  CloudPlayerProfile,
  fetchLeaderboardPlayers,
} from '@/lib/cloud-sync';
import {
  formatTimeMMSS,
  getLowestTileValue,
  getMaxTile,
  getTileBadgeClasses,
  getTileColorClasses,
  getTileFontClass,
} from '@/lib/game-engine';
import {
  ALL_MODES_ORDER,
  Direction,
  GameModeId,
  MODE_CONFIGS,
  PowerUpMode,
} from '@/lib/types';

interface PokiLeaderboardRow {
  id: string;
  name: string;
  score: number;
  maxTile: number;
  isLocalPlayer?: boolean;
}

const MODE_OPTIONS: Array<{ id: GameModeId; short: string; label: string; goal: string }> = [
  { id: 'classic', short: '4×4', label: 'Classic 4×4', goal: '2048' },
  { id: 'sprint', short: '3×3', label: '3×3 Sprint', goal: '512' },
  { id: 'marathon', short: '5×5', label: '5×5 Marathon', goal: '4096' },
  { id: 'time_attack', short: '3:00', label: 'Time Attack', goal: '3 min' },
  { id: 'daily', short: 'Daily', label: 'Daily Seed', goal: '180 moves' },
];

export function PokiGameView() {
  const {
    hydrated,
    activeMode,
    currentGame,
    bestScores,
    bestTiles,
    dailyProgress,
    playerName,
    soundEnabled,
    theme,
    setActiveMode,
    setPlayerName,
    startNewGame,
    performMove,
    performUndo,
    performSwap,
    performClear,
    continueAfterWin,
    toggleSound,
    toggleTheme,
    tickTimer,
  } = useGame();

  const [powerMode, setPowerMode] = useState<PowerUpMode>('none');
  const [swapFirstId, setSwapFirstId] = useState<number | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [showHowToPlay, setShowHowToPlay] = useState(false);
  const [showMobileBoard, setShowMobileBoard] = useState(false);

  // Live + local leaderboard state (zero sign-in required)
  const [cloudPlayers, setCloudPlayers] = useState<CloudPlayerProfile[]>([]);
  const [lbLoading, setLbLoading] = useState(false);
  const [lbError, setLbError] = useState(false);
  const [draftName, setDraftName] = useState('');

  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setDraftName(playerName);
  }, [playerName]);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 1800);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  const loadLeaderboard = useCallback(async () => {
    setLbLoading(true);
    setLbError(false);
    try {
      const list = await fetchLeaderboardPlayers(20);
      setCloudPlayers(list);
    } catch {
      setLbError(true);
    } finally {
      setLbLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadLeaderboard();
  }, [loadLeaderboard]);

  // Clear targeting when game restarts or mode changes
  const sessionKey = `${activeMode}-${currentGame.startedAt}`;
  const [prevKey, setPrevKey] = useState(sessionKey);
  if (sessionKey !== prevKey) {
    setPrevKey(sessionKey);
    if (powerMode !== 'none') setPowerMode('none');
    if (swapFirstId !== null) setSwapFirstId(null);
  }

  // Time Attack countdown
  useEffect(() => {
    if (
      currentGame.mode !== 'time_attack' ||
      !currentGame.timerStarted ||
      currentGame.status !== 'playing'
    ) {
      return;
    }
    const id = window.setInterval(() => tickTimer(), 1000);
    return () => window.clearInterval(id);
  }, [
    currentGame.mode,
    currentGame.timerStarted,
    currentGame.status,
    tickTimer,
  ]);

  const handleRestart = useCallback(() => {
    setPowerMode('none');
    setSwapFirstId(null);
    startNewGame(activeMode);
  }, [activeMode, startNewGame]);

  const handleSwitchMode = useCallback(
    (mode: GameModeId) => {
      if (!ALL_MODES_ORDER.includes(mode)) return;
      setPowerMode('none');
      setSwapFirstId(null);
      setActiveMode(mode);
    },
    [setActiveMode]
  );

  const handleMove = useCallback(
    (dir: Direction) => {
      if (currentGame.status !== 'playing') return;
      if (powerMode !== 'none') return;
      performMove(dir);
    },
    [currentGame.status, powerMode, performMove]
  );

  // Keyboard controls (Arrows + WASD + R restart + Esc cancel power-up)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return;
      }

      if (e.key === 'Escape') {
        if (powerMode !== 'none') {
          setPowerMode('none');
          setSwapFirstId(null);
        }
        return;
      }

      const keyMap: Record<string, Direction> = {
        ArrowUp: 'up',
        ArrowDown: 'down',
        ArrowLeft: 'left',
        ArrowRight: 'right',
        w: 'up',
        W: 'up',
        s: 'down',
        S: 'down',
        a: 'left',
        A: 'left',
        d: 'right',
        D: 'right',
      };

      const dir = keyMap[e.key];
      if (dir) {
        e.preventDefault();
        handleMove(dir);
      } else if (e.key === 'r' || e.key === 'R') {
        handleRestart();
      } else if ((e.key === 'z' || e.key === 'Z') && (e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        if (performUndo()) showToast('Move undone');
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleMove, handleRestart, performUndo, powerMode, showToast]);

  const handleTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length !== 1) return;
    touchStartRef.current = {
      x: e.touches[0].clientX,
      y: e.touches[0].clientY,
    };
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (!touchStartRef.current || e.changedTouches.length !== 1) return;
    const dx = e.changedTouches[0].clientX - touchStartRef.current.x;
    const dy = e.changedTouches[0].clientY - touchStartRef.current.y;
    touchStartRef.current = null;
    const absX = Math.abs(dx);
    const absY = Math.abs(dy);
    if (Math.max(absX, absY) < 28) return;
    if (absX > absY) {
      handleMove(dx > 0 ? 'right' : 'left');
    } else {
      handleMove(dy > 0 ? 'down' : 'up');
    }
  };

  const handleTileClick = (tileId: number, value: number) => {
    if (currentGame.status !== 'playing') return;
    if (powerMode === 'swap') {
      if (swapFirstId === null) {
        setSwapFirstId(tileId);
        showToast('Pick a second tile');
      } else if (swapFirstId === tileId) {
        setSwapFirstId(null);
      } else {
        const ok = performSwap(swapFirstId, tileId);
        setSwapFirstId(null);
        setPowerMode('none');
        if (ok) showToast('Tiles swapped');
      }
    } else if (powerMode === 'clear') {
      const lowest = getLowestTileValue(currentGame.tiles);
      if (lowest !== null && value !== lowest) {
        showToast(`Tap a ${lowest} tile`);
        return;
      }
      const ok = performClear(tileId);
      setPowerMode('none');
      if (ok) showToast(`Cleared ${value} tile`);
    }
  };

  const modeCfg = MODE_CONFIGS[activeMode];
  const gridSize = currentGame.gridSize;
  const bestScore = Math.max(bestScores[activeMode] ?? 0, currentGame.score);
  const maxTile = getMaxTile(currentGame.tiles);
  const localOverallBest = Math.max(
    bestScores.classic ?? 0,
    bestScores.sprint ?? 0,
    bestScores.marathon ?? 0,
    bestScores.time_attack ?? 0,
    bestScores.daily ?? 0,
    currentGame.score
  );
  const localHighestTile = Math.max(
    bestTiles.classic ?? 0,
    bestTiles.sprint ?? 0,
    bestTiles.marathon ?? 0,
    bestTiles.time_attack ?? 0,
    bestTiles.daily ?? 0,
    maxTile
  );

  // Merge live Firestore player names + current local player into one clean ranking
  const leaderboardRows = useMemo<PokiLeaderboardRow[]>(() => {
    const cleanName = (playerName || 'Player').trim() || 'Player';
    const rows: PokiLeaderboardRow[] = cloudPlayers.map((p) => ({
      id: p.uid,
      name: p.displayName,
      score: p.bestScore,
      maxTile: p.highestTile,
      isLocalPlayer: false,
    }));

    if (localOverallBest > 0 || rows.length === 0) {
      rows.push({
        id: 'local-player',
        name: cleanName,
        score: localOverallBest,
        maxTile: localHighestTile,
        isLocalPlayer: true,
      });
    }

    rows.sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      return b.maxTile - a.maxTile;
    });

    return rows.slice(0, 12);
  }, [cloudPlayers, localOverallBest, localHighestTile, playerName]);

  const gapPx = gridSize === 5 ? 7 : 10;
  const cellSizePct = 100 / gridSize;

  const saveLocalName = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = draftName.trim().slice(0, 24) || 'Player';
    setPlayerName(cleaned);
    setDraftName(cleaned);
    showToast(`Saved as ${cleaned}`);
  };

  return (
    <main className="relative min-h-screen w-full overflow-x-hidden bg-surface text-on-surface select-none">
      {/* Dynamic Ambient Backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 overflow-hidden"
      >
        <div className="absolute -top-32 -left-24 w-[420px] h-[420px] rounded-full bg-primary/10 blur-[90px]" />
        <div className="absolute -bottom-32 -right-24 w-[460px] h-[460px] rounded-full bg-tertiary/10 blur-[100px]" />
      </div>

      <div className="relative z-10 w-full max-w-[1260px] mx-auto px-4 sm:px-6 lg:px-8 py-5 lg:py-8 min-h-screen flex flex-col justify-center gap-5">
        {/* Mobile/Tablet Header (hidden on lg where Left Rail takes over) */}
        <header className="flex lg:hidden items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex items-center justify-center px-2.5 py-1.5 bg-primary text-on-primary rounded-[8px] font-tile text-base font-extrabold tabular-nums leading-none shadow-sm">
              2048
            </span>
            <div>
              <h1 className="font-headline text-xl font-extrabold tracking-[-0.3px] leading-none">
                Fusion
              </h1>
              <p className="text-[11px] font-medium text-on-surface-variant mt-0.5">
                Slide, merge &amp; beat today&apos;s seed.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <div className="px-3 py-1.5 rounded-[8px] bg-surface-lowest border border-outline-variant text-center min-w-[66px]">
              <div className="text-[9px] font-bold uppercase tracking-wider text-on-surface-variant leading-none">
                Score
              </div>
              <div className="font-metric text-sm font-extrabold tabular-nums mt-0.5">
                {hydrated ? currentGame.score.toLocaleString() : '0'}
              </div>
            </div>
            <div className="px-3 py-1.5 rounded-[8px] bg-surface-lowest border border-outline-variant text-center min-w-[66px]">
              <div className="text-[9px] font-bold uppercase tracking-wider text-on-surface-variant leading-none">
                Best
              </div>
              <div className="font-metric text-sm font-extrabold tabular-nums mt-0.5 text-primary">
                {hydrated ? bestScore.toLocaleString() : '0'}
              </div>
            </div>
          </div>
        </header>

        {/* Mobile Mode Pills + Icon Actions (compact vertical layout for phones) */}
        <div className="flex lg:hidden items-center justify-between gap-2">
          <div
            role="group"
            aria-label="Game mode"
            className="flex items-center gap-1 overflow-x-auto pb-0.5"
          >
            {MODE_OPTIONS.map((opt) => {
              const active = activeMode === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => handleSwitchMode(opt.id)}
                  className={`px-2.5 py-1.5 rounded-[7px] font-label text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
                    active
                      ? 'bg-primary text-on-primary shadow-sm'
                      : 'bg-surface-container text-on-surface-variant hover:text-on-surface border border-outline-variant'
                  }`}
                >
                  {opt.short}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => setShowMobileBoard((v) => !v)}
              aria-label="Toggle leaderboard"
              title="Leaderboard"
              className={`inline-flex items-center justify-center w-8 h-8 rounded-[7px] border transition-colors cursor-pointer ${
                showMobileBoard
                  ? 'bg-primary text-on-primary border-primary'
                  : 'bg-surface-lowest text-on-surface border-outline-variant hover:bg-surface-container'
              }`}
            >
              <Trophy className="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={toggleSound}
              aria-label={soundEnabled ? 'Mute sound' : 'Unmute sound'}
              className="inline-flex items-center justify-center w-8 h-8 rounded-[7px] bg-surface-lowest text-on-surface border border-outline-variant hover:bg-surface-container cursor-pointer"
            >
              {soundEnabled ? (
                <Volume2 className="w-4 h-4" aria-hidden="true" />
              ) : (
                <VolumeX className="w-4 h-4" aria-hidden="true" />
              )}
            </button>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Light theme' : 'Dark theme'}
              className="inline-flex items-center justify-center w-8 h-8 rounded-[7px] bg-surface-lowest text-on-surface border border-outline-variant hover:bg-surface-container cursor-pointer"
            >
              {theme === 'dark' ? (
                <Sun className="w-4 h-4" aria-hidden="true" />
              ) : (
                <Moon className="w-4 h-4" aria-hidden="true" />
              )}
            </button>
            <button
              type="button"
              onClick={handleRestart}
              aria-label="Restart game"
              className="inline-flex items-center justify-center w-8 h-8 rounded-[7px] bg-surface-lowest text-on-surface border border-outline-variant hover:bg-surface-container cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Main 3-Column Widescreen Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-7 items-start">
          {/* LEFT RAIL — Brand, Big Score Cards, Mode Picker, Controls */}
          <aside className="hidden lg:flex lg:col-span-3 flex-col gap-4">
            {/* Brand Card */}
            <div className="rounded-[14px] bg-surface-lowest border-2 border-on-surface p-5 shadow-sm flex flex-col gap-2">
              <div className="flex items-center gap-2.5">
                <span className="inline-flex items-center justify-center px-3 py-1.5 bg-primary text-on-primary rounded-[8px] font-tile text-xl font-extrabold tabular-nums leading-none shadow-sm">
                  2048
                </span>
                <span className="font-headline text-[28px] font-extrabold tracking-[-0.6px] leading-none text-on-surface">
                  Fusion
                </span>
              </div>
              <p className="text-xs font-medium text-on-surface-variant leading-relaxed">
                Five fast puzzle modes with tactical power-ups and a fresh seeded Daily Challenge.
              </p>
              <div className="flex items-center gap-2 pt-1 text-[11px] font-semibold">
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-surface-container border border-outline-variant text-tertiary">
                  <Flame className="w-3 h-3" aria-hidden="true" />
                  {dailyProgress.streak}d Streak
                </span>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-surface-container border border-outline-variant text-on-surface-variant">
                  <Sparkles className="w-3 h-3 text-primary" aria-hidden="true" />
                  Top: {hydrated ? localHighestTile : 0}
                </span>
              </div>
            </div>

            {/* Big Score & Best Cards */}
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-[12px] bg-surface-lowest border-2 border-outline-variant p-3.5 text-center shadow-sm">
                <div className="text-[10px] font-bold uppercase tracking-[0.08em] text-on-surface-variant">
                  Score
                </div>
                <div className="font-metric text-2xl font-extrabold tabular-nums text-on-surface mt-1">
                  {hydrated ? currentGame.score.toLocaleString() : '0'}
                </div>
                <div className="text-[10px] font-semibold text-on-surface-variant mt-0.5">
                  {currentGame.moves} moves
                </div>
              </div>
              <div className="rounded-[12px] bg-surface-lowest border-2 border-primary/40 p-3.5 text-center shadow-sm">
                <div className="text-[10px] font-bold uppercase tracking-[0.08em] text-primary">
                  Best
                </div>
                <div className="font-metric text-2xl font-extrabold tabular-nums text-primary mt-1">
                  {hydrated ? bestScore.toLocaleString() : '0'}
                </div>
                <div className="text-[10px] font-semibold text-on-surface-variant mt-0.5">
                  Goal {modeCfg.targetTile}
                </div>
              </div>
            </div>

            {/* Mode Selector List */}
            <div className="rounded-[14px] bg-surface-lowest border border-outline-variant p-3 flex flex-col gap-1.5 shadow-sm">
              <div className="px-2 pb-1 text-[10px] font-bold uppercase tracking-[0.08em] text-on-surface-variant">
                Game Modes
              </div>
              {MODE_OPTIONS.map((opt) => {
                const active = activeMode === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => handleSwitchMode(opt.id)}
                    className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-[9px] text-left transition-all cursor-pointer ${active
                      ? 'bg-primary text-on-primary shadow-sm'
                      : 'bg-surface-low text-on-surface hover:bg-surface-container'
                      }`}
                  >
                    <span className="font-label text-xs font-bold">
                      {opt.label}
                    </span>
                    <span
                      className={`font-metric text-[10px] font-bold px-1.5 py-0.5 rounded-[4px] ${active
                        ? 'bg-on-primary/20 text-on-primary'
                        : 'bg-surface-container text-on-surface-variant'
                        }`}
                    >
                      {opt.goal}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Quick Action Buttons */}
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={handleRestart}
                title="Restart (R)"
                className="flex flex-col items-center justify-center gap-1 py-2.5 rounded-[10px] bg-surface-lowest border border-outline-variant text-[11px] font-bold text-on-surface hover:bg-surface-container transition-colors cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" aria-hidden="true" />
                Restart
              </button>
              <button
                type="button"
                onClick={toggleSound}
                className="flex flex-col items-center justify-center gap-1 py-2.5 rounded-[10px] bg-surface-lowest border border-outline-variant text-[11px] font-bold text-on-surface hover:bg-surface-container transition-colors cursor-pointer"
              >
                {soundEnabled ? (
                  <Volume2 className="w-4 h-4" aria-hidden="true" />
                ) : (
                  <VolumeX className="w-4 h-4" aria-hidden="true" />
                )}
                {soundEnabled ? 'Sound' : 'Muted'}
              </button>
              <button
                type="button"
                onClick={toggleTheme}
                className="flex flex-col items-center justify-center gap-1 py-2.5 rounded-[10px] bg-surface-lowest border border-outline-variant text-[11px] font-bold text-on-surface hover:bg-surface-container transition-colors cursor-pointer"
              >
                {theme === 'dark' ? (
                  <Sun className="w-4 h-4" aria-hidden="true" />
                ) : (
                  <Moon className="w-4 h-4" aria-hidden="true" />
                )}
                {theme === 'dark' ? 'Light' : 'Dark'}
              </button>
            </div>
          </aside>

          {/* CENTER STAGE — Larger Dynamic Board + Power-Ups */}
          <section className="lg:col-span-6 flex flex-col items-center gap-3.5 w-full">
            {/* Live Mode Status Strip */}
            <div className="w-full max-w-[560px] flex items-center justify-between gap-2 px-4 py-2 rounded-[10px] bg-surface-lowest border border-outline-variant shadow-sm text-xs font-semibold">
              {powerMode === 'swap' ? (
                <span className="text-primary">
                  {swapFirstId === null
                    ? 'Tap the first tile to swap'
                    : 'Tap the second tile to swap'}
                </span>
              ) : powerMode === 'clear' ? (
                <span className="text-primary">
                  Tap a lowest tile ({getLowestTileValue(currentGame.tiles) ?? '—'}) to clear
                </span>
              ) : currentGame.mode === 'time_attack' ? (
                <span className="inline-flex items-center gap-1.5 font-metric tabular-nums text-sm">
                  <Timer className="w-4 h-4 text-tertiary" aria-hidden="true" />
                  {formatTimeMMSS(currentGame.timeRemainingSec ?? 180)}
                </span>
              ) : currentGame.mode === 'daily' ? (
                <span className="font-metric tabular-nums text-tertiary">
                  Daily #{currentGame.dailyNumber ?? '—'} ·{' '}
                  {currentGame.moves}/{modeCfg.moveLimit ?? 180} moves
                </span>
              ) : (
                <span className="text-on-surface-variant">
                  <span className="font-bold text-on-surface">{modeCfg.shortLabel}</span>
                  {' · '}
                  {modeCfg.shortDescription}
                </span>
              )}

              {powerMode !== 'none' ? (
                <button
                  type="button"
                  onClick={() => {
                    setPowerMode('none');
                    setSwapFirstId(null);
                  }}
                  className="text-on-surface-variant hover:text-on-surface underline cursor-pointer shrink-0"
                >
                  Cancel
                </button>
              ) : (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-primary/10 text-primary font-metric text-[11px] font-bold tabular-nums shrink-0">
                  Goal {modeCfg.targetTile}
                </span>
              )}
            </div>

            {/* Oversized Tactile Game Board (pixel-perfect shared cell padding) */}
            <div
              onTouchStart={handleTouchStart}
              onTouchEnd={handleTouchEnd}
              className="relative w-full max-w-[560px] aspect-square bg-surface-high rounded-[18px] border-2 border-on-surface shadow-[0_14px_34px_-12px_rgba(0,0,0,0.22),inset_0_1px_0_rgba(255,255,255,0.45)] touch-none"
              style={{ padding: `${Math.round(gapPx * 0.6)}px` }}
            >
              {/* Background Empty Cells — identical cell size & padding as foreground tiles */}
              <div
                className="w-full h-full grid"
                style={{
                  gridTemplateColumns: `repeat(${gridSize}, minmax(0, 1fr))`,
                  gridTemplateRows: `repeat(${gridSize}, minmax(0, 1fr))`,
                }}
              >
                {Array.from({ length: gridSize * gridSize }).map((_, idx) => (
                  <div
                    key={idx}
                    style={{ padding: `${gapPx / 2}px` }}
                    aria-hidden="true"
                  >
                    <div className="w-full h-full rounded-[10px] bg-surface-container/90 border border-outline-variant/55 shadow-[inset_0_2px_5px_rgba(0,0,0,0.055)]" />
                  </div>
                ))}
              </div>

              {/* Animated Tiles — snaps 100% dead-center inside every empty cell */}
              <div
                className="absolute pointer-events-none"
                style={{ inset: `${Math.round(gapPx * 0.6)}px` }}
              >
                {hydrated &&
                  currentGame.tiles.map((tile) => {
                    const isSelectedSwap = swapFirstId === tile.id;
                    const lowest =
                      powerMode === 'clear'
                        ? getLowestTileValue(currentGame.tiles)
                        : null;
                    const isClearCandidate =
                      powerMode === 'clear' && lowest === tile.value;
                    const interactive = powerMode !== 'none';
                    const isHighTile = tile.value >= 128;

                    return (
                      <motion.button
                        key={tile.id}
                        type="button"
                        layout={false}
                        initial={
                          tile.isNew
                            ? { scale: 0.58, opacity: 0 }
                            : { scale: 1, opacity: 1 }
                        }
                        animate={{
                          scale: tile.isMerged ? [1, 1.12, 1] : 1,
                          opacity: 1,
                          x: `${tile.col * 100}%`,
                          y: `${tile.row * 100}%`,
                        }}
                        transition={{
                          x: { duration: 0.11, ease: [0.2, 0, 0, 1] },
                          y: { duration: 0.11, ease: [0.2, 0, 0, 1] },
                          scale: { duration: tile.isMerged ? 0.16 : 0.12 },
                        }}
                        onClick={() => handleTileClick(tile.id, tile.value)}
                        disabled={!interactive}
                        style={{
                          width: `${cellSizePct}%`,
                          height: `${cellSizePct}%`,
                          padding: `${gapPx / 2}px`,
                        }}
                        className={`absolute top-0 left-0 ${interactive ? 'pointer-events-auto cursor-pointer' : ''
                          }`}
                      >
                        <span
                          className={`relative w-full h-full rounded-[10px] font-tile font-extrabold tracking-[-0.02em] tabular-nums flex items-center justify-center border transition-shadow ${
                            isHighTile
                              ? 'border-black/15 dark:border-white/20 shadow-[0_4px_0_rgba(0,0,0,0.16),0_8px_18px_-6px_rgba(0,0,0,0.28),inset_0_1px_0_rgba(255,255,255,0.42)]'
                              : 'border-black/10 dark:border-white/12 shadow-[0_3px_0_rgba(0,0,0,0.09),0_6px_12px_-6px_rgba(0,0,0,0.14),inset_0_1px_0_rgba(255,255,255,0.65)]'
                          } ${getTileColorClasses(
                            tile.value
                          )} ${getTileFontClass(tile.value, gridSize)} ${isSelectedSwap
                            ? 'ring-3 ring-primary ring-offset-2'
                            : isClearCandidate
                              ? 'ring-3 ring-error'
                              : ''
                            }`}
                        >
                          {tile.value}
                        </span>
                      </motion.button>
                    );
                  })}
              </div>

              {/* Toast Notification */}
              <AnimatePresence>
                {toast && (
                  <motion.div
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 6 }}
                    className="pointer-events-none absolute top-4 left-1/2 -translate-x-1/2 z-20 px-3.5 py-1.5 rounded-full bg-on-surface text-surface text-xs font-bold shadow-md whitespace-nowrap"
                  >
                    {toast}
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Win / Game Over Overlay */}
              <AnimatePresence>
                {currentGame.status !== 'playing' && (
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="absolute inset-0 z-30 rounded-[14px] bg-surface/90 backdrop-blur-[3px] flex flex-col items-center justify-center gap-3 p-6 text-center"
                  >
                    <h2 className="font-headline text-3xl font-extrabold text-on-surface">
                      {currentGame.status === 'won'
                        ? `You hit ${modeCfg.targetTile}!`
                        : currentGame.status === 'time_up'
                          ? "Time's Up!"
                          : 'No Moves Left'}
                    </h2>
                    <p className="font-metric text-base font-bold tabular-nums text-on-surface-variant">
                      Score: {currentGame.score.toLocaleString()} · Best tile: {maxTile}
                    </p>
                    <div className="flex items-center gap-2.5 mt-2">
                      {currentGame.status === 'won' && (
                        <button
                          type="button"
                          onClick={continueAfterWin}
                          className="px-5 py-2.5 rounded-[10px] bg-surface-lowest border-2 border-outline-variant text-sm font-bold text-on-surface cursor-pointer hover:bg-surface-container"
                        >
                          Keep Playing
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={handleRestart}
                        className="px-5 py-2.5 rounded-[10px] bg-primary text-on-primary text-sm font-bold cursor-pointer shadow-sm hover:opacity-95"
                      >
                        Play Again
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Power-Up Buttons */}
            <div className="w-full max-w-[560px] grid grid-cols-3 gap-2.5">
              <button
                type="button"
                disabled={
                  currentGame.powerUps.undo <= 0 || currentGame.history.length === 0
                }
                onClick={() => {
                  if (performUndo()) showToast('Move undone');
                }}
                className="flex items-center justify-center gap-2 py-3 px-4 rounded-[10px] bg-surface-lowest border-2 border-outline-variant text-sm font-bold text-on-surface hover:bg-surface-container hover:border-on-surface/40 disabled:opacity-45 cursor-pointer disabled:cursor-not-allowed transition-all shadow-sm"
              >
                <Undo2 className="w-4 h-4 text-primary" aria-hidden="true" />
                <span>Undo</span>
                <span className="font-metric text-xs tabular-nums text-on-surface-variant">
                  {currentGame.powerUps.undo}
                </span>
              </button>

              <button
                type="button"
                disabled={
                  currentGame.powerUps.swap <= 0 || currentGame.tiles.length < 2
                }
                onClick={() => {
                  setSwapFirstId(null);
                  setPowerMode((m) => (m === 'swap' ? 'none' : 'swap'));
                }}
                className={`flex items-center justify-center gap-2 py-3 px-4 rounded-[10px] border-2 text-sm font-bold disabled:opacity-45 cursor-pointer disabled:cursor-not-allowed transition-all shadow-sm ${powerMode === 'swap'
                  ? 'bg-primary text-on-primary border-primary'
                  : 'bg-surface-lowest text-on-surface border-outline-variant hover:bg-surface-container hover:border-on-surface/40'
                  }`}
              >
                <ArrowLeftRight className="w-4 h-4" aria-hidden="true" />
                <span>Swap</span>
                <span className="font-metric text-xs tabular-nums opacity-75">
                  {currentGame.powerUps.swap}
                </span>
              </button>

              <button
                type="button"
                disabled={
                  currentGame.powerUps.clear <= 0 || currentGame.tiles.length <= 1
                }
                onClick={() => {
                  setSwapFirstId(null);
                  setPowerMode((m) => (m === 'clear' ? 'none' : 'clear'));
                }}
                className={`flex items-center justify-center gap-2 py-3 px-4 rounded-[10px] border-2 text-sm font-bold disabled:opacity-45 cursor-pointer disabled:cursor-not-allowed transition-all shadow-sm ${powerMode === 'clear'
                  ? 'bg-primary text-on-primary border-primary'
                  : 'bg-surface-lowest text-on-surface border-outline-variant hover:bg-surface-container hover:border-on-surface/40'
                  }`}
              >
                <Delete className="w-4 h-4" aria-hidden="true" />
                <span>Clear</span>
                <span className="font-metric text-xs tabular-nums opacity-75">
                  {currentGame.powerUps.clear}
                </span>
              </button>
            </div>

          </section>

          {/* RIGHT RAIL — Live Leaderboard (always visible on PC, toggleable on mobile) + How to Play + Links */}
          <aside className="lg:col-span-3 flex flex-col gap-3.5 w-full max-w-[560px] mx-auto lg:max-w-none">
            {/* Live + Local Leaderboard Card */}
            <section
              aria-label="Leaderboard"
              className={`${
                showMobileBoard ? 'flex' : 'hidden lg:flex'
              } rounded-[14px] bg-surface-lowest border-2 border-outline-variant p-4 shadow-sm flex-col gap-3`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Trophy className="w-4 h-4 text-primary" aria-hidden="true" />
                  <h2 className="font-headline text-sm font-extrabold text-on-surface">
                    Leaderboard
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => void loadLeaderboard()}
                  disabled={lbLoading}
                  aria-label="Refresh leaderboard"
                  className="inline-flex items-center justify-center w-7 h-7 rounded-[6px] border border-outline-variant text-on-surface-variant hover:text-on-surface cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw
                    className={`w-3.5 h-3.5 ${lbLoading ? 'animate-spin' : ''}`}
                    aria-hidden="true"
                  />
                </button>
              </div>

              {/* Local Display Name Input */}
              <form onSubmit={saveLocalName} className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={draftName}
                  maxLength={24}
                  onChange={(e) => setDraftName(e.target.value)}
                  placeholder="Your name"
                  aria-label="Your display name"
                  className="flex-1 min-w-0 px-2.5 py-1.5 text-xs font-medium rounded-[7px] bg-surface border border-outline-variant text-on-surface focus:outline-none focus:border-primary"
                />
                <button
                  type="submit"
                  className="px-2.5 py-1.5 rounded-[7px] bg-primary text-on-primary text-xs font-bold cursor-pointer shrink-0 hover:opacity-95"
                >
                  Save
                </button>
              </form>

              {lbError && cloudPlayers.length === 0 && (
                <p className="text-[11px] text-on-surface-variant">
                  Showing your local score (live rankings offline).
                </p>
              )}

              <div className="divide-y divide-outline-variant border border-outline-variant rounded-[8px] overflow-hidden max-h-[248px] overflow-y-auto">
                {leaderboardRows.map((row, idx) => (
                  <div
                    key={row.id}
                    className={`flex items-center justify-between gap-2 px-3 py-2 text-xs ${row.isLocalPlayer
                      ? 'bg-primary/10 font-bold'
                      : 'bg-surface-lowest hover:bg-surface-low'
                      }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`font-metric tabular-nums w-6 shrink-0 ${idx < 3 || row.isLocalPlayer
                          ? 'text-primary font-extrabold'
                          : 'text-on-surface-variant'
                          }`}
                      >
                        #{idx + 1}
                      </span>
                      <span className="truncate text-on-surface">
                        {row.name}
                        {row.isLocalPlayer ? ' (You)' : ''}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {row.maxTile > 0 && (
                        <span
                          className={`inline-flex items-center px-1.5 py-0.5 rounded-[4px] font-metric text-[10px] font-bold tabular-nums ${getTileBadgeClasses(
                            row.maxTile
                          )}`}
                        >
                          {row.maxTile}
                        </span>
                      )}
                      <span className="font-metric font-bold tabular-nums text-on-surface min-w-[44px] text-right">
                        {row.score.toLocaleString()}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* Collapsible How to Play Dropdown */}
            <div className="rounded-[14px] bg-surface-lowest border border-outline-variant overflow-hidden shadow-sm">
              <button
                type="button"
                onClick={() => setShowHowToPlay((v) => !v)}
                aria-expanded={showHowToPlay}
                className="w-full flex items-center justify-between gap-2 px-4 py-3 text-left text-xs font-extrabold text-on-surface hover:bg-surface-container/60 transition-colors cursor-pointer"
              >
                <span className="inline-flex items-center gap-2">
                  <HelpCircle className="w-4 h-4 text-primary" aria-hidden="true" />
                  How to Play
                </span>
                <ChevronDown
                  className={`w-4 h-4 text-on-surface-variant transition-transform duration-150 ${showHowToPlay ? 'rotate-180' : ''
                    }`}
                  aria-hidden="true"
                />
              </button>

              <AnimatePresence initial={false}>
                {showHowToPlay && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.18, ease: [0.2, 0, 0, 1] }}
                    className="overflow-hidden border-t border-outline-variant"
                  >
                    <div className="px-4 py-3 flex flex-col gap-2 text-xs text-on-surface-variant leading-relaxed bg-surface-low">
                      <p>
                        <strong className="text-on-surface">1. Slide &amp; Merge:</strong>{' '}
                        Arrow Keys, WASD, or Swipe. Matching numbers fuse into double their value.
                      </p>
                      <p>
                        <strong className="text-on-surface">2. Power-Ups:</strong>{' '}
                        Use <span className="font-semibold text-on-surface">Undo</span>,{' '}
                        <span className="font-semibold text-on-surface">Swap</span> any 2 tiles, or{' '}
                        <span className="font-semibold text-on-surface">Clear</span> a lowest tile.
                      </p>
                      <p>
                        <strong className="text-on-surface">3. Shortcuts:</strong>{' '}
                        <kbd className="px-1 py-0.5 rounded bg-surface-container border border-outline-variant font-mono text-[10px]">R</kbd> restart ·{' '}
                        <kbd className="px-1 py-0.5 rounded bg-surface-container border border-outline-variant font-mono text-[10px]">Ctrl/Cmd+Z</kbd> undo.
                      </p>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Simple Poki Footer (By Owner LinkedIn + Privacy Policy) */}
            <footer className="flex items-center justify-between gap-2 px-1 pt-1 text-[11px] text-on-surface-variant">
              <span>
                By{' '}
                <a
                  href="https://www.linkedin.com/in/mohd-altamish/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-bold text-on-surface hover:text-primary transition-colors underline decoration-outline-variant underline-offset-2"
                >
                  Mohd Altamish
                </a>
              </span>
              <a
                href="/privacy"
                className="font-semibold text-on-surface-variant hover:text-primary transition-colors underline decoration-outline-variant underline-offset-2"
              >
                Privacy Policy
              </a>
            </footer>
          </aside>
        </div>
      </div>
    </main>
  );
}
