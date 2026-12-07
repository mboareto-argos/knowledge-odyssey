import { useMemo, useState } from 'react';

import type { AssistantId } from '../../content/assistants';
import type { StudyKit } from '../../content/studyKits';
import { ACTIVATION_NAME, ACTIVATIONS, act, SATURATED, slope } from '../../domain/activations';
import { fourFlamesPrompt } from '../../domain/prompts';
import { num } from './FoldingGlass';
import { AssistantPicker, assistantOf, PromptBox, Segmented } from './shared';
import type { Update, Visit } from './visit';

type Flames = NonNullable<StudyKit['flames']>;

const pct = (x: number) => `${(100 * x).toFixed(x < 0.01 ? 2 : 1)}%`;
const f3 = (x: number) => (Math.abs(x) < 0.0005 && x !== 0 ? x.toExponential(1) : x.toFixed(3)).replace('-', '−');

/**
 * The Four Flames (ADR 0028, proposal §8.2): the four activations and their
 * slopes, a sigmoid layer saturating as its weights grow, and ReLU units dying
 * as their biases are pushed down. The samples are made offline by
 * scripts/shrine-data.ts; nothing is trained here, and nothing is kept past the visit.
 */
export function FourFlames({ flames, s, update, journal }: { flames: Flames; s: Visit['flames']; update: Update<'flames'>; journal?: { label: string; go(): void } }) {
  const station = flames.stations.find((x) => x.id === s.station) ?? flames.stations[0]!;
  const [ai, setAi] = useState<AssistantId>('chatgpt');
  const prompt = useMemo(() => fourFlamesPrompt(), []);
  return (
    <>
      <h2 id="ipanel-title">The Four Flames</h2>
      <ol className="loop-stations" aria-label="The Four Flames, station by station">
        {flames.stations.map((x) => (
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
      {station.id === 'curves' && <Curves flames={flames} z={s.z} setZ={(z) => update((v) => ({ ...v, z }))} />}
      {station.id === 'saturation' && <Saturation flames={flames} at={s.scale} setAt={(i) => update((v) => ({ ...v, scale: i }))} />}
      {station.id === 'dead' && <Dead flames={flames} at={s.shift} leaky={s.leaky} setAt={(i) => update((v) => ({ ...v, shift: i }))} setLeaky={(l) => update((v) => ({ ...v, leaky: l }))} />}
      <p className="small">
        Further reading:{' '}
        <a href={flames.reference.url} target="_blank" rel="noreferrer noopener">
          {flames.reference.title} ↗
        </a>
      </p>
      <details>
        <summary>Where each flame goes flat, with an AI tutor</summary>
        <p className="muted small">Suggested: ChatGPT or Claude. The prompt works in any of the three.</p>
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

const PW = 300;
const PH = 150;
const ZMIN = -6;
const ZMAX = 6;

/** One small plot: the four curves of φ or φ′ over [−6, 6], clipped to [lo, hi] (a curve leaves the top, it does not flatten), with a mark at z. */
function Plot({ id, of, z, lo, hi, ticks, label }: { id: string; of: (a: (typeof ACTIVATIONS)[number], z: number) => number; z: number; lo: number; hi: number; ticks: readonly number[]; label: string }) {
  const L = 26;
  const X = (v: number) => L + ((v - ZMIN) / (ZMAX - ZMIN)) * (PW - L - 8);
  const Y = (v: number) => PH - 14 - ((v - lo) / (hi - lo)) * (PH - 24);
  const zs = Array.from({ length: 241 }, (_, i) => ZMIN + i * 0.05);
  return (
    <svg className="loop-plot flames-plot" viewBox={`0 0 ${PW} ${PH}`} role="img" aria-label={label}>
      <defs>
        <clipPath id={id}>
          <rect x={X(ZMIN)} y={Y(hi)} width={X(ZMAX) - X(ZMIN)} height={Y(lo) - Y(hi)} />
        </clipPath>
      </defs>
      <line className="axis" x1={X(ZMIN)} y1={Y(0)} x2={X(ZMAX)} y2={Y(0)} />
      <line className="axis" x1={X(0)} y1={Y(lo)} x2={X(0)} y2={Y(hi)} />
      {[-SATURATED, SATURATED].map((v) => (
        <line key={v} className="sat-edge" x1={X(v)} y1={Y(lo)} x2={X(v)} y2={Y(hi)} />
      ))}
      <line className="z-mark" x1={X(z)} y1={Y(lo)} x2={X(z)} y2={Y(hi)} />
      {[ZMIN, -SATURATED, 0, SATURATED, ZMAX].map((v) => (
        <text key={v} className="tick" x={X(v)} y={PH - 3} textAnchor="middle">
          {num(v)}
        </text>
      ))}
      {ticks.map((v) => (
        <text key={v} className="tick" x={L - 4} y={Y(v) + 3} textAnchor="end">
          {num(v)}
        </text>
      ))}
      <g clipPath={`url(#${id})`}>
        {ACTIVATIONS.map((a) => (
          <polyline key={a} className={`flame-${a}`} points={zs.map((v) => `${X(v).toFixed(1)},${Y(of(a, v)).toFixed(1)}`).join(' ')} />
        ))}
      </g>
      <text className="tick" x={PW - 4} y={10} textAnchor="end">
        {label.split(':')[0]}
      </text>
    </svg>
  );
}

function Curves({ flames, z, setZ }: { flames: Flames; z: number; setZ(z: number): void }) {
  return (
    <>
      <div className="flames-pair">
        <Plot id="flames-phi" of={act} z={z} lo={-1} hi={3} ticks={[-1, 0, 1, 2, 3]} label="φ(z): the four activations" />
        <Plot id="flames-slope" of={slope} z={z} lo={-0.2} hi={1.2} ticks={[0, 0.25, 0.5, 1]} label="φ′(z): their slopes" />
      </div>
      <p className="muted small flames-legend">
        {ACTIVATIONS.map((a) => (
          <span key={a} className={`swatch flame-${a}`}>
            {ACTIVATION_NAME[a]}
          </span>
        ))}{' '}
        · dotted lines: |z| = 3
      </p>
      <div className="loop-readout">
        <label htmlFor="flames-z">
          <b>z = {num(z)}</b>
        </label>
        <input id="flames-z" type="range" min={ZMIN} max={ZMAX} step={0.25} value={z} onChange={(e) => setZ(Number(e.target.value))} />
      </div>
      <div className="table-scroll">
        <table className="loop-table">
          <thead>
            <tr>
              <th scope="col">Activation</th>
              <th scope="col">φ(z)</th>
              <th scope="col">φ′(z)</th>
            </tr>
          </thead>
          <tbody>
            {ACTIVATIONS.map((a) => (
              <tr key={a}>
                <th scope="row">{ACTIVATION_NAME[a]}</th>
                <td>{f3(act(a, z))}</td>
                <td className={slope(a, z) < 0.05 ? 'bad' : ''}>{f3(slope(a, z))}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="small">{flames.text.curves}</p>
    </>
  );
}

function Saturation({ flames, at, setAt }: { flames: Flames; at: number; setAt(i: number): void }) {
  const d = flames.data.saturation;
  const sc = d.scales[Math.min(at, d.scales.length - 1)]!;
  const top = Math.max(...sc.hist, 1);
  const bw = (PW - 24) / sc.hist.length;
  return (
    <>
      <div className="form-row stacked">
        <span className="small">Weights’ spread s (1/√d = {+(1 / Math.sqrt(d.d)).toFixed(3)}):</span>
        <Segmented
          label="Spread of the weights"
          value={String(Math.min(at, d.scales.length - 1))}
          options={d.scales.map((x, i) => [String(i), String(x.s)] as const)}
          onChange={(i) => setAt(Number(i))}
        />
      </div>
      <svg className="loop-plot flames-plot" viewBox={`0 0 ${PW} ${PH}`} role="img" aria-label={`Pre-activations of the layer with s = ${sc.s}: ${pct(sc.frac)} beyond |z| > 3`}>
        {sc.hist.map((c, i) => {
          const lo = d.edges[i]!;
          const flat = lo >= SATURATED || lo + 1 <= -SATURATED;
          const h = (c / top) * (PH - 30);
          return <rect key={i} className={flat ? 'hist flat' : 'hist'} x={12 + i * bw + 1} y={PH - 16 - h} width={bw - 2} height={h} />;
        })}
        {d.edges.filter((e) => e % 3 === 0).map((e) => (
          <text key={e} className="tick" x={12 + (e - d.edges[0]!) * bw} y={PH - 4} textAnchor="middle">
            {num(e)}
          </text>
        ))}
      </svg>
      <p className="small" aria-live="polite">
        <b>
          s = {sc.s}: z spreads about {sc.std.toFixed(1)}, and {pct(sc.frac)} of the pre-activations are past |z| &gt; 3
        </b>{' '}
        (a Normal with that spread gives {pct(sc.expected)}). Rose bars: past |z| = 3, where the sigmoid is flat; the two end bars hold everything beyond ±12.
      </p>
      <p className="small">{flames.text.saturation}</p>
    </>
  );
}

function Dead({ flames, at, leaky, setAt, setLeaky }: { flames: Flames; at: number; leaky: boolean; setAt(i: number): void; setLeaky(l: boolean): void }) {
  const d = flames.data.dead;
  const sh = d.shifts[Math.min(at, d.shifts.length - 1)]!;
  const dead = sh.lit.filter((v) => v === 0).length;
  return (
    <>
      <div className="loop-readout">
        <label htmlFor="flames-shift">
          <b>Every bias pushed down by {num(-sh.shift)}</b>
        </label>
        <input id="flames-shift" type="range" min={0} max={d.shifts.length - 1} step={1} value={at} onChange={(e) => setAt(Number(e.target.value))} />
      </div>
      <ul className="lanterns" aria-label={`Eight ReLU units: ${dead} ${leaky ? 'dark for every input' : 'dead'}`}>
        {sh.lit.map((v, u) => (
          <li key={u} className={v === 0 ? (leaky ? 'dim' : 'dead') : 'lit'}>
            <span className="lamp" aria-hidden="true" />
            <span className="small">
              Unit {u + 1}: {v === 0 ? (leaky ? 'dark, still learning' : 'dead') : `lights on ${v} of ${d.n}`}
            </span>
          </li>
        ))}
      </ul>
      <p className="small" aria-live="polite">
        <b>
          {dead} of {sh.lit.length} units {leaky ? 'dark for every input, but not dead.' : 'dead.'}
        </b>{' '}
        {flames.text.dead}
      </p>
      <label className="form-row small">
        <input type="checkbox" checked={leaky} onChange={(e) => setLeaky(e.target.checked)} /> Leaky ReLU
      </label>
      {leaky && <p className="small">{flames.text.leaky}</p>}
    </>
  );
}
