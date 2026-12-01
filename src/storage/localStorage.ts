import { DEFAULT_GAME_CONFIG } from '@/game/config/gameConfig';
import type { MatchRecord, PlayerSettings } from '@/types/game';

const KEYS = {
  SETTINGS: 'pirate_battle:settings:v1',
  LAST_MATCH: 'pirate_battle:last_match:v1',
  PENDING_MATCHES: 'pirate_battle:pending_matches:v1',
  PLAYER_PROFILE: 'pirate_battle:player_profile:v1',
} as const;

export interface PlayerProfile {
  playerId: string;
  playerName: string;
}

export function getPlayerProfile(): PlayerProfile {
  try {
    const raw = localStorage.getItem(KEYS.PLAYER_PROFILE);
    if (raw) {
      const parsed = JSON.parse(raw) as PlayerProfile;
      if (parsed.playerId && parsed.playerName) return parsed;
    }
  } catch {
    // ignore storage error
  }
  const fallback: PlayerProfile = {
    playerId: 'player-local-01',
    playerName: 'Captain Jack',
  };
  localStorage.setItem(KEYS.PLAYER_PROFILE, JSON.stringify(fallback));
  return fallback;
}

export function loadSettings(): PlayerSettings {
  const { sessionDurationSec, enemySpawnIntervalSec } = DEFAULT_GAME_CONFIG.settingsBounds;
  try {
    const raw = localStorage.getItem(KEYS.SETTINGS);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PlayerSettings>;
      const validDuration =
        typeof parsed.sessionDurationSec === 'number' &&
        parsed.sessionDurationSec >= sessionDurationSec.min &&
        parsed.sessionDurationSec <= sessionDurationSec.max
          ? parsed.sessionDurationSec
          : sessionDurationSec.default;

      const validSpawn =
        typeof parsed.enemySpawnIntervalSec === 'number' &&
        parsed.enemySpawnIntervalSec >= enemySpawnIntervalSec.min &&
        parsed.enemySpawnIntervalSec <= enemySpawnIntervalSec.max
          ? parsed.enemySpawnIntervalSec
          : enemySpawnIntervalSec.default;

      return {
        sessionDurationSec: validDuration,
        enemySpawnIntervalSec: validSpawn,
      };
    }
  } catch {
    // ignore malformed storage
  }
  return {
    sessionDurationSec: sessionDurationSec.default,
    enemySpawnIntervalSec: enemySpawnIntervalSec.default,
  };
}

export function saveSettings(settings: PlayerSettings): void {
  localStorage.setItem(KEYS.SETTINGS, JSON.stringify(settings));
}

export function loadLastCompletedMatch(): MatchRecord | null {
  try {
    const raw = localStorage.getItem(KEYS.LAST_MATCH);
    return raw ? (JSON.parse(raw) as MatchRecord) : null;
  } catch {
    return null;
  }
}

export function saveLastCompletedMatch(record: MatchRecord): void {
  localStorage.setItem(KEYS.LAST_MATCH, JSON.stringify(record));
}

export function loadPendingMatches(): MatchRecord[] {
  try {
    const raw = localStorage.getItem(KEYS.PENDING_MATCHES);
    return raw ? (JSON.parse(raw) as MatchRecord[]) : [];
  } catch {
    return [];
  }
}

export function upsertPendingMatch(record: MatchRecord): MatchRecord[] {
  const list = loadPendingMatches();
  const exists = list.some((item) => item.matchId === record.matchId);
  const next = exists
    ? list.map((item) => (item.matchId === record.matchId ? record : item))
    : [record, ...list];
  localStorage.setItem(KEYS.PENDING_MATCHES, JSON.stringify(next));
  return next;
}

export function removePendingMatch(matchId: string): MatchRecord[] {
  const next = loadPendingMatches().filter((item) => item.matchId !== matchId);
  localStorage.setItem(KEYS.PENDING_MATCHES, JSON.stringify(next));
  return next;
}
