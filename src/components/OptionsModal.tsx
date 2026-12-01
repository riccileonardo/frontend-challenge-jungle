import { useEffect, useRef, useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import { DEFAULT_GAME_CONFIG } from '@/game/config/gameConfig';
import type { PlayerSettings } from '@/types/game';

interface OptionsModalProps {
  isOpen: boolean;
  settings: PlayerSettings;
  onSave: (next: PlayerSettings) => void;
  onClose: () => void;
}

export function OptionsModal({ isOpen, settings, onSave, onClose }: OptionsModalProps) {
  const { sessionDurationSec: durationBounds, enemySpawnIntervalSec: spawnBounds } =
    DEFAULT_GAME_CONFIG.settingsBounds;

  const [durationInput, setDurationInput] = useState(String(settings.sessionDurationSec));
  const [spawnInput, setSpawnInput] = useState(String(settings.enemySpawnIntervalSec));
  const [errors, setErrors] = useState<{ duration?: string; spawn?: string }>({});
  const dialogRef = useRef<HTMLDivElement>(null);
  const firstInputRef = useRef<HTMLInputElement>(null);

  const [prevIsOpen, setPrevIsOpen] = useState(isOpen);
  if (isOpen !== prevIsOpen) {
    setPrevIsOpen(isOpen);
    if (isOpen) {
      setDurationInput(String(settings.sessionDurationSec));
      setSpawnInput(String(settings.enemySpawnIntervalSec));
      setErrors({});
    }
  }

  useEffect(() => {
    if (isOpen) {
      const timer = setTimeout(() => firstInputRef.current?.focus(), 0);
      return () => clearTimeout(timer);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const parsedDuration = Number(durationInput);
    const parsedSpawn = Number(spawnInput);
    const nextErrors: { duration?: string; spawn?: string } = {};

    if (
      !Number.isFinite(parsedDuration) ||
      parsedDuration < durationBounds.min ||
      parsedDuration > durationBounds.max
    ) {
      nextErrors.duration = `Game session time must be between ${durationBounds.min} and ${durationBounds.max} seconds.`;
    }

    if (
      !Number.isFinite(parsedSpawn) ||
      parsedSpawn < spawnBounds.min ||
      parsedSpawn > spawnBounds.max
    ) {
      nextErrors.spawn = `Enemy spawn time must be between ${spawnBounds.min} and ${spawnBounds.max} seconds.`;
    }

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    onSave({
      sessionDurationSec: Math.round(parsedDuration),
      enemySpawnIntervalSec: Number(parsedSpawn.toFixed(1)),
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm"
      role="presentation"
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="options-modal-title"
        data-testid="options-modal"
        className="w-full max-w-md rounded-2xl border-2 border-amber-600/60 bg-slate-900 p-6 text-slate-100 shadow-2xl"
      >
        <div className="mb-5 flex items-center justify-between border-b border-slate-800 pb-3">
          <h2 id="options-modal-title" className="text-xl font-extrabold tracking-wide text-amber-300">
            Options
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close options"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white focus:outline-none focus:ring-2 focus:ring-amber-400"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="space-y-5">
          <div>
            <label
              htmlFor="session-duration-input"
              className="block text-sm font-semibold text-amber-100"
            >
              Game session time (seconds)
            </label>
            <p id="session-duration-help" className="mt-0.5 text-xs text-slate-400">
              Allowed range: {durationBounds.min}s to {durationBounds.max}s.
            </p>
            <input
              ref={firstInputRef}
              id="session-duration-input"
              data-testid="session-duration-input"
              type="number"
              min={durationBounds.min}
              max={durationBounds.max}
              step={1}
              value={durationInput}
              onChange={(e) => setDurationInput(e.target.value)}
              aria-describedby="session-duration-help session-duration-error"
              aria-invalid={Boolean(errors.duration)}
              className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-base font-medium text-white focus:border-amber-400 focus:outline-none focus:ring-2 focus:ring-amber-400"
            />
            {errors.duration && (
              <p
                id="session-duration-error"
                role="alert"
                data-testid="session-duration-error"
                className="mt-1 text-xs font-medium text-rose-400"
              >
                {errors.duration}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="spawn-interval-input"
              className="block text-sm font-semibold text-amber-100"
            >
              Enemy spawn time (seconds)
            </label>
            <p id="spawn-interval-help" className="mt-0.5 text-xs text-slate-400">
              Allowed range: {spawnBounds.min}s to {spawnBounds.max}s.
            </p>
            <input
              id="spawn-interval-input"
              data-testid="spawn-interval-input"
              type="number"
              min={spawnBounds.min}
              max={spawnBounds.max}
              step={0.5}
              value={spawnInput}
              onChange={(e) => setSpawnInput(e.target.value)}
              aria-describedby="spawn-interval-help spawn-interval-error"
              aria-invalid={Boolean(errors.spawn)}
              className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-base font-medium text-white focus:border-amber-400 focus:outline-none focus:ring-2 focus:ring-amber-400"
            />
            {errors.spawn && (
              <p
                id="spawn-interval-error"
                role="alert"
                data-testid="spawn-interval-error"
                className="mt-1 text-xs font-medium text-rose-400"
              >
                {errors.spawn}
              </p>
            )}
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-700 bg-slate-800 px-4 py-2 text-sm font-semibold text-slate-200 hover:bg-slate-700 focus:outline-none focus:ring-2 focus:ring-amber-400"
            >
              Cancel
            </button>
            <button
              type="submit"
              data-testid="save-options-btn"
              className="rounded-lg bg-amber-500 px-5 py-2 text-sm font-bold text-slate-950 shadow hover:bg-amber-400 focus:outline-none focus:ring-2 focus:ring-amber-300"
            >
              Save Options
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
