import { useMemo, useState } from 'react';

import type { AssistantId } from '../../content/assistants';
import type { StudyKit } from '../../content/studyKits';
import { CORNERS, GATES, score, step, TARGETS, type Gate, type Weights } from '../../domain/perceptron';
import { firstLanternPrompt } from '../../domain/prompts';
import { corner, Corners, CornersLegend, num, weights } from './Corners';

/** Weights in a table cell: (w₁, w₂; b). */
const cell = ({ w, b }: Weights) => `(${num(w[0])}, ${num(w[1])}; ${num(b)})`;
import { AssistantPicker, assistantOf, PromptBox, Segmented } from './shared';
import type { Update, Visit } from './visit';

type Lantern = NonNullable<StudyKit['lantern']>;

const GATE_LABEL: Record<Gate, string> = { and: 'AND', or: 'OR', xor: 'XOR' };
const ZERO: Weights = { w: [0, 0], b: 0 };
const same = (a: Weights, b: Weights) => a.w[0] === b.w[0] && a.w[1] === b.w[1] && a.b === b.b;
const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;

/**
 * The First Lantern (ADR 0027, proposal §8.1): the perceptron rule on AND,
 * OR and XOR, one corner at a time, with a prediction before each step, and
 * one epoch beside logistic regression. The runs were made offline; the room
 * only steps through them. Nothing is kept past the visit.
 */
