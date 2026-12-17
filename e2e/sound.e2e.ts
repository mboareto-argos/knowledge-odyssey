import { enterGame, expect, fakeAudio, mapCanvas, pickFirstRoom, seedSave, test } from './fixtures';

// The game's sound (ADR 0032): effects for what happens, the mute button and M everywhere, the switches in the menu.

test.describe('the game’s sound', () => {
  test.use({ sound: 'on' });

  test('plays effects for the map, the menu and the rooms, and the menu’s switches and the mute button silence them', async ({ page }) => {
    const audio = await fakeAudio(page);
    await enterGame(page);
    const played = async () => (await audio()).effects;
    const since = async (n: number) => (await played()).slice(n);
    /** A beat first: one effect never plays twice within a moment, and the test clicks faster than anyone. */
    const mark = async () => (await page.waitForTimeout(120), (await played()).length);
    const worlds = page.getByRole('navigation', { name: 'Worlds' });

    // A locked world is refused (it is only marked disabled, so the click lands); maps are travelled between.
    let n = await mark();
    await worlds.getByRole('button', { name: /^World 6:/ }).click({ force: true });
    await expect.poll(() => since(n)).toContain('denied');
    n = await mark();
    await worlds.getByRole('button', { name: 'Overworld' }).click();
    await expect.poll(() => since(n)).toContain('travel');
    n = await mark();
    await worlds.getByRole('button', { name: /^World 1:/ }).click();
    await expect.poll(() => since(n)).toContain('travel');

    // A room: its door going in, the explorer's steps on its floor, the door going out.
    n = await mark();
    await (await pickFirstRoom(page)).click();
    const room = page.locator('.interior[role="dialog"]');
    await expect(room).toBeVisible();
    await expect.poll(() => since(n)).toContain('door');
    await page.keyboard.down('ArrowUp');
    await page.waitForTimeout(900);
    await page.keyboard.up('ArrowUp');
    await expect.poll(async () => (await since(n)).filter((e) => e.startsWith('step')).length).toBeGreaterThanOrEqual(2);
    n = await mark();
    await room.getByRole('button', { name: 'Back to the map' }).first().click();
    await expect(room).toBeHidden();
    await expect.poll(() => since(n)).toContain('door');

    // The menu opens with its sound; Effects off in its Sound section, and nothing more is heard from them.
    n = await mark();
    await page.locator('.hud').getByRole('button', { name: /Menu/ }).click();
    const menu = page.getByRole('dialog');
    await expect.poll(() => since(n)).toContain('open');
    await menu.getByRole('tab', { name: /Guide/ }).click();
    // Music and effects only: the narration and its Voice switch are gone.
    await expect(menu.getByRole('switch')).toHaveText(['Music', 'Effects']);
    const effects = menu.getByRole('switch', { name: 'Effects' });
    await expect(effects).toHaveAttribute('aria-checked', 'true');
    await effects.click();
    await expect(effects).toHaveAttribute('aria-checked', 'false');
    await expect(menu.getByRole('switch', { name: 'Music' })).toHaveAttribute('aria-checked', 'true');
    n = await mark();
    await page.keyboard.press('Escape');
    await expect(menu).toBeHidden();
    await worlds.getByRole('button', { name: 'Overworld' }).click();
    await expect(worlds.getByRole('button', { name: 'Overworld' })).toHaveAttribute('aria-current', 'page');
    await page.waitForTimeout(300);
    expect(await since(n)).toEqual([]);
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('knowledge-odyssey:prefs')!).sound)).toMatchObject({ effects: false, muted: false });

    // The map has its music, "The six worlds"; the mute button and M turn everything off and back, the switches kept.
    await expect.poll(async () => (await audio()).starts, { timeout: 15_000 }).toBeGreaterThanOrEqual(1);
    const playing = await audio();
    expect(playing.starts - playing.stops).toBe(1);
    const mute = page.locator('.hud').getByRole('button', { name: /^Sound:/ });
    await expect(mute).toHaveAccessibleName(/Sound on/);
    await mute.click();
    await expect(mute).toHaveAccessibleName(/Muted/);
    await expect.poll(async () => (await audio()).stops).toBe(playing.stops + 1);
    await mapCanvas(page).focus();
    await page.keyboard.press('m');
    await expect(mute).toHaveAccessibleName(/Sound on/);
    await expect.poll(async () => (await audio()).starts, { timeout: 15_000 }).toBe(playing.starts + 1);
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('knowledge-odyssey:prefs')!).sound)).toMatchObject({ effects: false, muted: false });
  });

  test('plays World 1’s theme on its map, the camp’s by the fire, and "The six worlds" on the overworld', async ({ page }) => {
    const audio = await fakeAudio(page);
    await enterGame(page);
    const music = async () => (await audio()).music;
    const last = async () => (await music()).at(-1);
    const worlds = page.getByRole('navigation', { name: 'Worlds' });

    // Into the game: a new journey begins on World 1's map, with its theme.
    await worlds.getByRole('button', { name: /^World 1:/ }).click();
    await expect.poll(last, { timeout: 15_000 }).toBe('world1');
    // The camp has its own; walking out, the map's comes back.
    await (await pickFirstRoom(page)).click();
    const room = page.locator('.interior[role="dialog"]');
    await expect(room).toBeVisible();
    await expect.poll(last, { timeout: 15_000 }).toBe('camp1');
    await room.getByRole('button', { name: 'Back to the map' }).first().click();
    await expect(room).toBeHidden();
    await expect.poll(last, { timeout: 15_000 }).toBe('world1');
    // The overworld plays "The six worlds"; one loop at a time is heard once the cross-fades are done.
    await worlds.getByRole('button', { name: 'Overworld' }).click();
    await expect.poll(last, { timeout: 15_000 }).toBe('overworld');
    const a = await audio();
    expect(a.starts - a.stops).toBe(1);
  });

  test('plays the guardian’s room, and its fight with drums, wherever the fight opens', async ({ page }) => {
    const audio = await fakeAudio(page);
    await seedSave(page, 'preBoss');
    await enterGame(page);
    const last = async () => (await audio()).music.at(-1);
    const nextBoss = page.locator('.hud .next-boss button');

    // The guardian's gate: its room's theme.
    await nextBoss.click();
    await page.getByRole('button', { name: /^Enter The Guardian/ }).click();
    const room = page.locator('.interior[role="dialog"]');
    await expect(room).toBeVisible();
    // The room and its fight loop for as long; once both are rendered (the fight ahead, at once), the quieter is the room.
    await expect.poll(last, { timeout: 15_000 }).toMatch(/^guardian1/);
    await room.getByRole('button', { name: 'Back to the map' }).first().click();
    await expect(room).toBeHidden();
    await expect.poll(last, { timeout: 15_000 }).toBe('world1');

    // The fight, from the map: the guardian's theme with drums, and World 1's again once it is left.
    await nextBoss.click();
    await page.getByRole('button', { name: 'Enter the boss fight' }).click();
    await expect.poll(last, { timeout: 15_000 }).toBe('guardianFight1');
    await page.getByRole('button', { name: 'Leave the boss fight' }).click();
    await expect.poll(last, { timeout: 15_000 }).toBe('world1');
  });

  test('plays World 2’s theme on its map and each of its rooms’ own', async ({ page }) => {
    const audio = await fakeAudio(page);
    await seedSave(page, 'midJourney');
    await enterGame(page);
    const last = async () => (await audio()).music.at(-1);
    await page.getByRole('navigation', { name: 'Worlds' }).getByRole('button', { name: /^World 2:/ }).click();
    await expect.poll(last, { timeout: 15_000 }).toBe('world2');
    await (await pickFirstRoom(page, 2)).click();
    const room = page.locator('.interior[role="dialog"]');
    await expect(room).toBeVisible();
    await expect.poll(last, { timeout: 15_000 }).toMatch(/^(camp2|shrine2|tree2)$/);
    await room.getByRole('button', { name: 'Back to the map' }).first().click();
    await expect.poll(last, { timeout: 15_000 }).toBe('world2');
  });

  test('plays World 3’s theme on its map, the world after the first two', async ({ page }) => {
    const audio = await fakeAudio(page);
    await seedSave(page, { opened: 'w3' });
    await enterGame(page);
    const last = async () => (await audio()).music.at(-1);
    await page.getByRole('navigation', { name: 'Worlds' }).getByRole('button', { name: /^World 3:/ }).click();
    await expect.poll(last, { timeout: 15_000 }).toBe('world3');
    await page.getByRole('navigation', { name: 'Worlds' }).getByRole('button', { name: /^World 2:/ }).click();
    await expect.poll(last, { timeout: 15_000 }).toBe('world2');
  });

  test('plays World 4’s theme on its map, and World 3’s again on the way back', async ({ page }) => {
    const audio = await fakeAudio(page);
    await seedSave(page, { opened: 'w4' });
    await enterGame(page);
    const last = async () => (await audio()).music.at(-1);
    await page.getByRole('navigation', { name: 'Worlds' }).getByRole('button', { name: /^World 4:/ }).click();
    await expect.poll(last, { timeout: 15_000 }).toBe('world4');
    await page.getByRole('navigation', { name: 'Worlds' }).getByRole('button', { name: /^World 3:/ }).click();
    await expect.poll(last, { timeout: 15_000 }).toBe('world3');
  });

  test('plays World 5’s theme on its map, and World 4’s again on the way back', async ({ page }) => {
    const audio = await fakeAudio(page);
    await seedSave(page, { opened: 'w5' });
    await enterGame(page);
    const last = async () => (await audio()).music.at(-1);
    await page.getByRole('navigation', { name: 'Worlds' }).getByRole('button', { name: /^World 5:/ }).click();
    await expect.poll(last, { timeout: 15_000 }).toBe('world5');
    await page.getByRole('navigation', { name: 'Worlds' }).getByRole('button', { name: /^World 4:/ }).click();
    await expect.poll(last, { timeout: 15_000 }).toBe('world4');
  });

  test('plays World 6’s theme on its map, and World 5’s again on the way back', async ({ page }) => {
    const audio = await fakeAudio(page);
    await seedSave(page, { opened: 'w6' });
    await enterGame(page);
    const last = async () => (await audio()).music.at(-1);
    await page.getByRole('navigation', { name: 'Worlds' }).getByRole('button', { name: /^World 6:/ }).click();
    await expect.poll(last, { timeout: 15_000 }).toBe('world6');
    await page.getByRole('navigation', { name: 'Worlds' }).getByRole('button', { name: /^World 5:/ }).click();
    await expect.poll(last, { timeout: 15_000 }).toBe('world5');
  });
});

