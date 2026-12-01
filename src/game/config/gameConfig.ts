export interface ShipStatsConfig {
  maxHp: number;
  moveSpeed: number; // pixels per second
  rotationSpeed: number; // radians per second
  collisionRadius: number; // pixels
}

export interface WeaponConfig {
  cooldownMs: number;
  damage: number;
  projectileSpeed: number; // pixels per second
  projectileRange: number; // max distance in pixels
  projectileRadius: number;
}

export interface EnemyConfig extends ShipStatsConfig {
  scoreValue: number;
  contactDamage?: number;
  attackRange?: number;
  preferredDistance?: number;
  weapon?: WeaponConfig;
}

export interface GameplaySettings {
  sessionDurationSec: number; // 60 - 180
  enemySpawnIntervalSec: number; // 1.5 - 15.0
}

export interface GameConfig {
  arena: {
    width: number;
    height: number;
    tileSize: number;
    minSpawnDistanceFromPlayer: number;
  };
  settingsBounds: {
    sessionDurationSec: { min: number; max: number; default: number; step: number };
    enemySpawnIntervalSec: { min: number; max: number; default: number; step: number };
  };
  player: ShipStatsConfig & {
    frontWeapon: WeaponConfig;
    broadsideWeapon: WeaponConfig & {
      spreadOffsetPx: number;
    };
  };
  enemies: {
    chaser: EnemyConfig;
    shooter: EnemyConfig;
    spawnWeights: {
      chaser: number;
      shooter: number;
    };
  };
}

export const DEFAULT_GAME_CONFIG: GameConfig = {
  arena: {
    width: 1280,
    height: 720,
    tileSize: 64,
    minSpawnDistanceFromPlayer: 260,
  },
  settingsBounds: {
    sessionDurationSec: { min: 60, max: 180, default: 90, step: 15 },
    enemySpawnIntervalSec: { min: 1.5, max: 15, default: 4, step: 0.5 },
  },
  player: {
    maxHp: 100,
    moveSpeed: 210,
    rotationSpeed: 2.8,
    collisionRadius: 26,
    frontWeapon: {
      cooldownMs: 450,
      damage: 35,
      projectileSpeed: 520,
      projectileRange: 620,
      projectileRadius: 6,
    },
    broadsideWeapon: {
      cooldownMs: 1200,
      damage: 25,
      projectileSpeed: 460,
      projectileRange: 440,
      projectileRadius: 6,
      spreadOffsetPx: 18,
    },
  },
  enemies: {
    chaser: {
      maxHp: 60,
      moveSpeed: 155,
      rotationSpeed: 2.6,
      collisionRadius: 24,
      scoreValue: 1,
      contactDamage: 25,
    },
    shooter: {
      maxHp: 80,
      moveSpeed: 115,
      rotationSpeed: 2.1,
      collisionRadius: 26,
      scoreValue: 1,
      attackRange: 380,
      preferredDistance: 270,
      weapon: {
        cooldownMs: 1800,
        damage: 15,
        projectileSpeed: 380,
        projectileRange: 460,
        projectileRadius: 6,
      },
    },
    spawnWeights: {
      chaser: 0.6,
      shooter: 0.4,
    },
  },
};
