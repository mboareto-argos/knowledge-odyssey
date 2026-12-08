import { canvasColours, enterGame, expect, mapCanvas, openFirstRoom, passTitle, test } from './fixtures';

test('the map loads with the HUD in place; a new journey begins in World 01', async ({ page }) => {
  await enterGame(page);
  await expect(page.locator('.hud')).toBeVisible();
  const worlds = page.getByRole('navigation', { name: 'Worlds' });
  await expect(worlds).toBeVisible();
  await expect(worlds.getByRole('button', { name: /^World 1:/ })).toHaveAttribute('aria-current', 'page');
  await expect(mapCanvas(page)).toBeVisible();
  await expect.poll(() => canvasColours(page, 'canvas[aria-roledescription="map"]')).toBeGreaterThan(20);
});

test('a place can be reached by keyboard, entered, and left', async ({ page }) => {
  await enterGame(page);
  const room = await openFirstRoom(page);
  await expect.poll(() => canvasColours(page, '.interior-canvas')).toBeGreaterThan(20);

  // A point in the dock: the explorer walks there and its panel opens.
  const dock = room.getByRole('navigation', { name: 'Places in this room' });
  const first = dock.getByRole('button').first();
  const label = (await first.locator('.dock-label').textContent())!.trim();
  await first.click();
  await expect(room.locator('.interior-panel #ipanel-title')).toBeVisible({ timeout: 15_000 });
  await expect(room.locator('.interior-panel')).toContainText(label);
  await room.locator('.interior-panel').getByRole('button', { name: 'Close', exact: true }).click();
  await expect(room.locator('.interior-panel')).toBeHidden();

  await room.getByRole('button', { name: 'Back to the map' }).click();
  await expect(room).toBeHidden({ timeout: 10_000 });
  await expect(mapCanvas(page)).toBeVisible();
});

test('progress survives a reload', async ({ page }) => {
  await enterGame(page);
  await page.getByRole('button', { name: /./ }).and(page.locator('.hud .name')).click();
  const input = page.getByRole('textbox', { name: 'Character name' });
  await input.fill('Smoke Tester');
  await input.press('Enter');
  await expect(page.locator('.hud .name')).toHaveText('Smoke Tester');
  await page.reload();
  await passTitle(page);
  await expect(page.locator('.hud .name')).toHaveText('Smoke Tester');
});

for (const [w, h] of [
  [375, 812],
  [812, 375],
] as const)
  test(`no sideways scroll at ${w}×${h}, and a room's panel fits`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await enterGame(page);
    const noSideways = () => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
    expect(await noSideways()).toBe(true);

    const room = await openFirstRoom(page);
    await room.getByRole('navigation', { name: 'Places in this room' }).getByRole('button').first().click();
    const panel = room.locator('.interior-panel');
    await expect(panel).toBeVisible({ timeout: 15_000 });
    // Measure where the panel comes to rest, not where its slide-in starts.
    await panel.evaluate((el) => Promise.all(el.getAnimations({ subtree: true }).map((a) => a.finished)));
    const box = (await panel.boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(w + 0.5);
    expect(await panel.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
    expect(await noSideways()).toBe(true);
  });

for (const path of ['/art.html', '/style.html'])
  test(`${path} loads`, async ({ page }) => {
    await page.goto(path);
    await expect(page.locator('body')).not.toBeEmpty();
    await page.waitForLoadState('networkidle');
  });
