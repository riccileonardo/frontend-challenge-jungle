import { Application, Container, Graphics, Sprite, TilingSprite, type Texture } from 'pixi.js';
import { DEFAULT_GAME_CONFIG, type GameConfig } from '@/game/config/gameConfig';
import { GameStore, type PauseReason } from '@/game/bridge/GameStore';
import { loadGameTextures, setSimulateAssetLoadFailure, type GameTextures } from '@/game/renderer/AssetLoader';
import {
  ARENA_ISLANDS,
  ENEMY_SPAWN_CANDIDATES,
  pointHitsIsland,
  resolveCircleObstacleCollision,
} from '@/game/entities/ArenaMap';
import { InputController } from '@/game/systems/InputController';
import { SoundManager } from '@/game/systems/SoundManager';
import { SeededRng } from './SeededRng';
import type { EnemyType, MatchEndReason, PlayerSettings } from '@/types/game';

interface ShipEntity {
  id: string;
  x: number;
  y: number;
  rotation: number; // radians, 0 = right (+X)
  hp: number;
  maxHp: number;
  radius: number;
  container: Container;
  sprite: Sprite;
  hpFill: Graphics;
  hitFlashTimerMs: number;
}

interface PlayerEntity extends ShipEntity {
  frontCooldownMs: number;
  leftCooldownMs: number;
  rightCooldownMs: number;
}

interface EnemyEntity extends ShipEntity {
  type: EnemyType;
  shootCooldownMs: number;
}

interface ProjectileEntity {
  id: string;
  owner: 'player' | 'enemy';
  x: number;
  y: number;
  vx: number;
  vy: number;
  damage: number;
  radius: number;
  distanceTraveled: number;
  maxRange: number;
  sprite: Sprite;
}

interface ExplosionEffect {
  sprite: Sprite;
  elapsedMs: number;
  durationMs: number;
}

export interface MatchSummaryResult {
  score: number;
  durationPlayedSec: number;
  endReason: MatchEndReason;
  configSnapshot: PlayerSettings;
}

export class GameEngine {
  public readonly store: GameStore;
  public readonly input: InputController;
  public readonly sound: SoundManager;

  private readonly config: GameConfig;
  private readonly settings: PlayerSettings;
  private readonly onMatchComplete?: (result: MatchSummaryResult) => void;

  private app: Application | null = null;
  private textures: GameTextures | null = null;
  private rng: SeededRng;
  private destroyed = false;

  // Scene layers
  private worldLayer = new Container();
  private projectileLayer = new Container();
  private entityLayer = new Container();
  private fxLayer = new Container();

  // Simulation state
  private player: PlayerEntity | null = null;
  private enemies: EnemyEntity[] = [];
  private projectiles: ProjectileEntity[] = [];
  private explosions: ExplosionEffect[] = [];

  private score = 0;
  private elapsedMatchMs = 0;
  private spawnTimerMs = 0;
  private nextEntityId = 1;
  private isPaused = false;
  private pauseReason: PauseReason = null;
  private isEnded = false;
  private endReason: MatchEndReason | null = null;
  private lastHudSyncMs = 0;

  constructor(options: {
    settings: PlayerSettings;
    config?: GameConfig;
    seed?: number;
    onMatchComplete?: (result: MatchSummaryResult) => void;
  }) {
    this.config = options.config ?? DEFAULT_GAME_CONFIG;
    this.settings = { ...options.settings };
    this.onMatchComplete = options.onMatchComplete;
    this.rng = new SeededRng(options.seed ?? Date.now());
    this.sound = new SoundManager();

    this.store = new GameStore({
      status: 'loading',
      loadProgress: 0,
      loadError: null,
      hp: this.config.player.maxHp,
      maxHp: this.config.player.maxHp,
      score: 0,
      timeRemainingSec: this.settings.sessionDurationSec,
      durationPlayedSec: 0,
      isPaused: false,
      pauseReason: null,
      endReason: null,
      frontCooldownRatio: 0,
      leftCooldownRatio: 0,
      rightCooldownRatio: 0,
      enemyCount: 0,
    });

    this.input = new InputController(() => {
      if (this.isEnded || this.store.getSnapshot().status !== 'playing' && !this.isPaused) return;
      if (this.isPaused) {
        this.resume();
      } else {
        this.pause('manual');
      }
    });
  }

