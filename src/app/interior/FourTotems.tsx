import { useMemo, useState } from 'react';

import type { AssistantId } from '../../content/assistants';
import type { StudyKit } from '../../content/studyKits';
import { fourTotemsPrompt } from '../../domain/prompts';
import { AskingToken, Gaze, vec } from './gaze';
import { AssistantPicker, assistantOf, PromptBox, Segmented } from './shared';
import type { Update, Visit } from './visit';

type Totems = NonNullable<StudyKit['totems']>;
type Props = { totems: Totems; s: Visit['totems']; update: Update<'totems'> };

const count = (n: number) => n.toLocaleString('en-US');

/**
 * The Four Totems (ADR 0034, proposal §8.2): two heads over the same tokens,
 * the same words in two orders with and without positions, and the shapes and
 * parameters of two small GPTs. Every number is made offline by
 * scripts/trial-data.ts; nothing is kept past the visit.
 */
export function FourTotems({ totems, s, update, journal }: Props & { journal?: { label: string; go(): void } }) {
  const station = totems.stations.find((x) => x.id === s.station) ?? totems.stations[0]!;
  const [ai, setAi] = useState<AssistantId>('chatgpt');
  const prompt = useMemo(() => fourTotemsPrompt(), []);
  return (
    <>
      <h2 id="ipanel-title">The Four Totems</h2>
      <ol className="loop-stations" aria-label="The Four Totems, station by station">
        {totems.stations.map((x) => (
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
      {station.id === 'heads' && <Heads totems={totems} s={s} update={update} />}
      {station.id === 'order' && <Order totems={totems} s={s} update={update} />}
      {station.id === 'shapes' && <Shapes totems={totems} s={s} update={update} />}
      <p className="small">
        Further reading:{' '}
        <a href={totems.reference.url} target="_blank" rel="noreferrer noopener">
          {totems.reference.title} ↗
        </a>
      </p>
      <details>
        <summary>Shapes and order with an AI tutor</summary>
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

function Heads({ totems, s, update }: Props) {
  const d = totems.data;
  const word = d.tokens[s.token]!;
  const asks = (q: readonly number[]) => (q.every((x) => x === 0) ? 'nothing' : `the ${d.dims[q.indexOf(Math.max(...q))]}`);
  return (
    <>
      <AskingToken id="totems-token" tokens={d.tokens} value={s.token} onChange={(token) => update((v) => ({ ...v, token }))} />
      <div className="table-scroll">
        <table className="loop-table">
          <thead>
            <tr>
              <th scope="col">“{word}” asks for</th>
              {d.tokens.map((t) => (
                <th key={t} scope="col">
                  {t}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {d.heads.map((h) => (
              <tr key={h.id}>
                <th scope="row">
                  {h.label}: {asks(h.q[s.token]!)}
                </th>
                {h.causal.weights[s.token]!.map((w, j) => (
                  <Gaze key={j} w={w} masked={j > s.token} />
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="small" aria-live="polite">
        {d.heads.map((h) => `${h.label}: ${vec(h.causal.out[s.token]!)}`).join('. ')}. Side by side: <b>{vec(d.heads.flatMap((h) => [...h.causal.out[s.token]!]))}</b>.
      </p>
      <p className="small">{totems.text.heads}</p>
    </>
  );
}

function Order({ totems, s, update }: Props) {
  const { asks, cases } = totems.data.order;
  return (
    <>
      <div className="form-row stacked">
        <span className="small">Without positions, the outputs of “{asks}” are:</span>
        <Segmented
          label="Your guess"
          value={s.guess ?? ''}
          options={[
            ['same', 'The same'],
            ['different', 'Different'],
          ]}
          onChange={(guess) => update((v) => ({ ...v, guess: guess as 'same' | 'different' }))}
        />
      </div>
      {s.guess === null ? (
        <ul className="small">
          {cases.map((c) => (
            <li key={c.tokens.join(' ')}>{c.tokens.join(' ')}</li>
          ))}
        </ul>
      ) : (
        <>
          <p className="small" aria-live="polite">
            <b className={s.guess === 'same' ? 'ok' : 'error'}>{s.guess === 'same' ? 'Right.' : 'Not this time.'}</b> Without positions, both are {vec(cases[0]!.plain.out)}.
          </p>
          <label className="small check-row">
            <input type="checkbox" checked={s.positions} onChange={(e) => update((v) => ({ ...v, positions: e.target.checked }))} /> Add positions
          </label>
          {cases.map((c) => {
            const x = s.positions ? c.placed : c.plain;
            return (
              <div key={c.tokens.join(' ')} className="table-scroll">
                <table className="loop-table">
                  <thead>
                    <tr>
                      {c.tokens.map((t) => (
                        <th key={t} scope="col">
                          {t}
                        </th>
                      ))}
                      <th scope="col">Output of “{asks}”</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      {x.weights.map((w, i) => (
                        <Gaze key={i} w={w} />
                      ))}
                      <td>{vec(x.out)}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            );
          })}
          <p className="small">{totems.text.order}</p>
          <p className="small">{totems.text.mask}</p>
        </>
      )}
    </>
  );
}

function Shapes({ totems, s, update }: Props) {
  const d = totems.data;
  const c = d.configs[s.config] ?? d.configs[0]!;
  const { B, T, C, h, L, V } = c.config;
  const done = s.shapes >= c.shapes.length;
  return (
    <>
      <div className="form-row stacked">
        <span className="small">Configuration:</span>
        <Segmented label="Configuration" value={String(s.config)} options={d.configs.map((x, i) => [String(i), x.label] as const)} onChange={(i) => update((v) => ({ ...v, config: Number(i), shapes: 1 }))} />
      </div>
      <p className="small">
        B = {B} sequences, T = {T} characters, C = {C}, h = {h} heads of d = {C / h}, L = {L} layers, V = {V}.
      </p>
      <div className="table-scroll">
        <table className="loop-table">
          <thead>
            <tr>
              <th scope="col">Tensor</th>
              <th scope="col">Shape</th>
            </tr>
          </thead>
          <tbody>
            {c.shapes.map((x, i) => (
              <tr key={x.step} className={i === s.shapes ? 'on' : ''}>
                <th scope="row">{x.step}</th>
                <td className="shape-cell">
                  {i < s.shapes ? (
                    <>
                      <span className="muted">({x.names.join(', ')})</span> <span>({x.shape.join(', ')})</span>
                    </>
                  ) : (
                    '?'
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!done ? (
        <button type="button" className="small-primary" onClick={() => update((v) => ({ ...v, shapes: v.shapes + 1 }))}>
          Reveal the next shape
        </button>
      ) : (
        <>
          <p className="small">{totems.text.shapes}</p>
          <div className="table-scroll">
            <table className="loop-table">
              <thead>
                <tr>
                  <th scope="col">Learned parameters</th>
                  <th scope="col">Count</th>
                </tr>
              </thead>
              <tbody>
                {c.params.map((p) => (
                  <tr key={p.name}>
                    <th scope="row">{p.name}</th>
                    <td>{count(p.n)}</td>
                  </tr>
                ))}
                <tr className="on">
                  <th scope="row">Total</th>
                  <td>{count(c.total)}</td>
                </tr>
              </tbody>
            </table>
          </div>
          <button type="button" className="ghost" onClick={() => update((v) => ({ ...v, shapes: 1 }))}>
            Start again
          </button>
        </>
      )}
    </>
  );
}
