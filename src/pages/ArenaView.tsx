import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Pause, Play, RotateCcw, Home, Volume2, VolumeX, RefreshCw } from 'lucide-react';
import { GameEngine, type MatchSummaryResult } from '@/game/engine/GameEngine';
import { setSimulateAssetLoadFailure } from '@/game/renderer/AssetLoader';
import { GameStore, type HudSnapshot } from '@/game/bridge/GameStore';
import { TouchControls } from '@/components/TouchControls';
import { ResultModal } from '@/components/ResultModal';
import type { MatchRecord, PlayerSettings } from '@/types/game';

interface ArenaViewProps {
  settings: PlayerSettings;
  playerId: string;
  playerName: string;
  onMatchRecorded: (record: MatchRecord) => void;
  submissionStatus: 'submitting' | 'saved' | 'error';
  submissionError: string | null;
  onRetrySubmit: (record: MatchRecord) => void;
  onExitToMenu: () => void;
}

declare global {
  interface Window {
    __PIRATE_BATTLE_DEBUG__?: {
      getEngine: () => GameEngine | null;
      setSimulateAssetLoadFailure: (shouldFail: boolean) => void;
    };
  }
}

const FALLBACK_SNAPSHOT: HudSnapshot = {
  status: 'loading',
  loadProgress: 0,
  loadError: null,
  hp: 100,
  maxHp: 100,
  score: 0,
  timeRemainingSec: 90,
  durationPlayedSec: 0,
  isPaused: false,
  pauseReason: null,
  endReason: null,
  frontCooldownRatio: 0,
  leftCooldownRatio: 0,
  rightCooldownRatio: 0,
  enemyCount: 0,
};

const fallbackStore = new GameStore(FALLBACK_SNAPSHOT);

