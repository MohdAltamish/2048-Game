// Pure 2048 Studio game engine with seeded PRNG for Daily Challenge and stable tile IDs

import {
  Direction,
  GameModeId,
  GameState,
  GameStatus,
  MODE_CONFIGS,
  TileItem,
} from './types';

// Mulberry32 deterministic PRNG so Daily Challenge produces identical spawns for every player
export function hashStringToSeed(str: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function nextRandom(state: number): { value: number; nextState: number } {
  const nextState = (state + 0x6d2b79f5) | 0;
  let t = Math.imul(nextState ^ (nextState >>> 15), 1 | nextState);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  const value = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  return { value, nextState };
}

export interface DailyChallengeInfo {
  dateKey: string;
  dailyNumber: number;
  msUntilReset: number;
  formattedCountdown: string;
}

// Baseline epoch anchored so today yields a crisp edition number
const DAILY_EPOCH_UTC = Date.UTC(2025, 9, 27); // Oct 27, 2025 => #418 around Dec 19, 2026

export function getDailyChallengeInfo(nowMs: number = Date.now()): DailyChallengeInfo {
  const now = new Date(nowMs);
  const utcYear = now.getUTCFullYear();
  const utcMonth = now.getUTCMonth();
  const utcDate = now.getUTCDate();
  const startOfDayUtc = Date.UTC(utcYear, utcMonth, utcDate);
  const nextMidnightUtc = Date.UTC(utcYear, utcMonth, utcDate + 1);
  const msUntilReset = Math.max(0, nextMidnightUtc - nowMs);

  const daysSinceEpoch = Math.floor((startOfDayUtc - DAILY_EPOCH_UTC) / 86_400_000);
  const dailyNumber = Math.max(1, daysSinceEpoch + 1);

  const dateKey = `${utcYear}-${String(utcMonth + 1).padStart(2, '0')}-${String(
    utcDate
  ).padStart(2, '0')}`;

  const totalSec = Math.floor(msUntilReset / 1000);
  const hours = String(Math.floor(totalSec / 3600)).padStart(2, '0');
  const minutes = String(Math.floor((totalSec % 3600) / 60)).padStart(2, '0');
  const seconds = String(totalSec % 60).padStart(2, '0');

  return {
    dateKey,
    dailyNumber,
    msUntilReset,
    formattedCountdown: `${hours}:${minutes}:${seconds}`,
  };
}

export function getYesterdayDateKey(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const prev = new Date(Date.UTC(y, m - 1, d - 1));
  return `${prev.getUTCFullYear()}-${String(prev.getUTCMonth() + 1).padStart(
    2,
    '0'
  )}-${String(prev.getUTCDate()).padStart(2, '0')}`;
}

export function getMaxTile(tiles: TileItem[]): number {
  let max = 0;
  for (const tile of tiles) {
    if (tile.value > max) max = tile.value;
  }
  return max;
}

export function getLowestTileValue(tiles: TileItem[]): number | null {
  if (tiles.length === 0) return null;
  let min = Infinity;
  for (const tile of tiles) {
    if (tile.value < min) min = tile.value;
  }
  return min === Infinity ? null : min;
}

function getEmptyCells(
  tiles: TileItem[],
  gridSize: number
): Array<{ row: number; col: number }> {
  const occupied = new Set<string>();
  for (const tile of tiles) {
    occupied.add(`${tile.row},${tile.col}`);
  }
  const empty: Array<{ row: number; col: number }> = [];
  for (let r = 0; r < gridSize; r++) {
    for (let c = 0; c < gridSize; c++) {
      if (!occupied.has(`${r},${c}`)) {
        empty.push({ row: r, col: c });
      }
    }
  }
  return empty;
}

function spawnTile(
  tiles: TileItem[],
  gridSize: number,
  nextTileId: number,
  rngState: number
): { tiles: TileItem[]; nextTileId: number; rngState: number; spawned: boolean } {
  const empty = getEmptyCells(tiles, gridSize);
  if (empty.length === 0) {
    return { tiles, nextTileId, rngState, spawned: false };
  }
  const r1 = nextRandom(rngState);
  const r2 = nextRandom(r1.nextState);
  const pick = empty[Math.floor(r1.value * empty.length)];
  const value = r2.value < 0.9 ? 2 : 4;
  const newTile: TileItem = {
    id: nextTileId,
    value,
    row: pick.row,
    col: pick.col,
    isNew: true,
    isMerged: false,
  };
  return {
    tiles: [...tiles, newTile],
    nextTileId: nextTileId + 1,
    rngState: r2.nextState,
    spawned: true,
  };
}

export function createInitialGameState(
  mode: GameModeId,
  nowMs: number = Date.now()
): GameState {
  const config = MODE_CONFIGS[mode];
  const daily = mode === 'daily' ? getDailyChallengeInfo(nowMs) : null;
  const initialSeed = daily
    ? hashStringToSeed(`2048-studio-daily-${daily.dateKey}`)
    : (Math.floor(nowMs ^ (Math.random() * 0xffffffff)) >>> 0);

  let tiles: TileItem[] = [];
  let nextTileId = 1;
  let rngState = initialSeed;

  const spawnCount = config.gridSize === 5 ? 3 : 2;
  for (let i = 0; i < spawnCount; i++) {
    const res = spawnTile(tiles, config.gridSize, nextTileId, rngState);
    tiles = res.tiles;
    nextTileId = res.nextTileId;
    rngState = res.rngState;
  }

  return {
    mode,
    gridSize: config.gridSize,
    tiles,
    nextTileId,
    score: 0,
    lastScoreDelta: 0,
    lastDeltaId: 0,
    moves: 0,
    status: 'playing',
    hasWonBefore: false,
    powerUps: {
      undo: config.initialUndos,
      swap: config.initialSwaps,
      clear: config.initialClears,
    },
    history: [],
    timeRemainingSec: config.timeLimitSec ?? null,
    timerStarted: false,
    startedAt: nowMs,
    dailyDateKey: daily?.dateKey,
    dailyNumber: daily?.dailyNumber,
    rngState,
    recorded: false,
  };
}

export function canMove(tiles: TileItem[], gridSize: number): boolean {
  if (tiles.length < gridSize * gridSize) return true;
  const grid: number[][] = Array.from({ length: gridSize }, () =>
    Array(gridSize).fill(0)
  );
  for (const tile of tiles) {
    grid[tile.row][tile.col] = tile.value;
  }
  for (let r = 0; r < gridSize; r++) {
    for (let c = 0; c < gridSize; c++) {
      const v = grid[r][c];
      if (r + 1 < gridSize && grid[r + 1][c] === v) return true;
      if (c + 1 < gridSize && grid[r][c + 1] === v) return true;
    }
  }
  return false;
}

export interface SlideResult {
  state: GameState;
  moved: boolean;
  scoreGained: number;
  mergedValues: number[];
  wonNow: boolean;
  lostNow: boolean;
}

function cloneTilesClean(tiles: TileItem[]): TileItem[] {
  return tiles.map((t) => ({
    id: t.id,
    value: t.value,
    row: t.row,
    col: t.col,
    isNew: false,
    isMerged: false,
  }));
}

export function slideBoard(state: GameState, direction: Direction): SlideResult {
  if (state.status === 'game_over' || state.status === 'time_up') {
    return {
      state,
      moved: false,
      scoreGained: 0,
      mergedValues: [],
      wonNow: false,
      lostNow: false,
    };
  }

  const size = state.gridSize;
  const grid: Array<Array<TileItem | null>> = Array.from({ length: size }, () =>
    Array(size).fill(null)
  );
  for (const tile of state.tiles) {
    grid[tile.row][tile.col] = { ...tile, isNew: false, isMerged: false };
  }

  let moved = false;
  let scoreGained = 0;
  const mergedValues: number[] = [];
  const nextTiles: TileItem[] = [];

  const getLineCoords = (index: number): Array<{ row: number; col: number }> => {
    const coords: Array<{ row: number; col: number }> = [];
    for (let i = 0; i < size; i++) {
      if (direction === 'left') coords.push({ row: index, col: i });
      else if (direction === 'right') coords.push({ row: index, col: size - 1 - i });
      else if (direction === 'up') coords.push({ row: i, col: index });
      else coords.push({ row: size - 1 - i, col: index });
    }
    return coords;
  };

  for (let lineIdx = 0; lineIdx < size; lineIdx++) {
    const coords = getLineCoords(lineIdx);
    const items: TileItem[] = [];
    for (const { row, col } of coords) {
      const cell = grid[row][col];
      if (cell) items.push(cell);
    }

    let writePos = 0;
    let i = 0;
    while (i < items.length) {
      const current = items[i];
      const next = i + 1 < items.length ? items[i + 1] : null;
      const target = coords[writePos];

      if (next && current.value === next.value) {
        const mergedValue = current.value * 2;
        scoreGained += mergedValue;
        mergedValues.push(mergedValue);
        moved = true;
        // Keep the second tile's ID or current tile's ID for crisp slide-into-merge transition
        nextTiles.push({
          id: current.id,
          value: mergedValue,
          row: target.row,
          col: target.col,
          isNew: false,
          isMerged: true,
        });
        i += 2;
      } else {
        if (current.row !== target.row || current.col !== target.col) {
          moved = true;
        }
        nextTiles.push({
          id: current.id,
          value: current.value,
          row: target.row,
          col: target.col,
          isNew: false,
          isMerged: false,
        });
        i += 1;
      }
      writePos += 1;
    }
  }

  if (!moved) {
    return {
      state,
      moved: false,
      scoreGained: 0,
      mergedValues: [],
      wonNow: false,
      lostNow: false,
    };
  }

  const prevSnapshot = {
    tiles: cloneTilesClean(state.tiles),
    score: state.score,
    moves: state.moves,
    rngState: state.rngState,
  };

  const spawned = spawnTile(nextTiles, size, state.nextTileId, state.rngState);
  const newScore = state.score + scoreGained;
  const newMoves = state.moves + 1;
  const targetTile = MODE_CONFIGS[state.mode].targetTile;
  const maxTile = getMaxTile(spawned.tiles);

  const wonNow = !state.hasWonBefore && maxTile >= targetTile;
  const noMovesLeft = !canMove(spawned.tiles, size);

  let nextStatus: GameStatus = state.status;
  if (wonNow) {
    nextStatus = 'won';
  } else if (noMovesLeft) {
    nextStatus = 'game_over';
  } else {
    nextStatus = 'playing';
  }

  // Keep up to 10 history snapshots so Undo works reliably
  const nextHistory = [...state.history, prevSnapshot].slice(-10);

  return {
    state: {
      ...state,
      tiles: spawned.tiles,
      nextTileId: spawned.nextTileId,
      score: newScore,
      lastScoreDelta: scoreGained,
      lastDeltaId: scoreGained > 0 ? state.lastDeltaId + 1 : state.lastDeltaId,
      moves: newMoves,
      status: nextStatus,
      hasWonBefore: state.hasWonBefore || wonNow,
      history: nextHistory,
      timerStarted: state.timeRemainingSec !== null ? true : state.timerStarted,
      rngState: spawned.rngState,
    },
    moved: true,
    scoreGained,
    mergedValues,
    wonNow,
    lostNow: noMovesLeft && !wonNow,
  };
}

export function undoLastMove(state: GameState): GameState | null {
  if (state.powerUps.undo <= 0 || state.history.length === 0) return null;
  const last = state.history[state.history.length - 1];
  return {
    ...state,
    tiles: last.tiles.map((t) => ({ ...t, isNew: false, isMerged: false })),
    score: last.score,
    moves: last.moves,
    rngState: last.rngState,
    lastScoreDelta: 0,
    status: 'playing',
    powerUps: {
      ...state.powerUps,
      undo: state.powerUps.undo - 1,
    },
    history: state.history.slice(0, -1),
  };
}

export function swapTwoTiles(
  state: GameState,
  tileIdA: number,
  tileIdB: number
): GameState | null {
  if (state.powerUps.swap <= 0 || tileIdA === tileIdB) return null;
  const tileA = state.tiles.find((t) => t.id === tileIdA);
  const tileB = state.tiles.find((t) => t.id === tileIdB);
  if (!tileA || !tileB) return null;

  const prevSnapshot = {
    tiles: cloneTilesClean(state.tiles),
    score: state.score,
    moves: state.moves,
    rngState: state.rngState,
  };

  const nextTiles = state.tiles.map((t) => {
    if (t.id === tileIdA) {
      return { ...t, row: tileB.row, col: tileB.col, isNew: false, isMerged: true };
    }
    if (t.id === tileIdB) {
      return { ...t, row: tileA.row, col: tileA.col, isNew: false, isMerged: true };
    }
    return { ...t, isNew: false, isMerged: false };
  });

  return {
    ...state,
    tiles: nextTiles,
    status: canMove(nextTiles, state.gridSize) ? 'playing' : 'game_over',
    powerUps: {
      ...state.powerUps,
      swap: state.powerUps.swap - 1,
    },
    history: [...state.history, prevSnapshot].slice(-10),
  };
}

export function clearTileById(state: GameState, tileId: number): GameState | null {
  if (state.powerUps.clear <= 0) return null;
  const target = state.tiles.find((t) => t.id === tileId);
  if (!target) return null;
  // Do not allow clearing the very last tile on the board
  if (state.tiles.length <= 1) return null;

  const prevSnapshot = {
    tiles: cloneTilesClean(state.tiles),
    score: state.score,
    moves: state.moves,
    rngState: state.rngState,
  };

  const nextTiles = state.tiles
    .filter((t) => t.id !== tileId)
    .map((t) => ({ ...t, isNew: false, isMerged: false }));

  return {
    ...state,
    tiles: nextTiles,
    status: canMove(nextTiles, state.gridSize) ? 'playing' : 'game_over',
    powerUps: {
      ...state.powerUps,
      clear: state.powerUps.clear - 1,
    },
    history: [...state.history, prevSnapshot].slice(-10),
  };
}

export function getTileColorClasses(value: number): string {
  switch (value) {
    case 2:
      return 'bg-tile-2 text-on-tile-2 border border-outline-variant';
    case 4:
      return 'bg-tile-4 text-on-tile-4 border border-outline-variant';
    case 8:
      return 'bg-tile-8 text-on-tile-8 border border-[#E5BBA9] dark:border-[#C29988]';
    case 16:
      return 'bg-tile-16 text-on-tile-16 border border-[#C77E65] dark:border-[#A86A54]';
    case 32:
      return 'bg-tile-32 text-on-tile-32 border border-[#A5624B]';
    case 64:
      return 'bg-tile-64 text-on-tile-64 border border-[#723D2B]';
    case 128:
      return 'bg-tile-128 text-on-tile-128 border border-[#A6C4E0]';
    case 256:
      return 'bg-tile-256 text-on-tile-256 border border-[#7C93AA]';
    case 512:
      return 'bg-tile-512 text-on-tile-512 border border-[#3E4F5E]';
    case 1024:
      return 'bg-tile-1024 text-on-tile-1024 border border-on-surface/70';
    case 2048:
      return 'bg-tile-2048 text-on-tile-2048 border border-on-surface dark:border-primary';
    case 4096:
      return 'bg-[#2A251D] text-[#FFF8F2] border border-primary';
    default:
      return 'bg-[#100E0A] text-[#F9B7A1] border border-primary';
  }
}

export function getTileBadgeClasses(value: number): string {
  if (value >= 2048) return 'bg-tile-2048 text-on-tile-2048 border border-on-surface/30';
  if (value >= 1024) return 'bg-tile-1024 text-on-tile-1024';
  if (value >= 512) return 'bg-tile-512 text-on-tile-512';
  if (value >= 256) return 'bg-tile-256 text-on-tile-256';
  if (value >= 128) return 'bg-tile-128 text-on-tile-128';
  return 'bg-tile-64 text-on-tile-64';
}

export function getTileFontClass(value: number, gridSize: number): string {
  const digits = String(value).length;
  if (gridSize === 5) {
    if (digits >= 4) return 'text-sm sm:text-base md:text-lg';
    if (digits === 3) return 'text-base sm:text-lg md:text-xl';
    return 'text-lg sm:text-xl md:text-2xl';
  }
  if (gridSize === 3) {
    if (digits >= 4) return 'text-2xl sm:text-3xl md:text-4xl';
    return 'text-3xl sm:text-4xl md:text-[42px]';
  }
  // 4x4 classic / daily / time_attack
  if (digits >= 4) return 'text-lg sm:text-2xl md:text-[28px]';
  if (digits === 3) return 'text-xl sm:text-[26px] md:text-[32px]';
  return 'text-2xl sm:text-[30px] md:text-[34px]';
}

export function formatTimeMMSS(totalSec: number): string {
  const clamped = Math.max(0, Math.floor(totalSec));
  const m = Math.floor(clamped / 60);
  const s = clamped % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}
