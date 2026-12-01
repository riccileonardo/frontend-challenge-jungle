import { Assets, Texture } from 'pixi.js';

export interface GameTextures {
  waterTile: Texture;
  islandRock: Texture;
  islandSand: Texture;
  playerShipStages: [Texture, Texture, Texture, Texture];
  chaserShipStages: [Texture, Texture, Texture, Texture];
  shooterShipStages: [Texture, Texture, Texture, Texture];
  cannonBall: Texture;
  explosions: [Texture, Texture, Texture];
  fires: [Texture, Texture];
}

const ASSET_PATHS = {
  waterTile: '/assets/png/retina/tiles/tile_73.png',
  islandRock: '/assets/png/retina/tiles/tile_53.png',
  islandSand: '/assets/png/retina/tiles/tile_18.png',
  // Player (Black pirate flagship: intact -> light damage -> heavy damage -> wreck)
  player0: '/assets/png/retina/ships/ship_1.png',
  player1: '/assets/png/retina/ships/ship_7.png',
  player2: '/assets/png/retina/ships/ship_13.png',
  player3: '/assets/png/retina/ships/ship_19.png',
  // Chaser (Red fast raider)
  chaser0: '/assets/png/retina/ships/ship_2.png',
  chaser1: '/assets/png/retina/ships/ship_8.png',
  chaser2: '/assets/png/retina/ships/ship_14.png',
  chaser3: '/assets/png/retina/ships/ship_20.png',
  // Shooter (Blue/Green warship)
  shooter0: '/assets/png/retina/ships/ship_4.png',
  shooter1: '/assets/png/retina/ships/ship_10.png',
  shooter2: '/assets/png/retina/ships/ship_16.png',
  shooter3: '/assets/png/retina/ships/ship_22.png',
  // Projectiles & Effects
  cannonBall: '/assets/png/retina/ship_parts/cannon_ball.png',
  explosion1: '/assets/png/retina/effects/explosion_1.png',
  explosion2: '/assets/png/retina/effects/explosion_2.png',
  explosion3: '/assets/png/retina/effects/explosion_3.png',
  fire1: '/assets/png/retina/effects/fire_1.png',
  fire2: '/assets/png/retina/effects/fire_2.png',
} as const;

let cachedTextures: GameTextures | null = null;
let forceNextLoadFailure = false;

export function setSimulateAssetLoadFailure(shouldFail: boolean): void {
  forceNextLoadFailure = shouldFail;
}

export function clearCachedTextures(): void {
  cachedTextures = null;
}

export async function loadGameTextures(
  onProgress?: (percent: number) => void
): Promise<GameTextures> {
  const shouldFailSession = typeof sessionStorage !== "undefined" && sessionStorage.getItem("pirate_battle:fail_assets") === "1";
  if (forceNextLoadFailure || shouldFailSession) {
    onProgress?.(35);
    await new Promise((r) => setTimeout(r, 80));
    throw new Error("Failed to download naval texture bundle. Check your connection and retry.");
  }

  if (cachedTextures) {
    onProgress?.(100);
    return cachedTextures;
  }

  const entries = Object.entries(ASSET_PATHS);
  const loadedMap: Record<string, Texture> = {};
  let completed = 0;

  for (const [key, url] of entries) {
    const texture = await Assets.load<Texture>(url);
    loadedMap[key] = texture;
    completed += 1;
    onProgress?.(Math.round((completed / entries.length) * 100));
  }

  cachedTextures = {
    waterTile: loadedMap.waterTile,
    islandRock: loadedMap.islandRock,
    islandSand: loadedMap.islandSand,
    playerShipStages: [
      loadedMap.player0,
      loadedMap.player1,
      loadedMap.player2,
      loadedMap.player3,
    ],
    chaserShipStages: [
      loadedMap.chaser0,
      loadedMap.chaser1,
      loadedMap.chaser2,
      loadedMap.chaser3,
    ],
    shooterShipStages: [
      loadedMap.shooter0,
      loadedMap.shooter1,
      loadedMap.shooter2,
      loadedMap.shooter3,
    ],
    cannonBall: loadedMap.cannonBall,
    explosions: [loadedMap.explosion1, loadedMap.explosion2, loadedMap.explosion3],
    fires: [loadedMap.fire1, loadedMap.fire2],
  };

  return cachedTextures;
}
