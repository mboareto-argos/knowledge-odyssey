import { expect, test as base, type Page } from '@playwright/test';

/**
 * Every smoke test fails on an uncaught error or a console error, wherever it
 * happens: a page can look right and still be broken underneath.
 */
export const test = base.extend<{ errors: string[]; tours: boolean; sound: 'on' | 'off' }>({
  /**
   * The Chronicler's tours (ADR 0030) dim the screen until skipped. Tests that
   * are not about them start with both marked seen; `test.use({ tours: true })` keeps them.
   */
  tours: [false, { option: true }],
  /** The opening's music (ADR 0031) is muted in tests; `test.use({ sound: 'on' })` lets it play. */
  sound: ['off', { option: true }],
  page: async ({ page, tours, sound }, use) => {
    const prefs = { ...(tours ? {} : { tourMap: true, tourRoom: true }), sound };
    await page.addInitScript((p) => localStorage.getItem('knowledge-odyssey:prefs') ?? localStorage.setItem('knowledge-odyssey:prefs', p), JSON.stringify(prefs));
    await use(page);
  },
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

/** The opening over the map (ADR 0030): the title, then the prologue and the name for a new journey. */
export const opening = (page: Page) => page.locator('.opening');

/** Pass the title: Continue when there is progress, otherwise a new journey under the default name, the prologue skipped. */
export async function passTitle(page: Page) {
  const o = opening(page);
  await expect(o.getByRole('heading', { name: 'The Knowledge Odyssey' })).toBeVisible();
  const resume = o.getByRole('button', { name: /^Continue/ });
  if (await resume.count()) await resume.click();
  else {
    await o.getByRole('button', { name: 'New journey' }).click();
    await o.getByRole('button', { name: 'Skip' }).click();
    await o.getByRole('textbox').press('Enter');
    await o.getByRole('button', { name: 'Skip' }).click();
  }
  await expect(o).toBeHidden();
}

/** Load the app and pass its title. */
export async function enterGame(page: Page, path = '/') {
  await page.goto(path);
  await passTitle(page);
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