export function ArenaView({
  settings,
  playerId,
  playerName,
  onMatchRecorded,
  submissionStatus,
  submissionError,
  onRetrySubmit,
  onExitToMenu,
}: ArenaViewProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const [engineInstance, setEngineInstance] = useState<GameEngine | null>(null);
  const [muted, setMuted] = useState(false);
  const [completedRecord, setCompletedRecord] = useState<MatchRecord | null>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const urlParams = new URLSearchParams(window.location.search);
    const seedParam = urlParams.get('seed');
    const parsedSeed = seedParam !== null ? Number(seedParam) : undefined;

    const handleComplete = (summary: MatchSummaryResult) => {
      if (summary.endReason === 'abandoned') return;
      const record: MatchRecord = {
        matchId: crypto.randomUUID(),
        playerId,
        playerName,
        playedAt: new Date().toISOString(),
        score: summary.score,
        durationPlayedSec: summary.durationPlayedSec,
        endReason: summary.endReason,
        configSnapshot: summary.configSnapshot,
      };
      setCompletedRecord(record);
      onMatchRecorded(record);
    };

    const engine = new GameEngine({
      settings,
      seed: Number.isFinite(parsedSeed) ? parsedSeed : undefined,
      onMatchComplete: handleComplete,
    });

    engineRef.current = engine;
    setEngineInstance(engine);
    window.__PIRATE_BATTLE_DEBUG__ = {
      getEngine: () => engineRef.current,
      setSimulateAssetLoadFailure,
    };

    void engine.mount(host);

    return () => {
      engine.destroy();
      if (engineRef.current === engine) {
        engineRef.current = null;
      }
      setEngineInstance(null);
    };
    // Snapshot settings at match start; subsequent option changes apply to new matches
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const activeStore = engineInstance?.store ?? fallbackStore;
  const hud = useSyncExternalStore(activeStore.subscribe, activeStore.getSnapshot);

  const handleToggleMute = () => {
    const next = !muted;
    setMuted(next);
    engineRef.current?.sound.setMuted(next);
  };

  const handleRestart = () => {
    setCompletedRecord(null);
    engineRef.current?.startNewSession();
  };

  const handleRetryLoad = () => {
    if (hostRef.current && engineRef.current) {
      void engineRef.current.retryLoad(hostRef.current);
    }
  };

  const hpPercent = Math.max(0, Math.min(100, Math.round((hud.hp / hud.maxHp) * 100)));

  return (
    <div
      data-testid="arena-screen"
      className="relative flex h-full w-full flex-col overflow-hidden bg-slate-950 text-slate-100"
    >
      {/* Top Semantic HUD */}
      <header
        aria-label="Battle HUD"
        className="relative z-20 flex flex-wrap items-center justify-between gap-2 border-b border-amber-500/30 bg-slate-900/90 px-3 py-2 backdrop-blur sm:px-6"
      >
        {/* Health Bar */}
        <div className="flex items-center gap-2.5">
          <img
            src="/assets/png/retina/ui/hud/icon_heart.png"
            alt="Hull Integrity"
            className="h-6 w-6"
          />
          <div className="w-32 sm:w-44">
            <div className="mb-0.5 flex justify-between text-xs font-bold">
              <span>Hull</span>
              <span data-testid="hud-hp">
                {hud.hp}/{hud.maxHp}
              </span>
            </div>
            <div
              role="progressbar"
              aria-label="Ship health"
              aria-valuenow={hud.hp}
              aria-valuemin={0}
              aria-valuemax={hud.maxHp}
              className="h-2.5 w-full overflow-hidden rounded-full bg-slate-800"
            >
              <div
                className={`h-full transition-all duration-150 ${
                  hpPercent > 50
                    ? 'bg-emerald-500'
                    : hpPercent > 25
                      ? 'bg-amber-500'
                      : 'bg-rose-500'
                }`}
                style={{ width: `${hpPercent}%` }}
              />
            </div>
          </div>
        </div>

        {/* Score & Timer */}
        <div className="flex items-center gap-4 sm:gap-6">
          <div className="flex items-center gap-1.5">
            <img
              src="/assets/png/retina/ui/hud/icon_score.png"
              alt="Score"
              className="h-6 w-6"
            />
            <span className="text-xs uppercase text-slate-400">Score:</span>
            <span data-testid="hud-score" className="text-lg font-black text-emerald-400">
              {hud.score}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <img
              src="/assets/png/retina/ui/hud/icon_time.png"
              alt="Time Left"
              className="h-6 w-6"
            />
            <span className="text-xs uppercase text-slate-400">Time:</span>
            <span
              data-testid="hud-time"
              className={`text-lg font-black tabular-nums ${
                hud.timeRemainingSec <= 10 ? 'text-rose-400' : 'text-amber-300'
              }`}
            >
              {hud.timeRemainingSec}s
            </span>
          </div>
        </div>

        {/* Quick Actions */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleToggleMute}
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            className="rounded-lg border border-slate-700 bg-slate-800 p-2 text-slate-200 hover:bg-slate-700 focus:outline-none focus:ring-2 focus:ring-amber-400"
          >
            {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>

          <button
            type="button"
            onClick={() => (hud.isPaused ? engineRef.current?.resume() : engineRef.current?.pause('manual'))}
            disabled={hud.status !== 'playing' && hud.status !== 'paused'}
            aria-label={hud.isPaused ? 'Resume match' : 'Pause match'}
            data-testid="hud-pause-btn"
            className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-slate-800 px-3 py-1.5 text-xs font-bold text-amber-200 hover:bg-slate-700 disabled:opacity-40 focus:outline-none focus:ring-2 focus:ring-amber-400"
          >
            {hud.isPaused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
            <span>{hud.isPaused ? 'Resume' : 'Pause'}</span>
          </button>

          <button
            type="button"
            onClick={onExitToMenu}
            data-testid="hud-abandon-btn"
            className="inline-flex items-center gap-1 rounded-lg border border-rose-500/40 bg-rose-950/50 px-3 py-1.5 text-xs font-bold text-rose-200 hover:bg-rose-900/60 focus:outline-none focus:ring-2 focus:ring-rose-400"
          >
            <Home className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Abandon</span>
          </button>
        </div>
      </header>

      {/* Canvas Viewport */}
      <div className="relative flex flex-1 items-center justify-center overflow-hidden bg-sky-950">
        <div ref={hostRef} className="h-full w-full" />

        {/* Asset Loading Overlay */}
        {hud.status === 'loading' && (
          <div
            data-testid="asset-loading-overlay"
            role="status"
            aria-live="polite"
            className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-slate-950/90 p-6 text-center"
          >
            <p className="text-lg font-extrabold text-amber-300">Charting the Waters...</p>
            <div className="mt-3 h-3 w-64 overflow-hidden rounded-full bg-slate-800">
              <div
                className="h-full bg-amber-500 transition-all duration-150"
                style={{ width: `${hud.loadProgress}%` }}
              />
            </div>
            <p data-testid="asset-load-percent" className="mt-2 text-xs text-slate-300">
              {hud.loadProgress}%
            </p>
          </div>
        )}

        {/* Asset Load Failure Overlay */}
        {hud.status === 'load_error' && (
          <div
            data-testid="asset-error-overlay"
            role="alert"
            className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-4 bg-slate-950/95 p-6 text-center"
          >
            <p className="max-w-md text-sm font-semibold text-rose-300">
              {hud.loadError || 'Failed to load game assets.'}
            </p>
            <div className="flex gap-3">
              <button
                type="button"
                onClick={handleRetryLoad}
                data-testid="asset-retry-btn"
                className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-4 py-2 text-sm font-bold text-slate-950 hover:bg-amber-400"
              >
                <RefreshCw className="h-4 w-4" />
                Retry Loading
              </button>
              <button
                type="button"
                onClick={onExitToMenu}
                className="rounded-lg border border-slate-700 bg-slate-800 px-4 py-2 text-sm font-semibold text-slate-200 hover:bg-slate-700"
              >
                Main Menu
              </button>
            </div>
          </div>
        )}

        {/* Pause Overlay */}
        {hud.status === 'paused' && (
          <div
            data-testid="pause-overlay"
            role="dialog"
            aria-modal="true"
            aria-labelledby="pause-title"
            className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm"
          >
            <div className="w-full max-w-sm rounded-2xl border-2 border-amber-500/60 bg-slate-900 p-6 text-center shadow-2xl">
              <h2 id="pause-title" className="text-2xl font-black uppercase text-amber-300">
                Match Paused
              </h2>
              <p className="mt-1 text-xs text-slate-300">
                {hud.pauseReason === 'focus_lost'
                  ? 'Paused automatically because the window lost focus.'
                  : 'Simulation, timers, and weapon cooldowns are suspended.'}
              </p>

              <div className="mt-5 flex flex-col gap-2.5">
                <button
                  type="button"
                  onClick={() => engineRef.current?.resume()}
                  data-testid="resume-btn"
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-amber-500 px-4 py-3 text-sm font-black uppercase text-slate-950 hover:bg-amber-400 focus:outline-none focus:ring-2 focus:ring-amber-300"
                >
                  <Play className="h-4 w-4 fill-current" />
                  Resume Battle
                </button>

                <button
                  type="button"
                  onClick={handleRestart}
                  data-testid="pause-restart-btn"
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-800 px-4 py-2.5 text-sm font-bold text-slate-200 hover:bg-slate-700"
                >
                  <RotateCcw className="h-4 w-4" />
                  Restart Match
                </button>

                <button
                  type="button"
                  onClick={onExitToMenu}
                  data-testid="pause-exit-btn"
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-rose-500/40 bg-rose-950/40 px-4 py-2.5 text-sm font-bold text-rose-200 hover:bg-rose-900/50"
                >
                  <Home className="h-4 w-4" />
                  Abandon to Menu
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Touch Controls (active during gameplay) */}
        {hud.status === 'playing' && (
          <TouchControls
            onControlChange={(control, active) => {
              engineRef.current?.input.setTouchControl(control, active);
            }}
          />
        )}
      </div>

      {/* Match Result Dialog */}
      {hud.status === 'ended' && completedRecord && (
        <ResultModal
          record={completedRecord}
          submissionStatus={submissionStatus}
          submissionError={submissionError}
          onRetrySubmit={() => onRetrySubmit(completedRecord)}
          onPlayAgain={handleRestart}
          onMainMenu={onExitToMenu}
        />
      )}
    </div>
  );
}
