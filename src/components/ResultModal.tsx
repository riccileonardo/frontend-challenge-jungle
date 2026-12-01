import { RotateCcw, Home, CheckCircle2, AlertCircle, Loader2 } from 'lucide-react';
import type { MatchRecord } from '@/types/game';

interface ResultModalProps {
  record: MatchRecord;
  submissionStatus: 'submitting' | 'saved' | 'error';
  submissionError: string | null;
  onRetrySubmit: () => void;
  onPlayAgain: () => void;
  onMainMenu: () => void;
}

export function ResultModal({
  record,
  submissionStatus,
  submissionError,
  onRetrySubmit,
  onPlayAgain,
  onMainMenu,
}: ResultModalProps) {
  const isVictory = record.endReason === 'time_up';

  return (
    <div
      data-testid="result-modal"
      role="dialog"
      aria-modal="true"
      aria-labelledby="result-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-4 backdrop-blur-sm"
    >
      <div className="w-full max-w-md rounded-2xl border-2 border-amber-500/60 bg-slate-900 p-6 text-slate-100 shadow-2xl">
        <div className="text-center">
          <span
            className={`inline-block rounded-full px-3 py-1 text-xs font-bold uppercase tracking-wider ${
              isVictory
                ? 'bg-emerald-500/20 text-emerald-300'
                : 'bg-rose-500/20 text-rose-300'
            }`}
          >
            {isVictory ? 'Time Complete — Survived!' : 'Ship Destroyed!'}
          </span>

          <h2
            id="result-modal-title"
            className="mt-2 text-2xl font-black uppercase tracking-wide text-amber-300"
          >
            Voyage Summary
          </h2>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-3 rounded-xl border border-slate-800 bg-slate-950/80 p-4 text-center">
          <div>
            <p className="text-xs uppercase text-slate-400">Total Score</p>
            <p data-testid="result-score" className="mt-1 text-3xl font-black text-emerald-400">
              {record.score}
            </p>
          </div>
          <div>
            <p className="text-xs uppercase text-slate-400">Time Played</p>
            <p data-testid="result-duration" className="mt-1 text-3xl font-black text-amber-300">
              {record.durationPlayedSec}s
            </p>
          </div>
        </div>

        {/* Recording Status */}
        <div
          data-testid="result-sync-status"
          aria-live="polite"
          className="mt-4 rounded-xl border border-slate-800 bg-slate-950/60 p-3 text-xs"
        >
          {submissionStatus === 'submitting' && (
            <div className="flex items-center gap-2 text-amber-300">
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Recording match to leaderboard and history...</span>
            </div>
          )}

          {submissionStatus === 'saved' && (
            <div className="flex items-center gap-2 text-emerald-300">
              <CheckCircle2 className="h-4 w-4" />
              <span>Match recorded successfully!</span>
            </div>
          )}

          {submissionStatus === 'error' && (
            <div className="space-y-2 text-rose-300">
              <div className="flex items-center gap-2">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>
                  {submissionError || 'Failed to sync match. Saved locally for retry.'}
                </span>
              </div>
              <button
                type="button"
                onClick={onRetrySubmit}
                data-testid="result-retry-submit-btn"
                className="rounded bg-rose-600 px-3 py-1 text-xs font-bold text-white hover:bg-rose-500"
              >
                Retry Upload
              </button>
            </div>
          )}
        </div>

        <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
          <button
            type="button"
            onClick={onPlayAgain}
            data-testid="play-again-btn"
            className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-amber-500 px-4 py-3 text-sm font-black uppercase tracking-wide text-slate-950 shadow hover:bg-amber-400 focus:outline-none focus:ring-2 focus:ring-amber-300"
          >
            <RotateCcw className="h-4 w-4" />
            Play Again
          </button>

          <button
            type="button"
            onClick={onMainMenu}
            data-testid="main-menu-btn"
            className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-800 px-4 py-3 text-sm font-bold uppercase tracking-wide text-slate-100 hover:bg-slate-700 focus:outline-none focus:ring-2 focus:ring-amber-400"
          >
            <Home className="h-4 w-4" />
            Main Menu
          </button>
        </div>
      </div>
    </div>
  );
}
