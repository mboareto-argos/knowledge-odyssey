import { NAME_QUESTION, PROLOGUE } from './opening';

/**
 * The lines the Chronicler speaks aloud (ADR 0031): the six panels of the
 * prologue and the name question. The written line, which holds the player's
 * name, is not narrated.
 */
export interface NarratedLine {
  /** The file's name in public/audio/narration/, without `.opus`. */
  readonly id: string;
  readonly text: string;
}

export const NAME_QUESTION_ID = 'name-question';

export const prologueId = (panel: number) => `prologue-${panel + 1}`;

export const NARRATED: readonly NarratedLine[] = [...PROLOGUE.map((p, i) => ({ id: prologueId(i), text: p.text })), { id: NAME_QUESTION_ID, text: NAME_QUESTION }];
