'use client';

import { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db } from './firebase';
import { handleFirestoreError, OperationType } from './firestore-errors';
import { GameModeId, RunRecord } from './types';

export interface CloudPlayerProfile {
  uid: string;
  displayName: string;
  photoURL: string;
  bestScore: number;
  highestTile: number;
  totalGames: number;
  totalWins: number;
  dailyStreak: number;
  bestClassic: number;
  bestSprint: number;
  bestMarathon: number;
  bestTimeAttack: number;
  bestDaily: number;
  bestClassicTile: number;
  bestSprintTile: number;
  bestMarathonTile: number;
  bestTimeAttackTile: number;
  bestDailyTile: number;
  updatedAtIso?: string;
}

export interface CloudUserAccount {
  uid: string;
  email?: string;
  soundEnabled: boolean;
  theme: 'light' | 'dark';
  lastDailyDate?: string;
}

const MAX_SCORE = 10_000_000;
const MAX_TILE = 1_048_576;
const MAX_COUNT = 100_000;
const MAX_STREAK = 10_000;

function clampNum(val: number, min: number, max: number): number {
  if (!Number.isFinite(val)) return min;
  return Math.min(max, Math.max(min, Math.round(val)));
}

function sanitizeDisplayName(name: string): string {
  const cleaned = name.trim().replace(/\s+/g, ' ').slice(0, 40);
  return cleaned || 'Player';
}

function sanitizePhotoURL(url: string | null | undefined): string {
  if (!url) return '';
  return url.slice(0, 500);
}

function sanitizeRunId(rawId: string): string {
  const cleaned = rawId.replace(/[^a-zA-Z0-9_\-]/g, '-').slice(0, 128);
  return cleaned || `run-${Date.now()}`;
}

export interface StatsSnapshotInput {
  displayName: string;
  photoURL: string;
  bestScores: Record<GameModeId, number>;
  bestTiles: Record<GameModeId, number>;
  totalGames: number;
  totalWins: number;
  dailyStreak: number;
}

function buildPublicStatsFields(input: StatsSnapshotInput) {
  const bestClassic = clampNum(input.bestScores.classic, 0, MAX_SCORE);
  const bestSprint = clampNum(input.bestScores.sprint, 0, MAX_SCORE);
  const bestMarathon = clampNum(input.bestScores.marathon, 0, MAX_SCORE);
  const bestTimeAttack = clampNum(input.bestScores.time_attack, 0, MAX_SCORE);
  const bestDaily = clampNum(input.bestScores.daily, 0, MAX_SCORE);

  const bestClassicTile = clampNum(input.bestTiles.classic, 0, MAX_TILE);
  const bestSprintTile = clampNum(input.bestTiles.sprint, 0, MAX_TILE);
  const bestMarathonTile = clampNum(input.bestTiles.marathon, 0, MAX_TILE);
  const bestTimeAttackTile = clampNum(input.bestTiles.time_attack, 0, MAX_TILE);
  const bestDailyTile = clampNum(input.bestTiles.daily, 0, MAX_TILE);

  const bestScore = Math.max(
    bestClassic,
    bestSprint,
    bestMarathon,
    bestTimeAttack,
    bestDaily
  );
  const highestTile = Math.max(
    bestClassicTile,
    bestSprintTile,
    bestMarathonTile,
    bestTimeAttackTile,
    bestDailyTile
  );

  return {
    displayName: sanitizeDisplayName(input.displayName),
    photoURL: sanitizePhotoURL(input.photoURL),
    bestScore,
    highestTile,
    totalGames: clampNum(input.totalGames, 0, MAX_COUNT),
    totalWins: clampNum(input.totalWins, 0, MAX_COUNT),
    dailyStreak: clampNum(input.dailyStreak, 0, MAX_STREAK),
    bestClassic,
    bestSprint,
    bestMarathon,
    bestTimeAttack,
    bestDaily,
    bestClassicTile,
    bestSprintTile,
    bestMarathonTile,
    bestTimeAttackTile,
    bestDailyTile,
  };
}

