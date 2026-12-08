import type { Page } from '@playwright/test';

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

/** What the stand-in AudioContext was asked to do: music loops and narrated lines, started and stopped. */
interface AudioLog {
  made: number;
  starts: number;
  stops: number;
  voices: number;
  cuts: number;
  ducks: number;
}

/** A stand-in AudioContext that counts what it is asked to do: the tests need no speakers. */
async function fakeAudio(page: Page): Promise<() => Promise<AudioLog>> {
  await page.addInitScript(() => {
    const log = { made: 0, starts: 0, stops: 0, voices: 0, cuts: 0, ducks: 0 };
    (window as unknown as { __audio: typeof log }).__audio = log;
    const param = () => ({ value: 1, setValueAtTime() {}, linearRampToValueAtTime() {}, cancelScheduledValues() {}, setTargetAtTime: (v: number) => v < 0.05 && log.ducks++ });
    class FakeContext {
      state = 'running';
      currentTime = 0;
      destination = {};
      constructor() {
        log.made++;
      }
      async resume() {
        this.state = 'running';
      }
      async suspend() {
        this.state = 'suspended';
      }
      async decodeAudioData(data: ArrayBuffer) {
        if (data.byteLength < 1000) throw new Error('not audio');
        return { duration: 2, length: 96000 };
      }
      createGain() {
        return { gain: param(), connect() {}, context: this };
      }
      createBuffer(_c: number, length: number) {
        return { length, copyToChannel() {} };
      }
      createBufferSource() {
        // Music loops; a narrated line plays once.
        const s = { buffer: null, loop: false, onended: null, connect() {}, start: () => (s.loop ? log.starts++ : log.voices++), stop: () => (s.loop ? log.stops++ : log.cuts++) };
        return s;
      }
    }
    Object.defineProperty(window, 'AudioContext', { value: FakeContext, configurable: true });
  });
  return () => page.evaluate(() => (window as unknown as { __audio: AudioLog }).__audio);
}

test.describe('the opening’s sound', () => {
  test.use({ sound: 'on' });

  test('waits for a gesture, follows the steps, cycles the sound button and fades into the map', async ({ page }) => {
    const audio = await fakeAudio(page);
    await page.goto('/');
    const o = page.getByRole('dialog');
    const sound = o.getByRole('button', { name: /^Sound:/ });
    await expect(sound).toHaveAccessibleName(/Sound on/);
    expect((await audio()).made).toBe(0);

    // A modifier key alone is no gesture to the browser; the first click is, and the title's theme starts.
    await page.keyboard.press('Shift');
    expect((await audio()).made).toBe(0);
    await page.mouse.click(4, 4);
    await expect.poll(async () => (await audio()).starts, { timeout: 15_000 }).toBe(1);

    // The button and the M key go Sound on → Voice only → Muted → Sound on; the setting is kept.
    await sound.click();
    await expect(sound).toHaveAccessibleName(/Voice only/);
    await expect.poll(async () => (await audio()).stops).toBe(1);
    await page.keyboard.press('m');
    await expect(sound).toHaveAccessibleName(/Muted/);
    await page.keyboard.press('m');
    await expect(sound).toHaveAccessibleName(/Sound on/);
    await expect.poll(async () => (await audio()).starts).toBe(2);
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('knowledge-odyssey:prefs')!).sound)).toBe('on');

    // The prologue has its own theme; the name returns to the title's.
    await o.getByRole('button', { name: 'New journey' }).click();
    await expect.poll(async () => (await audio()).starts, { timeout: 15_000 }).toBe(3);
    await o.getByRole('button', { name: 'Skip' }).click();
    const name = o.getByRole('textbox');
    await expect.poll(async () => (await audio()).starts).toBe(4);
    // M is a letter like any other in the name field.
    await name.fill('');
    await name.press('m');
    await expect(name).toHaveValue('m');
    await expect(sound).toHaveAccessibleName(/Sound on/);
    await name.fill('Listener');
    await name.press('Enter');
    // The written page is the Chronicler's again, under the journal's theme.
    await expect.poll(async () => (await audio()).starts).toBe(5);
    const typedOut = async () => expect(o.locator('.prologue-line .typed')).toHaveText((await o.locator('.prologue .sr').textContent())!, { timeout: 10_000 });
    await typedOut();
    // The last panel is spoken, and typed at the voice's pace: a tap completes it.
    await o.locator('.prologue').click();
    await o.locator('.prologue').click();
    await typedOut();
    await o.getByRole('button', { name: 'Begin the journey' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    // Into the map, the music fades out.
    await expect.poll(async () => (await audio()).stops).toBe(5);
    expect((await audio()).made).toBe(1);
  });

  test('the Chronicler speaks each panel and the name question, the typing in step, Next cutting him short', async ({ page }) => {
    const audio = await fakeAudio(page);
    await page.goto('/');
    const o = page.getByRole('dialog');
    await o.getByRole('button', { name: 'New journey' }).click();
    // The first panel is spoken, with the music dipped under the voice.
    await expect.poll(async () => (await audio()).voices, { timeout: 10_000 }).toBe(1);
    expect((await audio()).ducks).toBeGreaterThan(0);
    const typed = o.locator('.prologue-line .typed');
    const whole = (await o.locator('.prologue .sr').textContent())!;
    // On its own the line types at about 35 letters a second; once the voice has started, at the Chronicler's
    // pace (59 letters in 8 s): over a second, far fewer letters, and the line is not done.
    const before = (await typed.textContent())!.length;
    await page.waitForTimeout(1000);
    const after = (await typed.textContent())!.length;
    expect(after - before).toBeLessThan(20);
    expect(after).toBeLessThan(whole.length);
    // Next completes the line and cuts the voice.
    const next = o.getByRole('button', { name: 'Next' });
    await next.click();
    await expect(typed).toHaveText(whole);
    expect((await audio()).cuts).toBe(1);
    await next.click();
    await expect.poll(async () => (await audio()).voices).toBe(2);

    // Voice only: the music fades out, the narrator goes on.
    const sound = o.getByRole('button', { name: /^Sound:/ });
    await sound.click();
    await expect(sound).toHaveAccessibleName(/Voice only/);
    await expect.poll(async () => (await audio()).stops).toBe(1);
    await next.click();
    await next.click();
    await expect.poll(async () => (await audio()).voices).toBe(3);

    // The name question is asked aloud; muted, it stops.
    await o.getByRole('button', { name: 'Skip' }).click();
    await expect(o.getByRole('textbox')).toBeVisible();
    await expect.poll(async () => (await audio()).voices).toBe(4);
    const cuts = (await audio()).cuts;
    await sound.click();
    await expect(sound).toHaveAccessibleName(/Muted/);
    await expect.poll(async () => (await audio()).cuts).toBe(cuts + 1);
  });
});
