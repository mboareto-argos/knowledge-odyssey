import { useMemo, useState } from 'react';

import type { AssistantId } from '../../content/assistants';
import type { StudyKit } from '../../content/studyKits';
import { assign, crossTab, inertia, silhouette, standardise } from '../../domain/clusters';
import { lensStonePrompt, readingPrompt } from '../../domain/prompts';
import { Scatter } from './Scatter';
import { AssistantPicker, assistantOf, PromptBox, Segmented } from './shared';
import type { Update, Visit } from './visit';

type Lens = NonNullable<StudyKit['lens']>;

const DEFAULT_K = 2;

/**
 * The Lens Stone (ADR 0021, proposal §8.2): what scaling does to a distance,
 * the inertia and the silhouette by K, and two rings k-means cannot see. The
 * centres were found offline; the room only assigns and measures. Nothing is
 * kept past the visit.
 */
export function LensStone({ lens, s, update, journal }: { lens: Lens; s: Visit['lens']; update: Update<'lens'>; journal?: { label: string; go(): void } }) {
  const station = lens.stations.find((x) => x.id === s.station) ?? lens.stations[0]!;
  const [ai, setAi] = useState<AssistantId>('chatgpt');
  const shapes = station.id === 'shapes';
  const prompt = useMemo(() => (shapes ? readingPrompt() : lensStonePrompt()), [shapes]);

  return (
    <>
      <h2 id="ipanel-title">The Lens Stone</h2>
      <ol className="loop-stations" aria-label="The Lens Stone, station by station">
        {lens.stations.map((x) => (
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

      {station.id === 'scale' && <Scale lens={lens} standard={s.standard} set={(standard) => update((v) => ({ ...v, standard }))} />}
      {station.id === 'k' && <ChooseK lens={lens} k={s.k ?? DEFAULT_K} set={(k) => update((v) => ({ ...v, k }))} />}
      {shapes && <Shapes lens={lens} revealed={s.revealed} toggle={() => update((v) => ({ ...v, revealed: !v.revealed }))} />}

      <p className="small">
        Further reading:{' '}
        <a href={lens.reference.url} target="_blank" rel="noreferrer noopener">
          {lens.reference.title} ↗
        </a>
      </p>
      <details>
        <summary>{shapes ? 'Defend your groups to a sceptic, with an AI tutor' : 'Scaling and choosing K with an AI tutor'}</summary>
        <p className="muted small">
          {shapes ? 'Suggested: Claude, for an argument that follows your own numbers.' : 'Suggested: ChatGPT, for questions one at a time.'} The prompt works in any of the three.
        </p>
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

/** The same fifty stones in two groups, in raw units or standardised. */
function Scale({ lens, standard, set }: { lens: Lens; standard: boolean; set(v: boolean): void }) {
  const d = lens.scale;
  const z = useMemo(() => standardise(d.points, d.scaling), [d]);
  const pts = standard ? z : d.points;
  const centres = standard ? d.standard : d.raw;
  const labels = assign(pts, centres);
  const [mh, mw] = d.scaling.mean;
  const [sh, sw] = d.scaling.sd;
  return (
    <>
      <div className="form-row">
        <span className="small">Units:</span>
        <Segmented label="Units" value={standard ? 'z' : 'raw'} options={[['raw', 'Raw (cm and 0–1)'], ['z', 'Standardised']] as const} onChange={(x) => set(x === 'z')} />
      </div>
      {standard ? (
        <Scatter label="Fifty stones in two groups, standardised" points={pts} labels={labels} centres={centres} x={[-2.5, 2.5]} y={[-2.5, 2.5]} equal axes={{ x: 'height (z)', y: 'weathering (z)' }} ticks={{ x: [-2, 0, 2], y: [-2, 0, 2] }} />
      ) : (
        <Scatter label="Fifty stones in two groups, in raw units" points={pts} labels={labels} centres={centres} x={[40, 260]} y={[0, 1]} axes={{ x: 'height (cm)', y: 'weathering' }} ticks={{ x: [50, 150, 250], y: [0, 0.5, 1] }} />
      )}
      <p className="small muted">
        Height: μ = {mh!.toFixed(0)} cm, σ = {sh!.toFixed(0)} cm · weathering: μ = {mw!.toFixed(2)}, σ = {sw!.toFixed(2)} — the stones’ own mean and spread, dividing by n.
      </p>
      <p className="small">{standard ? lens.text.standard : lens.text.raw}</p>
    </>
  );
}

const CW = 300;
const CH = 120;
const CP = { l: 30, r: 30, t: 8, b: 18 };

/** The ring's pebbles with K from 1 to 8: the groups on the plot, the inertia and the silhouette by K. */
function ChooseK({ lens, k, set }: { lens: Lens; k: number; set(k: number): void }) {
  const d = lens.chooseK;
  const rows = useMemo(
    () =>
      d.centres.map((c) => {
        const l = assign(d.points, c);
        return { labels: l, inertia: inertia(d.points, c, l), sil: silhouette(d.points, l) };
      }),
    [d],
  );
  const n = rows.length;
  const row = rows[k - 1]!;
  const X = (kk: number) => CP.l + ((kk - 1) / (n - 1)) * (CW - CP.l - CP.r);
  const maxI = rows[0]!.inertia;
  const YI = (v: number) => CP.t + (1 - v / maxI) * (CH - CP.t - CP.b);
  const YS = (v: number) => CP.t + (1 - v) * (CH - CP.t - CP.b);
  const iLine = rows.map((r, i) => `${X(i + 1).toFixed(1)},${YI(r.inertia).toFixed(1)}`).join(' ');
  const sLine = rows.flatMap((r, i) => (r.sil === null ? [] : [`${X(i + 1).toFixed(1)},${YS(r.sil).toFixed(1)}`])).join(' ');
  return (
    <>
      <Scatter label={`Sixty pebbles in ${k} group${k > 1 ? 's' : ''}`} points={d.points} labels={row.labels} centres={d.centres[k - 1]!} x={[0, 10]} y={[0, 10]} equal ticks={{ x: [0, 5, 10], y: [0, 5, 10] }} />
      <div className="loop-readout">
        <label className="small" htmlFor="lens-k">
          K: <b>{k}</b>
        </label>
        <input id="lens-k" type="range" min={1} max={n} step={1} value={k} onChange={(e) => set(Number(e.target.value))} />
        <p className="small">
          Inertia: <b>{row.inertia.toFixed(1)}</b> · mean silhouette: <b>{row.sil === null ? '— (one group)' : row.sil.toFixed(3)}</b>
        </p>
      </div>
      <svg className="loop-plot" viewBox={`0 0 ${CW} ${CH}`} role="img" aria-label="The inertia and the mean silhouette for K from 1 to 8">
        <line className="axis" x1={CP.l} y1={CH - CP.b} x2={CW - CP.r} y2={CH - CP.b} />
        <line className="axis" x1={CP.l} y1={CP.t} x2={CP.l} y2={CH - CP.b} />
        <line className="axis" x1={CW - CP.r} y1={CP.t} x2={CW - CP.r} y2={CH - CP.b} />
        <text className="tick" x={CP.l - 4} y={CP.t + 6} textAnchor="end">
          {maxI.toFixed(0)}
        </text>
        <text className="tick" x={CP.l - 4} y={CH - CP.b} textAnchor="end">
          0
        </text>
        <text className="tick" x={CW - CP.r + 4} y={CP.t + 6}>
          1
        </text>
        <text className="tick" x={CW - CP.r + 4} y={CH - CP.b}>
          0
        </text>
        {rows.map((_, i) => (
          <text key={i} className="tick" x={X(i + 1)} y={CH - 5} textAnchor="middle">
            {i + 1}
          </text>
        ))}
        <line className="degree-mark" x1={X(k)} y1={CP.t} x2={X(k)} y2={CH - CP.b} />
        <polyline className="train-line" fill="none" points={iLine} />
        <polyline className="val-line" fill="none" points={sLine} />
      </svg>
      <p className="small muted">
        <span className="key train-key">■</span> inertia (left scale) · <span className="key val-key">■</span> mean silhouette (right scale, from K = 2)
      </p>
      <p className="small">{lens.text.k}</p>
    </>
  );
}

/** Two rings, cut in two by k-means; the hidden labels drawn as shapes on request. */
function Shapes({ lens, revealed, toggle }: { lens: Lens; revealed: boolean; toggle(): void }) {
  const d = lens.rings;
  const labels = useMemo(() => assign(d.points, d.centres), [d]);
  const t = useMemo(() => crossTab(d.labels, labels, d.centres.length), [d, labels]);
  return (
    <>
      <Scatter
        label={`Two rings in two k-means groups${revealed ? ', with the true rings as circles and squares' : ''}`}
        points={d.points}
        labels={labels}
        centres={d.centres}
        shapes={revealed ? d.labels : null}
        x={[0, 10]}
        y={[0, 10]}
        equal
        ticks={{ x: [0, 5, 10], y: [0, 5, 10] }}
      />
      <div className="form-row">
        <span className="small">What nobody told k-means:</span>
        <button type="button" className="ghost" aria-pressed={revealed} onClick={toggle}>
          {revealed ? 'Hide the labels' : 'Reveal the hidden labels'}
        </button>
      </div>
      <p className="small">{lens.text.shapes}</p>
      {revealed && (
        <>
          <table className="loop-table">
            <thead>
              <tr>
                <th scope="col" />
                {d.centres.map((_, k) => (
                  <th key={k} scope="col">
                    Group {k + 1}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {t.map((r, g) => (
                <tr key={g}>
                  <th scope="row">{g === 0 ? 'Inner ring (●)' : 'Outer ring (■)'}</th>
                  {r.map((n, k) => (
                    <td key={k}>{n}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          <p className="small">{lens.text.reveal}</p>
        </>
      )}
    </>
  );
}
