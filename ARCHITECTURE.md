# Architecture & Technical Decisions — Pirate Battle

## 1. High-Level Separation of Concerns

Pirate Battle enforces strict boundaries across four layers so that 60 FPS game simulation never couples to React reconciliation or network state:

1. **Simulation & Rendering Layer (`src/game/`)**:
   - Pure TypeScript simulation loop + PixiJS v8 scene graph (`GameEngine`, `ArenaMap`, `AssetLoader`, `InputController`, `SoundManager`, `SeededRng`).
   - Owns all continuous combat state (`x`, `y`, `rotation`, `hp`, projectiles, enemy AI states, cooldowns, timers, particle effects).
2. **State Bridge (`src/game/bridge/GameStore.ts`)**:
   - Lightweight external store subscribed to by React via `useSyncExternalStore`.
   - Emits discrete HUD snapshots (`score`, `hp`, `timeRemainingSec`, `status`, `endReason`) only when values change or on throttled intervals, preventing 60 FPS React re-renders.
3. **UI & Presentation Layer (`src/components/`)**:
   - Accessible semantic React UI for menus, configuration forms, HUD overlays, touch controls, pause screen, match summary modal, ranking/history tables, and network scenario controls.
4. **Data, Persistence & Network Simulation Layer (`src/api/`, `src/mocks/`, `src/storage/`)**:
   - Typed Axios client + TanStack Query hooks + Mock Service Worker (MSW) with `localStorage`-backed persistence and idempotent match submission.

---

## 2. React / PixiJS Integration & Lifecycle Management

### Initialization & Strict Mode Safety
- `ArenaView.tsx` mounts a host `<div>` and delegates canvas creation to `GameEngine.mount(hostElement)`.
- `GameEngine` uses an incremental `mountGeneration` counter across async asset loading (`loadGameTextures`). If React Strict Mode unmounts and remounts the component mid-load, stale mount promises detect the generation mismatch and abort cleanly without leaking WebGL/Canvas contexts.
- On `unmount()`, `GameEngine` stops the PixiJS `Ticker`, removes `window` keyboard/blur/resize listeners, clears active particles and entity graphics, and destroys the `PIXI.Application` instance.

### Responsive Viewport & Coordinate Preservation
- The simulation runs in a fixed logical world coordinate space (`1280 × 720` arena units).
- `GameEngine.handleResize()` scales the PixiJS stage uniformly (`Math.min(width / 1280, height / 720)`) with letterboxing centered in the viewport and `resolution: Math.min(window.devicePixelRatio || 1, 2)`.
- Because physics, collision radii, projectile ranges, and arena boundaries operate strictly in logical world units, resizing between desktop and mobile viewports never alters gameplay physics or fairness.

---

## 3. Simulation Loop, Collisions & Enemy AI

### Time-Based Simulation & Pause Integrity
- Every frame computes `dt = Math.min(ticker.deltaMS, 50) / 1000` (clamped at 50ms to prevent tunneling after tab switches).
- When paused manually (`P`, `Esc`, HUD button) or automatically (`window` `blur` or `document` `visibilitychange`), `GameEngine` freezes `elapsedSec`, weapon cooldowns, spawn timers, and entity integration, and clears held input states so no buffered movement/fire leaks upon resume.
- For deterministic E2E testing, `?seed=<number>` initializes a Mulberry32 PRNG (`SeededRng.ts`), and `stepDeterministic(ms)` advances the simulation in fixed `16ms` steps.

