import { expect, mapCanvas, opening, test } from './fixtures';

// The opening (ADR 0030): the title on every launch, the prologue and the name for a new journey.

test('a first visit: the title, a new journey, the name, then the map', async ({ page }) => {
  await page.goto('/');
  const o = opening(page);
  await expect(o.getByRole('heading', { name: 'The Knowledge Odyssey' })).toBeVisible();
  await expect(o.getByRole('button', { name: /^Continue/ })).toHaveCount(0);
  // The map under the title takes no keys: H does not hide the top bar.
  await page.keyboard.press('h');
  await expect(o.getByRole('button', { name: 'New journey' })).toBeFocused();
  await page.keyboard.press('Enter');

  // The prologue: Enter completes the line being typed, then goes on to the next panel.
  const count = o.locator('.prologue-count');
  const next = o.getByRole('button', { name: 'Next' });
  await expect(count).toHaveText('1 / 6');
  await expect(next).toBeFocused();
  await expect(o.locator('.prologue .sr')).toHaveText('Beyond the gate lie six worlds, each one built on the last.');
  await page.keyboard.press('Enter');
  await expect(o.locator('.prologue-line .typed')).toHaveText('Beyond the gate lie six worlds, each one built on the last.');
  await page.keyboard.press('Enter');
  await expect(count).toHaveText('2 / 6');
  await expect(o.getByRole('img', { name: /sweep across the six worlds/ })).toBeVisible();
  // Skip goes straight to the name.
  await o.getByRole('button', { name: 'Skip' }).click();
  const name = o.getByRole('textbox', { name: /Your name in the journal/ });
  await expect(name).toBeFocused();
  await name.fill('Smoke Tester');
  await name.press('Enter');
  await expect(o.locator('.prologue .sr')).toHaveText('Then it is written: Smoke Tester, Curious Mind, level 1.');
  // Typed out, a tap goes on: to the last panel, then to the map.
  const typedOut = async () => expect(o.locator('.prologue-line .typed')).toHaveText((await o.locator('.prologue .sr').textContent())!, { timeout: 10_000 });
  await typedOut();
  await o.locator('.prologue').click();
  await expect(count).toHaveText('6 / 6');
  await typedOut();
  await o.getByRole('button', { name: 'Begin the journey' }).click();

  await expect(o).toBeHidden();
  await expect(mapCanvas(page)).toBeVisible();
  await expect(page.locator('.hud .name')).toHaveText('Smoke Tester');
  await expect(page.locator('.app')).not.toHaveClass(/map-only/);
});

test('a return with progress: Continue is focused and Enter goes to the map', async ({ page }) => {
  await page.goto('/');
  const o = opening(page);
  await o.getByRole('button', { name: 'New journey' }).click();
  await o.getByRole('button', { name: 'Skip' }).click();
  await o.getByRole('textbox').fill('Returning');
  await o.getByRole('textbox').press('Enter');
  await page.keyboard.press('Escape');
  await expect(o).toBeHidden();

  await page.reload();
  const resume = o.getByRole('button', { name: /^Continue/ });
  await expect(resume).toBeFocused();
  await expect(resume).toContainText('Returning');
  await expect(resume).toContainText('Saved on this device');
  await expect(o.getByRole('button', { name: 'Replay the prologue' })).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(o).toBeHidden();
  await expect(page.locator('.hud .name')).toHaveText('Returning');

  // New journey over progress asks first, and Escape backs out with nothing erased.
  await page.reload();
  await o.getByRole('button', { name: 'New journey' }).click();
  await expect(o.getByRole('heading', { name: 'Start a new journey?' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(o.getByRole('button', { name: /^Continue/ })).toContainText('Returning');

  // Confirmed, it erases and begins again.
  await o.getByRole('button', { name: 'New journey' }).click();
  await o.getByRole('textbox', { name: 'Type start over to confirm' }).fill('start over');
  await o.getByRole('button', { name: 'Erase and start over' }).click();
  await expect(o.locator('.prologue-count')).toHaveText('1 / 6');
});

test('from the title: the guide, the prologue again, and import', async ({ page }) => {
  await page.goto('/');
  const o = opening(page);
  await o.getByRole('button', { name: 'How the journey works' }).click();
  await expect(o.getByRole('heading', { name: 'The journey', exact: true })).toBeVisible();
  await o.getByRole('navigation', { name: 'Guide pages' }).getByRole('button', { name: 'Your save' }).click();
  await expect(o.getByRole('heading', { name: 'Your save' })).toBeVisible();
  await o.getByRole('button', { name: 'Back to the title' }).click();

  // Replay shows all six panels and returns to the title (lines whole at once, so each tap is one panel).
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await o.getByRole('button', { name: 'Watch the prologue' }).click();
  for (let n = 1; n <= 6; n++) {
    await expect(o.locator('.prologue-count')).toHaveText(`${n} / 6`);
    if (n < 6) await o.locator('.prologue').click();
  }
  await expect(o.locator('.prologue .sr')).toHaveText('A year, a little every day. The first camp is lit. Your Odyssey begins.');
  await o.getByRole('button', { name: 'Back to the title' }).click();
  await expect(o.getByRole('button', { name: 'Replay the prologue' })).toBeVisible();

  await o.getByRole('button', { name: 'Import a save' }).click();
  const save = page.getByRole('dialog', { name: 'Your progress' });
  await expect(save.getByRole('button', { name: 'Import JSON…' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(save).toBeHidden();
  await expect(o.getByRole('heading', { name: 'The Knowledge Odyssey' })).toBeVisible();
});

test('with reduced motion the prologue’s lines are whole at once', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const o = opening(page);
  await o.getByRole('button', { name: 'New journey' }).click();
  await expect(o.locator('.prologue-line .typed')).toHaveText('Beyond the gate lie six worlds, each one built on the last.');
  await page.keyboard.press('Enter');
  await expect(o.locator('.prologue-count')).toHaveText('2 / 6');
});