function mapDocToPlayerProfile(
  data: Record<string, unknown>,
  fallbackId: string
): CloudPlayerProfile {
  const updatedAt = data.updatedAt;
  const updatedAtIso =
    updatedAt instanceof Timestamp
      ? updatedAt.toDate().toISOString()
      : undefined;

  return {
    uid: typeof data.uid === 'string' ? data.uid : fallbackId,
    displayName:
      typeof data.displayName === 'string' ? data.displayName : 'Player',
    photoURL: typeof data.photoURL === 'string' ? data.photoURL : '',
    bestScore: typeof data.bestScore === 'number' ? data.bestScore : 0,
    highestTile: typeof data.highestTile === 'number' ? data.highestTile : 0,
    totalGames: typeof data.totalGames === 'number' ? data.totalGames : 0,
    totalWins: typeof data.totalWins === 'number' ? data.totalWins : 0,
    dailyStreak: typeof data.dailyStreak === 'number' ? data.dailyStreak : 0,
    bestClassic: typeof data.bestClassic === 'number' ? data.bestClassic : 0,
    bestSprint: typeof data.bestSprint === 'number' ? data.bestSprint : 0,
    bestMarathon: typeof data.bestMarathon === 'number' ? data.bestMarathon : 0,
    bestTimeAttack:
      typeof data.bestTimeAttack === 'number' ? data.bestTimeAttack : 0,
    bestDaily: typeof data.bestDaily === 'number' ? data.bestDaily : 0,
    bestClassicTile:
      typeof data.bestClassicTile === 'number' ? data.bestClassicTile : 0,
    bestSprintTile:
      typeof data.bestSprintTile === 'number' ? data.bestSprintTile : 0,
    bestMarathonTile:
      typeof data.bestMarathonTile === 'number' ? data.bestMarathonTile : 0,
    bestTimeAttackTile:
      typeof data.bestTimeAttackTile === 'number' ? data.bestTimeAttackTile : 0,
    bestDailyTile:
      typeof data.bestDailyTile === 'number' ? data.bestDailyTile : 0,
    updatedAtIso,
  };
}