### Collision Detection
- **Arena Bounds**: Ship centers are clamped against `[margin, arenaWidth - margin]` and `[margin, arenaHeight - margin]`. Projectiles exiting the arena bounds are immediately removed.
- **Island Obstacles**: Islands are modeled as circular colliders (`x, y, radius`). Ships resolve circle-circle overlap via minimum translation vector push-out; projectiles colliding with islands spawn impact particles and are destroyed.
- **Combat Hits**:
  - Player projectiles test circle intersection against active enemies (`hp > 0`). Each projectile carries a `hitIds` guard / single-hit flag so it applies damage once and is removed.
  - Enemy projectiles test circle intersection against the player ship.
  - **Chaser** enemies steer directly toward the player; upon contact (`dist <= playerRadius + enemyRadius`), they deal `chaserCollisionDamage` to the player and self-destruct without awarding points (`score` only increments when player projectiles reduce an enemy's `hp` to `0`).
  - **Shooter** enemies advance until entering `shooterAttackRange`, hold standoff distance while rotating toward the player, and fire single projectiles governed by `shooterFireCooldownSec`.

### Visual Deterioration & Feedback
- Ships render progressive visual damage states (`intact` > 66% HP, `damaged` 33–66% HP, `critical` < 33% HP with smoke/fire particle emitters) alongside world-space health bars above every ship.

---

## 4. Gameplay Configuration & Balancing Decisions

All gameplay constants are centralized in `src/config/gameConfig.ts` (`DEFAULT_GAME_CONFIG`):
- **Configurable via Options UI**:
  - `sessionDurationSec`: `60s – 180s` (default `90s`).
  - `enemySpawnIntervalSec`: `1.5s – 15s` (default `4.0s`, documented positive bounds).
- **Balancing Rationale**:
  - **Front Cannon vs. Broadside**: Front cannon (`1.0s` cooldown, `35` damage, `520` range) rewards precision aim at long range; Port/Starboard Broadsides (`2.2s` cooldown, 3 parallel shots × `28` damage = `84` burst damage, `380` range) reward tactical positioning alongside enemies while exposing the player's flank.
  - **Spawn Safety**: Candidate spawn points along perimeter lanes are filtered against island colliders and a minimum safe radius (`>= 260px`) from the player's current position to prevent unavoidable spawn damage.
  - **Config Snapshot**: Starting a match captures an immutable `GameConfig` snapshot so mid-match storage edits never mutate active rules.

---

## 5. Local Persistence & Ranking / History Architecture

### Local Storage (`src/storage/localStorage.ts`)
- `pirate_battle:options`: Persists validated `GameOptions` across reloads.
- `pirate_battle:last_result`: Persists the most recently completed match summary so refreshing on or after the result screen retains full match telemetry.
- `pirate_battle:pending_matches`: Queue of completed matches not yet confirmed by `POST /api/matches`. Abandoned matches (`status === 'abandoned'` or page reload mid-combat) are never enqueued.

### Contracts, Caching & Idempotency (`src/api/`, `src/mocks/`)
- **Typed Contracts (`src/types/api.ts`)**: `MatchRecord`, `RankingEntry`, `PaginatedResponse<T>`, and `MatchConfigSnapshot`.
- **Ranking Fairness**: `GET /api/ranking` filters records matching the active `sessionDurationSec` and `enemySpawnIntervalSec` configuration, sorting by `score DESC`, then `durationSec ASC`, then `createdAt ASC`, and `matchId ASC` for deterministic tie-breaking.
- **TanStack Query Integration**:
  - Queries pass Axios `signal` (`AbortSignal`) so out-of-order delayed responses are cancelled and never overwrite newer page/tab state.
  - `useSubmitMatchMutation` retries transient failures, invalidates `['ranking']` and `['history']` queries upon confirmation, and drains `pirate_battle:pending_matches` automatically on app boot or manual retry.
  - Every `MatchRecord` carries a client-generated UUID `matchId`. The MSW `POST /api/matches` handler checks existing confirmed records by `matchId` before inserting—making retries after `submit_timeout_after_save` or double-clicks strictly idempotent without duplicate entries.

---

## 6. Known Limitations & Trade-offs

- **Client-Side Persistence**: Because the backend is simulated via MSW in the browser, leaderboard state lives in `localStorage` per browser origin rather than across separate devices.
- **Single-Player Scope**: Enemy AI uses deterministic steering and obstacle avoidance heuristics rather than full A* navmesh pathfinding, keeping CPU cost under `0.5ms/frame` even with dozens of active entities.
