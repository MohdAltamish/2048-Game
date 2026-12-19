export type GameModeId = 'classic' | 'sprint' | 'marathon' | 'time_attack' | 'daily';

export type Direction = 'up' | 'down' | 'left' | 'right';

export type PowerUpMode = 'none' | 'swap' | 'clear';

export type LeaderboardScope = 'global' | 'friends' | 'daily';

export interface ModeConfig {
  id: GameModeId;
  label: string;
  shortLabel: string;
  badgeText: string;
  gridSize: 3 | 4 | 5;
  targetTile: number;
  description: string;
  shortDescription: string;
  tileAccentClass: string;
  tileTextClass: string;
  initialUndos: number;
  initialSwaps: number;
  initialClears: number;
  timeLimitSec?: number;
  moveLimit?: number;
}

export interface TileItem {
  id: number;
  value: number;
  row: number;
  col: number;
  isNew?: boolean;
  isMerged?: boolean;
  /** Used momentarily to keep consumed tiles sliding behind merged tile if desired */
  mergingFrom?: boolean;
}

export interface PowerUpCharges {
  undo: number;
  swap: number;
  clear: number;
}

export interface HistorySnapshot {
  tiles: TileItem[];
  score: number;
  moves: number;
  rngState: number;
}

export type GameStatus = 'playing' | 'won' | 'game_over' | 'time_up';

export interface GameState {
  mode: GameModeId;
  gridSize: 3 | 4 | 5;
  tiles: TileItem[];
  nextTileId: number;
  score: number;
  lastScoreDelta: number;
  lastDeltaId: number;
  moves: number;
  status: GameStatus;
  hasWonBefore: boolean;
  powerUps: PowerUpCharges;
  history: HistorySnapshot[];
  timeRemainingSec: number | null;
  timerStarted: boolean;
  startedAt: number;
  dailyDateKey?: string;
  dailyNumber?: number;
  rngState: number;
  recorded: boolean;
}

export interface RunRecord {
  id: string;
  mode: GameModeId;
  score: number;
  maxTile: number;
  moves: number;
  won: boolean;
  durationSec: number;
  completedAt: string;
  dailyNumber?: number;
}

export interface DailyProgress {
  lastCompletedDate: string | null;
  streak: number;
  todayCompleted: boolean;
  todayBestScore: number;
  todayBestMoves: number | null;
  todayWon: boolean;
}

export interface LeaderboardEntry {
  id: string;
  name: string;
  maxTile: number;
  moves: number;
  score: number;
  isPlayer?: boolean;
}

export const MODE_CONFIGS: Record<GameModeId, ModeConfig> = {
  classic: {
    id: 'classic',
    label: '4×4 Classic',
    shortLabel: 'Classic 4×4',
    badgeText: '4×4',
    gridSize: 4,
    targetTile: 2048,
    description: 'Standard 16-cell board with 2 undos and swap.',
    shortDescription: 'Standard rules with 2 undos',
    tileAccentClass: 'bg-tile-1024',
    tileTextClass: 'text-on-tile-1024',
    initialUndos: 2,
    initialSwaps: 1,
    initialClears: 1,
  },
  sprint: {
    id: 'sprint',
    label: '3×3 Sprint',
    shortLabel: '3×3 Sprint',
    badgeText: '3×3',
    gridSize: 3,
    targetTile: 512,
    description: 'Tight 9-cell tactical puzzle. Aim for 512.',
    shortDescription: 'Tight tactical 9-cell puzzle',
    tileAccentClass: 'bg-tile-32',
    tileTextClass: 'text-on-tile-32',
    initialUndos: 2,
    initialSwaps: 1,
    initialClears: 1,
  },
  marathon: {
    id: 'marathon',
    label: '5×5 Marathon',
    shortLabel: '5×5 Marathon',
    badgeText: '5×5',
    gridSize: 5,
    targetTile: 4096,
    description: 'Expanded 25-cell board built for 4096+ runs.',
    shortDescription: 'Expanded board for 4096+ runs',
    tileAccentClass: 'bg-tile-128',
    tileTextClass: 'text-on-tile-128',
    initialUndos: 3,
    initialSwaps: 1,
    initialClears: 1,
  },
  time_attack: {
    id: 'time_attack',
    label: 'Time Attack (3:00)',
    shortLabel: 'Time Attack (3:00)',
    badgeText: '3:00',
    gridSize: 4,
    targetTile: 2048,
    description: 'Three-minute high-speed rush for maximum score.',
    shortDescription: 'Three-minute high-speed rush',
    tileAccentClass: 'bg-tile-256',
    tileTextClass: 'text-on-tile-256',
    initialUndos: 1,
    initialSwaps: 1,
    initialClears: 1,
    timeLimitSec: 180,
  },
  daily: {
    id: 'daily',
    label: 'Daily Challenge',
    shortLabel: 'Daily Challenge',
    badgeText: '4×4',
    gridSize: 4,
    targetTile: 2048,
    description:
      'Every player gets the exact same 4×4 tile sequence today. Reach 2048 in under 180 moves to extend your streak.',
    shortDescription: 'Fixed 4×4 seed. Reach 2048 in under 180 moves.',
    tileAccentClass: 'bg-tertiary',
    tileTextClass: 'text-on-tertiary',
    initialUndos: 2,
    initialSwaps: 1,
    initialClears: 1,
    moveLimit: 180,
  },
};

export const GRID_MODES_ORDER: GameModeId[] = [
  'classic',
  'sprint',
  'marathon',
  'time_attack',
];

export const ALL_MODES_ORDER: GameModeId[] = [
  'classic',
  'sprint',
  'marathon',
  'time_attack',
  'daily',
];
