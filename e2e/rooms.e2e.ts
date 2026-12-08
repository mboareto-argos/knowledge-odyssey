import { enterGame, expect, mapCanvas, pickFirstRoom, test } from './fixtures';

// The room's code is a chunk of its own (ADR 0024), named after its entry module.
const ROOM_CHUNK = /\/assets\/Interior-[\w-]+\.js$/;

test('the overworld does not fetch the room; a place with a room fetches it before the door is opened', async ({ page }) => {
  const fetched: string[] = [];
  page.on('request', (r) => ROOM_CHUNK.test(new URL(r.url()).pathname) && fetched.push(r.url()));
  await enterGame(page);
  await page.waitForLoadState('networkidle');
  await expect(mapCanvas(page)).toBeVisible();
  expect(fetched, 'room chunk fetched on load').toEqual([]);

  await pickFirstRoom(page);
  await expect.poll(() => fetched.length, { message: 'room chunk preloaded from the place panel' }).toBe(1);
});

/** The aborted fetch and the error the room's boundary caught are expected; nothing else may be logged. */
function expectedOnly(errors: string[]) {
  const unexpected = errors.filter((e) => !/ERR_FAILED|dynamically imported module|Interior-[\w-]+\.js/i.test(e));
  expect(unexpected).toEqual([]);
  errors.length = 0;
}

test('a room that fails to load says so; Try again fetches it again and opens it', async ({ page, errors }) => {
  let tries = 0;
  await page.route(ROOM_CHUNK, (r) => (tries++, r.abort()));
  await enterGame(page);
  await (await pickFirstRoom(page)).click();
  const failed = page.getByRole('alertdialog', { name: 'The room could not be opened' });
  await expect(failed).toBeVisible();

  // Still offline: Try again fetches again, and fails again.
  const before = tries;
  await failed.getByRole('button', { name: 'Try again' }).click();
  await expect.poll(() => tries).toBeGreaterThan(before);
  await expect(failed).toBeVisible();

  // Back online: Try again opens the room.
  await page.unroute(ROOM_CHUNK);
  await failed.getByRole('button', { name: 'Try again' }).click();
  const room = page.locator('.interior[role="dialog"]');
  await expect(room).toBeVisible();
  await expect(room.locator('#interior-title')).not.toBeEmpty();
  expectedOnly(errors);
});

test('from a failed room, Back to the map returns, and entering again opens it', async ({ page, errors }) => {
  await page.route(ROOM_CHUNK, (r) => r.abort());
  await enterGame(page);
  await (await pickFirstRoom(page)).click();
  const failed = page.getByRole('alertdialog', { name: 'The room could not be opened' });
  await failed.getByRole('button', { name: 'Back to the map' }).click();
  await expect(failed).toBeHidden();
  await expect(mapCanvas(page)).toBeVisible();

  await page.unroute(ROOM_CHUNK);
  await page.locator('.panel .enter-interior').click();
  await expect(page.locator('.interior[role="dialog"]')).toBeVisible();
  await expect(failed).toBeHidden();
  expectedOnly(errors);
});
