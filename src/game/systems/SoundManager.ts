const SOUND_FILES = {
  cannon_front: '/assets/sounds/cannon_fire_1.wav',
  cannon_broadside: '/assets/sounds/cannon_broadside.wav',
  cannon_enemy: '/assets/sounds/cannon_fire_3.wav',
  wood_hit: '/assets/sounds/ship_wood_hit_1.wav',
  water_hit: '/assets/sounds/cannonball_water_hit_1.wav',
  ship_collision: '/assets/sounds/ship_collision.wav',
  explosion: '/assets/sounds/ship_explosion_1.wav',
  score: '/assets/sounds/score_point.wav',
  game_start: '/assets/sounds/game_start.wav',
  game_pause: '/assets/sounds/game_pause.wav',
  game_resume: '/assets/sounds/game_resume.wav',
  game_over: '/assets/sounds/game_over.wav',
  game_complete: '/assets/sounds/game_complete.wav',
} as const;

export type SoundEffectId = keyof typeof SOUND_FILES;

export class SoundManager {
  private muted = false;
  private pool = new Map<SoundEffectId, HTMLAudioElement>();

  constructor() {
    if (typeof Audio !== 'undefined') {
      (Object.keys(SOUND_FILES) as SoundEffectId[]).forEach((key) => {
        const audio = new Audio(SOUND_FILES[key]);
        audio.preload = 'none';
        audio.volume = 0.35;
        this.pool.set(key, audio);
      });
    }
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public play(id: SoundEffectId): void {
    if (this.muted) return;
    const base = this.pool.get(id);
    if (!base) return;
    try {
      const clone = base.cloneNode() as HTMLAudioElement;
      clone.volume = base.volume;
      void clone.play().catch(() => {
        // Ignore autoplay policy rejections before user interaction
      });
    } catch {
      // Ignore in headless/non-audio environments
    }
  }
}
