'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import {
  clearTileById,
  createInitialGameState,
  getDailyChallengeInfo,
  getMaxTile,
  getYesterdayDateKey,
  slideBoard,
  swapTwoTiles,
  undoLastMove,
} from '@/lib/game-engine';
import { auth, logOutUser, signInWithGoogle } from '@/lib/firebase';
import {
  deleteAllCloudRuns,
  ensureUserAndPlayerDocs,
  loadCloudRuns,
  saveRunToCloud,
  syncPlayerProfile,
  updateUserPreferences,
} from '@/lib/cloud-sync';
import {
  playGameOverSound,
  playMergeSound,
  playPowerUpSound,
  playSlideSound,
  playWinSound,
} from '@/lib/sound';
import {
  ALL_MODES_ORDER,
  DailyProgress,
  Direction,
  GameModeId,
  GameState,
  MODE_CONFIGS,
  RunRecord,
} from '@/lib/types';

const STORAGE_KEY = '2048-studio-state-v1';

interface PersistedData {
  activeMode: GameModeId;
  games: Partial<Record<GameModeId, GameState>>;
  bestScores: Record<GameModeId, number>;
  bestTiles: Record<GameModeId, number>;
  bestMoves: Record<GameModeId, number>;
  runs: RunRecord[];
  dailyProgress: DailyProgress;
  playerName: string;
  soundEnabled: boolean;
  theme: 'light' | 'dark';
}

const DEFAULT_BEST_SCORES: Record<GameModeId, number> = {
  classic: 0,
  sprint: 0,
  marathon: 0,
  time_attack: 0,
  daily: 0,
};

const DEFAULT_DAILY: DailyProgress = {
  lastCompletedDate: null,
  streak: 0,
  todayCompleted: false,
  todayBestScore: 0,
  todayBestMoves: null,
  todayWon: false,
};

function createEmptyPersistedData(): PersistedData {
  return {
    activeMode: 'classic',
    games: {},
    bestScores: { ...DEFAULT_BEST_SCORES },
    bestTiles: { ...DEFAULT_BEST_SCORES },
    bestMoves: { ...DEFAULT_BEST_SCORES },
    runs: [],
    dailyProgress: { ...DEFAULT_DAILY },
    playerName: 'Alex',
    soundEnabled: true,
    theme: 'light',
  };
}

export type SyncStatus = 'idle' | 'syncing' | 'synced' | 'error';

interface GameContextValue {
  hydrated: boolean;
  authReady: boolean;
  user: User | null;
  authBusy: boolean;
  authError: string | null;
  syncStatus: SyncStatus;
  leaderboardVersion: number;
  activeMode: GameModeId;
  currentGame: GameState;
  games: Partial<Record<GameModeId, GameState>>;
  bestScores: Record<GameModeId, number>;
  bestTiles: Record<GameModeId, number>;
  bestMoves: Record<GameModeId, number>;
  runs: RunRecord[];
  dailyProgress: DailyProgress;
  dailyInfo: ReturnType<typeof getDailyChallengeInfo>;
  playerName: string;
  soundEnabled: boolean;
  theme: 'light' | 'dark';
  signIn: () => Promise<void>;
  signOutAccount: () => Promise<void>;
  clearAuthError: () => void;
  setActiveMode: (mode: GameModeId) => void;
  startNewGame: (mode?: GameModeId) => void;
  performMove: (direction: Direction) => boolean;
  performUndo: () => boolean;
  performSwap: (tileIdA: number, tileIdB: number) => boolean;
  performClear: (tileId: number) => boolean;
  continueAfterWin: () => void;
  setPlayerName: (name: string) => void;
  toggleSound: () => void;
  toggleTheme: () => void;
  resetAllStats: () => void;
  tickTimer: () => void;
}

const GameContext = createContext<GameContextValue | null>(null);

