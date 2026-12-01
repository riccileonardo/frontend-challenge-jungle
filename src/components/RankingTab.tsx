import { useEffect, useState } from 'react';
import { Trophy, RefreshCw, ChevronLeft, ChevronRight } from 'lucide-react';
import { useRankingQuery } from '@/api/matchApi';
import type { PlayerSettings } from '@/types/game';

interface RankingTabProps {
  config: PlayerSettings;
  currentPlayerId: string;
}

export function RankingTab({ config, currentPlayerId }: RankingTabProps) {
  const [page, setPage] = useState(1);
  const pageSize = 5;

  const configKey = `${config.sessionDurationSec}:${config.enemySpawnIntervalSec}`;
  const [prevConfigKey, setPrevConfigKey] = useState(configKey);
  if (configKey !== prevConfigKey) {
    setPrevConfigKey(configKey);
    setPage(1);
  }

  const { data, isLoading, isError, error, refetch, isFetching } = useRankingQuery({
    page,
    pageSize,
    config,
  });

  useEffect(() => {
    void refetch();
  }, [refetch]);

  return (
    <div data-testid="ranking-panel" className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-300">
        <span>
          Ruleset: <strong>{config.sessionDurationSec}s</strong> match /{' '}
          <strong>{config.enemySpawnIntervalSec}s</strong> spawn
        </span>
        {isFetching && !isLoading && (
          <span className="text-amber-300" aria-live="polite">
            Updating...
          </span>
        )}
      </div>

      {isLoading && (
        <div
          data-testid="ranking-loading"
          role="status"
          className="flex h-48 items-center justify-center rounded-xl border border-slate-800 bg-slate-950/60 text-sm text-slate-300"
        >
          Loading leaderboard...
        </div>
      )}

      {isError && (
        <div
          data-testid="ranking-error"
          role="alert"
          className="flex h-48 flex-col items-center justify-center gap-3 rounded-xl border border-rose-500/40 bg-rose-950/20 p-4 text-center"
        >
          <p className="text-sm font-medium text-rose-300">
            {(error as Error)?.message || 'Could not load ranking data.'}
          </p>
          <button
            type="button"
            onClick={() => void refetch()}
            data-testid="ranking-retry-btn"
            className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-500 focus:outline-none focus:ring-2 focus:ring-rose-300"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Try Again
          </button>
        </div>
      )}

      {!isLoading && !isError && data && data.items.length === 0 && (
        <div
          data-testid="ranking-empty"
          className="flex h-48 flex-col items-center justify-center rounded-xl border border-slate-800 bg-slate-950/60 p-4 text-center text-sm text-slate-400"
        >
          No ranking records found for this match configuration yet.
        </div>
      )}

      {!isLoading && !isError && data && data.items.length > 0 && (
        <>
          <div className="overflow-x-auto rounded-xl border border-slate-800 bg-slate-950/70">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-800 bg-slate-900/90 text-xs uppercase text-amber-300">
                <tr>
                  <th className="px-3 py-2.5">Rank</th>
                  <th className="px-3 py-2.5">Captain</th>
                  <th className="px-3 py-2.5 text-right">Score</th>
                  <th className="px-3 py-2.5 text-right">Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {data.items.map((entry) => {
                  const isMe = entry.playerId === currentPlayerId;
                  return (
                    <tr
                      key={entry.matchId}
                      data-testid={`ranking-row-${entry.rank}`}
                      className={isMe ? 'bg-amber-500/10 font-semibold text-amber-100' : 'text-slate-200'}
                    >
                      <td className="px-3 py-2">
                        <span className="inline-flex items-center gap-1 font-bold text-amber-400">
                          {entry.rank === 1 && <Trophy className="h-3.5 w-3.5 text-amber-400" />}
                          #{entry.rank}
                        </span>
                      </td>
                      <td className="px-3 py-2">
                        {entry.playerName}{' '}
                        {isMe && (
                          <span className="ml-1 rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] text-amber-300">
                            YOU
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-2 text-right font-bold text-emerald-400">
                        {entry.score}
                      </td>
                      <td className="px-3 py-2 text-right text-xs text-slate-400">
                        {entry.durationPlayedSec}s
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="flex items-center justify-between text-xs text-slate-300">
            <span>
              Page <strong>{data.page}</strong> of <strong>{data.totalPages}</strong> ({data.totalItems}{' '}
              entries)
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={data.page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                data-testid="ranking-prev-page"
                aria-label="Previous ranking page"
                className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1 font-semibold hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                Prev
              </button>
              <button
                type="button"
                disabled={data.page >= data.totalPages}
                onClick={() => setPage((p) => p + 1)}
                data-testid="ranking-next-page"
                aria-label="Next ranking page"
                className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1 font-semibold hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-40"
              >
                Next
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
