import { expect, test } from '@playwright/test';

test.describe('Visual Regression Snapshots', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/?seed=42');
    await page.evaluate(() => localStorage.clear());
    await page.reload();
    await expect(page.getByTestId('main-menu')).toBeVisible();
  });

  test('captures Main Menu and Options Modal snapshots', async ({ page }) => {
    await expect(page.getByTestId('ranking-row-1')).toBeVisible();
    await expect(page).toHaveScreenshot('01-main-menu.png', { fullPage: true });

    await page.getByTestId('options-button').click();
    await expect(page.getByTestId('options-modal')).toBeVisible();
    await expect(page).toHaveScreenshot('02-options-modal.png', { fullPage: true });
  });

  test('captures Arena Gameplay, Pause Overlay, and Result Modal snapshots', async ({ page }) => {
    await page.getByTestId('play-button').click();
    await expect(page.getByTestId('game-canvas')).toBeVisible();

    // Pause immediately at deterministic initial spawn (seed=42)
    await page.keyboard.press('KeyP');
    await expect(page.getByTestId('pause-overlay')).toBeVisible();
    await expect(page).toHaveScreenshot('03-arena-paused.png', { fullPage: true });

    // Resume and advance to match end
    await page.getByTestId('resume-btn').click();
    await page.evaluate(() => {
      const engine = window.__PIRATE_BATTLE_DEBUG__!.getEngine()!;
      engine.stepDeterministic(90_000);
    });

    await expect(page.getByTestId('result-modal')).toBeVisible();
    await expect(page.getByTestId('result-sync-status')).toContainText(
      'Match recorded successfully!'
    );
    await expect(page).toHaveScreenshot('04-result-modal.png', { fullPage: true });
  });
});