export async function ensureUserAndPlayerDocs(
  user: User,
  defaults: {
    soundEnabled: boolean;
    theme: 'light' | 'dark';
    lastDailyDate: string | null;
    stats: StatsSnapshotInput;
  }
): Promise<{
  account: CloudUserAccount;
  profile: CloudPlayerProfile;
  isNewProfile: boolean;
}> {
  const userPath = `users/${user.uid}`;
  const playerPath = `players/${user.uid}`;
  const userRef = doc(db, 'users', user.uid);
  const playerRef = doc(db, 'players', user.uid);

  let account: CloudUserAccount;
  try {
    const userSnap = await getDoc(userRef);
    if (!userSnap.exists()) {
      const payload: Record<string, unknown> = {
        uid: user.uid,
        soundEnabled: defaults.soundEnabled,
        theme: defaults.theme,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (user.email) {
        payload.email = user.email.slice(0, 200);
      }
      if (defaults.lastDailyDate) {
        payload.lastDailyDate = defaults.lastDailyDate.slice(0, 20);
      }
      await setDoc(userRef, payload);
      account = {
        uid: user.uid,
        email: user.email ?? undefined,
        soundEnabled: defaults.soundEnabled,
        theme: defaults.theme,
        lastDailyDate: defaults.lastDailyDate ?? undefined,
      };
    } else {
      const d = userSnap.data();
      account = {
        uid: user.uid,
        email: typeof d.email === 'string' ? d.email : undefined,
        soundEnabled:
          typeof d.soundEnabled === 'boolean'
            ? d.soundEnabled
            : defaults.soundEnabled,
        theme: d.theme === 'dark' ? 'dark' : 'light',
        lastDailyDate:
          typeof d.lastDailyDate === 'string' ? d.lastDailyDate : undefined,
      };
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, userPath);
  }

  let profile: CloudPlayerProfile;
  let isNewProfile = false;
  try {
    const playerSnap = await getDoc(playerRef);
    if (!playerSnap.exists()) {
      isNewProfile = true;
      const statsFields = buildPublicStatsFields(defaults.stats);
      await setDoc(playerRef, {
        uid: user.uid,
        ...statsFields,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      profile = {
        uid: user.uid,
        ...statsFields,
      };
    } else {
      profile = mapDocToPlayerProfile(playerSnap.data(), user.uid);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, playerPath);
  }

  return { account, profile, isNewProfile };
}

export async function syncPlayerProfile(
  uid: string,
  input: StatsSnapshotInput
): Promise<CloudPlayerProfile> {
  const path = `players/${uid}`;
  const statsFields = buildPublicStatsFields(input);
  try {
    await updateDoc(doc(db, 'players', uid), {
      ...statsFields,
      updatedAt: serverTimestamp(),
    });
    return {
      uid,
      ...statsFields,
      updatedAtIso: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateUserPreferences(
  uid: string,
  prefs: {
    soundEnabled?: boolean;
    theme?: 'light' | 'dark';
    lastDailyDate?: string | null;
  }
): Promise<void> {
  const path = `users/${uid}`;
  const patch: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };
  if (typeof prefs.soundEnabled === 'boolean') {
    patch.soundEnabled = prefs.soundEnabled;
  }
  if (prefs.theme === 'light' || prefs.theme === 'dark') {
    patch.theme = prefs.theme;
  }
  if (typeof prefs.lastDailyDate === 'string' && prefs.lastDailyDate.trim()) {
    patch.lastDailyDate = prefs.lastDailyDate.slice(0, 20);
  }
  try {
    await updateDoc(doc(db, 'users', uid), patch);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function saveRunToCloud(
  uid: string,
  run: RunRecord
): Promise<void> {
  const runId = sanitizeRunId(run.id);
  const path = `users/${uid}/runs/${runId}`;
  try {
    await setDoc(doc(db, 'users', uid, 'runs', runId), {
      ownerId: uid,
      mode: run.mode,
      score: clampNum(run.score, 0, MAX_SCORE),
      maxTile: clampNum(run.maxTile, 0, MAX_TILE),
      moves: clampNum(run.moves, 1, 100_000),
      won: Boolean(run.won),
      durationSec: clampNum(run.durationSec, 1, 86_400),
      dailyNumber: clampNum(run.dailyNumber ?? 0, 0, 100_000),
      completedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function loadCloudRuns(uid: string): Promise<RunRecord[]> {
  const path = `users/${uid}/runs`;
  try {
    const q = query(
      collection(db, 'users', uid, 'runs'),
      where('ownerId', '==', uid),
      limit(50)
    );
    const snap = await getDocs(q);
    const runs: RunRecord[] = snap.docs.map((d) => {
      const data = d.data();
      const completedAt =
        data.completedAt instanceof Timestamp
          ? data.completedAt.toDate().toISOString()
          : new Date().toISOString();
      const mode =
        data.mode === 'classic' ||
        data.mode === 'sprint' ||
        data.mode === 'marathon' ||
        data.mode === 'time_attack' ||
        data.mode === 'daily'
          ? (data.mode as GameModeId)
          : 'classic';

      return {
        id: d.id,
        mode,
        score: typeof data.score === 'number' ? data.score : 0,
        maxTile: typeof data.maxTile === 'number' ? data.maxTile : 0,
        moves: typeof data.moves === 'number' ? data.moves : 0,
        won: Boolean(data.won),
        durationSec: typeof data.durationSec === 'number' ? data.durationSec : 1,
        completedAt,
        dailyNumber:
          typeof data.dailyNumber === 'number' && data.dailyNumber > 0
            ? data.dailyNumber
            : undefined,
      };
    });

    runs.sort(
      (a, b) =>
        new Date(b.completedAt).getTime() - new Date(a.completedAt).getTime()
    );
    return runs;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function deleteAllCloudRuns(uid: string): Promise<void> {
  const path = `users/${uid}/runs`;
  try {
    const q = query(
      collection(db, 'users', uid, 'runs'),
      where('ownerId', '==', uid),
      limit(50)
    );
    const snap = await getDocs(q);
    await Promise.all(
      snap.docs.map((d) => deleteDoc(doc(db, 'users', uid, 'runs', d.id)))
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchLeaderboardPlayers(
  maxCount = 50
): Promise<CloudPlayerProfile[]> {
  const path = 'players';
  try {
    const q = query(
      collection(db, 'players'),
      orderBy('bestScore', 'desc'),
      limit(Math.min(100, Math.max(1, maxCount)))
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => mapDocToPlayerProfile(d.data(), d.id));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}
