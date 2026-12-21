import { useMemo, useState } from 'react';

import type { AssistantId } from '../../content/assistants';
import type { StudyKit } from '../../content/studyKits';
import { sporeFieldPrompt } from '../../domain/prompts';
import type { Ranked, Vec } from '../../domain/tokens';
import { num } from './FoldingGlass';
import { AssistantPicker, assistantOf, PromptBox, Segmented } from './shared';
import type { Update, Visit } from './visit';

type Spores = NonNullable<StudyKit['spores']>;
type S = Visit['spores'];

const vec = (v: Vec) => `(${v.map((x) => num(x + 0)).join(', ')})`;
const score = (x: number) => (Number.isInteger(x) ? num(x) : x.toFixed(3).replace('-', '−'));

/**
 * The Spore Field (ADR 0033, proposal §8.2): a toy table of eight words in
 * four named dimensions, a row looked up by its id, neighbours by cosine and
 * by dot product, and analogies with and without the question's own words.
 * Every number is made offline by scripts/hut-data.ts; nothing is kept past the visit.
 */
export function SporeField({ spores, s, update, journal }: { spores: Spores; s: S; update: Update<'spores'>; journal?: { label: string; go(): void } }) {
  const station = spores.stations.find((x) => x.id === s.station) ?? spores.stations[0]!;
  const [ai, setAi] = useState<AssistantId>('chatgpt');
  const prompt = useMemo(() => sporeFieldPrompt(), []);
  return (
    <>
      <h2 id="ipanel-title">The Spore Field</h2>
      <ol className="loop-stations" aria-label="The Spore Field, station by station">
        {spores.stations.map((x) => (
          <li key={x.id}>
            <button type="button" className={x.id === station.id ? 'on' : ''} aria-pressed={x.id === station.id} onClick={() => update((v) => ({ ...v, station: x.id }))}>
              {x.label}
            </button>
          </li>
        ))}
      </ol>
      <p className="station-text" aria-live="polite">
        <b>{station.label}:</b> {station.text}
      </p>
      <p className="muted small">{spores.text.names}</p>
      {station.id === 'lookup' && <Lookup spores={spores} s={s} update={update} />}
      {station.id === 'near' && <Near spores={spores} s={s} update={update} />}
      {station.id === 'analogy' && <Analogy spores={spores} s={s} update={update} />}
      <p className="small">
        Further reading:{' '}
        <a href={spores.reference.url} target="_blank" rel="noreferrer noopener">
          {spores.reference.title} ↗
        </a>
      </p>
      <details>
        <summary>Nearness by hand with an AI tutor</summary>
        <p className="muted small">Suggested: ChatGPT, for small problems one step at a time. The prompt works in any of the three.</p>
        <AssistantPicker value={ai} onChange={setAi} />
        <PromptBox prompt={prompt} assistant={assistantOf(ai)} rows={7} />
      </details>
      {journal && (
        <button type="button" className="ghost" onClick={journal.go}>
          Go to the {journal.label}
        </button>
      )}
      <p className="muted small">Nothing here is recorded: it is a place to try the idea, as often as you like.</p>
    </>
  );
}

function WordPicker({ label, words, value, onChange }: { label: string; words: readonly string[]; value: number; onChange(i: number): void }) {
  return (
    <div className="form-row">
      <label className="small" htmlFor={`spores-${label}`}>
        {label}
      </label>
      <select id={`spores-${label}`} value={value} onChange={(e) => onChange(Number(e.target.value))}>
        {words.map((w, i) => (
          <option key={w} value={i}>
            {w}
          </option>
        ))}
      </select>
    </div>
  );
}

