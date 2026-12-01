import { useState } from 'react';
import { Play, Settings, Trophy, History, Compass, Anchor } from 'lucide-react';
import { RankingTab } from '@/components/RankingTab';
import { HistoryTab } from '@/components/HistoryTab';
import { NetworkDebugger } from '@/components/NetworkDebugger';
import type { MatchRecord, PlayerSettings } from '@/types/game';

interface MainMenuProps {
  playerId: string;
  playerName: string;
  settings: PlayerSettings;
  lastCompletedMatch: MatchRecord | null;
  pendingMatches: MatchRecord[];
  onPlay: () => void;
  onOpenOptions: () => void;
  onRetryPending: (record: MatchRecord) => void;
  isRetryingPending: boolean;
}

export function MainMenu({
  playerId,
  playerName,
  settings,
  lastCompletedMatch,
  pendingMatches,
  onPlay,
  onOpenOptions,
  onRetryPending,
  isRetryingPending,
}: MainMenuProps) {
  const [activeTab, setActiveTab] = useState<'ranking' | 'history'>('ranking');

  return (
    <div
      data-testid="main-menu"
      className="relative flex min-h-full w-full flex-col overflow-y-auto bg-slate-950 bg-cover bg-center text-slate-100"
      style={{ backgroundImage: "url('/assets/ui_scene_background.png')" }}
    >
      <div className="absolute inset-0 bg-slate-950/65 backdrop-blur-[2px]" />

      {/* Top Bar */}
      <header className="relative z-10 flex items-center justify-between px-4 py-3 sm:px-8">
        <div className="flex items-center gap-2 text-xs font-semibold text-amber-200">
          <Anchor className="h-4 w-4 text-amber-400" />
          <span>Captain: {playerName}</span>
        </div>

        <NetworkDebugger
          pendingMatches={pendingMatches}
          onRetryPending={onRetryPending}
          isRetrying={isRetryingPending}
        />
      </header>

      {/* Main Content */}
      <main className="relative z-10 mx-auto flex w-full max-w-5xl flex-1 flex-col items-center justify-center gap-6 px-4 pb-8 pt-2 lg:flex-row lg:items-stretch">
        {/* Left Column: Title, Primary Actions & Controls Guide */}
        <section className="flex w-full max-w-md flex-col justify-between rounded-2xl border-2 border-amber-600/50 bg-slate-900/90 p-6 shadow-2xl">
          <div className="flex flex-col items-center text-center">
            <img
              src="/assets/png/retina/ui/menu/title_pirate_battle.png"
              alt="Pirate Battle"
              className="h-24 w-auto object-contain drop-shadow-lg sm:h-28"
            />
            <p className="mt-2 text-xs font-medium text-amber-200/80">
              Session: {settings.sessionDurationSec}s • Enemy Spawn: {settings.enemySpawnIntervalSec}s
            </p>
          </div>

          <div className="my-5 flex flex-col gap-3">
            <button
              type="button"
              onClick={onPlay}
              data-testid="play-button"
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-amber-500 px-6 py-3.5 text-lg font-black uppercase tracking-wider text-slate-950 shadow-lg transition hover:bg-amber-400 active:scale-[0.99] focus:outline-none focus:ring-2 focus:ring-amber-300"
            >
              <Play className="h-5 w-5 fill-current" />
              Play
            </button>

            <button
              type="button"
              onClick={onOpenOptions}
              data-testid="options-button"
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-amber-500/40 bg-slate-800/90 px-5 py-2.5 text-sm font-bold uppercase tracking-wide text-amber-100 transition hover:bg-slate-700 focus:outline-none focus:ring-2 focus:ring-amber-400"
            >
              <Settings className="h-4 w-4 text-amber-400" />
              Options
            </button>
          </div>

          {/* Controls Instructions */}
          <div className="rounded-xl border border-slate-800 bg-slate-950/80 p-3.5 text-xs">
            <div className="mb-2 flex items-center gap-1.5 font-bold uppercase tracking-wider text-amber-300">
              <Compass className="h-3.5 w-3.5" />
              <span>Ship Controls</span>
            </div>
            <ul className="space-y-1 text-slate-300">
              <li className="flex justify-between">
                <span className="text-slate-400">Sail Forward:</span>
                <kbd className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[11px] text-amber-200">
                  W / ↑
                </kbd>
              </li>
              <li className="flex justify-between">
                <span className="text-slate-400">Steer Left / Right:</span>
                <kbd className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[11px] text-amber-200">
                  A / D or ← / →
                </kbd>
              </li>
              <li className="flex justify-between">
                <span className="text-slate-400">Front Cannon:</span>
                <kbd className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[11px] text-amber-200">
                  Space
                </kbd>
              </li>
              <li className="flex justify-between">
                <span className="text-slate-400">Port / Starboard Broadside:</span>
                <kbd className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[11px] text-amber-200">
                  Q / E
                </kbd>
              </li>
              <li className="flex justify-between">
                <span className="text-slate-400">Pause / Resume:</span>
                <kbd className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[11px] text-amber-200">
                  P or Esc
                </kbd>
              </li>
            </ul>
            <p className="mt-2 border-t border-slate-800/80 pt-1.5 text-[11px] text-slate-400">
              Touch devices: use the on-screen helm and cannon buttons.
            </p>
          </div>

          {lastCompletedMatch && (
            <div
              data-testid="last-match-banner"
              className="mt-3 rounded-lg border border-emerald-500/30 bg-emerald-950/30 px-3 py-2 text-xs text-emerald-200"
            >
              Last Voyage: <strong>{lastCompletedMatch.score} pts</strong> in{' '}
              {lastCompletedMatch.durationPlayedSec}s (
              {lastCompletedMatch.endReason === 'time_up' ? 'Survived' : 'Sunk'})
            </div>
          )}
        </section>

        {/* Right Column: Ranking & Match History Tabs */}
        <section className="flex w-full flex-1 flex-col rounded-2xl border-2 border-amber-600/50 bg-slate-900/90 p-6 shadow-2xl">
          <div role="tablist" aria-label="Leaderboard and Match History" className="mb-4 flex gap-2 border-b border-slate-800 pb-3">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'ranking'}
              data-testid="tab-ranking"
              onClick={() => setActiveTab('ranking')}
              className={`flex flex-1 items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-bold transition focus:outline-none focus:ring-2 focus:ring-amber-400 ${
                activeTab === 'ranking'
                  ? 'bg-amber-500 text-slate-950 shadow'
                  : 'bg-slate-800/80 text-slate-300 hover:bg-slate-800'
              }`}
            >
              <Trophy className="h-4 w-4" />
              Ranking
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'history'}
              data-testid="tab-history"
              onClick={() => setActiveTab('history')}
              className={`flex flex-1 items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-bold transition focus:outline-none focus:ring-2 focus:ring-amber-400 ${
                activeTab === 'history'
                  ? 'bg-amber-500 text-slate-950 shadow'
                  : 'bg-slate-800/80 text-slate-300 hover:bg-slate-800'
              }`}
            >
              <History className="h-4 w-4" />
              Match History
            </button>
          </div>

          <div className="flex-1">
            {activeTab === 'ranking' ? (
              <RankingTab config={settings} currentPlayerId={playerId} />
            ) : (
              <HistoryTab playerId={playerId} />
            )}
          </div>
        </section>
      </main>
    </div>
  );
}
