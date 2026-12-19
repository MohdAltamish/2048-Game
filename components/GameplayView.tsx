'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeftRight,
  Check,
  Delete,
  RotateCcw,
  Share2,
  Timer,
  Undo2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useGame } from './GameProvider';
import {
  formatTimeMMSS,
  getLowestTileValue,
  getMaxTile,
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

export function GameplayView() {
  const searchParams = useSearchParams();
  const requestedMode = searchParams.get('mode') as GameModeId | null;

  const {
    hydrated,
    activeMode,
    currentGame,
    bestScores,
    dailyInfo,
    soundEnabled,
    setActiveMode,
    startNewGame,
    performMove,
    performUndo,
    performSwap,
    performClear,
    continueAfterWin,
    toggleSound,
    tickTimer,
  } = useGame();

  const [powerMode, setPowerMode] = useState<PowerUpMode>('none');
  const [swapFirstId, setSwapFirstId] = useState<number | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [copiedShare, setCopiedShare] = useState(false);

  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToastMessage(null), 2000);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  // Sync URL ?mode= parameter with GameProvider activeMode
  useEffect(() => {
    if (
      hydrated &&
      requestedMode &&
      ALL_MODES_ORDER.includes(requestedMode) &&
      requestedMode !== activeMode
    ) {
      setActiveMode(requestedMode);
    }
  }, [hydrated, requestedMode, activeMode, setActiveMode]);

  // Clear power-up targeting whenever mode or game restarts
  const gameSessionKey = `${activeMode}-${currentGame.startedAt}`;
  const [prevGameSessionKey, setPrevGameSessionKey] = useState(gameSessionKey);
  if (gameSessionKey !== prevGameSessionKey) {
    setPrevGameSessionKey(gameSessionKey);
    if (powerMode !== 'none') setPowerMode('none');
    if (swapFirstId !== null) setSwapFirstId(null);
  }

  // Time Attack live countdown timer
  useEffect(() => {
    if (
      currentGame.mode !== 'time_attack' ||
      !currentGame.timerStarted ||
      currentGame.status !== 'playing'
    ) {
      return;
    }
    const id = window.setInterval(() => {
      tickTimer();
    }, 1000);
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

  const handleUndo = useCallback(() => {
    setPowerMode('none');
    setSwapFirstId(null);
    const ok = performUndo();
    if (ok) showToast('Move undone');
  }, [performUndo, showToast]);

  // Keyboard controls: Arrow keys, WASD, Z = Undo, R = Restart, Escape = cancel power-up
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

      const key = e.key.toLowerCase();
      if (key === 'escape') {
        if (powerMode !== 'none') {
          setPowerMode('none');
          setSwapFirstId(null);
        }
        return;
      }

      if (key === 'z' && !e.metaKey && !e.ctrlKey) {
        e.preventDefault();
        handleUndo();
        return;
      }

      if (key === 'r' && !e.metaKey && !e.ctrlKey) {
        e.preventDefault();
        handleRestart();
        return;
      }

      let dir: Direction | null = null;
      if (e.key === 'ArrowLeft' || key === 'a') dir = 'left';
      else if (e.key === 'ArrowRight' || key === 'd') dir = 'right';
      else if (e.key === 'ArrowUp' || key === 'w') dir = 'up';
      else if (e.key === 'ArrowDown' || key === 's') dir = 'down';

      if (dir) {
        e.preventDefault();
        if (powerMode !== 'none') {
          setPowerMode('none');
          setSwapFirstId(null);
        }
        performMove(dir);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [performMove, handleUndo, handleRestart, powerMode]);

  // Pointer & touch swipe handlers on board
  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (powerMode !== 'none') return;
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    touchStartRef.current = { x: e.clientX, y: e.clientY };
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (powerMode !== 'none' || !touchStartRef.current) return;
    const dx = e.clientX - touchStartRef.current.x;
    const dy = e.clientY - touchStartRef.current.y;
    touchStartRef.current = null;
    const threshold = 24;
    if (Math.abs(dx) < threshold && Math.abs(dy) < threshold) return;

    const dir: Direction =
      Math.abs(dx) > Math.abs(dy)
        ? dx > 0
          ? 'right'
          : 'left'
        : dy > 0
        ? 'down'
        : 'up';
    performMove(dir);
  };

  const lowestValue = useMemo(
    () => getLowestTileValue(currentGame.tiles),
    [currentGame.tiles]
  );

  const lowestTiles = useMemo(
    () =>
      lowestValue === null
        ? []
        : currentGame.tiles.filter((t) => t.value === lowestValue),
    [currentGame.tiles, lowestValue]
  );

  const handleActivateSwap = () => {
    if (currentGame.powerUps.swap <= 0 || currentGame.tiles.length < 2) return;
    if (powerMode === 'swap') {
      setPowerMode('none');
      setSwapFirstId(null);
    } else {
      setPowerMode('swap');
      setSwapFirstId(null);
    }
  };

  const handleActivateClear = () => {
    if (currentGame.powerUps.clear <= 0 || currentGame.tiles.length <= 1) return;
    if (powerMode === 'clear') {
      setPowerMode('none');
      return;
    }
    // If only one lowest-value tile exists, remove it immediately for crisp UX
    if (lowestTiles.length === 1) {
      const ok = performClear(lowestTiles[0].id);
      if (ok) showToast(`Cleared tile ${lowestTiles[0].value}`);
      return;
    }
    setSwapFirstId(null);
    setPowerMode('clear');
  };

  const handleTileClick = (tileId: number, tileValue: number) => {
    if (powerMode === 'swap') {
      if (swapFirstId === null) {
        setSwapFirstId(tileId);
      } else if (swapFirstId === tileId) {
        setSwapFirstId(null);
      } else {
        const ok = performSwap(swapFirstId, tileId);
        setPowerMode('none');
        setSwapFirstId(null);
        if (ok) showToast('Tiles swapped');
      }
      return;
    }

    if (powerMode === 'clear') {
      if (tileValue === lowestValue) {
        const ok = performClear(tileId);
        setPowerMode('none');
        if (ok) showToast(`Cleared tile ${tileValue}`);
      }
    }
  };

  const modeCfg = MODE_CONFIGS[currentGame.mode];
  const bestForMode = Math.max(bestScores[currentGame.mode], currentGame.score);
  const totalCharges =
    currentGame.powerUps.undo +
    currentGame.powerUps.swap +
    currentGame.powerUps.clear;
  const maxTile = getMaxTile(currentGame.tiles);
  const gridSize = currentGame.gridSize;
  const cellPercent = 100 / gridSize;

  const isLowTime =
    currentGame.mode === 'time_attack' &&
    currentGame.timeRemainingSec !== null &&
    currentGame.timeRemainingSec <= 30;

  const handleShareResult = async () => {
    const label =
      currentGame.mode === 'daily'
        ? `2048 Fusion Daily #${currentGame.dailyNumber ?? dailyInfo.dailyNumber}`
        : `2048 Fusion (${modeCfg.shortLabel})`;
    const text = `${label}\nScore: ${currentGame.score.toLocaleString()} | Max Tile: ${maxTile} | Moves: ${currentGame.moves}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedShare(true);
      showToast('Result copied to clipboard');
      window.setTimeout(() => setCopiedShare(false), 2000);
    } catch {
      showToast('Could not copy result');
    }
  };

  const isOverlayOpen =
    currentGame.status === 'won' ||
    currentGame.status === 'game_over' ||
    currentGame.status === 'time_up';

  const canUndo = currentGame.powerUps.undo > 0 && currentGame.history.length > 0;
  const canSwap = currentGame.powerUps.swap > 0 && currentGame.tiles.length >= 2;
  const canClear = currentGame.powerUps.clear > 0 && currentGame.tiles.length > 1;

  return (
    <main className="flex-1 max-w-[1120px] w-full mx-auto px-4 md:px-8 py-4 md:py-8 grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-8 items-start lg:items-center">
      {/* Mobile Score & Best HUD (matches Stitch mobile layout) */}
      <section aria-label="Score summary" className="grid grid-cols-2 gap-2 lg:hidden">
        <article className="bg-surface-lowest border border-outline-variant rounded-[8px] p-3 flex flex-col gap-0.5">
          <div className="flex items-center justify-between gap-1">
            <h2 className="font-label text-[11px] font-semibold tracking-[0.5px] uppercase text-on-surface-variant">
              Score
            </h2>
            <AnimatePresence mode="popLayout">
              {currentGame.lastScoreDelta > 0 && (
                <motion.span
                  key={currentGame.lastDeltaId}
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.18 }}
                  className="font-metric text-xs font-bold tabular-nums text-tertiary"
                >
                  +{currentGame.lastScoreDelta}
                </motion.span>
              )}
            </AnimatePresence>
          </div>
          <p className="font-metric text-[22px] leading-[26px] font-bold tracking-[-0.5px] tabular-nums text-on-surface">
            {currentGame.score.toLocaleString()}
          </p>
        </article>

        <article className="bg-surface-lowest border border-outline-variant rounded-[8px] p-3 flex flex-col gap-0.5">
          <div className="flex items-center justify-between gap-1">
            <h2 className="font-label text-[11px] font-semibold tracking-[0.5px] uppercase text-on-surface-variant">
              Best
            </h2>
            <span className="font-metric text-[11px] font-semibold tabular-nums text-on-surface-variant">
              {currentGame.mode === 'time_attack' &&
              currentGame.timeRemainingSec !== null
                ? formatTimeMMSS(currentGame.timeRemainingSec)
                : `${currentGame.moves} moves`}
            </span>
          </div>
          <p className="font-metric text-[22px] leading-[26px] font-bold tracking-[-0.5px] tabular-nums text-on-surface">
            {bestForMode.toLocaleString()}
          </p>
        </article>
      </section>

      {/* Left/Center Dominant Focal Point: Animated Board */}
      <section
        aria-label="2048 game board"
        className="lg:col-span-7 flex flex-col items-center gap-3 md:gap-4"
      >
        {/* Desktop Board Header */}
        <div className="hidden lg:flex w-full max-w-[520px] items-center justify-between gap-3">
          <div className="flex items-baseline gap-3 min-w-0">
            <h1 className="font-headline text-[28px] leading-[34px] font-bold tracking-[-0.5px] text-on-surface truncate">
              {modeCfg.label}
            </h1>
            <span className="font-metric text-xs font-semibold tabular-nums text-on-surface-variant whitespace-nowrap">
              {currentGame.moves} moves
              {currentGame.mode === 'daily' &&
                ` / ${MODE_CONFIGS.daily.moveLimit} goal`}
            </span>
            {currentGame.mode === 'time_attack' &&
              currentGame.timeRemainingSec !== null && (
                <span
                  className={`inline-flex items-center gap-1 font-metric text-sm font-bold tabular-nums whitespace-nowrap ${
                    isLowTime ? 'text-error' : 'text-primary'
                  }`}
                >
                  <Timer className="w-4 h-4" aria-hidden="true" />
                  {formatTimeMMSS(currentGame.timeRemainingSec)}
                </span>
              )}
          </div>

          <button
            type="button"
            onClick={handleRestart}
            aria-label="Restart board"
            className="inline-flex items-center justify-center w-10 h-10 bg-surface-lowest text-on-surface border border-outline-variant rounded-[8px] hover:bg-surface-container transition-colors duration-120 cursor-pointer shrink-0"
          >
            <RotateCcw className="w-[18px] h-[18px]" aria-hidden="true" />
          </button>
        </div>

        {/* Active Power-Up Targeting Notice */}
        <AnimatePresence>
          {powerMode !== 'none' && (
            <motion.div
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.14 }}
              className="w-full max-w-[358px] md:max-w-[480px] flex items-center justify-between gap-2 px-3 py-2 bg-surface-lowest border border-primary rounded-[8px] text-xs md:text-sm"
            >
              <span className="font-body text-on-surface font-medium">
                {powerMode === 'swap'
                  ? swapFirstId === null
                    ? 'Tap the first tile to swap'
                    : 'Now tap the second tile to swap'
                  : `Tap any ${lowestValue} tile to remove it`}
              </span>
              <button
                type="button"
                onClick={() => {
                  setPowerMode('none');
                  setSwapFirstId(null);
                }}
                className="inline-flex items-center gap-1 font-label font-semibold text-primary hover:underline cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
                Cancel
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Square Game Board Container — Recessed Tray */}
        <div
          onPointerDown={handlePointerDown}
          onPointerUp={handlePointerUp}
          onPointerCancel={() => {
            touchStartRef.current = null;
          }}
          className="relative w-full max-w-[358px] sm:max-w-[420px] md:max-w-[520px] aspect-square bg-surface-high border-2 border-on-surface rounded-[18px] p-2 sm:p-2.5 shadow-[0_14px_34px_-12px_rgba(0,0,0,0.22),inset_0_1px_0_rgba(255,255,255,0.45)] touch-none select-none"
        >
          <div className="relative w-full h-full">
            {/* Background empty cells grid */}
            <div
              className="grid w-full h-full"
              style={{
                gridTemplateColumns: `repeat(${gridSize}, minmax(0, 1fr))`,
                gridTemplateRows: `repeat(${gridSize}, minmax(0, 1fr))`,
              }}
            >
              {Array.from({ length: gridSize * gridSize }).map((_, i) => (
                <div key={i} className="p-[5px]">
                  <div className="w-full h-full bg-surface-container/90 border border-outline-variant/55 rounded-[10px] shadow-[inset_0_2px_5px_rgba(0,0,0,0.055)]" />
                </div>
              ))}
            </div>

            {/* Foreground animated tiles — pixel-aligned ceramic style */}
            <div className="absolute inset-0">
              {currentGame.tiles.map((tile) => {
                const isSelectedSwap =
                  powerMode === 'swap' && swapFirstId === tile.id;
                const isClearCandidate =
                  powerMode === 'clear' && tile.value === lowestValue;
                const isDimmed =
                  powerMode === 'clear' && tile.value !== lowestValue;
                const isTargetTile = tile.value >= modeCfg.targetTile;
                const isInteractiveTile =
                  powerMode === 'swap' || isClearCandidate;
                const isHighTile = tile.value >= 128;

                return (
                  <div
                    key={tile.id}
                    className="absolute top-0 left-0 will-change-transform"
                    style={{
                      width: `${cellPercent}%`,
                      height: `${cellPercent}%`,
                      transform: `translate3d(${tile.col * 100}%, ${
                        tile.row * 100
                      }%, 0)`,
                      transition:
                        'transform 115ms cubic-bezier(0.2, 0, 0, 1), opacity 120ms ease-out',
                      zIndex: isSelectedSwap ? 20 : tile.isMerged ? 10 : 1,
                      opacity: isDimmed ? 0.35 : 1,
                    }}
                  >
                    <div className="w-full h-full p-[5px]">
                      <button
                        type="button"
                        disabled={!isInteractiveTile}
                        onClick={() => handleTileClick(tile.id, tile.value)}
                        aria-label={`Tile ${tile.value}`}
                        className={`w-full h-full rounded-[10px] flex items-center justify-center font-tile font-extrabold tabular-nums leading-none tracking-[-0.02em] border transition-shadow duration-120 ${
                          isHighTile
                            ? 'border-black/15 dark:border-white/20 shadow-[0_4px_0_rgba(0,0,0,0.16),0_8px_18px_-6px_rgba(0,0,0,0.28),inset_0_1px_0_rgba(255,255,255,0.42)]'
                            : 'border-black/10 dark:border-white/12 shadow-[0_3px_0_rgba(0,0,0,0.09),0_6px_12px_-6px_rgba(0,0,0,0.14),inset_0_1px_0_rgba(255,255,255,0.65)]'
                        } ${getTileColorClasses(
                          tile.value
                        )} ${getTileFontClass(tile.value, gridSize)} ${
                          tile.isNew
                            ? 'animate-tile-pop'
                            : tile.isMerged
                            ? 'animate-tile-merge'
                            : ''
                        } ${
                          isSelectedSwap
                            ? 'ring-2 ring-primary ring-offset-2 ring-offset-surface-high cursor-pointer'
                            : isClearCandidate
                            ? 'ring-2 ring-error ring-offset-1 ring-offset-surface-high cursor-pointer hover:opacity-85'
                            : powerMode === 'swap'
                            ? 'cursor-pointer hover:brightness-95'
                            : 'cursor-default'
                        } ${
                          isTargetTile && !isSelectedSwap
                            ? 'ring-1 ring-primary/40'
                            : ''
                        }`}
                      >
                        {tile.value}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Game State Overlay (Win / Game Over / Time's Up) */}
            <AnimatePresence>
              {isOverlayOpen && (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.18 }}
                  className="absolute inset-0 z-30 bg-surface/90 backdrop-blur-[2px] rounded-[8px] flex items-center justify-center p-5"
                >
                  <motion.div
                    initial={{ scale: 0.94, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    exit={{ scale: 0.96, opacity: 0 }}
                    transition={{ duration: 0.2, ease: [0.2, 0, 0, 1] }}
                    className="w-full max-w-[320px] bg-surface-lowest border-2 border-on-surface rounded-[8px] p-5 flex flex-col gap-4 text-center"
                  >
                    <div className="flex flex-col gap-1">
                      <span className="font-metric text-xs font-bold uppercase tracking-[0.5px] text-tertiary">
                        {currentGame.status === 'won'
                          ? `${modeCfg.targetTile} Reached`
                          : currentGame.status === 'time_up'
                          ? 'Time Expired'
                          : 'No Moves Left'}
                      </span>
                      <h2 className="font-headline text-[24px] font-bold tracking-[-0.4px] text-on-surface">
                        {currentGame.status === 'won'
                          ? 'You Win!'
                          : currentGame.status === 'time_up'
                          ? "Time's Up"
                          : 'Game Over'}
                      </h2>
                    </div>

                    <div className="grid grid-cols-3 gap-2 py-3 border-y border-outline-variant">
                      <div>
                        <p className="text-[11px] font-semibold uppercase text-on-surface-variant">
                          Score
                        </p>
                        <p className="font-metric text-sm font-bold tabular-nums text-on-surface">
                          {currentGame.score.toLocaleString()}
                        </p>
                      </div>
                      <div>
                        <p className="text-[11px] font-semibold uppercase text-on-surface-variant">
                          Max Tile
                        </p>
                        <p className="font-metric text-sm font-bold tabular-nums text-primary">
                          {maxTile}
                        </p>
                      </div>
                      <div>
                        <p className="text-[11px] font-semibold uppercase text-on-surface-variant">
                          Moves
                        </p>
                        <p className="font-metric text-sm font-bold tabular-nums text-on-surface">
                          {currentGame.moves}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-col gap-2">
                      {currentGame.status === 'won' ? (
                        <button
                          type="button"
                          onClick={continueAfterWin}
                          className="w-full min-h-[44px] bg-primary text-on-primary border-2 border-primary rounded-[8px] font-label text-sm font-semibold hover:bg-primary-container hover:text-on-primary-container transition-colors cursor-pointer"
                        >
                          Keep Playing
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={handleRestart}
                          className="w-full min-h-[44px] bg-primary text-on-primary border-2 border-primary rounded-[8px] font-label text-sm font-semibold hover:bg-primary-container hover:text-on-primary-container transition-colors cursor-pointer"
                        >
                          Play Again
                        </button>
                      )}

                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={handleShareResult}
                          className="inline-flex items-center justify-center gap-1.5 min-h-[40px] bg-surface-container text-on-surface border border-outline-variant rounded-[8px] font-label text-xs font-semibold hover:bg-surface-variant transition-colors cursor-pointer"
                        >
                          {copiedShare ? (
                            <>
                              <Check className="w-3.5 h-3.5 text-tertiary" aria-hidden="true" />
                              Copied
                            </>
                          ) : (
                            <>
                              <Share2 className="w-3.5 h-3.5" aria-hidden="true" />
                              Share
                            </>
                          )}
                        </button>
                        <Link
                          href="/stats"
                          className="inline-flex items-center justify-center min-h-[40px] bg-surface-container text-on-surface border border-outline-variant rounded-[8px] font-label text-xs font-semibold hover:bg-surface-variant transition-colors"
                        >
                          View Stats
                        </Link>
                      </div>
                    </div>
                  </motion.div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>

        {/* Mobile instruction & transient feedback */}
        <p className="lg:hidden font-body text-sm text-on-surface-variant text-center min-h-[20px]">
          {toastMessage ?? 'Swipe any direction to merge matching tiles.'}
        </p>

        {/* Desktop transient feedback */}
        <div className="hidden lg:flex items-center justify-center min-h-[22px]">
          <AnimatePresence>
            {toastMessage && (
              <motion.span
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                className="font-label text-xs font-semibold text-tertiary"
              >
                {toastMessage}
              </motion.span>
            )}
          </AnimatePresence>
        </div>
      </section>

      {/* Right Side HUD (Desktop) & Bottom Power-Up Dock (Mobile) */}
      <aside
        aria-label="Game controls and scores"
        className="lg:col-span-5 flex flex-col gap-4 lg:gap-6"
      >
        {/* Desktop Score & Best Cards */}
        <div className="hidden lg:grid grid-cols-2 gap-4">
          <article className="bg-surface-lowest border-2 border-outline-variant rounded-[14px] p-4 shadow-sm flex flex-col gap-1">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-label text-[11px] font-bold uppercase tracking-[0.08em] text-on-surface-variant">
                Score
              </h2>
              <AnimatePresence mode="popLayout">
                {currentGame.lastScoreDelta > 0 && (
                  <motion.span
                    key={currentGame.lastDeltaId}
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.18 }}
                    className="font-metric text-sm font-bold tabular-nums text-tertiary"
                  >
                    +{currentGame.lastScoreDelta}
                  </motion.span>
                )}
              </AnimatePresence>
            </div>
            <p className="font-metric text-[28px] leading-[32px] font-extrabold tracking-[-0.6px] tabular-nums text-on-surface">
              {currentGame.score.toLocaleString()}
            </p>
          </article>

          <article className="bg-surface-lowest border-2 border-primary/40 rounded-[14px] p-4 shadow-sm flex flex-col gap-1">
            <h2 className="font-label text-[11px] font-bold uppercase tracking-[0.08em] text-primary">
              Best
            </h2>
            <p className="font-metric text-[28px] leading-[32px] font-extrabold tracking-[-0.6px] tabular-nums text-primary">
              {bestForMode.toLocaleString()}
            </p>
          </article>
        </div>

        {/* Power-Ups Panel (Desktop full panel, Mobile compact 3-button dock) */}
        <section
          aria-label="Power-ups"
          className="lg:bg-surface-lowest lg:border-2 lg:border-outline-variant lg:rounded-[14px] lg:p-5 lg:shadow-sm flex flex-col gap-4"
        >
          <div className="hidden lg:flex items-center justify-between gap-2">
            <h2 className="font-title text-base font-semibold text-on-surface">
              Power-Ups
            </h2>
            <span className="font-metric text-xs font-semibold tabular-nums text-on-surface-variant">
              {totalCharges} {totalCharges === 1 ? 'charge' : 'charges'} left
            </span>
          </div>

          <div className="grid grid-cols-3 lg:grid-cols-1 gap-2">
            {/* Undo */}
            <button
              type="button"
              disabled={!canUndo}
              onClick={handleUndo}
              className={`w-full inline-flex items-center justify-center lg:justify-between gap-1.5 lg:gap-2 px-2.5 lg:px-4 py-2.5 min-h-[44px] rounded-[8px] border font-label text-xs sm:text-sm font-semibold transition-colors duration-120 whitespace-nowrap ${
                canUndo
                  ? 'bg-secondary text-on-secondary border-secondary hover:opacity-90 cursor-pointer'
                  : 'bg-surface-container text-on-surface-variant/60 border-outline-variant cursor-not-allowed'
              }`}
            >
              <span className="inline-flex items-center gap-1.5 lg:gap-2">
                <Undo2 className="w-[17px] h-[17px] shrink-0" aria-hidden="true" />
                <span className="lg:hidden">Undo</span>
                <span className="hidden lg:inline">Undo Last Move</span>
              </span>
              <span className="inline-flex items-center justify-center min-w-[22px] h-[22px] px-1 bg-surface-lowest text-on-surface rounded-full font-metric text-xs font-bold tabular-nums">
                {currentGame.powerUps.undo}
              </span>
            </button>

            {/* Swap */}
            <button
              type="button"
              disabled={!canSwap}
              onClick={handleActivateSwap}
              className={`w-full inline-flex items-center justify-center lg:justify-between gap-1.5 lg:gap-2 px-2.5 lg:px-4 py-2.5 min-h-[44px] rounded-[8px] border font-label text-xs sm:text-sm font-semibold transition-colors duration-120 whitespace-nowrap ${
                powerMode === 'swap'
                  ? 'bg-primary text-on-primary border-primary cursor-pointer'
                  : canSwap
                  ? 'bg-surface-lowest text-on-surface border-outline-variant hover:bg-surface-container cursor-pointer'
                  : 'bg-surface-container text-on-surface-variant/60 border-outline-variant cursor-not-allowed'
              }`}
            >
              <span className="inline-flex items-center gap-1.5 lg:gap-2">
                <ArrowLeftRight className="w-[17px] h-[17px] shrink-0" aria-hidden="true" />
                <span className="lg:hidden">Swap</span>
                <span className="hidden lg:inline">Swap Two Tiles</span>
              </span>
              <span
                className={`inline-flex items-center justify-center min-w-[22px] h-[22px] px-1 rounded-full font-metric text-xs font-bold tabular-nums ${
                  powerMode === 'swap'
                    ? 'bg-surface-lowest text-on-surface'
                    : canSwap
                    ? 'bg-primary text-on-primary'
                    : 'bg-surface-variant text-on-surface-variant'
                }`}
              >
                {currentGame.powerUps.swap}
              </span>
            </button>

            {/* Clear Low Tile */}
            <button
              type="button"
              disabled={!canClear}
              onClick={handleActivateClear}
              className={`w-full inline-flex items-center justify-center lg:justify-between gap-1.5 lg:gap-2 px-2.5 lg:px-4 py-2.5 min-h-[44px] rounded-[8px] border font-label text-xs sm:text-sm font-semibold transition-colors duration-120 whitespace-nowrap ${
                powerMode === 'clear'
                  ? 'bg-error text-on-error border-error cursor-pointer'
                  : canClear
                  ? 'bg-surface-lowest text-on-surface border-outline-variant hover:bg-surface-container cursor-pointer'
                  : 'bg-surface-container text-on-surface-variant/60 border-outline-variant cursor-not-allowed'
              }`}
            >
              <span className="inline-flex items-center gap-1.5 lg:gap-2">
                <Delete className="w-[17px] h-[17px] shrink-0" aria-hidden="true" />
                <span className="lg:hidden">Clear</span>
                <span className="hidden lg:inline">Clear Low Tile</span>
              </span>
              <span
                className={`inline-flex items-center justify-center min-w-[22px] h-[22px] px-1 rounded-full font-metric text-xs font-bold tabular-nums ${
                  powerMode === 'clear'
                    ? 'bg-surface-lowest text-on-surface'
                    : canClear
                    ? 'bg-primary text-on-primary'
                    : 'bg-surface-variant text-on-surface-variant'
                }`}
              >
                {currentGame.powerUps.clear}
              </span>
            </button>
          </div>
        </section>

        {/* Keyboard Hints + Sound Toggle (Desktop) */}
        <div className="hidden lg:flex bg-surface-low border border-outline-variant rounded-[8px] px-4 py-3 items-center justify-between gap-3">
          <p className="font-body text-sm text-on-surface-variant">
            Use Arrow Keys or WASD to slide tiles
          </p>
          <div className="flex items-center gap-3 shrink-0">
            <span className="font-metric text-xs font-semibold text-on-surface whitespace-nowrap">
              Z = Undo
            </span>
            <button
              type="button"
              onClick={toggleSound}
              aria-label={soundEnabled ? 'Mute sound effects' : 'Enable sound effects'}
              className="inline-flex items-center justify-center w-8 h-8 rounded-[6px] border border-outline-variant bg-surface-lowest text-on-surface-variant hover:text-on-surface transition-colors cursor-pointer"
            >
              {soundEnabled ? (
                <Volume2 className="w-4 h-4" aria-hidden="true" />
              ) : (
                <VolumeX className="w-4 h-4" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>
      </aside>
    </main>
  );
}
