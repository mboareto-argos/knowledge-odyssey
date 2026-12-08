import { PLAYER_DEFAULTS } from '../../content/player';
import type { Journal } from '../../domain/journal';

/**
 * The opening's steps (ADR 0030). Pure: the store runs the side effects
 * (reset, rename, preferences) around these transitions.
 *
 * - title: the menu, on every launch;
 * - confirm: New journey over existing progress, before anything is erased;
 * - prologue: the Chronicler's panels; `replay` returns to the title, a new journey goes on to the name;
 * - name: "How shall the journal call you?";
 * - written: the name confirmed, and the last panel before the map;
 * - guide: How the journey works.
 */
export type Opening =
  | { readonly step: 'title' }
  | { readonly step: 'confirm' }
  | { readonly step: 'prologue'; readonly replay: boolean }
  | { readonly step: 'name' }
  | { readonly step: 'written' }
  | { readonly step: 'guide' };

export type OpeningAction = 'continue' | 'newJourney' | 'confirmReset' | 'back' | 'replay' | 'guide' | 'prologueDone' | 'named' | 'begin';

export const TITLE: Opening = { step: 'title' };

/** The Chronicler's tours: over the map after a new journey, and in the first room entered. */
export type Tour = 'map' | 'room';
export interface ToursSeen {
  readonly map: boolean;
  readonly room: boolean;
}

/** Someone has started: the journal has events or the explorer has a name of their own. */
export function hasProgress(s: { readonly journal: Journal; readonly name: string }): boolean {
  return s.journal.events.length > 0 || s.name !== PLAYER_DEFAULTS.name;
}

/** The next step, or null when the opening is over and the map takes over. Actions that do not apply leave the step as it is. */
export function openingNext(o: Opening, a: OpeningAction, progress: boolean): Opening | null {
  switch (o.step) {
    case 'title':
      if (a === 'continue') return progress ? null : o;
      if (a === 'newJourney') return progress ? { step: 'confirm' } : { step: 'prologue', replay: false };
      if (a === 'replay') return { step: 'prologue', replay: true };
      if (a === 'guide') return { step: 'guide' };
      return o;
    case 'confirm':
      if (a === 'confirmReset') return { step: 'prologue', replay: false };
      if (a === 'back') return TITLE;
      return o;
    case 'prologue':
      if (a === 'prologueDone') return o.replay ? TITLE : { step: 'name' };
      return o;
    case 'name':
      return a === 'named' ? { step: 'written' } : o;
    case 'written':
      return a === 'begin' ? null : o;
    case 'guide':
      return a === 'back' ? TITLE : o;
  }
}

/** "2 hours ago", for the Continue card. */
export function ago(iso: string, now: Date): string {
  const s = Math.max(0, Math.round((now.getTime() - new Date(iso).getTime()) / 1000));
  if (s < 60) return 'just now';
  const units: [number, string][] = [
    [60 * 60 * 24 * 365, 'year'],
    [60 * 60 * 24 * 30, 'month'],
    [60 * 60 * 24, 'day'],
    [60 * 60, 'hour'],
    [60, 'minute'],
  ];
  const [size, unit] = units.find(([n]) => s >= n)!;
  const n = Math.floor(s / size);
  return `${n} ${unit}${n === 1 ? '' : 's'} ago`;
}
