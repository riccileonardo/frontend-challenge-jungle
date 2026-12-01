export interface IslandObstacle {
  id: string;
  x: number;
  y: number;
  radius: number;
}

export interface SpawnPoint {
  x: number;
  y: number;
}

export const ARENA_ISLANDS: IslandObstacle[] = [
  { id: 'island-nw', x: 320, y: 210, radius: 74 },
  { id: 'island-se', x: 960, y: 510, radius: 78 },
  { id: 'island-ne', x: 930, y: 195, radius: 56 },
  { id: 'island-sw', x: 350, y: 525, radius: 58 },
];

export const ENEMY_SPAWN_CANDIDATES: SpawnPoint[] = [
  { x: 90, y: 90 },
  { x: 640, y: 75 },
  { x: 1190, y: 90 },
  { x: 90, y: 360 },
  { x: 1190, y: 360 },
  { x: 90, y: 630 },
  { x: 640, y: 645 },
  { x: 1190, y: 630 },
];

export function resolveCircleObstacleCollision(
  x: number,
  y: number,
  entityRadius: number,
  islands: IslandObstacle[]
): { x: number; y: number; collided: boolean } {
  let nextX = x;
  let nextY = y;
  let collided = false;

  for (const island of islands) {
    const dx = nextX - island.x;
    const dy = nextY - island.y;
    const minDist = entityRadius + island.radius;
    const distSq = dx * dx + dy * dy;

    if (distSq < minDist * minDist) {
      collided = true;
      const dist = Math.sqrt(distSq) || 0.001;
      const overlap = minDist - dist;
      nextX += (dx / dist) * overlap;
      nextY += (dy / dist) * overlap;
    }
  }

  return { x: nextX, y: nextY, collided };
}

export function pointHitsIsland(
  x: number,
  y: number,
  radius: number,
  islands: IslandObstacle[]
): boolean {
  for (const island of islands) {
    const dx = x - island.x;
    const dy = y - island.y;
    const minDist = radius + island.radius;
    if (dx * dx + dy * dy <= minDist * minDist) {
      return true;
    }
  }
  return false;
}
