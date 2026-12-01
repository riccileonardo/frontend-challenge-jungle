import type { MatchEndReason } from '@/types/game';

export type GameLifecycleStatus =
  | 'loading'
  | 'load_error'
  | 'playing'
  | 'paused'
  | 'ended';

export type PauseReason = 'manual' | 'focus_lost' | null;

export interface HudSnapshot {
  status: GameLifecycleStatus;
  loadProgress: number; // 0 to 100
  loadError: string | null;
  hp: number;
  maxHp: number;
  score: number;
  timeRemainingSec: number;
  durationPlayedSec: number;
  isPaused: boolean;
  pauseReason: PauseReason;
  endReason: MatchEndReason | null;
  frontCooldownRatio: number; // 0 = ready, 1 = full cooldown
  leftCooldownRatio: number;
  rightCooldownRatio: number;
  enemyCount: number;
}

type Listener = () => void;

export class GameStore {
  private snapshot: HudSnapshot;
  private listeners = new Set<Listener>();

  constructor(initial: HudSnapshot) {
    this.snapshot = initial;
  }

  public getSnapshot = (): HudSnapshot => {
    return this.snapshot;
  };

  public subscribe = (listener: Listener): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  public update(partial: Partial<HudSnapshot>): void {
    let changed = false;
    for (const key of Object.keys(partial) as (keyof HudSnapshot)[]) {
      if (this.snapshot[key] !== partial[key]) {
        changed = true;
        break;
      }
    }
    if (!changed) return;

    this.snapshot = { ...this.snapshot, ...partial };
    this.listeners.forEach((listener) => listener());
  }
}
