import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { MatchRecord, PaginatedResponse, PlayerSettings, RankingEntry } from '@/types/game';
import { removePendingMatch, upsertPendingMatch } from '@/storage/localStorage';
import { httpClient } from './httpClient';

export const matchQueryKeys = {
  all: ['matches'] as const,
  ranking: (params: {
    page: number;
    pageSize: number;
    sessionDurationSec: number;
    enemySpawnIntervalSec: number;
  }) => ['matches', 'ranking', params] as const,
  history: (params: { playerId: string; page: number; pageSize: number }) =>
    ['matches', 'history', params] as const,
};

export async function fetchRanking(
  params: {
    page: number;
    pageSize: number;
    config: PlayerSettings;
  },
  signal?: AbortSignal
): Promise<PaginatedResponse<RankingEntry>> {
  const { data } = await httpClient.get<PaginatedResponse<RankingEntry>>('/ranking', {
    params: {
      page: params.page,
      pageSize: params.pageSize,
      sessionDurationSec: params.config.sessionDurationSec,
      enemySpawnIntervalSec: params.config.enemySpawnIntervalSec,
    },
    signal,
  });
  return data;
}

export async function fetchMatchHistory(
  params: {
    playerId: string;
    page: number;
    pageSize: number;
  },
  signal?: AbortSignal
): Promise<PaginatedResponse<MatchRecord>> {
  const { data } = await httpClient.get<PaginatedResponse<MatchRecord>>('/history', {
    params: {
      playerId: params.playerId,
      page: params.page,
      pageSize: params.pageSize,
    },
    signal,
  });
  return data;
}

export async function submitMatchRecord(record: MatchRecord): Promise<MatchRecord> {
  const { data } = await httpClient.post<MatchRecord>('/matches', record);
  return data;
}

export function useRankingQuery(params: {
  page: number;
  pageSize: number;
  config: PlayerSettings;
  enabled?: boolean;
}) {
  return useQuery({
    queryKey: matchQueryKeys.ranking({
      page: params.page,
      pageSize: params.pageSize,
      sessionDurationSec: params.config.sessionDurationSec,
      enemySpawnIntervalSec: params.config.enemySpawnIntervalSec,
    }),
    queryFn: ({ signal }) =>
      fetchRanking(
        { page: params.page, pageSize: params.pageSize, config: params.config },
        signal
      ),
    enabled: params.enabled ?? true,
    staleTime: 10_000,
    retry: 1,
  });
}

export function useHistoryQuery(params: {
  playerId: string;
  page: number;
  pageSize: number;
  enabled?: boolean;
}) {
  return useQuery({
    queryKey: matchQueryKeys.history({
      playerId: params.playerId,
      page: params.page,
      pageSize: params.pageSize,
    }),
    queryFn: ({ signal }) =>
      fetchMatchHistory(
        { playerId: params.playerId, page: params.page, pageSize: params.pageSize },
        signal
      ),
    enabled: params.enabled ?? true,
    staleTime: 10_000,
    retry: 1,
  });
}

export function useSubmitMatchMutation(onPendingChange?: () => void) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (record: MatchRecord) => {
      // Persist locally as pending before sending so refresh never loses it
      upsertPendingMatch(record);
      onPendingChange?.();
      return submitMatchRecord(record);
    },
    onSuccess: (confirmed) => {
      removePendingMatch(confirmed.matchId);
      onPendingChange?.();
      void queryClient.invalidateQueries({ queryKey: matchQueryKeys.all });
    },
    onError: () => {
      // Keeps record in pending queue for manual/automatic retry
      onPendingChange?.();
    },
  });
}
