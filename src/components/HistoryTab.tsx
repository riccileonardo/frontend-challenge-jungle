import { useEffect, useState } from 'react';
import { RefreshCw, ChevronLeft, ChevronRight } from 'lucide-react';
import { useHistoryQuery } from '@/api/matchApi';

interface HistoryTabProps {
  playerId: string;
}

export function HistoryTab({ playerId }: HistoryTabProps) {
  const [page, setPage] = useState(1);
  const pageSize = 5;

  const { data, isLoading, isError, error, refetch, isFetching } = useHistoryQuery({
    playerId,
    page,
    pageSize,
  });

  useEffect(() => {
    void refetch();
  }, [refetch]);

  return (
    <div data-testid="history-panel" className="space-y-3">
      <div className="flex items-center justify-between text-xs text-slate-300">
        <span>Your completed voyages</span>
        {isFetching && !isLoading && (
          <span className="text-amber-300" aria-live="polite">
            Updating...
          </span>
        )}
      </div>

      {isLoading && (
        <div
          data-testid="history-loading"
          role="status"
          className="flex h-48 items-center justify-center rounded-xl border border-slate-800 bg-slate-950/60 text-sm text-slate-300"
        >
          Loading match history...
        </div>
      )}

      {isError && (
        <div
          data-testid="history-error"
          role="alert"
          className="flex h-48 flex-col items-center justify-center gap-3 rounded-xl border border-rose-500/40 bg-rose-950/20 p-4 text-center"
        >
          <p className="text-sm font-medium text-rose-300">
            {(error as Error)?.message || 'Could not load match history.'}
          </p>
          <button
            type="button"
            onClick={() => void refetch()}
            data-testid="history-retry-btn"
            className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-500 focus:outline-none focus:ring-2 focus:ring-rose-300"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Try Again
          </button>
        </div>
      )}

      {!isLoading && !isError && data && data.items.length === 0 && (
        <div
          data-testid="history-empty"
          className="flex h-48 flex-col items-center justify-center rounded-xl border border-slate-800 bg-slate-950/60 p-4 text-center text-sm text-slate-400"
        >
          No completed matches recorded yet. Set sail to record your first score!
        </div>
      )}

      {!isLoading && !isError && data && data.items.length > 0 && (
        <>
          <div className="overflow-x-auto rounded-xl border border-slate-800 bg-slate-950/70">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-800 bg-slate-900/90 text-xs uppercase text-amber-300">
                <tr>
                  <th className="px-3 py-2.5">Date</th>
                  <th className="px-3 py-2.5 text-right">Score</th>
                  <th className="px-3 py-2.5 text-right">Duration</th>
                  <th className="px-3 py-2.5 text-right">Outcome</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {data.items.map((match) => (
                  <tr key={match.matchId} data-testid={`history-row-${match.matchId}`} className="text-slate-200">
                    <td className="px-3 py-2 text-xs text-slate-300">
                      {new Date(match.playedAt).toLocaleString()}
                    </td>
                    <td className="px-3 py-2 text-right font-bold text-emerald-400">
                      {match.score}
                    </td>
                    <td className="px-3 py-2 text-right text-xs text-slate-300">
                      {match.durationPlayedSec}s
                    </td>
                    <td className="px-3 py-2 text-right text-xs">
                      <span
                        className={`rounded-full px-2 py-0.5 font-semibold ${
                          match.endReason === 'time_up'
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : 'bg-rose-500/20 text-rose-300'
                        }`}
                      >
                        {match.endReason === 'time_up' ? 'Survived' : 'Sunk'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex items-center justify-between text-xs text-slate-300">
            <span>
              Page <strong>{data.page}</strong> of <strong>{data.totalPages}</strong> ({data.totalItems}{' '}
              matches)
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={data.page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                data-testid="history-prev-page"
                aria-label="Previous history page"
                className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1 font-semibold hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                Prev
              </button>
              <button
                type="button"
                disabled={data.page >= data.totalPages}
                onClick={() => setPage((p) => p + 1)}
                data-testid="history-next-page"
                aria-label="Next history page"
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
