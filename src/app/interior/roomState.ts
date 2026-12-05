import type { RoomState } from '../../art/v2/interiors';
import type { Journey } from '../../content/schema';
import type { Ledger } from '../../domain/journal';
import { nodeById } from '../../domain/progress';

/**
 * What a room's art is drawn for, from its place's record (ADR 0022): the place
 * done (for a boss, defeated), and for a boss each rubric criterion's rating in
 * the last fight — 0 Not yet or never fought, 1 Meets the bar, 2 Strong — in the
 * rubric's order. Only the Guardian's Gate reads it; the other rooms ignore it.
 */
export function roomStateOf(j: Journey, ledger: Ledger, place: string): RoomState {
  const node = nodeById(j, place);
  const r = ledger.records[place];
  const last = r?.attempts.at(-1);
  const level = (id: string) => {
    const lv = last?.scores[id];
    return lv === 'strong' ? 2 : lv === 'meets' ? 1 : 0;
  };
  const glow = node.kind === 'boss' && node.rubric ? node.rubric.map((c) => level(c.id)) : [];
  return { done: !!r?.completedAt, glow };
}
