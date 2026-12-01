import type { GameEngine } from '../game/GameEngine';

declare global {
  interface Window {
    __PIRATE_BATTLE_DEBUG__?: {
      getEngine: () => GameEngine | null;
    };
  }
}

export {};
