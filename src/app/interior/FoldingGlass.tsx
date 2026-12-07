import { useMemo, useState } from 'react';

import type { AssistantId } from '../../content/assistants';
import type { StudyKit } from '../../content/studyKits';
import { ACTIVATION_NAME, bendPoint, collapse, forward, tentPieces, tentPower, type Bend, type Layer, type Vec } from '../../domain/activations';
import { foldingGlassPrompt } from '../../domain/prompts';
import { AssistantPicker, assistantOf, PromptBox, Segmented } from './shared';
import type { Update, Visit } from './visit';

type Glass = NonNullable<StudyKit['glass']>;

/** A number as the shrine shows it: whole numbers plain, others to two decimals, with a true minus. */
export const num = (x: number) => (Number.isInteger(x) ? String(x) : x.toFixed(2)).replace('-', '−');
const vec = (v: Vec) => `(${v.map(num).join(', ')})`;
const mat = (m: readonly Vec[]) => `[${m.map((r) => `[${r.map(num).join(', ')}]`).join(', ')}]`;

const BENDS: readonly Bend[] = ['identity', 'relu', 'sigmoid', 'tanh', 'gelu'];

/**
 * The Folding Glass (ADR 0028, proposal §8.1): one input through the
 * shrine's network, a grid through its first layer under each activation,
 * D2L's tent stacked, and the network without its bend. The room evaluates
 * a fixed network; nothing is trained here, and nothing is kept past the visit.
 */