export function GameProvider({ children }: { children: React.ReactNode }) {
  const [hydrated, setHydrated] = useState(false);
  const [data, setData] = useState<PersistedData>(createEmptyPersistedData);
  const [dailyInfo, setDailyInfo] = useState(() => getDailyChallengeInfo());

  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('idle');
  const [leaderboardVersion, setLeaderboardVersion] = useState(0);

  const soundEnabledRef = useRef(true);
  const dataRef = useRef<PersistedData>(data);
  const userRef = useRef<User | null>(null);
  const syncedUidRef = useRef<string | null>(null);
  const pendingCloudSyncRef = useRef<{
    run?: RunRecord;
    snapshot?: PersistedData;
  } | null>(null);

  useEffect(() => {
    soundEnabledRef.current = data.soundEnabled;
    dataRef.current = data;
  }, [data]);

  useEffect(() => {
    userRef.current = user;
  }, [user]);

  // Load persisted state from localStorage once on mount
  useEffect(() => {
    const today = getDailyChallengeInfo();
    let cancelled = false;

    queueMicrotask(() => {
      if (cancelled) return;
      try {
        const raw = window.localStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as Partial<PersistedData>;
          const nextDaily: DailyProgress = {
            ...DEFAULT_DAILY,
            ...(parsed.dailyProgress ?? {}),
          };
          if (nextDaily.lastCompletedDate !== today.dateKey) {
            nextDaily.todayCompleted = false;
            nextDaily.todayBestScore = 0;
            nextDaily.todayBestMoves = null;
            nextDaily.todayWon = false;
            const yesterday = getYesterdayDateKey(today.dateKey);
            if (nextDaily.lastCompletedDate !== yesterday) {
              nextDaily.streak = 0;
            }
          }

          const loadedGames: Partial<Record<GameModeId, GameState>> = {
            ...(parsed.games ?? {}),
          };
          if (
            loadedGames.daily &&
            loadedGames.daily.dailyDateKey &&
            loadedGames.daily.dailyDateKey !== today.dateKey
          ) {
            loadedGames.daily = createInitialGameState('daily');
          }

          const activeMode: GameModeId =
            parsed.activeMode && ALL_MODES_ORDER.includes(parsed.activeMode)
              ? parsed.activeMode
              : 'classic';
          if (!loadedGames[activeMode]) {
            loadedGames[activeMode] = createInitialGameState(activeMode);
          }

          const theme = parsed.theme === 'dark' ? 'dark' : 'light';
          document.documentElement.classList.toggle('dark', theme === 'dark');

          setData({
            activeMode,
            games: loadedGames,
            bestScores: { ...DEFAULT_BEST_SCORES, ...(parsed.bestScores ?? {}) },
            bestTiles: { ...DEFAULT_BEST_SCORES, ...(parsed.bestTiles ?? {}) },
            bestMoves: { ...DEFAULT_BEST_SCORES, ...(parsed.bestMoves ?? {}) },
            runs: Array.isArray(parsed.runs) ? parsed.runs.slice(0, 100) : [],
            dailyProgress: nextDaily,
            playerName:
              typeof parsed.playerName === 'string' && parsed.playerName.trim()
                ? parsed.playerName.trim().slice(0, 40)
                : 'Alex',
            soundEnabled:
              typeof parsed.soundEnabled === 'boolean' ? parsed.soundEnabled : true,
            theme,
          });
        } else {
          document.documentElement.classList.remove('dark');
          setData((prev) => ({
            ...prev,
            games: {
              ...prev.games,
              classic: createInitialGameState('classic'),
            },
          }));
        }
      } catch {
        document.documentElement.classList.remove('dark');
        setData((prev) => ({
          ...prev,
          games: {
            ...prev.games,
            classic: createInitialGameState('classic'),
          },
        }));
      } finally {
        setHydrated(true);
      }
    });

    return () => {
      cancelled = true;
    };
  }, []);

  // Persist changes to localStorage after hydration
  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch {
      // Ignore storage quota errors
    }
  }, [data, hydrated]);

  // Keep daily countdown live every second
  useEffect(() => {
    const id = window.setInterval(() => {
      setDailyInfo(getDailyChallengeInfo());
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  // Subscribe to Firebase Auth state changes
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
      if (!firebaseUser) {
        syncedUidRef.current = null;
        setSyncStatus('idle');
      }
    });
    return unsubscribe;
  }, []);

  // Once both hydrated and signed in, synchronize local stats & cloud profile/runs
  useEffect(() => {
    if (!hydrated || !authReady || !user) return;
    if (syncedUidRef.current === user.uid) return;
    syncedUidRef.current = user.uid;

    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) return;
      setSyncStatus('syncing');
    });

    (async () => {
      try {
        const local = dataRef.current;
        const displayName =
          user.displayName?.trim() || local.playerName || 'Player';
        const photoURL = user.photoURL || '';
        const localWins = local.runs.filter((r) => r.won).length;

        const { profile } = await ensureUserAndPlayerDocs(user, {
          soundEnabled: local.soundEnabled,
          theme: local.theme,
          lastDailyDate: local.dailyProgress.lastCompletedDate,
          stats: {
            displayName,
            photoURL,
            bestScores: local.bestScores,
            bestTiles: local.bestTiles,
            totalGames: local.runs.length,
            totalWins: localWins,
            dailyStreak: local.dailyProgress.streak,
          },
        });

        const cloudRuns = await loadCloudRuns(user.uid);
        if (cancelled) return;

        // Merge local and cloud runs uniquely by ID
        const runMap = new Map<string, RunRecord>();
        for (const r of cloudRuns) runMap.set(r.id, r);

        const localOnlyRuns: RunRecord[] = [];
        for (const r of local.runs) {
          if (!runMap.has(r.id)) {
            runMap.set(r.id, r);
            localOnlyRuns.push(r);
          }
        }

        // Upload up to 10 recent local guest runs to cloud once on sign-in
        if (localOnlyRuns.length > 0) {
          await Promise.all(
            localOnlyRuns.slice(0, 10).map((r) => saveRunToCloud(user.uid, r))
          );
        }

        const mergedRuns = Array.from(runMap.values())
          .sort(
            (a, b) =>
              new Date(b.completedAt).getTime() -
              new Date(a.completedAt).getTime()
          )
          .slice(0, 100);

        const mergedBestScores: Record<GameModeId, number> = {
          classic: Math.max(local.bestScores.classic, profile.bestClassic),
          sprint: Math.max(local.bestScores.sprint, profile.bestSprint),
          marathon: Math.max(local.bestScores.marathon, profile.bestMarathon),
          time_attack: Math.max(
            local.bestScores.time_attack,
            profile.bestTimeAttack
          ),
          daily: Math.max(local.bestScores.daily, profile.bestDaily),
        };
        const mergedBestTiles: Record<GameModeId, number> = {
          classic: Math.max(local.bestTiles.classic, profile.bestClassicTile),
          sprint: Math.max(local.bestTiles.sprint, profile.bestSprintTile),
          marathon: Math.max(
            local.bestTiles.marathon,
            profile.bestMarathonTile
          ),
          time_attack: Math.max(
            local.bestTiles.time_attack,
            profile.bestTimeAttackTile
          ),
          daily: Math.max(local.bestTiles.daily, profile.bestDailyTile),
        };

        const mergedTotalGames = Math.max(mergedRuns.length, profile.totalGames);
        const mergedTotalWins = Math.max(
          mergedRuns.filter((r) => r.won).length,
          profile.totalWins
        );
        const mergedStreak = Math.max(
          local.dailyProgress.streak,
          profile.dailyStreak
        );
        const mergedName = profile.displayName || displayName;

        // Push merged aggregate snapshot back to public player card if needed
        const needsProfileSync =
          mergedBestScores.classic > profile.bestClassic ||
          mergedBestScores.sprint > profile.bestSprint ||
          mergedBestScores.marathon > profile.bestMarathon ||
          mergedBestScores.time_attack > profile.bestTimeAttack ||
          mergedBestScores.daily > profile.bestDaily ||
          mergedBestTiles.classic > profile.bestClassicTile ||
          mergedBestTiles.sprint > profile.bestSprintTile ||
          mergedBestTiles.marathon > profile.bestMarathonTile ||
          mergedBestTiles.time_attack > profile.bestTimeAttackTile ||
          mergedBestTiles.daily > profile.bestDailyTile ||
          mergedTotalGames > profile.totalGames ||
          mergedTotalWins > profile.totalWins ||
          mergedStreak > profile.dailyStreak ||
          (photoURL && photoURL !== profile.photoURL);

        if (needsProfileSync) {
          await syncPlayerProfile(user.uid, {
            displayName: mergedName,
            photoURL,
            bestScores: mergedBestScores,
            bestTiles: mergedBestTiles,
            totalGames: mergedTotalGames,
            totalWins: mergedTotalWins,
            dailyStreak: mergedStreak,
          });
        }

        if (cancelled) return;
        setData((prev) => ({
          ...prev,
          playerName: mergedName,
          bestScores: mergedBestScores,
          bestTiles: mergedBestTiles,
          runs: mergedRuns,
          dailyProgress: {
            ...prev.dailyProgress,
            streak: mergedStreak,
          },
        }));
        setSyncStatus('synced');
        setLeaderboardVersion((v) => v + 1);
      } catch (err) {
        console.error('Cloud sync failed:', err);
        if (!cancelled) setSyncStatus('error');
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [hydrated, authReady, user]);

  // Flush any completed run recorded outside React render directly to Firestore
  const flushPendingCloudSync = useCallback(async () => {
    const pending = pendingCloudSyncRef.current;
    pendingCloudSyncRef.current = null;
    const activeUser = userRef.current;
    if (!pending || !activeUser) return;

    setSyncStatus('syncing');
    try {
      if (pending.run) {
        await saveRunToCloud(activeUser.uid, pending.run);
      }
      if (pending.snapshot) {
        const snap = pending.snapshot;
        await syncPlayerProfile(activeUser.uid, {
          displayName: snap.playerName || activeUser.displayName || 'Player',
          photoURL: activeUser.photoURL || '',
          bestScores: snap.bestScores,
          bestTiles: snap.bestTiles,
          totalGames: snap.runs.length,
          totalWins: snap.runs.filter((r) => r.won).length,
          dailyStreak: snap.dailyProgress.streak,
        });
      }
      setSyncStatus('synced');
      setLeaderboardVersion((v) => v + 1);
    } catch (err) {
      console.error('Failed to sync run to Firestore:', err);
      setSyncStatus('error');
    }
  }, []);

  const signIn = useCallback(async () => {
    setAuthError(null);
    setAuthBusy(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      console.error('Google sign-in failed:', err);
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code ?? '')
          : '';
      if (
        code === 'auth/popup-closed-by-user' ||
        code === 'auth/cancelled-popup-request'
      ) {
        return;
      }
      if (code === 'auth/unauthorized-domain') {
        const host =
          typeof window !== 'undefined' ? window.location.hostname : 'this domain';
        setAuthError(
          `Domain "${host}" is not authorized in Firebase Auth. Add it under Authentication → Settings → Authorized domains.`
        );
      } else if (code === 'auth/popup-blocked') {
        setAuthError(
          'Browser blocked the sign-in popup. Allow popups for this site and try again.'
        );
      } else if (code === 'auth/operation-not-allowed') {
        setAuthError(
          'Google sign-in is disabled in Firebase Console. Enable it under Authentication → Sign-in method.'
        );
      } else {
        const detail = code || (err instanceof Error ? err.message : 'unknown error');
        setAuthError(`Sign-in failed (${detail}). Please try again.`);
      }
    } finally {
      setAuthBusy(false);
    }
  }, []);

  const signOutAccount = useCallback(async () => {
    setAuthError(null);
    setAuthBusy(true);
    try {
      await logOutUser();
      syncedUidRef.current = null;
      setSyncStatus('idle');
    } catch {
      setAuthError('Could not sign out. Please try again.');
    } finally {
      setAuthBusy(false);
    }
  }, []);

  const clearAuthError = useCallback(() => setAuthError(null), []);

  const ensureGameForMode = useCallback(
    (
      games: Partial<Record<GameModeId, GameState>>,
      mode: GameModeId
    ): GameState => {
      const existing = games[mode];
      if (existing) {
        if (mode === 'daily') {
          const todayKey = getDailyChallengeInfo().dateKey;
          if (existing.dailyDateKey !== todayKey) {
            return createInitialGameState('daily');
          }
        }
        return existing;
      }
      return createInitialGameState(mode);
    },
    []
  );

  const recordRunIfNeeded = useCallback(
    (
      prev: PersistedData,
      game: GameState,
      wonOverride?: boolean
    ): {
      nextBestScores: Record<GameModeId, number>;
      nextBestTiles: Record<GameModeId, number>;
      nextBestMoves: Record<GameModeId, number>;
      nextRuns: RunRecord[];
      nextDaily: DailyProgress;
      updatedGame: GameState;
      newRunRecord?: RunRecord;
    } => {
      const maxTile = getMaxTile(game.tiles);
      const nextBestScores = {
        ...prev.bestScores,
        [game.mode]: Math.max(prev.bestScores[game.mode], game.score),
      };
      const nextBestTiles = {
        ...prev.bestTiles,
        [game.mode]: Math.max(prev.bestTiles[game.mode], maxTile),
      };
      const nextBestMoves = {
        ...prev.bestMoves,
        [game.mode]:
          game.score >= prev.bestScores[game.mode] && game.score > 0
            ? game.moves
            : prev.bestMoves[game.mode],
      };

      const isTerminal =
        game.status === 'game_over' || game.status === 'time_up';
      const won =
        wonOverride ??
        (game.hasWonBefore || maxTile >= MODE_CONFIGS[game.mode].targetTile);

      let nextRuns = prev.runs;
      let nextDaily = prev.dailyProgress;
      let updatedGame = game;
      let newRunRecord: RunRecord | undefined;

      if (isTerminal && !game.recorded && game.moves > 0) {
        const durationSec = Math.max(
          1,
          Math.round((Date.now() - game.startedAt) / 1000)
        );
        const record: RunRecord = {
          id: `${game.mode}-${Date.now()}`,
          mode: game.mode,
          score: game.score,
          maxTile,
          moves: game.moves,
          won,
          durationSec,
          completedAt: new Date().toISOString(),
          dailyNumber: game.dailyNumber,
        };
        newRunRecord = record;
        nextRuns = [record, ...prev.runs].slice(0, 100);
        updatedGame = { ...game, recorded: true };
      }

      if (game.mode === 'daily') {
        const today = getDailyChallengeInfo().dateKey;
        const qualifiedWin =
          maxTile >= MODE_CONFIGS.daily.targetTile &&
          game.moves <= (MODE_CONFIGS.daily.moveLimit ?? 180);

        if (qualifiedWin && !prev.dailyProgress.todayCompleted) {
          const yesterday = getYesterdayDateKey(today);
          const nextStreak =
            prev.dailyProgress.lastCompletedDate === yesterday
              ? prev.dailyProgress.streak + 1
              : prev.dailyProgress.lastCompletedDate === today
              ? prev.dailyProgress.streak
              : 1;
          nextDaily = {
            lastCompletedDate: today,
            streak: nextStreak,
            todayCompleted: true,
            todayBestScore: Math.max(
              prev.dailyProgress.todayBestScore,
              game.score
            ),
            todayBestMoves:
              prev.dailyProgress.todayBestMoves === null
                ? game.moves
                : Math.min(prev.dailyProgress.todayBestMoves, game.moves),
            todayWon: true,
          };
        } else if (game.score > prev.dailyProgress.todayBestScore) {
          nextDaily = {
            ...prev.dailyProgress,
            todayBestScore: game.score,
          };
        }
      }

      return {
        nextBestScores,
        nextBestTiles,
        nextBestMoves,
        nextRuns,
        nextDaily,
        updatedGame,
        newRunRecord,
      };
    },
    []
  );

  const setActiveMode = useCallback(
    (mode: GameModeId) => {
      setData((prev) => {
        const game = ensureGameForMode(prev.games, mode);
        return {
          ...prev,
          activeMode: mode,
          games: {
            ...prev.games,
            [mode]: game,
          },
        };
      });
    },
    [ensureGameForMode]
  );

  const startNewGame = useCallback((mode?: GameModeId) => {
    setData((prev) => {
      const targetMode = mode ?? prev.activeMode;
      const fresh = createInitialGameState(targetMode);
      return {
        ...prev,
        activeMode: targetMode,
        games: {
          ...prev.games,
          [targetMode]: fresh,
        },
      };
    });
  }, []);

  const performMove = useCallback(
    (direction: Direction): boolean => {
      let didMove = false;
      setData((prev) => {
        const game = ensureGameForMode(prev.games, prev.activeMode);
        if (game.status !== 'playing') return prev;

        const result = slideBoard(game, direction);
        if (!result.moved) return prev;
        didMove = true;

        if (soundEnabledRef.current) {
          if (result.wonNow) playWinSound();
          else if (result.lostNow) playGameOverSound();
          else if (result.mergedValues.length > 0)
            playMergeSound(Math.max(...result.mergedValues));
          else playSlideSound();
        }

        const recorded = recordRunIfNeeded(prev, result.state, result.wonNow);
        const nextState: PersistedData = {
          ...prev,
          games: {
            ...prev.games,
            [prev.activeMode]: recorded.updatedGame,
          },
          bestScores: recorded.nextBestScores,
          bestTiles: recorded.nextBestTiles,
          bestMoves: recorded.nextBestMoves,
          runs: recorded.nextRuns,
          dailyProgress: recorded.nextDaily,
        };

        if (
          recorded.newRunRecord ||
          recorded.nextDaily.streak !== prev.dailyProgress.streak
        ) {
          pendingCloudSyncRef.current = {
            run: recorded.newRunRecord,
            snapshot: nextState,
          };
          queueMicrotask(() => {
            void flushPendingCloudSync();
          });
        }

        return nextState;
      });
      return didMove;
    },
    [ensureGameForMode, recordRunIfNeeded, flushPendingCloudSync]
  );

  const performUndo = useCallback((): boolean => {
    let success = false;
    setData((prev) => {
      const game = ensureGameForMode(prev.games, prev.activeMode);
      const undone = undoLastMove(game);
      if (!undone) return prev;
      success = true;
      if (soundEnabledRef.current) playPowerUpSound();
      return {
        ...prev,
        games: {
          ...prev.games,
          [prev.activeMode]: undone,
        },
      };
    });
    return success;
  }, [ensureGameForMode]);

  const performSwap = useCallback(
    (tileIdA: number, tileIdB: number): boolean => {
      let success = false;
      setData((prev) => {
        const game = ensureGameForMode(prev.games, prev.activeMode);
        const swapped = swapTwoTiles(game, tileIdA, tileIdB);
        if (!swapped) return prev;
        success = true;
        if (soundEnabledRef.current) playPowerUpSound();
        const recorded = recordRunIfNeeded(prev, swapped);
        const nextState: PersistedData = {
          ...prev,
          games: {
            ...prev.games,
            [prev.activeMode]: recorded.updatedGame,
          },
          bestScores: recorded.nextBestScores,
          bestTiles: recorded.nextBestTiles,
          bestMoves: recorded.nextBestMoves,
          runs: recorded.nextRuns,
          dailyProgress: recorded.nextDaily,
        };
        if (recorded.newRunRecord) {
          pendingCloudSyncRef.current = {
            run: recorded.newRunRecord,
            snapshot: nextState,
          };
          queueMicrotask(() => {
            void flushPendingCloudSync();
          });
        }
        return nextState;
      });
      return success;
    },
    [ensureGameForMode, recordRunIfNeeded, flushPendingCloudSync]
  );

  const performClear = useCallback(
    (tileId: number): boolean => {
      let success = false;
      setData((prev) => {
        const game = ensureGameForMode(prev.games, prev.activeMode);
        const cleared = clearTileById(game, tileId);
        if (!cleared) return prev;
        success = true;
        if (soundEnabledRef.current) playPowerUpSound();
        return {
          ...prev,
          games: {
            ...prev.games,
            [prev.activeMode]: cleared,
          },
        };
      });
      return success;
    },
    [ensureGameForMode]
  );

  const continueAfterWin = useCallback(() => {
    setData((prev) => {
      const game = ensureGameForMode(prev.games, prev.activeMode);
      if (game.status !== 'won') return prev;
      return {
        ...prev,
        games: {
          ...prev.games,
          [prev.activeMode]: {
            ...game,
            status: 'playing',
          },
        },
      };
    });
  }, [ensureGameForMode]);

  const tickTimer = useCallback(() => {
    setData((prev) => {
      const game = prev.games.time_attack;
      if (
        !game ||
        game.mode !== 'time_attack' ||
        game.status !== 'playing' ||
        !game.timerStarted ||
        game.timeRemainingSec === null
      ) {
        return prev;
      }
      const nextTime = Math.max(0, game.timeRemainingSec - 1);
      if (nextTime === 0) {
        if (soundEnabledRef.current) playGameOverSound();
        const ended: GameState = {
          ...game,
          timeRemainingSec: 0,
          status: 'time_up',
        };
        const recorded = recordRunIfNeeded(prev, ended);
        const nextState: PersistedData = {
          ...prev,
          games: {
            ...prev.games,
            time_attack: recorded.updatedGame,
          },
          bestScores: recorded.nextBestScores,
          bestTiles: recorded.nextBestTiles,
          bestMoves: recorded.nextBestMoves,
          runs: recorded.nextRuns,
          dailyProgress: recorded.nextDaily,
        };
        if (recorded.newRunRecord) {
          pendingCloudSyncRef.current = {
            run: recorded.newRunRecord,
            snapshot: nextState,
          };
          queueMicrotask(() => {
            void flushPendingCloudSync();
          });
        }
        return nextState;
      }
      return {
        ...prev,
        games: {
          ...prev.games,
          time_attack: {
            ...game,
            timeRemainingSec: nextTime,
          },
        },
      };
    });
  }, [recordRunIfNeeded, flushPendingCloudSync]);

  const setPlayerName = useCallback(
    (name: string) => {
      const cleaned = name.trim().slice(0, 40) || 'Player';
      setData((prev) => {
        const nextState = { ...prev, playerName: cleaned };
        if (userRef.current) {
          pendingCloudSyncRef.current = { snapshot: nextState };
          queueMicrotask(() => {
            void flushPendingCloudSync();
          });
        }
        return nextState;
      });
    },
    [flushPendingCloudSync]
  );

  const toggleSound = useCallback(() => {
    setData((prev) => {
      const nextSound = !prev.soundEnabled;
      const activeUser = userRef.current;
      if (activeUser) {
        void updateUserPreferences(activeUser.uid, {
          soundEnabled: nextSound,
        }).catch(() => {});
      }
      return { ...prev, soundEnabled: nextSound };
    });
  }, []);

  const toggleTheme = useCallback(() => {
    setData((prev) => {
      const nextTheme = prev.theme === 'dark' ? 'light' : 'dark';
      document.documentElement.classList.toggle('dark', nextTheme === 'dark');
      const activeUser = userRef.current;
      if (activeUser) {
        void updateUserPreferences(activeUser.uid, {
          theme: nextTheme,
        }).catch(() => {});
      }
      return { ...prev, theme: nextTheme };
    });
  }, []);

  const resetAllStats = useCallback(() => {
    const activeUser = userRef.current;
    setData((prev) => {
      const nextState: PersistedData = {
        ...prev,
        bestScores: { ...DEFAULT_BEST_SCORES },
        bestTiles: { ...DEFAULT_BEST_SCORES },
        bestMoves: { ...DEFAULT_BEST_SCORES },
        runs: [],
        dailyProgress: { ...DEFAULT_DAILY },
      };
      if (activeUser) {
        void (async () => {
          setSyncStatus('syncing');
          try {
            await deleteAllCloudRuns(activeUser.uid);
            await syncPlayerProfile(activeUser.uid, {
              displayName: prev.playerName,
              photoURL: activeUser.photoURL || '',
              bestScores: { ...DEFAULT_BEST_SCORES },
              bestTiles: { ...DEFAULT_BEST_SCORES },
              totalGames: 0,
              totalWins: 0,
              dailyStreak: 0,
            });
            setSyncStatus('synced');
            setLeaderboardVersion((v) => v + 1);
          } catch {
            setSyncStatus('error');
          }
        })();
      }
      return nextState;
    });
  }, []);

  const currentGame = useMemo(() => {
    const existing = data.games[data.activeMode];
    if (existing) {
      if (data.activeMode === 'daily') {
        const todayKey = dailyInfo.dateKey;
        if (existing.dailyDateKey === todayKey) return existing;
      } else {
        return existing;
      }
    }
    if (!hydrated) {
      const cfg = MODE_CONFIGS[data.activeMode];
      return {
        mode: data.activeMode,
        gridSize: cfg.gridSize,
        tiles: [],
        nextTileId: 1,
        score: 0,
        lastScoreDelta: 0,
        lastDeltaId: 0,
        moves: 0,
        status: 'playing' as const,
        hasWonBefore: false,
        powerUps: {
          undo: cfg.initialUndos,
          swap: cfg.initialSwaps,
          clear: cfg.initialClears,
        },
        history: [],
        timeRemainingSec: cfg.timeLimitSec ?? null,
        timerStarted: false,
        startedAt: 0,
        rngState: 0,
        recorded: false,
      };
    }
    return ensureGameForMode(data.games, data.activeMode);
  }, [data.games, data.activeMode, dailyInfo.dateKey, hydrated, ensureGameForMode]);

  const value = useMemo<GameContextValue>(
    () => ({
      hydrated,
      authReady,
      user,
      authBusy,
      authError,
      syncStatus,
      leaderboardVersion,
      activeMode: data.activeMode,
      currentGame,
      games: data.games,
      bestScores: data.bestScores,
      bestTiles: data.bestTiles,
      bestMoves: data.bestMoves,
      runs: data.runs,
      dailyProgress: data.dailyProgress,
      dailyInfo,
      playerName: data.playerName,
      soundEnabled: data.soundEnabled,
      theme: data.theme,
      signIn,
      signOutAccount,
      clearAuthError,
      setActiveMode,
      startNewGame,
      performMove,
      performUndo,
      performSwap,
      performClear,
      continueAfterWin,
      setPlayerName,
      toggleSound,
      toggleTheme,
      resetAllStats,
      tickTimer,
    }),
    [
      hydrated,
      authReady,
      user,
      authBusy,
      authError,
      syncStatus,
      leaderboardVersion,
      data,
      currentGame,
      dailyInfo,
      signIn,
      signOutAccount,
      clearAuthError,
      setActiveMode,
      startNewGame,
      performMove,
      performUndo,
      performSwap,
      performClear,
      continueAfterWin,
      setPlayerName,
      toggleSound,
      toggleTheme,
      resetAllStats,
      tickTimer,
    ]
  );

  return <GameContext.Provider value={value}>{children}</GameContext.Provider>;
}

export function useGame() {
  const ctx = useContext(GameContext);
  if (!ctx) {
    throw new Error('useGame must be used inside GameProvider');
  }
  return ctx;
}
