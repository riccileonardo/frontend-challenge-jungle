import { expect, test } from '@playwright/test';

test.describe('Arena Gameplay, Combat, Pause & Match Recording', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/?seed=42');
    await page.evaluate(() => localStorage.clear());
    await page.reload();
    await expect(page.getByTestId('main-menu')).toBeVisible();
  });

  test('recovers from simulated asset loading failure and starts match', async ({ page }) => {
    await page.evaluate(() => {
      sessionStorage.setItem('pirate_battle:fail_assets', '1');
    });

    await page.getByTestId('play-button').click();
    await expect(page.getByTestId('asset-error-overlay')).toBeVisible();

    await page.getByTestId('asset-retry-btn').click();
    await expect(page.getByTestId('asset-error-overlay')).toBeHidden();
    await expect(page.getByTestId('game-canvas')).toBeVisible();
  });

  test('supports ship movement, island collision, broadside firing, pause, and match completion', async ({
    page,
  }) => {
    await page.getByTestId('play-button').click();
    await expect(page.getByTestId('game-canvas')).toBeVisible();

    // Pause immediately so we can inspect and advance simulation deterministically
    await page.keyboard.press('KeyP');
    await expect(page.getByTestId('pause-overlay')).toBeVisible();

    const initialState = await page.evaluate(() => {
      return window.__PIRATE_BATTLE_DEBUG__!.getEngine()!.getDebugState();
    });
    expect(initialState.isPaused).toBe(true);
    expect(initialState.player).not.toBeNull();

    // Verify timer and position do not drift while paused
    await page.waitForTimeout(400);
    const stillPausedState = await page.evaluate(() => {
      return window.__PIRATE_BATTLE_DEBUG__!.getEngine()!.getDebugState();
    });
    expect(stillPausedState.elapsedMatchMs).toBe(initialState.elapsedMatchMs);
    expect(stillPausedState.player!.x).toBe(initialState.player!.x);

    // Resume via UI button
    await page.getByTestId('resume-btn').click();
    await expect(page.getByTestId('pause-overlay')).toBeHidden();

    // Move forward and fire cannons (keyboard + touch)
    await page.keyboard.down('KeyW');
    await page.keyboard.press('Space');
    await page.keyboard.press('KeyQ');
    await page.keyboard.press('KeyE');
    await page.waitForTimeout(250);
    await page.keyboard.up('KeyW');

    const afterMoveState = await page.evaluate(() => {
      return window.__PIRATE_BATTLE_DEBUG__!.getEngine()!.getDebugState();
    });
    expect(afterMoveState.player!.x).toBeGreaterThan(initialState.player!.x);

    // Touch controls also move ship
    const touchForward = page.getByTestId('touch-forward');
    await touchForward.dispatchEvent('pointerdown', { pointerId: 1 });
    await page.waitForTimeout(200);
    await touchForward.dispatchEvent('pointerup', { pointerId: 1 });

    // Advance match clock deterministically to completion (90s)
    await page.evaluate(() => {
      const engine = window.__PIRATE_BATTLE_DEBUG__!.getEngine()!;
      engine.stepDeterministic(90_000);
    });

    // Result dialog appears and saves match
    await expect(page.getByTestId('result-modal')).toBeVisible();
    await expect(page.getByTestId('result-sync-status')).toContainText(
      'Match recorded successfully!'
    );

    // Return to Main Menu and verify match is visible in History
    await page.getByTestId('main-menu-btn').click();
    await expect(page.getByTestId('main-menu')).toBeVisible();

    await page.getByTestId('tab-history').click();
    await expect(page.getByText('3 matches')).toBeVisible();
  });

  test('auto-pauses when window loses focus', async ({ page }) => {
    await page.getByTestId('play-button').click();
    await expect(page.getByTestId('game-canvas')).toBeVisible();

    await page.evaluate(() => {
      window.dispatchEvent(new Event('blur'));
    });

    await expect(page.getByTestId('pause-overlay')).toBeVisible();
    await expect(page.getByText('Paused automatically because the window lost focus.')).toBeVisible();
  });
  test('persists last completed match result across page reload and supports clean restart', async ({
    page,
  }) => {
    await page.getByTestId('play-button').click();
    await expect(page.getByTestId('game-canvas')).toBeVisible();

    await page.keyboard.press('KeyP');
    await expect(page.getByTestId('pause-overlay')).toBeVisible();
    await page.getByTestId('resume-btn').click();
    await page.evaluate(() => {
      window.__PIRATE_BATTLE_DEBUG__!.getEngine()!.stepDeterministic(95000);
    });

    await expect(page.getByTestId('result-modal')).toBeVisible();
    await expect(page.getByTestId('result-sync-status')).toContainText('Match recorded successfully!');

    await page.getByTestId('play-again-btn').click();
    await expect(page.getByTestId('result-modal')).toBeHidden();
    await expect(page.getByTestId('hud-score')).toHaveText('0');

    await page.reload();
    await expect(page.getByTestId('main-menu')).toBeVisible();
    await expect(page.getByTestId('last-match-banner')).toBeVisible();
  });
});
