import { describe, expect, it } from 'vitest';

import { NETS, RULINGS, type Asked } from '../content/kits/schema';
import { STUDY_KITS } from '../content/studyKits';
import { allOf, bestOf, compare, luckOf, mask } from './prompting';
import { interval } from './toll';

/** The Scriptorium's three widgets (ADR 0038): every number and sentence they show, held to the sums and to the recorded chances. */
const kit = STUDY_KITS['w3-scriptorium']!;
const [drafts, stencil, courier] = [kit.drafts!, kit.stencil!, kit.courier!];
const flags = (row: string) => [...row].map((c) => c === '1');
const right = (a: Asked) => a.options.find((o) => o.right)!.id;
const pct = (p: number, d = 1) => `${(100 * p).toFixed(d)}%`;

describe('better, or lucky', () => {
  it('compares two versions example by example', () => {
    const c = compare(flags(drafts.a), flags(drafts.b));
    expect(c).toEqual({ a: 14, b: 17, fixed: 5, broke: 2 });
    expect(c.a + c.fixed - c.broke).toBe(c.b);
    expect(drafts.better.q).toContain(`${c.a} of ${drafts.a.length}`);
    expect(drafts.splits).toContainEqual({ fixed: c.fixed, broke: c.broke });
  });

  it('the sign test counts coin tosses: it is the binomial sum, symmetric, and never above 1', () => {
    for (let n = 1; n <= 12; n++)
      for (let f = 0; f <= n; f++) {
        // Every way n fair tosses can fall, counted one by one.
        let extreme = 0;
        for (let w = 0; w < 2 ** n; w++) {
          const ones = w.toString(2).replaceAll('0', '').length;
          if (Math.max(ones, n - ones) >= Math.max(f, n - f)) extreme++;
        }
        expect(luckOf(f, n - f)).toBeCloseTo(extreme / 2 ** n, 10);
        expect(luckOf(f, n - f)).toBe(luckOf(n - f, f));
      }
    expect(luckOf(0, 0)).toBe(1);
    expect(drafts.splits.map((x) => pct(luckOf(x.fixed, x.broke)))).toEqual(['25.0%', '45.3%', '3.1%', '3.9%']);
  });

  it('the best of many grows with the versions, shrinks with the examples, and one version is just its rate', () => {
    for (const n of drafts.examples) {
      expect(bestOf(1, n, drafts.rate)).toBeCloseTo(drafts.rate, 10);
      for (let i = 1; i < drafts.versions.length; i++) expect(bestOf(drafts.versions[i]!, n, drafts.rate)).toBeGreaterThan(bestOf(drafts.versions[i - 1]!, n, drafts.rate));
    }
    for (const v of drafts.versions.slice(1)) for (let i = 1; i < drafts.examples.length; i++) expect(bestOf(v, drafts.examples[i]!, drafts.rate)).toBeLessThan(bestOf(v, drafts.examples[i - 1]!, drafts.rate));
    expect(drafts.examples.map((n) => drafts.versions.map((v) => pct(bestOf(v, n, drafts.rate))))).toEqual([
      ['70.0%', '81.5%', '85.0%', '87.8%'],
      ['70.0%', '77.4%', '79.7%', '81.6%'],
      ['70.0%', '73.7%', '74.9%', '75.9%'],
    ]);
  });

  it('only the sealed report may be published, and its interval is right', () => {
    const honest = drafts.reports.find((r) => r.publish)!;
    expect(honest.id).toBe('sealed');
    expect(honest.text).toContain(`15 of 20, or 75% (${interval(15, 20).map((v) => pct(v, 0)).join(' to ')})`);
  });
});