  public async mount(hostElement: HTMLElement): Promise<void> {
    if (this.destroyed) return;

    this.store.update({ status: 'loading', loadProgress: 0, loadError: null });

    try {
      this.textures = await loadGameTextures((percent) => {
        if (!this.destroyed) {
          this.store.update({ loadProgress: percent });
        }
      });
    } catch (err) {
      if (!this.destroyed) {
        this.store.update({
          status: 'load_error',
          loadError: (err as Error)?.message ?? 'Failed to load game assets.',
        });
      }
      return;
    }

    if (this.destroyed) return;

    const app = new Application();
    await app.init({
      width: this.config.arena.width,
      height: this.config.arena.height,
      backgroundColor: 0x0c4a6e,
      antialias: true,
      resolution: Math.min(window.devicePixelRatio || 1, 2),
      autoDensity: true,
    });

    if (this.destroyed) {
      app.destroy(true, { children: true });
      return;
    }

    this.app = app;
    app.canvas.style.width = '100%';
    app.canvas.style.height = '100%';
    app.canvas.style.objectFit = 'contain';
    app.canvas.style.display = 'block';
    app.canvas.setAttribute('data-testid', 'game-canvas');

    hostElement.innerHTML = '';
    hostElement.appendChild(app.canvas);

    app.stage.addChild(this.worldLayer);
    app.stage.addChild(this.projectileLayer);
    app.stage.addChild(this.entityLayer);
    app.stage.addChild(this.fxLayer);

    this.buildArenaEnvironment();
    this.startNewSession();

    this.input.attach();
    document.addEventListener('visibilitychange', this.handleVisibilityChange);
    window.addEventListener('blur', this.handleWindowBlur);

    app.ticker.add(this.handleTick);
  }

  public retryLoad(hostElement: HTMLElement): Promise<void> {
    setSimulateAssetLoadFailure(false);
    if (typeof sessionStorage !== "undefined") sessionStorage.removeItem("pirate_battle:fail_assets");
    return this.mount(hostElement);
  }

  public startNewSession(seed?: number): void {
    if (!this.textures || !this.app) return;
    if (typeof seed === 'number') {
      this.rng = new SeededRng(seed);
    }

    // Clear existing dynamic entities
    this.projectileLayer.removeChildren();
    this.entityLayer.removeChildren();
    this.fxLayer.removeChildren();

    this.projectiles = [];
    this.enemies = [];
    this.explosions = [];
    this.score = 0;
    this.elapsedMatchMs = 0;
    this.spawnTimerMs = 0;
    this.isPaused = false;
    this.pauseReason = null;
    this.isEnded = false;
    this.endReason = null;
    this.input.clearAll();

    // Create player in safe center water
    this.player = this.createPlayerShip(
      this.config.arena.width / 2,
      this.config.arena.height / 2
    );

    // Spawn initial pair of enemies (one Chaser + one Shooter) away from player
    this.spawnEnemy('chaser');
    this.spawnEnemy('shooter');

    this.sound.play('game_start');
    this.syncHud(true);
  }

  public pause(reason: Exclude<PauseReason, null> = 'manual'): void {
    if (this.isEnded || this.isPaused || !this.app) return;
    this.isPaused = true;
    this.pauseReason = reason;
    this.input.clearAll();
    this.sound.play('game_pause');
    this.syncHud(true);
  }

  public resume(): void {
    if (this.isEnded || !this.isPaused) return;
    this.isPaused = false;
    this.pauseReason = null;
    this.input.clearAll();
    this.sound.play('game_resume');
    this.syncHud(true);
  }

  public stepDeterministic(deltaMs: number): void {
    if (this.destroyed || this.isEnded || this.isPaused || !this.player) return;
    const stepSize = 16.6667;
    let remaining = deltaMs;
    while (remaining > 0) {
      const dt = Math.min(stepSize, remaining);
      this.updateSimulation(dt);
      remaining -= dt;
    }
    this.syncHud(true);
  }

