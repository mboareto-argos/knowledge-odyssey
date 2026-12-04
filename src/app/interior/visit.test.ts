import { describe, expect, it } from 'vitest';

import { STUDY_KITS } from '../../content/studyKits';
import { warmupPassed } from './Route';
import { newVisit, visitReducer } from './visit';

describe('the visit state', () => {
  it('records opened points once and updates one slice at a time', () => {
    let s = newVisit();
    s = visitReducer(s, { type: 'visit', id: 'tent' });
    const same = visitReducer(s, { type: 'visit', id: 'tent' });
    expect(same).toBe(s);
    s = visitReducer(s, { type: 'sorter', next: (x) => ({ ...x, answers: [...x.answers, 'supervised'] }) });
    s = visitReducer(s, { type: 'loop', next: (x) => ({ ...x, w: 1.2 }) });
    expect([...s.visited]).toEqual(['tent']);
    expect(s.sorter.answers).toEqual(['supervised']);
    expect(s.loop.w).toBe(1.2);
    expect(s.kit).toEqual(newVisit().kit);
  });

  it('starts empty on every visit', () => {
    const a = newVisit();
    expect(a.visited.size).toBe(0);
    expect(a.sorter).toEqual({ answers: [], seen: 0 });
    expect(a.cards).toEqual({ at: 0, drafts: {}, revealed: {} });
    expect(a.loop.log).toEqual([]);
  });

  it('keeps the library warm-up for the visit: passed only when every question is marked right', () => {
    const kit = STUDY_KITS['w1-library']!;
    expect(kit.warmup!.questions).toHaveLength(5);
    let s = newVisit();
    expect(s.warmup).toEqual({ revealed: {}, right: {} });
    expect(warmupPassed(kit, s.warmup)).toBe(false);
    for (let i = 0; i < 5; i++) s = visitReducer(s, { type: 'warmup', next: (w) => ({ revealed: { ...w.revealed, [i]: true }, right: { ...w.right, [i]: i !== 3 } }) });
    expect(warmupPassed(kit, s.warmup)).toBe(false);
    s = visitReducer(s, { type: 'warmup', next: (w) => ({ ...w, right: { ...w.right, 3: true } }) });
    expect(warmupPassed(kit, s.warmup)).toBe(true);
    expect(warmupPassed(STUDY_KITS['w1-camp'], s.warmup)).toBe(false);
    expect(newVisit().warmup).toEqual({ revealed: {}, right: {} });
  });

  it('keeps the Observatory’s widgets for the visit only: they start empty every time and change only their own slice', () => {
    let s = newVisit();
    expect(s.scope).toEqual({ station: 'slope', w: null, h: null, eta: null, shown: 0 });
    expect(s.contour).toEqual({ raw: false, probe: null, eta: null, shown: 0 });
    const before = s;
    s = visitReducer(s, { type: 'scope', next: (x) => ({ ...x, station: 'descend', eta: 0.0003, shown: 3 }) });
    s = visitReducer(s, { type: 'contour', next: (x) => ({ ...x, raw: true, probe: { w: 1, b: 30 }, shown: 20633 }) });
    expect(s.scope).toMatchObject({ station: 'descend', eta: 0.0003, shown: 3 });
    expect(s.contour).toMatchObject({ raw: true, probe: { w: 1, b: 30 }, shown: 20633 });
    expect({ ...s, scope: before.scope, contour: before.contour }).toEqual(before);
    // Leaving drops the visit: the next one starts from scratch.
    expect(newVisit().scope.shown).toBe(0);
    expect(newVisit().contour.probe).toBeNull();
  });

  it('keeps the Cottage’s widgets for the visit only: they start at the kit’s defaults and change only their own slice', () => {
    let s = newVisit();
    expect(s.tally).toEqual({ station: 'readings', misread: true, n: null, draws: 0, mu: null, sigma: null });
    expect(s.parcels).toEqual({ station: 'count', base: null, recall: null, fpr: null, recall2: null, fpr2: null, guess: null, revealed: false });
    const before = s;
    s = visitReducer(s, { type: 'tally', next: (x) => ({ ...x, station: 'samples', n: 16, draws: 3 }) });
    s = visitReducer(s, { type: 'parcels', next: (x) => ({ ...x, guess: 0.9, revealed: true, base: 0.2 }) });
    expect(s.tally).toMatchObject({ station: 'samples', n: 16, draws: 3 });
    expect(s.parcels).toMatchObject({ guess: 0.9, revealed: true, base: 0.2 });
    expect({ ...s, tally: before.tally, parcels: before.parcels }).toEqual(before);
    expect(newVisit().tally.draws).toBe(0);
    expect(newVisit().parcels.guess).toBeNull();
  });
});
