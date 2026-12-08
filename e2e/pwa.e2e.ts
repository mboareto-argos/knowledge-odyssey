import { expect, mapCanvas, openFirstRoom, passTitle, test } from './fixtures';

// The installable, offline app (ADR 0026): these tests let the service worker run.
test.use({ serviceWorkers: 'allow' });

test('the manifest makes the app installable, and its icons load', async ({ page, request }) => {
  await page.goto('/');
  const href = await page.locator('link[rel="manifest"]').getAttribute('href');
  expect(href).toBeTruthy();
  const res = await request.get(href!);
  expect(res.ok()).toBe(true);
  const m = (await res.json()) as { name: string; short_name: string; display: string; start_url: string; scope: string; theme_color: string; background_color: string; icons: { src: string; sizes: string; type: string; purpose?: string }[] };
  expect(m).toMatchObject({ name: 'The Knowledge Odyssey', short_name: 'Odyssey', display: 'standalone', theme_color: '#0b0912', background_color: '#0b0912' });
  // Relative, so the same manifest works at the root and under /knowledge-odyssey/.
  expect(m.start_url).toBe('.');
  expect(m.scope).toBe('.');
  expect(m.icons.map((i) => i.sizes)).toEqual(expect.arrayContaining(['192x192', '512x512']));
  expect(m.icons.some((i) => i.purpose === 'maskable')).toBe(true);
  const base = new URL(href!, page.url());
  for (const i of m.icons) {
    const img = await request.get(new URL(i.src, base).href);
    expect(img.ok(), i.src).toBe(true);
    expect(img.headers()['content-type'], i.src).toContain('image/png');
  }
  for (const rel of ['icon', 'apple-touch-icon']) {
    const icon = await page.locator(`link[rel="${rel}"]`).getAttribute('href');
    expect((await request.get(icon!)).ok(), rel).toBe(true);
  }
});

test('a service worker takes over the page', async ({ page }) => {
  await page.goto('/');
  expect(await page.evaluate(async () => !!(await navigator.serviceWorker.ready).active)).toBe(true);
  await page.reload();
  expect(await page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
});

test('after one visit the app opens offline, rooms included', async ({ page, context }) => {
  await page.goto('/');
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);

  await context.setOffline(true);
  await page.reload();
  await passTitle(page);
  await expect(page.locator('.hud')).toBeVisible();
  await expect(mapCanvas(page)).toBeVisible();
  // A room nobody opened during the visit: its chunk came with the rest.
  const room = await openFirstRoom(page);
  await expect(room.locator('#interior-title')).not.toBeEmpty();
  await context.setOffline(false);
});
