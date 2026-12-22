import { useMemo, useState } from 'react';

import type { AssistantId } from '../../content/assistants';
import type { StudyKit } from '../../content/studyKits';
import { gazingCirclePrompt } from '../../domain/prompts';
import { AskingToken, fix, Gaze, vec } from './gaze';
import { AssistantPicker, assistantOf, PromptBox, Segmented } from './shared';
import type { Update, Visit } from './visit';

type Circle = NonNullable<StudyKit['circle']>;
type Props = { circle: Circle; s: Visit['circle']; update: Update<'circle'> };

/**
 * The Gazing Circle (ADR 0034, proposal §8.1): one head of attention over four
 * tokens, stone by stone — the scores, the scale and the softmax, the causal
 * mask, and the values mixed by the weights. Every number is made offline by
 * scripts/trial-data.ts; nothing is kept past the visit.
 */
export function GazingCircle({ circle, s, update, journal }: Props & { journal?: { label: string; go(): void } }) {
  const station = circle.stations.find((x) => x.id === s.station) ?? circle.stations[0]!;
  const [ai, setAi] = useState<AssistantId>('chatgpt');
  const prompt = useMemo(() => gazingCirclePrompt(), []);
  return (
    <>
      <h2 id="ipanel-title">The Gazing Circle</h2>
      <ol className="loop-stations" aria-label="The Gazing Circle, station by station">
        {circle.stations.map((x) => (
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
      {station.id === 'scores' && <p className="muted small">{circle.text.names}</p>}
      {station.id !== 'mask' && <AskingToken id="circle-token" tokens={circle.data.tokens} value={s.token} onChange={(token) => update((v) => ({ ...v, token, guess: null }))} />}
      {station.id === 'scores' && <Scores circle={circle} s={s} update={update} />}
      {station.id === 'scale' && <Scale circle={circle} s={s} update={update} />}
      {station.id === 'mask' && <Mask circle={circle} s={s} update={update} />}
      {station.id === 'mix' && <Mix circle={circle} s={s} update={update} />}
      <p className="small">
        Further reading:{' '}
        <a href={circle.reference.url} target="_blank" rel="noreferrer noopener">
          {circle.reference.title} ↗
        </a>
      </p>
      <details>
        <summary>One head by hand with an AI tutor</summary>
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

function Scores({ circle, s, update }: Props) {
  const d = circle.data;
  const h = d.heads[0]!;
  const q = h.q[s.token]!;
  const scores = h.scores[s.token]!;
  const top = Math.max(...scores);
  const word = d.tokens[s.token]!;
  const silent = q.every((x) => x === 0);
  const shown = s.guess !== null;
  return (
    <>
      <p className="small">
        “{word}” asks with the query {vec(q)}
        {silent ? ': it asks for nothing.' : `: the ${d.dims[q.indexOf(Math.max(...q))]}.`}
      </p>
      <div className="table-scroll">
        <table className="loop-table">
          <thead>
            <tr>
              <th scope="col">Stone</th>
              {d.dims.map((x) => (
                <th key={x} scope="col">
                  {x}
                </th>
              ))}
              <th scope="col">Score</th>
            </tr>
          </thead>
          <tbody>
            {d.tokens.map((t, i) => (
              <tr key={t} className={shown && !silent && scores[i] === top ? 'on' : ''}>
                <th scope="row">{t}</th>
                {d.k[i]!.map((x, j) => (
                  <td key={j}>{fix(x)}</td>
                ))}
                <td>{shown ? fix(scores[i]!) : '?'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {silent ? (
        !shown && (
          <button type="button" className="small-primary" onClick={() => update((v) => ({ ...v, guess: v.token }))}>
            Show the scores
          </button>
        )
      ) : (
        <div className="form-row stacked">
          <span className="small">“{word}” looks at:</span>
          <Segmented label="Your guess" value={s.guess === null ? '' : String(s.guess)} options={d.tokens.map((t, i) => [String(i), t] as const)} onChange={(i) => update((v) => ({ ...v, guess: Number(i) }))} />
        </div>
      )}
      {shown && (
        <>
          <p className="small" aria-live="polite">
            {silent ? (
              <>Every score is 0, so “{word}” will look at every stone it can see alike.</>
            ) : (
              <>
                <b className={scores[s.guess!] === top ? 'ok' : 'error'}>{scores[s.guess!] === top ? 'Right.' : 'Not this time.'}</b> {vec(q)} · {vec(d.k[scores.indexOf(top)]!)} = {fix(top)}: only “{d.tokens[scores.indexOf(top)]}” answers.
              </>
            )}
          </p>
          <p className="small">{circle.text.scores}</p>
        </>
      )}
    </>
  );
}

function Scale({ circle, s }: Props) {
  const d = circle.data;
  const h = d.heads[0]!;
  const root = Math.sqrt(d.dims.length);
  return (
    <>
      <div className="table-scroll">
        <table className="loop-table">
          <thead>
            <tr>
              <th scope="col">Stone</th>
              <th scope="col">Score</th>
              <th scope="col">÷ {fix(root)}</th>
              <th scope="col">Weight</th>
              <th scope="col">Unscaled</th>
            </tr>
          </thead>
          <tbody>
            {d.tokens.map((t, i) => (
              <tr key={t}>
                <th scope="row">{t}</th>
                <td>{fix(h.scores[s.token]![i]!)}</td>
                <td>{fix(h.scores[s.token]![i]! / root)}</td>
                <Gaze w={h.open.weights[s.token]![i]!} />
                <Gaze w={h.open.unscaled[s.token]![i]!} />
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="small">No mask yet: every stone can be seen. Now with real sizes: random queries and keys of variance 1, {d.scale.keys} keys, the mean of {d.scale.draws.toLocaleString('en-US')} draws.</p>
      <div className="table-scroll">
        <table className="loop-table">
          <thead>
            <tr>
              <th scope="col">d</th>
              <th scope="col">Scores’ spread</th>
              <th scope="col">Top weight, unscaled</th>
              <th scope="col">Scaled</th>
            </tr>
          </thead>
          <tbody>
            {d.scale.rows.map((r) => (
              <tr key={r.d}>
                <th scope="row">{r.d}</th>
                <td>{r.spread.toFixed(1)}</td>
                <td>{r.raw.toFixed(2)}</td>
                <td>{r.scaled.toFixed(2)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="small">{circle.text.scale}</p>
    </>
  );
}

function Mask({ circle, s, update }: Props) {
  const d = circle.data;
  const h = d.heads[0]!;
  const weights = s.mask ? h.causal.weights : h.open.weights;
  return (
    <>
      <label className="small check-row">
        <input type="checkbox" checked={s.mask} onChange={(e) => update((v) => ({ ...v, mask: e.target.checked }))} /> Causal mask
      </label>
      <div className="table-scroll">
        <table className="loop-table">
          <thead>
            <tr>
              <th scope="col">Asks</th>
              {d.tokens.map((t) => (
                <th key={t} scope="col">
                  {t}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {d.tokens.map((t, i) => (
              <tr key={t}>
                <th scope="row">{t}</th>
                {weights[i]!.map((w, j) => (
                  <Gaze key={j} w={w} masked={s.mask && j > i} />
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="small" aria-live="polite">
        {s.mask ? `“${d.tokens[0]}” sees only itself, so its weight is 1. “${d.tokens[1]}” gives ${fix(weights[1]![0]!)} to “${d.tokens[0]}”, and “${d.tokens[2]}” gives ${fix(weights[2]![1]!)} to “${d.tokens[1]}”.` : 'Without the mask, every token sees the words after it: a model learning to predict them would only copy.'}
      </p>
      <p className="small">{circle.text.mask}</p>
    </>
  );
}

function Mix({ circle, s }: Props) {
  const d = circle.data;
  const h = d.heads[0]!;
  const w = h.causal.weights[s.token]!;
  const seen = d.tokens.map((_, i) => i).filter((i) => i <= s.token);
  return (
    <>
      <div className="table-scroll">
        <table className="loop-table">
          <thead>
            <tr>
              <th scope="col">Stone</th>
              <th scope="col">Weight</th>
              {d.features.map((f) => (
                <th key={f} scope="col">
                  Value: {f}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {d.tokens.map((t, i) => (
              <tr key={t}>
                <th scope="row">{t}</th>
                <Gaze w={w[i]!} masked={i > s.token} />
                {d.v[i]!.map((x, j) => (
                  <td key={j}>{fix(x)}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="small" aria-live="polite">
        {seen.map((i) => `${fix(w[i]!)}·${vec(d.v[i]!)}`).join(' + ')} = <b>{vec(h.causal.out[s.token]!)}</b>, the output of “{d.tokens[s.token]}”, under the causal mask.
      </p>
      <p className="small">{circle.text.mix}</p>
    </>
  );
}
