'use client';

import React from 'react';
import { useRouter } from 'next/navigation';
import { motion } from 'motion/react';
import { ArrowRight, Check, Timer } from 'lucide-react';
import { useGame } from './GameProvider';
import { GRID_MODES_ORDER, GameModeId, MODE_CONFIGS } from '@/lib/types';

export function HomeView() {
  const router = useRouter();
  const {
    hydrated,
    games,
    bestScores,
    dailyInfo,
    dailyProgress,
    setActiveMode,
    startNewGame,
  } = useGame();

  const handleOpenMode = (mode: GameModeId) => {
    setActiveMode(mode);
    router.push(`/play?mode=${mode}`);
  };

  const handlePlayDaily = () => {
    const existingDaily = games.daily;
    if (
      !existingDaily ||
      existingDaily.dailyDateKey !== dailyInfo.dateKey
    ) {
      startNewGame('daily');
    } else {
      setActiveMode('daily');
    }
    router.push('/play?mode=daily');
  };

  const dailyHasProgress =
    hydrated &&
    games.daily &&
    games.daily.dailyDateKey === dailyInfo.dateKey &&
    games.daily.moves > 0 &&
    games.daily.status === 'playing';

  return (
    <main className="flex-1 max-w-[1120px] w-full mx-auto px-4 md:px-8 py-6 md:py-8 flex flex-col gap-6 md:gap-8">
      {/* Page Intro */}
      <motion.section
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2, ease: [0.2, 0, 0, 1] }}
        className="flex flex-col gap-1.5"
      >
        <h1 className="font-display text-[28px] leading-[34px] md:text-[40px] md:leading-[44px] font-extrabold tracking-[-0.75px] text-on-surface text-balance">
          Choose a Mode
        </h1>
        <p className="font-body text-sm md:text-base text-on-surface-variant max-w-[60ch]">
          Select a board size, race the clock, or tackle today&apos;s shared Daily Challenge seed.
        </p>
      </motion.section>

      {/* Featured Daily Challenge Banner Card */}
      <motion.article
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.22, delay: 0.04, ease: [0.2, 0, 0, 1] }}
        className="bg-surface-lowest border-2 border-on-surface rounded-[8px] p-5 md:p-6 grid grid-cols-1 md:grid-cols-12 gap-5 md:gap-6 items-center"
      >
        <div className="md:col-span-8 flex flex-col gap-2">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs md:text-sm">
            <span className="font-metric font-bold tabular-nums text-tertiary">
              Daily #{dailyInfo.dailyNumber}
            </span>
            <span aria-hidden="true" className="text-outline">
              ·
            </span>
            {dailyProgress.todayCompleted ? (
              <span className="inline-flex items-center gap-1 font-label font-semibold text-tertiary">
                <Check className="w-3.5 h-3.5" aria-hidden="true" />
                Completed today
              </span>
            ) : (
              <span className="font-metric font-semibold tabular-nums text-on-surface-variant">
                {dailyProgress.streak > 0
                  ? `${dailyProgress.streak}-day streak active`
                  : 'Start your streak today'}
              </span>
            )}
            {dailyHasProgress && (
              <>
                <span aria-hidden="true" className="text-outline">
                  ·
                </span>
                <span className="font-metric text-primary tabular-nums">
                  {games.daily?.moves} moves played
                </span>
              </>
            )}
          </div>

          <h2 className="font-headline text-[20px] md:text-[28px] leading-[26px] md:leading-[34px] font-bold tracking-[-0.5px] text-on-surface">
            Daily Challenge
          </h2>
          <p className="font-body text-sm text-on-surface-variant max-w-[62ch]">
            Every player gets the exact same 4×4 tile sequence today. Reach 2048 in under 180 moves to extend your streak.
          </p>
        </div>

        <footer className="md:col-span-4 flex flex-row md:flex-col items-center md:items-end justify-between md:justify-center gap-2.5">
          <span className="font-metric text-xs font-semibold tabular-nums text-on-surface-variant md:order-2 whitespace-nowrap">
            Resets in {hydrated ? dailyInfo.formattedCountdown : '--:--:--'}
          </span>
          <button
            type="button"
            onClick={handlePlayDaily}
            className="inline-flex items-center justify-center gap-2 px-5 md:px-6 py-2.5 min-h-[44px] md:min-h-[48px] bg-primary text-on-primary border-2 border-primary rounded-[8px] font-label text-sm font-semibold hover:bg-primary-container hover:text-on-primary-container transition-colors duration-120 whitespace-nowrap shrink-0 cursor-pointer md:order-1"
          >
            <span>
              {dailyHasProgress
                ? 'Resume Daily'
                : dailyProgress.todayCompleted
                ? 'Replay Daily'
                : 'Play Daily Challenge'}
            </span>
          </button>
        </footer>
      </motion.article>

      {/* Grid Sizes & Rules 2x2 Grid */}
      <section aria-label="Grid sizes and game modes" className="flex flex-col gap-3 md:gap-4">
        <h2 className="font-headline text-[16px] md:text-[20px] font-bold tracking-[-0.2px] text-on-surface">
          Grid Sizes &amp; Rules
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 md:gap-4 items-stretch">
          {GRID_MODES_ORDER.map((modeId, index) => {
            const cfg = MODE_CONFIGS[modeId];
            const best = hydrated ? bestScores[modeId] : 0;
            const saved = hydrated ? games[modeId] : undefined;
            const inProgress =
              saved && saved.moves > 0 && saved.status === 'playing';

            return (
              <motion.button
                key={modeId}
                type="button"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  duration: 0.2,
                  delay: 0.06 + index * 0.03,
                  ease: [0.2, 0, 0, 1],
                }}
                onClick={() => handleOpenMode(modeId)}
                className="group text-left h-full bg-surface-lowest border border-outline-variant rounded-[8px] p-4 md:p-6 flex flex-col justify-between gap-4 hover:border-primary transition-colors duration-120 cursor-pointer"
              >
                <div className="flex items-center justify-between gap-3 w-full">
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`inline-flex items-center justify-center w-9 h-9 md:w-10 md:h-10 rounded-[4px] font-metric text-xs md:text-sm font-bold tabular-nums shrink-0 ${cfg.tileAccentClass} ${cfg.tileTextClass}`}
                    >
                      {modeId === 'time_attack' ? (
                        <Timer className="w-[18px] h-[18px] md:w-5 md:h-5" aria-hidden="true" />
                      ) : (
                        cfg.badgeText
                      )}
                    </span>
                    <div className="min-w-0">
                      <h3 className="font-headline text-[16px] md:text-[20px] font-bold tracking-[-0.2px] text-on-surface truncate">
                        {cfg.shortLabel}
                      </h3>
                      {inProgress && (
                        <p className="font-metric text-xs text-primary tabular-nums">
                          In progress · {saved.score.toLocaleString()} pts
                        </p>
                      )}
                    </div>
                  </div>
                  <ArrowRight
                    className="w-5 h-5 text-primary shrink-0 transition-transform duration-150 group-hover:translate-x-1"
                    aria-hidden="true"
                  />
                </div>

                <div className="flex items-end justify-between gap-3 w-full">
                  <p className="font-body text-sm text-on-surface-variant">
                    {cfg.description}
                  </p>
                  <span className="font-metric text-xs md:text-sm font-semibold tabular-nums text-on-surface whitespace-nowrap shrink-0">
                    Best {best.toLocaleString()}
                  </span>
                </div>
              </motion.button>
            );
          })}
        </div>
      </section>
    </main>
  );
}
