import { enterGame, expect, fakeAudio, mapCanvas, pickFirstRoom, test } from './fixtures';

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
});