export function FirstLantern({ lantern, s, update, journal }: { lantern: Lantern; s: Visit['lantern']; update: Update<'lantern'>; journal?: { label: string; go(): void } }) {
  const station = lantern.stations.find((x) => x.id === s.station) ?? lantern.stations[0]!;
  const [ai, setAi] = useState<AssistantId>('chatgpt');
  const prompt = useMemo(() => firstLanternPrompt(), []);
  return (
    <>
      <h2 id="ipanel-title">The First Lantern</h2>
      <ol className="loop-stations" aria-label="The First Lantern, station by station">
        {lantern.stations.map((x) => (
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
      {station.id === 'side' ? <Side lantern={lantern} /> : <Rule lantern={lantern} s={s} update={update} />}
      <p className="small">
        Further reading:{' '}
        <a href={lantern.reference.url} target="_blank" rel="noreferrer noopener">
          {lantern.reference.title} ↗
        </a>
      </p>
      <details>
        <summary>The rule by hand with an AI tutor</summary>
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

/** The rule, one corner at a time: predict, then see. */
function Rule({ lantern, s, update }: { lantern: Lantern; s: Visit['lantern']; update: Update<'lantern'> }) {
  const run = lantern.data.runs.find((r) => r.gate === s.gate)!;
  const at = Math.min(s.at, run.steps.length);
  const now = at ? run.steps[at - 1]!.after : ZERO;
  const done = at === run.steps.length;
  const coming = done ? null : run.steps[at]!;
  const ys = TARGETS[s.gate];
  const last = at ? run.steps[at - 1]! : null;
  const before = at > 1 ? run.steps[at - 2]!.after : ZERO;
  const finished = run.epochs.slice(0, Math.floor(at / 4));
  const predict = (change: boolean) =>
    update((v) => {
      const right = change === !same(now, coming!.after);
      return { ...v, at: at + 1, asked: v.asked + 1, right: v.right + (right ? 1 : 0), last: right };
    });
  return (
    <>
      <div className="form-row">
        <span className="small">Gate:</span>
        <Segmented label="Gate" value={s.gate} options={GATES.map((g) => [g, GATE_LABEL[g]] as const)} onChange={(gate) => update((v) => ({ ...v, gate, at: 0, asked: 0, right: 0, last: null }))} />
      </div>
      <Corners
        label={`${GATE_LABEL[s.gate]} after ${plural(at, 'step')}: ${weights(now)}`}
        points={CORNERS.map((p, i) => ({ p, wants: ys[i] === 1, lit: step(score(now, p)) === 1 }))}
        lines={[{ ...now, cls: '', label: 'w·x + b = 0' }]}
        next={coming?.corner ?? null}
      />
      <CornersLegend />
      <p className="small" aria-live="polite">
        Now: <b>{weights(now)}</b>
        {last && (
          <>
            {' '}
            · the corner {corner(CORNERS[last.corner]!)} scored {num(last.z)}, the lantern said {last.yhat} and the gate wants {ys[last.corner]}: y − ŷ = {num(ys[last.corner]! - last.yhat)}
            {same(before, last.after) ? ', so nothing moved.' : '.'}
            {s.last !== null && <> {s.last ? 'Your prediction was right.' : 'Your prediction was wrong.'}</>}
          </>
        )}
      </p>
      {coming && (
        <>
          <p className="small">
            Epoch {coming.epoch}, next corner {corner(CORNERS[coming.corner]!)}, which should {ys[coming.corner] ? 'light' : 'stay dark'}. {lantern.text.predict}
          </p>
          <div className="form-row">
            <button type="button" className="small-primary" onClick={() => predict(true)}>
              Yes, they change
            </button>
            <button type="button" className="small-primary" onClick={() => predict(false)}>
              No, they stay
            </button>
            <button type="button" className="ghost" onClick={() => update((v) => ({ ...v, at: run.steps.length, last: null }))}>
              Run to the end
            </button>
          </div>
        </>
      )}
      {at > 0 && (
        <div className="form-row">
          <button type="button" className="ghost" onClick={() => update((v) => ({ ...v, at: 0, asked: 0, right: 0, last: null }))}>
            Start over
          </button>
        </div>
      )}
      {finished.length > 0 && (
        <p className="small muted">
          Mistakes per epoch: {finished.map((e, i) => `${i + 1}: ${e.mistakes}`).join(' · ')}
          {s.asked > 0 && ` · your predictions: ${s.right} of ${s.asked} right`}
        </p>
      )}
      {done && run.end === 'converged' && (
        <p className="small">
          Epoch {run.epochs.length} made no mistake, ending at {weights(run.next)}. {lantern.text.converged}
        </p>
      )}
      {done && run.end === 'loop' && (
        <p className="small">
          Epoch {run.epochs.length + 1} would start at {weights(run.next)}, where epoch {run.repeats} began. <b>{lantern.text.loop}</b>
        </p>
      )}
    </>
  );
}

/** One epoch of AND, the lantern beside the regression. */
function Side({ lantern }: { lantern: Lantern }) {
  const rows = lantern.data.side;
  const ys = TARGETS.and;
  const end = rows.at(-1)!;
  return (
    <>
      <Corners
        label="AND after one epoch: the lantern’s line and the regression’s"
        points={CORNERS.map((p, i) => ({ p, wants: ys[i] === 1, lit: step(score(end.perceptron.after, p)) === 1 }))}
        lines={[
          { ...end.perceptron.after, cls: '', label: 'lantern' },
          { ...end.logistic.after, cls: 'alt', label: 'regression' },
        ]}
      />
      <CornersLegend />
      <p className="small muted">After each corner, as (w₁, w₂; b):</p>
      <div className="table-scroll">
        <table className="loop-table lantern-table">
          <thead>
            <tr>
              <th scope="col">Corner</th>
              <th scope="col">y</th>
              <th scope="col">ŷ</th>
              <th scope="col">Lantern</th>
              <th scope="col">σ(z)</th>
              <th scope="col">Regression</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.corner}>
                <th scope="row">{corner(CORNERS[r.corner]!)}</th>
                <td>{ys[r.corner]}</td>
                <td className={r.perceptron.yhat === ys[r.corner] ? 'ok' : 'bad'}>{r.perceptron.yhat}</td>
                <td>{cell(r.perceptron.after)}</td>
                <td>{num(r.logistic.p)}</td>
                <td>{cell(r.logistic.after)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="small">{lantern.text.side}</p>
    </>
  );
}
