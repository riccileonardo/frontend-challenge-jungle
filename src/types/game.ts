export type MatchEndReason = 'time_up' | 'player_destroyed' | 'abandoned';

export type EnemyType = 'chaser' | 'shooter';

export type WeaponSlot = 'front' | 'left' | 'right';

export interface PlayerSettings {
  sessionDurationSec: number;
  enemySpawnIntervalSec: number;
}

export interface MatchRecord {
  matchId: string;
  playerId: string;
  playerName: string;
  playedAt: string; // ISO 8601
  score: number;
  durationPlayedSec: number;
  endReason: Exclude<MatchEndReason, 'abandoned'>;
  configSnapshot: PlayerSettings;
}

export interface PaginatedResponse<T> {
  items: T[];
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
}

export interface RankingEntry extends MatchRecord {
  rank: number;
}
