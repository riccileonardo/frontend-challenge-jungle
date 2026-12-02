# Pirate Battle — 2D Naval Combat Game

**Live Demo:** https://frontend-challenge-jungle.vercel.app/

2D top-down naval combat game built with **React**, **TypeScript (Strict)**, **PixiJS v8**, **TanStack Query**, **Axios**, **Mock Service Worker (MSW)**, and **Playwright**.

See [`ARCHITECTURE.md`](./ARCHITECTURE.md) for system design, simulation loop, collision physics, lifecycle management, and data contracts, and [`docs/PERFORMANCE.md`](./docs/PERFORMANCE.md) for 60 FPS and memory profiling evidence.

---

## 1. Getting Started & Scripts

### Prerequisites
- Node.js `>= 20` and `npm`

### Environment Variables
No private external services or API keys are required—the application runs 100% client-side with MSW active in both development and production builds. Optional URL query parameters:
- `?seed=<number>` (e.g., `/?seed=42`): Enables deterministic PRNG enemy spawning for reproducible testing and visual regression baselines.

### Available Commands

| Command | Description |
| :--- | :--- |
| `npm install` | Install project dependencies from `package-lock.json` |
| `npm run dev` | Start Vite development server (`http://localhost:5173`) |
| `npm run build` | Type-check (`tsc -b`) and build optimized production bundle in `dist/` |
| `npm run preview` | Preview the production `dist/` bundle locally (`http://localhost:4173`) |
| `npm run lint` | Run ESLint across the TypeScript/React codebase |
| `npm run typecheck` | Run strict TypeScript verification (`tsc -b --noEmit`) |
| `npm run test:e2e` | Run Playwright E2E and visual regression suites (Desktop + Mobile Chromium) |
| `npm run profile` | Run automated 180s combat FPS and 5-cycle memory profiling against `vite preview` |

---

## 2. Controls & Gameplay Configuration

### Controls

| Action | Keyboard | Touch (Mobile / Tablet) |
| :--- | :--- | :--- |
| Sail Forward | `W` or `↑` | Forward button |
| Steer Left / Right | `A` / `D` or `←` / `→` | Left / Right helm buttons |
| Front Cannon (1 projectile) | `Space` | Front cannon button |
| Port Broadside (3 parallel projectiles) | `Q` | Left broadside button |
| Starboard Broadside (3 parallel projectiles) | `E` | Right broadside button |
| Pause / Resume | `P` or `Esc` | HUD Pause button |

### Gameplay Parameters (`Options` Modal & `src/config/gameConfig.ts`)
- **Game session time**: Configurable between **60s and 180s** (default `90s`).
- **Enemy spawn time**: Configurable between **1.5s and 15.0s** (default `4.0s`, positive documented bounds).
- Starting a match captures an immutable configuration snapshot; changes apply to subsequent matches and persist across browser reloads via `localStorage`.

---

## 3. Simulating Network Conditions & Failures (MSW)

Use the **API Scenario** selector in the top-right header (or **Reset Demo Data**) to test resilience without altering gameplay availability:

| Scenario | Simulated Behavior | How to Reproduce & Verify |
| :--- | :--- | :--- |
| `normal` | Standard latency with persisted `localStorage` fixtures | Browse Ranking & History pagination; finish a match and verify both tabs update. |
| `empty` | Empty lists (`0` items) for Ranking and History | Select **Empty State** to verify accessible empty states on both tabs. |
| `slow` | High variable latency (`1200–2200ms`) | Switch tabs/pages and observe background fetching indicators without UI lockup. |
| `out_of_order` | Earlier page requests resolve slower than newer ones | Select **Out-of-Order Responses**, click **Next** then **Previous** quickly; confirm Page 1 is not overwritten by delayed Page 2 data. |
| `query_error` | HTTP `500` on `GET /api/ranking` and `GET /api/history` | Select **Query Error**, observe accessible error alert, switch back to **Normal** and click **Retry**. |
| `submit_timeout_after_save` | Server persists match (`matchId`) before timing out (`408`) | Finish a match under this scenario, switch to **Normal**, click **Retry Submit** (or reload), and verify no duplicate entry is created. |
| `submit_unavailable` | Service unavailable (`503`) on `POST /api/matches` | Finish a match, reload the browser, restore **Normal**, and confirm the queued pending match recovers automatically. |

---

## 4. Assets & Licenses
- Visual sprites, tiles, UI sheets, and WAV sound effects in `public/assets/` are sourced from **Kenney Pirate Pack** (`CC0 1.0 Universal` — Public Domain).
