import { expect, test } from '@playwright/test';

test.describe('Menu, Options, Ranking & History Flows', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/?seed=42');
    await page.evaluate(() => localStorage.clear());
    await page.reload();
    await expect(page.getByTestId('main-menu')).toBeVisible();
  });

  test('validates options bounds and persists valid settings across reload', async ({ page }) => {
    await page.getByTestId('options-button').click();
    await expect(page.getByTestId('options-modal')).toBeVisible();

    const durationInput = page.getByTestId('session-duration-input');
    const spawnInput = page.getByTestId('spawn-interval-input');

    // Enter invalid out-of-range values
    await durationInput.fill('30');
    await spawnInput.fill('0.2');
    await page.getByTestId('save-options-btn').click();

    await expect(page.getByTestId('session-duration-error')).toBeVisible();
    await expect(page.getByTestId('spawn-interval-error')).toBeVisible();
    await expect(page.getByTestId('options-modal')).toBeVisible();

    // Enter valid values
    await durationInput.fill('120');
    await spawnInput.fill('5');
    await page.getByTestId('save-options-btn').click();

    await expect(page.getByTestId('options-modal')).toBeHidden();
    await expect(page.getByText('Session: 120s • Enemy Spawn: 5s')).toBeVisible();

    // Reload page and confirm persistence
    await page.reload();
    await expect(page.getByText('Session: 120s • Enemy Spawn: 5s')).toBeVisible();
  });

  test('switches between Ranking and History tabs and paginates results', async ({ page }) => {
    await expect(page.getByTestId('ranking-panel')).toBeVisible();
    await expect(page.getByTestId('ranking-row-1')).toContainText('Blackbeard');

    // Go to Ranking page 2
    await page.getByTestId('ranking-next-page').click();
    await expect(page.getByText('Page 2 of 3')).toBeVisible();

    // Switch to Match History tab
    await page.getByTestId('tab-history').click();
    await expect(page.getByTestId('history-panel')).toBeVisible();
    await expect(page.getByTestId('history-row-seed-match-10')).toBeVisible();
  });

  test('handles MSW empty, query failure with retry, and out-of-order responses', async ({ page }) => {
    // 1. Empty scenario
    await page.getByTestId('network-scenario-toggle').click();
    await page.getByTestId('network-scenario-select').selectOption('empty');
    await expect(page.getByTestId('ranking-empty')).toBeVisible();

    // 2. Query failure + recovery retry
    await page.getByTestId('network-scenario-select').selectOption('query_error');
    await expect(page.getByTestId('ranking-error')).toBeVisible();

    await page.getByTestId('network-scenario-select').selectOption('normal');
    await page.getByTestId('ranking-retry-btn').click();
    await expect(page.getByTestId('ranking-row-1')).toBeVisible();

    // 3. Out-of-order responses: Page 1 is slow (1600ms), Page 2 is fast (120ms)
    await page.getByTestId('network-scenario-select').selectOption('out_of_order');
    await page.getByTestId('network-scenario-toggle').click(); // close drawer

    // Trigger page 2 then immediately go back to page 1, then immediately page 2 again
    await page.getByTestId('ranking-next-page').click(); // Page 2
    await page.getByTestId('ranking-prev-page').click(); // Slow Page 1 request starts
    await page.getByTestId('ranking-next-page').click(); // Fast Page 2 request starts

    await expect(page.getByText('Page 2 of 3')).toBeVisible();
    // Wait longer than Page 1's 1600ms delay to verify stale Page 1 response was ignored
    await page.waitForTimeout(1800);
    await expect(page.getByText('Page 2 of 3')).toBeVisible();
  });
  test('recovers pending match submission after unavailable failure and reload without duplication', async ({
    page,
  }) => {
    await page.getByTestId('network-scenario-toggle').click();
    await page.getByTestId('network-scenario-select').selectOption('submit_unavailable');

    await page.getByTestId('play-button').click();
    await expect(page.getByTestId('game-canvas')).toBeVisible();
    await page.keyboard.press('KeyP');
    await expect(page.getByTestId('pause-overlay')).toBeVisible();
    await page.getByTestId('resume-btn').click();
    await page.evaluate(() => {
      window.__PIRATE_BATTLE_DEBUG__!.getEngine()!.stepDeterministic(95000);
    });

    await expect(page.getByTestId('result-modal')).toBeVisible();
    await expect(page.getByTestId('result-retry-submit-btn')).toBeVisible();

    await page.reload();
    await expect(page.getByTestId('main-menu')).toBeVisible();
    await expect(page.getByTestId('pending-badge')).toBeVisible();

    await page.getByTestId('network-scenario-toggle').click();
    await page.getByTestId('network-scenario-select').selectOption('normal');
    const retryBtn = page.locator('[data-testid^="retry-pending-"]').first();
    if (await retryBtn.isEnabled().catch(() => false)) {
      await retryBtn.click();
    }

    await expect(page.getByTestId('pending-badge')).toBeHidden({ timeout: 10000 });
  });
});