export function FoldingGlass({ glass, s, update, journal }: { glass: Glass; s: Visit['glass']; update: Update<'glass'>; journal?: { label: string; go(): void } }) {
  const station = glass.stations.find((x) => x.id === s.station) ?? glass.stations[0]!;
  const [ai, setAi] = useState<AssistantId>('chatgpt');
  const prompt = useMemo(() => foldingGlassPrompt(), []);
  const net = glass.net as readonly Layer[];
  return (
    <>
      <h2 id="ipanel-title">The Folding Glass</h2>
      <ol className="loop-stations" aria-label="The Folding Glass, station by station">
        {glass.stations.map((x) => (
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
      {station.id === 'trace' && <Trace glass={glass} net={net} guess={s.guess} setGuess={(g) => update((v) => ({ ...v, guess: g }))} />}
      {station.id === 'bend' && <BendGrid glass={glass} layer={net[0]!} bend={s.bend} setBend={(b) => update((v) => ({ ...v, bend: b }))} />}
      {station.id === 'stack' && <Stack glass={glass} m={s.m} setM={(m) => update((v) => ({ ...v, m }))} />}
      {station.id === 'flat' && <Flat glass={glass} net={net} />}
      <p className="small">
        Further reading:{' '}
        <a href={glass.reference.url} target="_blank" rel="noreferrer noopener">
          {glass.reference.title} ↗
        </a>
      </p>
      <details>
        <summary>Small networks by hand with an AI tutor</summary>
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

/** The units that stay dark (z ≤ 0) in the first layer, as the guess names them. */
function darkOf(z: readonly number[]): 'h1' | 'h2' | 'none' {
  const dark = z.map((v, i) => (v <= 0 ? i : -1)).filter((i) => i >= 0);
  return dark.length === 1 ? (dark[0] === 0 ? 'h1' : 'h2') : 'none';
}

function Trace({ glass, net, guess, setGuess }: { glass: Glass; net: readonly Layer[]; guess: Visit['glass']['guess']; setGuess(g: Visit['glass']['guess']): void }) {
  const stages = forward(net, glass.x, 'relu');
  const [l1, l2] = [stages[0]!, stages.at(-1)!];
  const answer = darkOf(l1.z);
  const shape = (rows: number, cols: number) => `${rows} × ${cols}`;
  return (
    <>
      <p className="small">
        x = {vec(glass.x)} · W₁ = {mat(net[0]!.W)} · b₁ = {vec(net[0]!.b)} · W₂ = {mat(net[1]!.W)} · b₂ = {vec(net[1]!.b)}
      </p>
      <div className="form-row stacked">
        <span className="small">Which hidden unit stays dark?</span>
        <Segmented
          label="Which hidden unit stays dark?"
          value={guess ?? ''}
          options={[
            ['h1', 'h₁'],
            ['h2', 'h₂'],
            ['none', 'Neither'],
          ]}
          onChange={(g) => g && setGuess(g)}
        />
      </div>
      {guess ? (
        <>
          <p className="small" aria-live="polite">
            <b className={guess === answer ? 'ok' : 'error'}>{guess === answer ? 'Right.' : 'Not this time.'}</b> {answer === 'h1' ? 'h₁ stays dark.' : answer === 'h2' ? 'h₂ stays dark.' : 'Neither stays dark.'}
          </p>
          <div className="table-scroll">
            <table className="loop-table">
              <thead>
                <tr>
                  <th scope="col">Row</th>
                  <th scope="col">Computes</th>
                  <th scope="col">Shape</th>
                  <th scope="col">Value</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <th scope="row">1</th>
                  <td>z₁ = W₁x + b₁</td>
                  <td>{shape(net[0]!.W.length, 1)}</td>
                  <td>{vec(l1.z)}</td>
                </tr>
                <tr>
                  <th scope="row">1</th>
                  <td>h = ReLU(z₁)</td>
                  <td>{shape(l1.h.length, 1)}</td>
                  <td>{vec(l1.h)}</td>
                </tr>
                <tr>
                  <th scope="row">2</th>
                  <td>out = W₂h + b₂</td>
                  <td>{shape(l2.h.length, 1)}</td>
                  <td>{vec(l2.h)}</td>
                </tr>
              </tbody>
            </table>
          </div>
          <p className="small">{glass.text.trace}</p>
        </>
      ) : (
        <p className="muted small">Guess first: the numbers appear after.</p>
      )}
    </>
  );
}

/** The grid lines of [−2, 2]², each sampled finely so a bend shows. */
function gridLines(): { horizontal: boolean; pts: [number, number][] }[] {
  const ticks = [-2, -1.5, -1, -0.5, 0, 0.5, 1, 1.5, 2];
  const along = Array.from({ length: 81 }, (_, i) => -2 + i * 0.05);
  return ticks.flatMap((t) => [
    { horizontal: true, pts: along.map((u) => [u, t] as [number, number]) },
    { horizontal: false, pts: along.map((u) => [t, u] as [number, number]) },
  ]);
}

const PW = 300;
const PH = 240;

/** Fit points into the plot with equal scales on both axes and a margin. */
function fit(all: readonly (readonly number[])[]) {
  let [x0, x1, y0, y1] = [Infinity, -Infinity, Infinity, -Infinity];
  for (const [x, y] of all) [x0, x1, y0, y1] = [Math.min(x0, x!), Math.max(x1, x!), Math.min(y0, y!), Math.max(y1, y!)];
  const span = Math.max(x1 - x0, y1 - y0, 1e-6);
  const s = Math.min((PW - 24) / span, (PH - 24) / span);
  const ox = (PW - s * (x1 - x0)) / 2;
  const oy = (PH - s * (y1 - y0)) / 2;
  return { X: (x: number) => ox + (x - x0) * s, Y: (y: number) => PH - oy - (y - y0) * s, box: [x0, x1, y0, y1] as const };
}

function BendGrid({ glass, layer, bend, setBend }: { glass: Glass; layer: Layer; bend: Bend; setBend(b: Bend): void }) {
  const lines = useMemo(() => gridLines().map((l) => ({ ...l, pts: l.pts.map((p) => bendPoint(layer, p, bend)) })), [layer, bend]);
  const { X, Y, box } = fit(lines.flatMap((l) => l.pts));
  const corner = bendPoint(layer, glass.x, bend);
  return (
    <>
      <div className="form-row stacked bend-picker">
        <span className="small">Activation:</span>
        <Segmented label="Activation" value={bend} options={BENDS.map((b) => [b, ACTIVATION_NAME[b]] as const)} onChange={setBend} />
      </div>
      <svg className="loop-plot glass-plot" viewBox={`0 0 ${PW} ${PH}`} role="img" aria-label={`The grid of the square from −2 to 2 after z = W₁x + b₁ and ${ACTIVATION_NAME[bend]}`}>
        {box[0] <= 0 && box[1] >= 0 && <line className="axis" x1={X(0)} y1={0} x2={X(0)} y2={PH} />}
        {box[2] <= 0 && box[3] >= 0 && <line className="axis" x1={0} y1={Y(0)} x2={PW} y2={Y(0)} />}
        {lines.map((l, i) => (
          <polyline key={i} className={l.horizontal ? 'grid-h' : 'grid-v'} points={l.pts.map(([x, y]) => `${X(x!).toFixed(1)},${Y(y!).toFixed(1)}`).join(' ')} />
        ))}
        <circle className="glass-x" cx={X(corner[0]!)} cy={Y(corner[1]!)} r={4} />
        <text className="tick" x={4} y={12}>
          {`h₁ from ${num(+box[0].toFixed(2))} to ${num(+box[1].toFixed(2))}, h₂ from ${num(+box[2].toFixed(2))} to ${num(+box[3].toFixed(2))}`}
        </text>
      </svg>
      <p className="muted small">Gold: lines that were horizontal · cyan: lines that were vertical · the dot: x = {vec(glass.x)}, landing at {vec(corner.map((v) => +v.toFixed(2)))}.</p>
      <p className="small">{glass.text.bend}</p>
    </>
  );
}

function Stack({ glass, m, setM }: { glass: Glass; m: number; setM(m: number): void }) {
  const pts = useMemo(() => Array.from({ length: 513 }, (_, i) => [i / 512, tentPower(i / 512, m)] as const), [m]);
  const pieces = tentPieces(m);
  const X = (x: number) => 24 + x * (PW - 36);
  const Y = (y: number) => PH - 20 - y * (PH - 36);
  return (
    <>
      <div className="form-row">
        <span className="small">Layers:</span>
        <Segmented label="Layers of the tent" value={String(m)} options={[1, 2, 3, 4].map((k) => [String(k), String(k)] as const)} onChange={(k) => setM(Number(k))} />
      </div>
      <svg className="loop-plot glass-plot" viewBox={`0 0 ${PW} ${PH}`} role="img" aria-label={`The tent composed ${m} times on [0, 1]: ${pieces} linear pieces`}>
        <line className="axis" x1={X(0)} y1={Y(0)} x2={X(1)} y2={Y(0)} />
        <line className="axis" x1={X(0)} y1={Y(0)} x2={X(0)} y2={Y(1)} />
        {[0, 0.5, 1].map((v) => (
          <text key={v} className="tick" x={X(v)} y={Y(0) + 12} textAnchor="middle">
            {v === 0.5 ? '½' : v}
          </text>
        ))}
        <text className="tick" x={X(0) - 4} y={Y(1) + 3} textAnchor="end">
          1
        </text>
        <polyline className="curve" points={pts.map(([x, y]) => `${X(x).toFixed(1)},${Y(y).toFixed(1)}`).join(' ')} />
      </svg>
      <p className="small" aria-live="polite">
        <b>
          {m} {m === 1 ? 'layer' : 'layers'}, {2 * m} ReLU units: {pieces} linear pieces.
        </b>{' '}
        {glass.text.stack}
      </p>
    </>
  );
}

function Flat({ glass, net }: { glass: Glass; net: readonly Layer[] }) {
  const c = collapse(net);
  const bent = forward(net, glass.x, 'relu').at(-1)!.h;
  const flat = forward(net, glass.x, 'identity').at(-1)!.h;
  return (
    <>
      <div className="table-scroll">
        <table className="loop-table">
          <thead>
            <tr>
              <th scope="col">Network</th>
              <th scope="col">out for x = {vec(glass.x)}</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <th scope="row">With the ReLUs</th>
              <td>{vec(bent)}</td>
            </tr>
            <tr>
              <th scope="row">Without them</th>
              <td>{vec(flat)}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p className="small">
        Without the bend: W₂W₁ = {mat(c.W)} and W₂b₁ + b₂ = {vec(c.b)}, so out = {mat(c.W)}·x + {vec(c.b)} — one layer with those weights gives {vec(flat)} too.
      </p>
      <p className="small">
        <b>{glass.text.flat}</b>
      </p>
    </>
  );
}
