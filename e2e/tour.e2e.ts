import { expect, mapCanvas, opening, pickFirstRoom, test } from './fixtures';

// The Chronicler's tours and the guide (ADR 0030).

test.describe('with the tours not yet seen', () => {
  test.use({ tours: true });

  test('a new journey ends in the map tour; the first room has its own; Escape skips it and keeps the room', async ({ page }) => {
    await page.goto('/');
    const o = opening(page);
    await o.getByRole('button', { name: 'New journey' }).click();
    await o.getByRole('button', { name: 'Skip' }).click();
    await o.getByRole('textbox').fill('Tour Taker');
    await o.getByRole('textbox').press('Enter');
    await o.getByRole('button', { name: 'Skip' }).click();
    await expect(o).toBeHidden();

    const bubble = page.locator('.tour-bubble');
    const ring = page.locator('.tour-ring');
    await expect(bubble).toContainText('XP comes only from what you record');
    await expect(bubble.locator('.tour-count')).toHaveText('1 / 6');
    await expect(bubble.getByRole('button', { name: 'Next' })).toBeFocused();
    await expect(ring).toBeVisible();
    // The map's own keys wait: H does not hide the top bar under the tour.
    await page.keyboard.press('h');
    await expect(page.locator('.app')).not.toHaveClass(/map-only/);
    // Nor can focus leave the bubble for the game behind it.
    await expect(page.locator('.app-game')).toHaveAttribute('inert', '');
    await page.keyboard.press('Tab');
    await expect(page.locator('.app-game :focus')).toHaveCount(0);
    await bubble.getByRole('button', { name: 'Next' }).focus();
    for (const [n, text] of [
      [2, 'places in 6 worlds'],
      [3, 'Your first stop is the Trailhead Camp'],
      [4, 'Your character, items and skills'],
      [5, 'Export a copy every week'],
    ] as const) {
      await page.keyboard.press('Enter');
      await expect(bubble.locator('.tour-count')).toHaveText(`${n} / 6`);
      await expect(bubble).toContainText(text);
      await expect(ring).toBeVisible();
    }
    await page.keyboard.press('Enter');
    await expect(bubble).toContainText('Walk to the Trailhead Camp');
    await expect(ring).toHaveCount(0);
    await bubble.getByRole('button', { name: 'Got it' }).click();
    await expect(bubble).toBeHidden();
    await expect(page.locator('.hud .name')).toHaveText('Tour Taker');

    await (await pickFirstRoom(page)).click();
    const room = page.locator('.interior[role="dialog"]');
    await expect(room).toBeVisible();
    await expect(bubble.locator('.tour-count')).toHaveText('1 / 3');
    await expect(bubble).toContainText('Every place has a mentor');
    await page.keyboard.press('Enter');
    await expect(room.locator('.interior-dock button.tour-lit').first()).toBeVisible();
    // The room's own keys wait too: E does not open a point under the tour.
    await page.keyboard.press('e');
    await expect(room.locator('.interior-dock button[aria-pressed="true"]')).toHaveCount(0);
    await page.keyboard.press('Escape');
    await expect(bubble).toBeHidden();
    await expect(room).toBeVisible();
    await expect(page.locator('.app-game')).not.toHaveAttribute('inert');

    // Neither tour comes back: not after a reload, nor in the next room.
    await page.reload();
    await o.getByRole('button', { name: /^Continue/ }).click();
    await expect(mapCanvas(page)).toBeVisible();
    await expect(bubble).toHaveCount(0);
  });
});

test('the Guide tab: nine pages, and the map tour on demand', async ({ page }) => {
  await page.goto('/');
  await opening(page).getByRole('button', { name: 'New journey' }).click();
  await opening(page).getByRole('button', { name: 'Skip' }).click();
  await opening(page).getByRole('textbox').press('Enter');
  await opening(page).getByRole('button', { name: 'Skip' }).click();

  await page.locator('.hud button[title="Character, inventory and skills"]').click();
  await page.getByRole('tab', { name: 'Guide' }).click();
  const pages = page.getByRole('navigation', { name: 'Guide pages' }).getByRole('button');
  await expect(pages).toHaveCount(9);
  await pages.filter({ hasText: 'A study day' }).click();
  await expect(page.getByRole('heading', { name: 'A study day' })).toBeVisible();
  await expect(page.locator('.guide-page')).toContainText('Five minutes of English.');

  await page.getByRole('button', { name: 'Show the map tour' }).click();
  await expect(page.locator('.tour-bubble .tour-count')).toHaveText('1 / 6');
  await page.locator('.tour-bubble').getByRole('button', { name: 'Skip' }).click();
  await expect(page.locator('.tour-bubble')).toBeHidden();
});