describe('the press', () => {
  const letter = (id: string) => stencil.data.letters.find((l) => l.id === id)!;
  const form = (station: string) => stencil.forms.find((f) => f.station === station)!;
  const press = (station: string) => mask(letter(form(station).letter).options, form(station).allowed);

  it('a mask keeps the order and the ratios, shares the whole, and lets nothing else through', () => {
    for (const f of stencil.forms) {
      const { options } = letter(f.letter);
      const { kept, shared } = press(f.station);
      expect(shared.reduce((s, o) => s + o.chance, 0)).toBeCloseTo(1, 10);
      expect(shared.map((o) => o.token).sort()).toEqual([...f.allowed].sort());
      for (const o of shared) expect(o.chance * kept).toBeCloseTo(options.find((x) => x.token === o.token)!.chance, 12);
      for (let i = 1; i < shared.length; i++) expect(shared[i]!.chance).toBeLessThanOrEqual(shared[i - 1]!.chance);
    }
  });

  it('says what the model gave: Rome when the letter names it, an invented London when it does not', () => {
    const named = press('mask');
    expect(pct(letter('named').options[0]!.chance)).toBe('1.0%');
    expect(letter('named').favourites[0]!.token.trim()).toBe('"');
    expect(named.shared[0]!.token).toBe(' Rome');
    expect(form('mask').ask.because).toContain(pct(named.shared[0]!.chance));
    expect(form('mask').ask.because).toContain(`held ${pct(named.kept)} together`);
    expect(right(form('mask').ask)).toBe('most');
    const empty = press('empty');
    expect(empty.shared[0]!.token).toBe(' London');
    expect(form('empty').ask.because).toContain(pct(empty.shared[0]!.chance));
    expect(form('empty').ask.because).toContain(`held ${pct(empty.kept, 2)} together`);
    const unknown = press('way-out').shared.find((o) => o.token === ' unknown')!.chance;
    expect(form('way-out').ask.because).toContain(`Only ${pct(unknown)}`);
    expect(form('way-out').ask.because).toContain(`${pct(1 - unknown, 0)} of the time`);
    for (const f of stencil.forms) expect(stencil.stations.find((s) => s.id === f.station)!.text).toContain(letter(f.letter).text);
    expect(stencil.text.model).toContain(stencil.data.vocabulary.toLocaleString('en-US'));
  });

  it('each answer is caught first by the net it names, checked by running the four nets', () => {
    const cities = ['Rome', 'Paris', 'London', 'Athens', null];
    const keys = ['sender', 'city', 'paper', 'ink', 'total'];
    const truth = { sender: 'Livia', city: 'Rome', paper: 40, ink: 10, total: 50 };
    const net = (json: string, city: string | null, text: string) => {
      let v: Record<string, unknown>;
      try {
        v = JSON.parse(json) as Record<string, unknown>;
      } catch {
        return 'parser';
      }
      if (Object.keys(v).join() !== keys.join() || !cities.includes(v.city as string) || !['paper', 'ink', 'total'].every((k) => Number.isInteger(v[k]))) return 'schema';
      if ((v.paper as number) + (v.ink as number) !== v.total || (v.city !== null && !text.includes(v.city as string))) return 'rule';
      return JSON.stringify(v) === JSON.stringify({ ...truth, city }) ? 'none' : 'test';
    };
    for (const a of stencil.answers) expect(net(a.json, a.note ? null : 'Rome', a.note ? 'Livia writes. She owes 40 coins for paper and 10 for ink.' : stencil.letter), a.id).toBe(a.net);
    expect(new Set(stencil.answers.map((a) => a.net))).toEqual(new Set(NETS));
  });
});

describe('the window', () => {
  it('asks for every ruling, and the setting holds each tool named but the one that does not exist', () => {
    expect(courier.errands).toHaveLength(8);
    expect(new Set(courier.errands.map((e) => e.ruling))).toEqual(new Set(RULINGS));
    const unknown = courier.errands.filter((e) => !courier.setting.includes(`${e.call.split('(')[0]}(`));
    expect(unknown.map((e) => [e.id, e.ruling])).toEqual([['no-tool', 'error']]);
    // 2027-02-30 looks like a date and is not one.
    expect(courier.errands.find((e) => e.id === 'february')!.call).toContain('2027-02-30');
    expect(new Date(Date.UTC(2027, 1, 30)).getUTCMonth()).not.toBe(1);
    for (const e of courier.errands) for (const at of e.call.match(/@[\w.]+/g) ?? []) expect(at, e.id).toMatch(/\.example$/);
  });

  it('retries and long errands multiply', () => {
    expect(courier.tries.map((n) => pct(allOf(courier.failure, n)))).toEqual(['20.0%', '4.0%', '0.8%']);
    expect(courier.steps.map((n) => pct(allOf(courier.step, n)))).toEqual(['95.0%', '77.4%', '59.9%', '35.8%']);
    expect([courier.left, courier.again, courier.whole].map(right)).toEqual(['cube', 'twice', 'power']);
  });
});
