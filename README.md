# Pirate Battle — 2D Naval Combat Game

2D top-down naval combat game built with **React**, **TypeScript**, **PixiJS v8**, **TanStack Query**, **Axios**, **Mock Service Worker (MSW)**, and **Playwright**.

## Architecture Overview

- **`src/game/` (Decoupled Simulation & Rendering Engine)**:
  - `engine/GameEngine.ts`: Time-based simulation loop with clamped `deltaMS` (`<= 50ms`), manual & focus-loss pause handling, deterministic stepping (`stepDeterministic`), and Strict Mode-safe resource cleanup.
  - `engine/SeededRng.ts`: Mulberry32 deterministic PRNG (`?seed=42`) for reproducible gameplay and E2E visual testing.
  - `bridge/GameStore.ts`: Lightweight external store integrated via `useSyncExternalStore` so React HUD updates never trigger per-frame re-renders.
  - `entities/ArenaMap.ts`: Tiled ocean map, solid island obstacles with circle-resolution physics, and safe enemy spawn points.
  - `renderer/AssetLoader.ts`: Progressive asset loader with caching, simulated failure injection, and user-triggered retry.
  - `systems/InputController.ts` & `systems/SoundManager.ts`: Unified keyboard + multi-touch input handling and WAV sound effects with mute toggle.
- **`src/mocks/`, `src/api/`, `src/storage/` (Data & Resilience Layer)**:
  - MSW service worker active in both development and production builds with `localStorage` persistence.
  - Reproducible network scenarios (`normal`, `empty`, `slow`, `out_of_order`, `query_error`, `server_error`, `submit_timeout_after_save`, `submit_unavailable`) accessible via the top-right **API Scenario** switcher.
  - Idempotent `POST /api/matches` keyed by `matchId` and `AbortSignal` cancellation for out-of-order responses.

## Controls

| Action | Keyboard | Touch |
| :--- | :--- | :--- |
| Sail Forward | `W` or `↑` | Forward button |
| Steer Left / Right | `A` / `D` or `←` / `→` | Left / Right helm buttons |
| Front Cannon (1 shot) | `Space` | Front cannon button |
| Port Broadside (3 parallel shots) | `Q` | Left broadside button |
| Starboard Broadside (3 parallel shots) | `E` | Right broadside button |
| Pause / Resume | `P` or `Esc` | HUD Pause button |

## Getting Started

```bash
# Install dependencies
npm install

# Run development server
npm run dev

# Type-check and build for production
npm run build

# Run Playwright E2E and visual regression tests
npm run test:e2e