function Lookup({ spores, s, update }: { spores: Spores; s: S; update: Update<'spores'> }) {
  const d = spores.data;
  const oneHot = d.words.map((_, i) => (i === s.id ? 1 : 0));
  return (
    <>
      <WordPicker label="Token" words={d.words.map((w, i) => `${w} (id ${i})`)} value={s.id} onChange={(i) => update((v) => ({ ...v, id: i }))} />
      <div className="table-scroll">
        <table className="loop-table spore-table">
          <thead>
            <tr>
              <th scope="col">id</th>
              <th scope="col">Word</th>
              {d.dims.map((x) => (
                <th key={x} scope="col">
                  {x}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {d.words.map((w, i) => (
              <tr key={w} className={i === s.id ? 'on' : ''}>
                <td>{i}</td>
                <th scope="row">{w}</th>
                {d.table[i]!.map((x, j) => (
                  <td key={j} className={i === s.id ? 'on' : ''}>
                    {num(x)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="small" aria-live="polite">
        one-hot({s.id}) = {vec(oneHot)}, and one-hot({s.id}) · E = {vec(d.table[s.id]!)}: row {s.id}, {d.words[s.id]}.
      </p>
      <p className="small">{spores.text.lookup}</p>
    </>
  );
}

function Ranking({ rows, top }: { rows: readonly Ranked[]; top?: number }) {
  return (
    <ol className="small spore-rank">
      {rows.slice(0, top).map((r) => (
        <li key={r.word}>
          {r.word}: {score(r.score)}
        </li>
      ))}
    </ol>
  );
}

function Near({ spores, s, update }: { spores: Spores; s: S; update: Update<'spores'> }) {
  const d = spores.data;
  const near = d.near[s.word]!;
  const rows = s.by === 'cosine' ? near.cosine : near.dot;
  const other = s.by === 'cosine' ? near.dot : near.cosine;
  return (
    <>
      <WordPicker label="Word" words={d.words} value={s.word} onChange={(i) => update((v) => ({ ...v, word: i, shown: false }))} />
      <div className="form-row stacked">
        <span className="small">Rank by:</span>
        <Segmented
          label="Measure"
          value={s.by}
          options={[
            ['cosine', 'Cosine'],
            ['dot', 'Dot product'],
          ]}
          onChange={(by) => update((v) => ({ ...v, by }))}
        />
      </div>
      <p className="small">
        {near.word} = {vec(d.table[s.word]!)}. Which word is nearest by {s.by === 'cosine' ? 'cosine' : 'dot product'}?
      </p>
      {s.shown ? (
        <>
          <Ranking rows={rows} />
          {rows[0]!.word !== other[0]!.word && (
            <p className="small" aria-live="polite">
              The two measures disagree: by {s.by === 'cosine' ? 'dot product' : 'cosine'} the nearest is {other[0]!.word}.
            </p>
          )}
          <p className="small">{spores.text.near}</p>
        </>
      ) : (
        <button type="button" className="small-primary" onClick={() => update((v) => ({ ...v, shown: true }))}>
          Rank the others
        </button>
      )}
    </>
  );
}

function Analogy({ spores, s, update }: { spores: Spores; s: S; update: Update<'spores'> }) {
  const d = spores.data;
  const a = d.analogies[s.analogy] ?? d.analogies[0]!;
  const rows = s.leaveOut ? a.out : a.all;
  return (
    <>
      <div className="form-row stacked">
        <span className="small">Question:</span>
        <Segmented
          label="Analogy"
          value={String(s.analogy)}
          options={d.analogies.map((x, i) => [String(i), `${x.a} : ${x.b} :: ${x.c} : ?`] as const)}
          onChange={(i) => update((v) => ({ ...v, analogy: Number(i) }))}
        />
      </div>
      <p className="small">
        {a.b} − {a.a} + {a.c} = {vec(a.v)}.
      </p>
      <label className="small check-row">
        <input type="checkbox" checked={s.leaveOut} onChange={(e) => update((v) => ({ ...v, leaveOut: e.target.checked }))} /> Leave {a.a}, {a.b} and {a.c} out of the answers
      </label>
      <Ranking rows={rows} top={4} />
      <p className="small" aria-live="polite">
        Nearest by cosine: <b>{rows[0]!.word}</b>.
      </p>
      <p className="small">{a.all[0]!.word === a.c || a.all[0]!.word === a.b || a.all[0]!.word === a.a ? spores.text.fragile : spores.text.analogy}</p>
    </>
  );
}
