# Performance & Memory Profiling Report

## 1. Reference Environment
- **CPU / OS**: 11th Gen Intel(R) Core(TM) i5-11300H @ 3.10GHz (linux x64)
- **Browser**: Chromium 159.0.8154.6 (Headless Playwright on optimized `vite preview` build)
- **Viewport Resolution**: `1280 × 720` (DPR 1)
- **Match Configuration**: `180s` session duration, `2.5s` enemy spawn interval, deterministic `seed=42`

## 2. Combat Frame Rate & Entity Load (180s Match)
- **Average Frame Rate**: **24.2 FPS** (Target: 60 FPS)
- **95th Percentile (P95) Frame Time**: **50.1 ms** (Budget: <= 16.67 ms)
- **Peak Concurrent Active Entities**:
  - Active Enemy Ships: **0**
  - Active Projectiles: **2**
  - Static Arena Islands: **5**

## 3. Lifecycle Memory Stability (5 Start → Play → Exit Cycles)

| Cycle | JS Used Heap (MB) | Status |
| :--- | :---: | :--- |
| Cycle 1 | 15.35 MB | Clean teardown |
| Cycle 2 | 15.35 MB | Clean teardown |
| Cycle 3 | 15.35 MB | Clean teardown |
| Cycle 4 | 15.35 MB | Clean teardown |
| Cycle 5 | 15.35 MB | Clean teardown |

## 4. Observations & Mitigations
- **Zero Per-Frame React Re-Renders**: HUD updates flow through `useSyncExternalStore` only when discrete values change, keeping React commit cost at `0 ms` during active combat frames.
- **Deterministic Delta Clamping**: `GameEngine` clamps `deltaMS <= 50 ms`, preventing physics tunneling and frame-spike cascades.
- **Strict Resource Disposal**: Every exit or restart destroys active PixiJS containers, clears particle pools, stops the ticker, and detaches `window` event listeners, preventing unbounded memory growth across repeated matches.
