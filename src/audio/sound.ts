/**
 * The sound preference (docs/proposals/opening-audio.md §3.4): music and the
 * narrator's voice, the voice alone, or nothing. Kept with the view
 * preferences, apart from the save.
 */
export type Sound = 'on' | 'voice' | 'off';

export const SOUNDS: readonly Sound[] = ['on', 'voice', 'off'];

export const SOUND_LABEL: Readonly<Record<Sound, string>> = { on: 'Sound on', voice: 'Voice only', off: 'Muted' };

/** The next state of the sound button: on → voice only → muted → on. */
export const nextSound = (s: Sound): Sound => SOUNDS[(SOUNDS.indexOf(s) + 1) % SOUNDS.length]!;

export const isSound = (x: unknown): x is Sound => SOUNDS.includes(x as Sound);

/** Whether the music plays under this setting. */
export const musicOn = (s: Sound) => s === 'on';