  public getDebugState() {
    return {
      status: this.store.getSnapshot().status,
      isPaused: this.isPaused,
      pauseReason: this.pauseReason,
      score: this.score,
      elapsedMatchMs: this.elapsedMatchMs,
      timeRemainingSec: this.store.getSnapshot().timeRemainingSec,
      player: this.player
        ? {
            x: this.player.x,
            y: this.player.y,
            rotation: this.player.rotation,
            hp: this.player.hp,
          }
        : null,
      enemies: this.enemies.map((e) => ({
        id: e.id,
        type: e.type,
        x: e.x,
        y: e.y,
        hp: e.hp,
      })),
      projectileCount: this.projectiles.length,
    };
  }

  public destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;

    this.input.detach();
    document.removeEventListener('visibilitychange', this.handleVisibilityChange);
    window.removeEventListener('blur', this.handleWindowBlur);

    if (this.app) {
      this.app.ticker.remove(this.handleTick);
      this.app.destroy(true, { children: true });
      this.app = null;
    }
  }

  private handleVisibilityChange = (): void => {
    if (document.hidden && !this.isEnded && !this.isPaused) {
      this.pause('focus_lost');
    }
  };

  private handleWindowBlur = (): void => {
    if (!this.isEnded && !this.isPaused) {
      this.pause('focus_lost');
    }
  };

  private handleTick = (): void => {
    if (!this.app || this.destroyed || this.isEnded || this.isPaused) return;
    // Clamp deltaMS to 50ms max so tab switches never cause physics tunneling
    const deltaMs = Math.min(this.app.ticker.deltaMS, 50);
    this.updateSimulation(deltaMs);
    this.syncHud(false);
  };

  private buildArenaEnvironment(): void {
    if (!this.textures) return;
    this.worldLayer.removeChildren();

    const water = new TilingSprite({
      texture: this.textures.waterTile,
      width: this.config.arena.width,
      height: this.config.arena.height,
    });
    this.worldLayer.addChild(water);

    for (const island of ARENA_ISLANDS) {
      const container = new Container();
      container.x = island.x;
      container.y = island.y;

      const sandBase = new Sprite(this.textures.islandSand);
      sandBase.anchor.set(0.5);
      const scale = (island.radius * 2.15) / sandBase.texture.width;
      sandBase.scale.set(scale);

      const rockCore = new Sprite(this.textures.islandRock);
      rockCore.anchor.set(0.5);
      rockCore.scale.set(scale * 0.72);

      container.addChild(sandBase, rockCore);
      this.worldLayer.addChild(container);
    }
  }

  private createShipHealthBar(maxWidth: number): { barContainer: Container; hpFill: Graphics } {
    const barContainer = new Container();
    const bg = new Graphics();
    bg.roundRect(-maxWidth / 2, 0, maxWidth, 6, 2);
    bg.fill({ color: 0x0f172a, alpha: 0.85 });
    bg.stroke({ width: 1, color: 0xf8fafc, alpha: 0.4 });

    const hpFill = new Graphics();
    hpFill.roundRect(-maxWidth / 2 + 1, 1, maxWidth - 2, 4, 1.5);
    hpFill.fill({ color: 0x22c55e });

    barContainer.addChild(bg, hpFill);
    return { barContainer, hpFill };
  }

  private updateShipVisuals(ship: ShipEntity, stages: [Texture, Texture, Texture, Texture]): void {
    const ratio = Math.max(0, ship.hp / ship.maxHp);
    let stageIndex = 0;
    if (ratio <= 0) stageIndex = 3;
    else if (ratio <= 0.35) stageIndex = 2;
    else if (ratio <= 0.7) stageIndex = 1;

    if (ship.sprite.texture !== stages[stageIndex]) {
      ship.sprite.texture = stages[stageIndex];
    }

    ship.sprite.tint = ship.hitFlashTimerMs > 0 ? 0xff8a8a : 0xffffff;

    const maxWidth = 44;
    const fillWidth = Math.max(0, (maxWidth - 2) * ratio);
    const color = ratio > 0.5 ? 0x22c55e : ratio > 0.25 ? 0xf59e0b : 0xef4444;

    ship.hpFill.clear();
    if (fillWidth > 0) {
      ship.hpFill.roundRect(-maxWidth / 2 + 1, 1, fillWidth, 4, 1.5);
      ship.hpFill.fill({ color });
    }
  }

  private createPlayerShip(x: number, y: number): PlayerEntity {
    const textures = this.textures!;
    const container = new Container();
    container.x = x;
    container.y = y;

    const sprite = new Sprite(textures.playerShipStages[0]);
    sprite.anchor.set(0.5);
    sprite.scale.set(0.68);
    sprite.rotation = -Math.PI / 2;

    const { barContainer, hpFill } = this.createShipHealthBar(44);
    barContainer.y = -42;

    container.addChild(sprite, barContainer);
    this.entityLayer.addChild(container);

    return {
      id: 'player',
      x,
      y,
      rotation: 0,
      hp: this.config.player.maxHp,
      maxHp: this.config.player.maxHp,
      radius: this.config.player.collisionRadius,
      container,
      sprite,
      hpFill,
      hitFlashTimerMs: 0,
      frontCooldownMs: 0,
      leftCooldownMs: 0,
      rightCooldownMs: 0,
    };
  }

  private spawnEnemy(forcedType?: EnemyType): void {
    if (!this.textures || !this.player) return;

    const type: EnemyType =
      forcedType ??
      (this.rng.next() < this.config.enemies.spawnWeights.chaser ? 'chaser' : 'shooter');

    const enemyCfg = this.config.enemies[type];
    const minPlayerDist = this.config.arena.minSpawnDistanceFromPlayer;

    // Pick valid spawn point clear of islands and safely away from player
    const validCandidates = ENEMY_SPAWN_CANDIDATES.filter((pt) => {
      const dx = pt.x - this.player!.x;
      const dy = pt.y - this.player!.y;
      const farFromPlayer = dx * dx + dy * dy >= minPlayerDist * minPlayerDist;
      const clearOfIslands = !pointHitsIsland(pt.x, pt.y, enemyCfg.collisionRadius + 8, ARENA_ISLANDS);
      return farFromPlayer && clearOfIslands;
    });

    const pool = validCandidates.length > 0 ? validCandidates : ENEMY_SPAWN_CANDIDATES;
    const chosen = pool[Math.floor(this.rng.next() * pool.length)];

    const stages =
      type === 'chaser' ? this.textures.chaserShipStages : this.textures.shooterShipStages;

    const container = new Container();
    container.x = chosen.x;
    container.y = chosen.y;

    const sprite = new Sprite(stages[0]);
    sprite.anchor.set(0.5);
    sprite.scale.set(0.64);
    sprite.rotation = -Math.PI / 2;

    const { barContainer, hpFill } = this.createShipHealthBar(44);
    barContainer.y = -40;

    container.addChild(sprite, barContainer);
    this.entityLayer.addChild(container);

    const initialAngle = Math.atan2(this.player.y - chosen.y, this.player.x - chosen.x);
    container.rotation = initialAngle;
    barContainer.rotation = -initialAngle;

    this.enemies.push({
      id: `enemy-${this.nextEntityId++}`,
      type,
      x: chosen.x,
      y: chosen.y,
      rotation: initialAngle,
      hp: enemyCfg.maxHp,
      maxHp: enemyCfg.maxHp,
      radius: enemyCfg.collisionRadius,
      container,
      sprite,
      hpFill,
      hitFlashTimerMs: 0,
      shootCooldownMs: 600,
    });
  }

  private spawnProjectile(params: {
    owner: 'player' | 'enemy';
    x: number;
    y: number;
    angle: number;
    speed: number;
    damage: number;
    maxRange: number;
    radius: number;
  }): void {
    if (!this.textures) return;
    const sprite = new Sprite(this.textures.cannonBall);
    sprite.anchor.set(0.5);
    sprite.scale.set(0.75);
    sprite.x = params.x;
    sprite.y = params.y;
    if (params.owner === 'enemy') {
      sprite.tint = 0xfca5a5;
    }
    this.projectileLayer.addChild(sprite);

    this.projectiles.push({
      id: `proj-${this.nextEntityId++}`,
      owner: params.owner,
      x: params.x,
      y: params.y,
      vx: Math.cos(params.angle) * params.speed,
      vy: Math.sin(params.angle) * params.speed,
      damage: params.damage,
      radius: params.radius,
      distanceTraveled: 0,
      maxRange: params.maxRange,
      sprite,
    });
  }

  private spawnExplosion(x: number, y: number, scale = 1): void {
    if (!this.textures) return;
    const sprite = new Sprite(this.textures.explosions[0]);
    sprite.anchor.set(0.5);
    sprite.x = x;
    sprite.y = y;
    sprite.scale.set(scale);
    this.fxLayer.addChild(sprite);

    this.explosions.push({
      sprite,
      elapsedMs: 0,
      durationMs: 360,
    });
  }

  private updateSimulation(deltaMs: number): void {
    if (!this.player || !this.textures) return;
    const dt = deltaMs / 1000;

    // 1. Match Clock
    this.elapsedMatchMs += deltaMs;
    const totalSessionMs = this.settings.sessionDurationSec * 1000;
    if (this.elapsedMatchMs >= totalSessionMs) {
      this.elapsedMatchMs = totalSessionMs;
      this.finishMatch('time_up');
      return;
    }

    // 2. Enemy Spawner
    this.spawnTimerMs += deltaMs;
    const spawnIntervalMs = this.settings.enemySpawnIntervalSec * 1000;
    while (this.spawnTimerMs >= spawnIntervalMs) {
      this.spawnTimerMs -= spawnIntervalMs;
      this.spawnEnemy();
    }

    // 3. Player Movement, Rotation & Weapons
    this.updatePlayer(deltaMs, dt);

    // 4. Enemies AI & Movement
    this.updateEnemies(deltaMs, dt);
    if (this.isEnded) return;

    // 5. Projectiles & Hits
    this.updateProjectiles(dt);
    if (this.isEnded) return;

    // 6. Visual Effects
    this.updateEffects(deltaMs);
  }

  private updatePlayer(deltaMs: number, dt: number): void {
    const player = this.player!;
    const pCfg = this.config.player;
    const controls = this.input.getState();

    player.frontCooldownMs = Math.max(0, player.frontCooldownMs - deltaMs);
    player.leftCooldownMs = Math.max(0, player.leftCooldownMs - deltaMs);
    player.rightCooldownMs = Math.max(0, player.rightCooldownMs - deltaMs);
    player.hitFlashTimerMs = Math.max(0, player.hitFlashTimerMs - deltaMs);

    if (controls.turnLeft) {
      player.rotation -= pCfg.rotationSpeed * dt;
    }
    if (controls.turnRight) {
      player.rotation += pCfg.rotationSpeed * dt;
    }

    if (controls.forward) {
      player.x += Math.cos(player.rotation) * pCfg.moveSpeed * dt;
      player.y += Math.sin(player.rotation) * pCfg.moveSpeed * dt;
    }

    // Clamp to visible arena
    const pad = player.radius + 4;
    player.x = Math.max(pad, Math.min(this.config.arena.width - pad, player.x));
    player.y = Math.max(pad, Math.min(this.config.arena.height - pad, player.y));

    // Resolve island collisions
    const resolved = resolveCircleObstacleCollision(
      player.x,
      player.y,
      player.radius,
      ARENA_ISLANDS
    );
    player.x = resolved.x;
    player.y = resolved.y;

    // Sync transform (keep health bar upright)
    player.container.x = player.x;
    player.container.y = player.y;
    player.sprite.rotation = player.rotation - Math.PI / 2;
    this.updateShipVisuals(player, this.textures!.playerShipStages);

    // Front cannon (1 projectile)
    if (controls.fireFront && player.frontCooldownMs <= 0) {
      player.frontCooldownMs = pCfg.frontWeapon.cooldownMs;
      const muzzleDist = player.radius + 10;
      this.spawnProjectile({
        owner: 'player',
        x: player.x + Math.cos(player.rotation) * muzzleDist,
        y: player.y + Math.sin(player.rotation) * muzzleDist,
        angle: player.rotation,
        speed: pCfg.frontWeapon.projectileSpeed,
        damage: pCfg.frontWeapon.damage,
        maxRange: pCfg.frontWeapon.projectileRange,
        radius: pCfg.frontWeapon.projectileRadius,
      });
      this.sound.play('cannon_front');
    }

    // Port (Left) Broadside (3 parallel projectiles)
    if (controls.fireLeft && player.leftCooldownMs <= 0) {
      player.leftCooldownMs = pCfg.broadsideWeapon.cooldownMs;
      this.fireBroadside(-Math.PI / 2);
    }

    // Starboard (Right) Broadside (3 parallel projectiles)
    if (controls.fireRight && player.rightCooldownMs <= 0) {
      player.rightCooldownMs = pCfg.broadsideWeapon.cooldownMs;
      this.fireBroadside(Math.PI / 2);
    }
  }

  private fireBroadside(sideAngleOffset: number): void {
    const player = this.player!;
    const bw = this.config.player.broadsideWeapon;
    const fireAngle = player.rotation + sideAngleOffset;
    const forwardX = Math.cos(player.rotation);
    const forwardY = Math.sin(player.rotation);
    const sideX = Math.cos(fireAngle);
    const sideY = Math.sin(fireAngle);

    const offsets = [-bw.spreadOffsetPx, 0, bw.spreadOffsetPx];
    for (const offset of offsets) {
      this.spawnProjectile({
        owner: 'player',
        x: player.x + sideX * (player.radius + 8) + forwardX * offset,
        y: player.y + sideY * (player.radius + 8) + forwardY * offset,
        angle: fireAngle,
        speed: bw.projectileSpeed,
        damage: bw.damage,
        maxRange: bw.projectileRange,
        radius: bw.projectileRadius,
      });
    }
    this.sound.play('cannon_broadside');
  }

  private normalizeAngle(angle: number): number {
    let a = angle;
    while (a > Math.PI) a -= Math.PI * 2;
    while (a < -Math.PI) a += Math.PI * 2;
    return a;
  }

  private updateEnemies(deltaMs: number, dt: number): void {
    const player = this.player!;
    const remainingEnemies: EnemyEntity[] = [];

    for (const enemy of this.enemies) {
      if (enemy.hp <= 0 || enemy.container.destroyed) continue;

      const cfg = this.config.enemies[enemy.type];
      enemy.hitFlashTimerMs = Math.max(0, enemy.hitFlashTimerMs - deltaMs);
      enemy.shootCooldownMs = Math.max(0, enemy.shootCooldownMs - deltaMs);

      const dx = player.x - enemy.x;
      const dy = player.y - enemy.y;
      const dist = Math.sqrt(dx * dx + dy * dy) || 0.001;
      const targetAngle = Math.atan2(dy, dx);

      // Rotate smoothly toward player
      const diff = this.normalizeAngle(targetAngle - enemy.rotation);
      const maxTurn = cfg.rotationSpeed * dt;
      enemy.rotation += Math.max(-maxTurn, Math.min(maxTurn, diff));

      // Movement logic
      let shouldAdvance = true;
      if (enemy.type === 'shooter' && cfg.preferredDistance && dist <= cfg.preferredDistance) {
        shouldAdvance = false;
      }

      if (shouldAdvance) {
        enemy.x += Math.cos(enemy.rotation) * cfg.moveSpeed * dt;
        enemy.y += Math.sin(enemy.rotation) * cfg.moveSpeed * dt;
      }

      // Arena bounds & island obstacle collisions
      const pad = enemy.radius + 4;
      enemy.x = Math.max(pad, Math.min(this.config.arena.width - pad, enemy.x));
      enemy.y = Math.max(pad, Math.min(this.config.arena.height - pad, enemy.y));
      const resolved = resolveCircleObstacleCollision(
        enemy.x,
        enemy.y,
        enemy.radius,
        ARENA_ISLANDS
      );
      enemy.x = resolved.x;
      enemy.y = resolved.y;

      // Sync visual transform
      enemy.container.x = enemy.x;
      enemy.container.y = enemy.y;
      enemy.sprite.rotation = enemy.rotation - Math.PI / 2;
      const stages =
        enemy.type === 'chaser'
          ? this.textures!.chaserShipStages
          : this.textures!.shooterShipStages;
      this.updateShipVisuals(enemy, stages);

      // Chaser impact & self-destruct (no score awarded)
      if (enemy.type === 'chaser') {
        const pdx = player.x - enemy.x;
        const pdy = player.y - enemy.y;
        const minHit = player.radius + enemy.radius;
        if (pdx * pdx + pdy * pdy <= minHit * minHit) {
          enemy.hp = 0;
          this.spawnExplosion(enemy.x, enemy.y, 1.1);
          this.sound.play('ship_collision');
          this.entityLayer.removeChild(enemy.container);
          enemy.container.destroy({ children: true });
          this.damagePlayer(cfg.contactDamage ?? 20);
          if (this.isEnded) return;
          continue;
        }
      }

      // Shooter ranged attack
      if (
        enemy.type === 'shooter' &&
        cfg.attackRange &&
        cfg.weapon &&
        dist <= cfg.attackRange &&
        enemy.shootCooldownMs <= 0
      ) {
        enemy.shootCooldownMs = cfg.weapon.cooldownMs;
        this.spawnProjectile({
          owner: 'enemy',
          x: enemy.x + Math.cos(enemy.rotation) * (enemy.radius + 8),
          y: enemy.y + Math.sin(enemy.rotation) * (enemy.radius + 8),
          angle: enemy.rotation,
          speed: cfg.weapon.projectileSpeed,
          damage: cfg.weapon.damage,
          maxRange: cfg.weapon.projectileRange,
          radius: cfg.weapon.projectileRadius,
        });
        this.sound.play('cannon_enemy');
      }

      remainingEnemies.push(enemy);
    }

    this.enemies = remainingEnemies;
  }

  private updateProjectiles(dt: number): void {
    const player = this.player!;
    const activeProjectiles: ProjectileEntity[] = [];

    for (const proj of this.projectiles) {
      const stepX = proj.vx * dt;
      const stepY = proj.vy * dt;
      proj.x += stepX;
      proj.y += stepY;
      proj.distanceTraveled += Math.sqrt(stepX * stepX + stepY * stepY);
      proj.sprite.x = proj.x;
      proj.sprite.y = proj.y;

      // 1. Out of arena or expired range
      const outOfBounds =
        proj.x < 0 ||
        proj.x > this.config.arena.width ||
        proj.y < 0 ||
        proj.y > this.config.arena.height;

      if (outOfBounds || proj.distanceTraveled >= proj.maxRange) {
        this.removeProjectileSprite(proj);
        continue;
      }

      // 2. Island collision
      if (pointHitsIsland(proj.x, proj.y, proj.radius, ARENA_ISLANDS)) {
        this.sound.play('water_hit');
        this.removeProjectileSprite(proj);
        continue;
      }

      // 3. Target hit (single-hit guarantee because projectile is immediately removed)
      if (proj.owner === 'player') {
        let hitEnemy = false;
        for (const enemy of this.enemies) {
          if (enemy.hp <= 0) continue;
          const dx = proj.x - enemy.x;
          const dy = proj.y - enemy.y;
          const hitDist = proj.radius + enemy.radius;
          if (dx * dx + dy * dy <= hitDist * hitDist) {
            hitEnemy = true;
            enemy.hp = Math.max(0, enemy.hp - proj.damage);
            enemy.hitFlashTimerMs = 120;
            this.sound.play('wood_hit');

            if (enemy.hp <= 0) {
              this.score += this.config.enemies[enemy.type].scoreValue;
              this.spawnExplosion(enemy.x, enemy.y, 1.05);
              this.sound.play('explosion');
              this.sound.play('score');
              this.entityLayer.removeChild(enemy.container);
              enemy.container.destroy({ children: true });
            }
            break;
          }
        }

        if (hitEnemy) {
          this.enemies = this.enemies.filter((e) => e.hp > 0);
          this.removeProjectileSprite(proj);
          continue;
        }
      } else {
        // Enemy projectile hitting player
        const dx = proj.x - player.x;
        const dy = proj.y - player.y;
        const hitDist = proj.radius + player.radius;
        if (dx * dx + dy * dy <= hitDist * hitDist) {
          this.removeProjectileSprite(proj);
          this.damagePlayer(proj.damage);
          if (this.isEnded) return;
          continue;
        }
      }

      activeProjectiles.push(proj);
    }

    this.projectiles = activeProjectiles;
  }

  private removeProjectileSprite(proj: ProjectileEntity): void {
    this.projectileLayer.removeChild(proj.sprite);
    proj.sprite.destroy();
  }

  private damagePlayer(amount: number): void {
    if (!this.player || this.isEnded) return;
    this.player.hp = Math.max(0, this.player.hp - amount);
    this.player.hitFlashTimerMs = 160;
    this.sound.play('wood_hit');
    this.updateShipVisuals(this.player, this.textures!.playerShipStages);

    if (this.player.hp <= 0) {
      this.spawnExplosion(this.player.x, this.player.y, 1.3);
      this.finishMatch('player_destroyed');
    }
  }

  private updateEffects(deltaMs: number): void {
    if (!this.textures) return;
    const frames = this.textures.explosions;
    const active: ExplosionEffect[] = [];

    for (const fx of this.explosions) {
      fx.elapsedMs += deltaMs;
      if (fx.elapsedMs >= fx.durationMs) {
        this.fxLayer.removeChild(fx.sprite);
        fx.sprite.destroy();
        continue;
      }
      const progress = fx.elapsedMs / fx.durationMs;
      const frameIdx = Math.min(frames.length - 1, Math.floor(progress * frames.length));
      fx.sprite.texture = frames[frameIdx];
      fx.sprite.alpha = 1 - progress * 0.4;
      active.push(fx);
    }

    this.explosions = active;
  }

  private finishMatch(reason: MatchEndReason): void {
    if (this.isEnded) return;
    this.isEnded = true;
    this.endReason = reason;
    this.input.clearAll();

    this.sound.play(reason === 'time_up' ? 'game_complete' : 'game_over');
    this.syncHud(true);

    const playedSec = Math.min(
      this.settings.sessionDurationSec,
      Math.max(1, Math.round(this.elapsedMatchMs / 1000))
    );

    this.onMatchComplete?.({
      score: this.score,
      durationPlayedSec: playedSec,
      endReason: reason,
      configSnapshot: { ...this.settings },
    });
  }

  private syncHud(force: boolean): void {
    const now = performance.now();
    if (!force && now - this.lastHudSyncMs < 80) return;
    this.lastHudSyncMs = now;

    const totalMs = this.settings.sessionDurationSec * 1000;
    const remainingSec = Math.max(0, Math.ceil((totalMs - this.elapsedMatchMs) / 1000));
    const playedSec = Math.min(
      this.settings.sessionDurationSec,
      Math.floor(this.elapsedMatchMs / 1000)
    );

    const p = this.player;
    const pCfg = this.config.player;

    this.store.update({
      status: this.isEnded ? 'ended' : this.isPaused ? 'paused' : 'playing',
      hp: p ? p.hp : 0,
      maxHp: pCfg.maxHp,
      score: this.score,
      timeRemainingSec: remainingSec,
      durationPlayedSec: playedSec,
      isPaused: this.isPaused,
      pauseReason: this.pauseReason,
      endReason: this.endReason,
      frontCooldownRatio: p ? p.frontCooldownMs / pCfg.frontWeapon.cooldownMs : 0,
      leftCooldownRatio: p ? p.leftCooldownMs / pCfg.broadsideWeapon.cooldownMs : 0,
      rightCooldownRatio: p ? p.rightCooldownMs / pCfg.broadsideWeapon.cooldownMs : 0,
      enemyCount: this.enemies.length,
    });
  }
}
