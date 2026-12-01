import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Wifi, RotateCcw, RefreshCw, AlertTriangle } from 'lucide-react';
import {
  getActiveScenario,
  NETWORK_SCENARIOS,
  setActiveScenario,
  type NetworkScenarioId,
} from '@/mocks/scenarios';
import { resetMockDatabase } from '@/mocks/handlers';
import { matchQueryKeys } from '@/api/matchApi';
import type { MatchRecord } from '@/types/game';

interface NetworkDebuggerProps {
  pendingMatches: MatchRecord[];
  onRetryPending: (record: MatchRecord) => void;
  isRetrying: boolean;
}

export function NetworkDebugger({
  pendingMatches,
  onRetryPending,
  isRetrying,
}: NetworkDebuggerProps) {
  const [open, setOpen] = useState(false);
  const [scenario, setScenario] = useState<NetworkScenarioId>(() => getActiveScenario());
  const queryClient = useQueryClient();

  useEffect(() => {
    const sync = () => setScenario(getActiveScenario());
    window.addEventListener('msw:scenario-change', sync);
    return () => window.removeEventListener('msw:scenario-change', sync);
  }, []);

  const handleSelectScenario = (next: NetworkScenarioId) => {
    setActiveScenario(next);
    setScenario(next);
    void queryClient.invalidateQueries({ queryKey: matchQueryKeys.all });
  };

  const handleResetAll = () => {
    resetMockDatabase();
    setActiveScenario('normal');
    setScenario('normal');
    void queryClient.invalidateQueries({ queryKey: matchQueryKeys.all });
  };

  const currentInfo = NETWORK_SCENARIOS.find((s) => s.id === scenario);

  return (
    <div className="relative z-40">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-label="Network simulation settings"
        data-testid="network-scenario-toggle"
        className="flex items-center gap-2 rounded-lg border border-amber-500/40 bg-slate-900/90 px-3 py-1.5 text-xs font-semibold text-amber-200 shadow-md backdrop-blur transition hover:border-amber-400 hover:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-400"
      >
        <Wifi className="h-3.5 w-3.5 text-amber-400" />
        <span>API: {currentInfo?.label ?? scenario}</span>
        {pendingMatches.length > 0 && (
          <span
            data-testid="pending-badge"
            className="ml-1 inline-flex items-center rounded-full bg-rose-600 px-1.5 py-0.5 text-[10px] font-bold text-white"
          >
            {pendingMatches.length} pending
          </span>
        )}
      </button>

      {open && (
        <div
          role="region"
          aria-label="MSW Network Scenario Simulator"
          data-testid="network-scenario-panel"
          className="absolute right-0 mt-2 w-80 rounded-xl border border-amber-500/40 bg-slate-950/95 p-4 text-left text-slate-100 shadow-2xl backdrop-blur"
        >
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-sm font-bold text-amber-300">MSW Network Scenarios</h3>
            <button
              type="button"
              onClick={handleResetAll}
              data-testid="network-reset-btn"
              className="inline-flex items-center gap-1 rounded bg-slate-800 px-2 py-1 text-xs font-medium text-slate-200 hover:bg-slate-700 focus:outline-none focus:ring-2 focus:ring-amber-400"
            >
              <RotateCcw className="h-3 w-3" />
              Reset State
            </button>
          </div>

          <label htmlFor="msw-scenario-select" className="block text-xs font-medium text-slate-300">
            Active Scenario
          </label>
          <select
            id="msw-scenario-select"
            data-testid="network-scenario-select"
            value={scenario}
            onChange={(e) => handleSelectScenario(e.target.value as NetworkScenarioId)}
            className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-100 focus:border-amber-400 focus:outline-none focus:ring-2 focus:ring-amber-400"
          >
            {NETWORK_SCENARIOS.map((item) => (
              <option key={item.id} value={item.id}>
                {item.label}
              </option>
            ))}
          </select>

          {currentInfo && (
            <p className="mt-1.5 text-[11px] leading-snug text-slate-400">
              {currentInfo.description}
            </p>
          )}

          {pendingMatches.length > 0 && (
            <div className="mt-3 border-t border-slate-800 pt-3">
              <div className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-amber-300">
                <AlertTriangle className="h-3.5 w-3.5 text-rose-400" />
                <span>Pending Match Uploads ({pendingMatches.length})</span>
              </div>
              <ul className="space-y-1.5">
                {pendingMatches.map((match) => (
                  <li
                    key={match.matchId}
                    className="flex items-center justify-between rounded bg-slate-900 px-2 py-1.5 text-xs"
                  >
                    <span>
                      Score: <strong>{match.score}</strong> ({match.durationPlayedSec}s)
                    </span>
                    <button
                      type="button"
                      disabled={isRetrying}
                      onClick={() => onRetryPending(match)}
                      data-testid={`retry-pending-${match.matchId}`}
                      className="inline-flex items-center gap-1 rounded bg-amber-600 px-2 py-0.5 text-[11px] font-semibold text-white hover:bg-amber-500 disabled:opacity-50"
                    >
                      <RefreshCw className={`h-3 w-3 ${isRetrying ? 'animate-spin' : ''}`} />
                      Retry
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
