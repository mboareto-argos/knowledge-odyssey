import { expect, test as base, type Page } from '@playwright/test';

/**
 * Every smoke test fails on an uncaught error or a console error, wherever it
 * happens: a page can look right and still be broken underneath.
 */
export const test = base.extend<{ errors: string[] }>({
  errors: [
    async ({ page }, use) => {
      const errors: string[] = [];
      page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
      page.on('console', (m) => m.type() === 'error' && errors.push(`console: ${m.text()}`));
      await use(errors);
      expect(errors, 'errors on the page').toEqual([]);
    },
    { auto: true },
  ],
});
export { expect };

/** The journey map's canvas, which takes the keyboard. */
export const mapCanvas = (page: Page) => page.locator('canvas[aria-roledescription="map"]');

/** How many distinct colours a canvas shows on a coarse grid: a blank or failed canvas shows one. */
export function canvasColours(page: Page, selector: string): Promise<number> {
  return page.locator(selector).evaluate((c: HTMLCanvasElement) => {
    const g = c.getContext('2d');
    if (!g || !c.width || !c.height) return 0;
    const { data } = g.getImageData(0, 0, c.width, c.height);
    const seen = new Set<number>();
    const step = Math.max(1, Math.floor((c.width * c.height) / 4000));
    for (let i = 0; i < c.width * c.height; i += step) seen.add((data[i * 4]! << 16) | (data[i * 4 + 1]! << 8) | data[i * 4 + 2]!);
    return seen.size;
  });
}

/** Open World 01 from the world strip and pick, with the arrow keys, a place whose room can be entered. Returns its Enter button. */
export async function pickFirstRoom(page: Page) {
  await page.getByRole('navigation', { name: 'Worlds' }).getByRole('button', { name: /^World 1:/ }).click();
  const map = mapCanvas(page);
  await map.focus();
  const enter = page.locator('.panel .enter-interior');
  for (const key of ['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp', 'ArrowRight', 'ArrowRight', 'ArrowDown', 'ArrowDown']) {
    await map.press(key);
    if (await enter.isEnabled({ timeout: 1500 }).catch(() => false)) break;
  }
  await expect(enter).toBeEnabled();
  return enter;
}

/** Pick a place whose room can be entered (see pickFirstRoom), and enter it. Returns the room. */
export async function openFirstRoom(page: Page) {
  await (await pickFirstRoom(page)).click();
  const room = page.locator('.interior[role="dialog"]');
  await expect(room).toBeVisible();
  await expect(room.locator('#interior-title')).not.toBeEmpty();
  return room;
}
