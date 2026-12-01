import { delay, http, HttpResponse } from 'msw';
import type { MatchRecord, PaginatedResponse, RankingEntry } from '@/types/game';
import { SEED_MATCH_RECORDS } from './fixtures';
import { getActiveScenario, getLatencyOverrideMs } from './scenarios';

const DB_STORAGE_KEY = 'pirate_battle:msw_db:v1';

function readDatabase(): MatchRecord[] {
  try {
    const raw = localStorage.getItem(DB_STORAGE_KEY);
    if (raw) {
      return JSON.parse(raw) as MatchRecord[];
    }
  } catch {
    // fallback to seed
  }
  localStorage.setItem(DB_STORAGE_KEY, JSON.stringify(SEED_MATCH_RECORDS));
  return [...SEED_MATCH_RECORDS];
}

function writeDatabase(records: MatchRecord[]): void {
  localStorage.setItem(DB_STORAGE_KEY, JSON.stringify(records));
}

export function resetMockDatabase(): void {
  localStorage.setItem(DB_STORAGE_KEY, JSON.stringify(SEED_MATCH_RECORDS));
}

async function applyNetworkDelay(page = 1): Promise<void> {
  const override = getLatencyOverrideMs();
  if (override !== null) {
    if (override > 0) await delay(override);
    return;
  }

  const scenario = getActiveScenario();
  if (scenario === 'slow') {
    await delay(1800);
    return;
  }
  if (scenario === 'out_of_order') {
    // Page 1 takes much longer than Page 2+ so stale responses can be tested deterministically
    await delay(page === 1 ? 1600 : 120);
    return;
  }
  await delay(120);
}

function compareRankingDeterministic(a: MatchRecord, b: MatchRecord): number {
  if (b.score !== a.score) return b.score - a.score;
  if (a.durationPlayedSec !== b.durationPlayedSec) return a.durationPlayedSec - b.durationPlayedSec;
  if (a.playedAt !== b.playedAt) return a.playedAt.localeCompare(b.playedAt);
  return a.matchId.localeCompare(b.matchId);
}

export const handlers = [
  // GET /api/ranking
  http.get('/api/ranking', async ({ request }) => {
    const url = new URL(request.url);
    const page = Math.max(1, Number(url.searchParams.get('page') ?? '1'));
    const pageSize = Math.max(1, Number(url.searchParams.get('pageSize') ?? '5'));
    const sessionDurationSec = Number(url.searchParams.get('sessionDurationSec') ?? '90');
    const enemySpawnIntervalSec = Number(url.searchParams.get('enemySpawnIntervalSec') ?? '4');

    await applyNetworkDelay(page);

    const scenario = getActiveScenario();
    if (scenario === 'server_error' || scenario === 'query_error') {
      return HttpResponse.json(
        { message: 'Failed to load ranking leaderboard from server.' },
        { status: 503 }
      );
    }

    if (scenario === 'empty') {
      const emptyPayload: PaginatedResponse<RankingEntry> = {
        items: [],
        page: 1,
        pageSize,
        totalItems: 0,
        totalPages: 0,
      };
      return HttpResponse.json(emptyPayload);
    }

    const all = readDatabase();
    const matchingConfig = all
      .filter(
        (rec) =>
          rec.configSnapshot.sessionDurationSec === sessionDurationSec &&
          rec.configSnapshot.enemySpawnIntervalSec === enemySpawnIntervalSec
      )
      .sort(compareRankingDeterministic);

    const totalItems = matchingConfig.length;
    const totalPages = totalItems === 0 ? 0 : Math.ceil(totalItems / pageSize);
    const safePage = totalPages === 0 ? 1 : Math.min(page, totalPages);
    const start = (safePage - 1) * pageSize;

    const items: RankingEntry[] = matchingConfig
      .slice(start, start + pageSize)
      .map((entry, idx) => ({
        ...entry,
        rank: start + idx + 1,
      }));

    const response: PaginatedResponse<RankingEntry> = {
      items,
      page: safePage,
      pageSize,
      totalItems,
      totalPages,
    };

    return HttpResponse.json(response);
  }),

  // GET /api/history
  http.get('/api/history', async ({ request }) => {
    const url = new URL(request.url);
    const page = Math.max(1, Number(url.searchParams.get('page') ?? '1'));
    const pageSize = Math.max(1, Number(url.searchParams.get('pageSize') ?? '5'));
    const playerId = url.searchParams.get('playerId') ?? 'player-local-01';

    await applyNetworkDelay(page);

    const scenario = getActiveScenario();
    if (scenario === 'server_error' || scenario === 'query_error') {
      return HttpResponse.json(
        { message: 'Failed to load player match history.' },
        { status: 503 }
      );
    }

    if (scenario === 'empty') {
      const emptyPayload: PaginatedResponse<MatchRecord> = {
        items: [],
        page: 1,
        pageSize,
        totalItems: 0,
        totalPages: 0,
      };
      return HttpResponse.json(emptyPayload);
    }

    const playerMatches = readDatabase()
      .filter((rec) => rec.playerId === playerId)
      .sort((a, b) => b.playedAt.localeCompare(a.playedAt));

    const totalItems = playerMatches.length;
    const totalPages = totalItems === 0 ? 0 : Math.ceil(totalItems / pageSize);
    const safePage = totalPages === 0 ? 1 : Math.min(page, totalPages);
    const start = (safePage - 1) * pageSize;

    const response: PaginatedResponse<MatchRecord> = {
      items: playerMatches.slice(start, start + pageSize),
      page: safePage,
      pageSize,
      totalItems,
      totalPages,
    };

    return HttpResponse.json(response);
  }),

  // POST /api/matches (Idempotent by matchId)
  http.post('/api/matches', async ({ request }) => {
    await applyNetworkDelay(1);

    const scenario = getActiveScenario();
    if (scenario === 'server_error' || scenario === 'submit_unavailable') {
      return HttpResponse.json(
        { message: 'Match recording service temporarily unavailable.' },
        { status: 503 }
      );
    }

    const payload = (await request.json()) as MatchRecord;
    if (!payload?.matchId || !payload?.playerId) {
      return HttpResponse.json({ message: 'Invalid match payload.' }, { status: 400 });
    }

    const db = readDatabase();
    const existing = db.find((item) => item.matchId === payload.matchId);
    if (existing) {
      // Idempotent recovery: return existing record without duplicating
      return HttpResponse.json(existing, { status: 200 });
    }

    const updated = [payload, ...db];
    writeDatabase(updated);

    if (scenario === 'submit_timeout_after_save') {
      // Record WAS saved on backend, but network timed out before client received ACK
      return HttpResponse.json(
        { message: 'Gateway Timeout after persisting match.' },
        { status: 504 }
      );
    }

    return HttpResponse.json(payload, { status: 201 });
  }),
];
