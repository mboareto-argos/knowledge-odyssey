import { useMemo, useState } from 'react';

import type { AssistantId } from '../../content/assistants';
import type { StudyKit } from '../../content/studyKits';
import { assign, dist, finalOf, halfStep, halfSteps } from '../../domain/clusters';
import { sortingRingPrompt } from '../../domain/prompts';
import { Scatter } from './Scatter';
import { AssistantPicker, assistantOf, PromptBox, Segmented } from './shared';
import type { Update, Visit } from './visit';

type Ring = NonNullable<StudyKit['ring']>;

const BOX = { x: [0, 10], y: [0, 10] } as const;
const TICKS = { x: [0, 5, 10], y: [0, 5, 10] };
/** An inertia, to one decimal. */
const fmt = (x: number) => x.toFixed(1);

/**
 * The Sorting Ring (ADR 0021, proposal §8.1): Lloyd's two steps, one half at
 * a time, from four starts, and with an outlier. The markers' paths were run
 * offline; the room only assigns each pebble to its nearest marker and sums
 * the inertia. Nothing is kept past the visit.
 */
export function SortingRing({ ring, s, update, journal }: { ring: Ring; s: Visit['ring']; update: Update<'ring'>; journal?: { label: string; go(): void } }) {
  const d = ring.data;
  const station = ring.stations.find((x) => x.id === s.station) ?? ring.stations[0]!;
  const start = d.starts.find((x) => x.id === s.start) ?? d.starts.find((x) => x.id === 'random') ?? d.starts[0]!;
  const [ai, setAi] = useState<AssistantId>('chatgpt');
  const prompt = useMemo(() => sortingRingPrompt(), []);
  const startPicker = (
    <div className="form-row">
      <span className="small">Start:</span>
      <Segmented label="Start" value={start.id} options={d.starts.map((x) => [x.id, x.label] as const)} onChange={(id) => update((v) => ({ ...v, start: id, h: 0 }))} />
    </div>
  );

  return (
    <>
      <h2 id="ipanel-title">The Sorting Ring</h2>
      <ol className="loop-stations" aria-label="The Sorting Ring, station by station">
        {ring.stations.map((x) => (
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

      {station.id === 'step' && (
        <>
          {startPicker}
          <Step ring={ring} path={start.path} h={s.h} setH={(h) => update((v) => ({ ...v, h }))} />
        </>
      )}
      {station.id === 'starts' && (
        <>
          {startPicker}
          <Starts ring={ring} shown={start.id} />
        </>
      )}
      {station.id === 'outlier' && <Outlier ring={ring} on={s.outlier} toggle={() => update((v) => ({ ...v, outlier: !v.outlier }))} />}

      <p className="small">
        Further reading:{' '}
        <a href={ring.reference.url} target="_blank" rel="noreferrer noopener">
          {ring.reference.title} ↗
        </a>
      </p>
      <details>
        <summary>K-means by hand with an AI tutor</summary>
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

/** One half-step at a time: assign, move, assign… until nothing changes colour. */
function Step({ ring, path, h, setH }: { ring: Ring; path: number[][][]; h: number; setH(h: number): void }) {
  const pts = ring.data.points;
  const last = halfSteps(path) - 1;
  const at = Math.min(h, last);
  const now = halfStep(pts, path, at);
  // The pebbles whose colour this assignment changed.
  const ringed = useMemo(() => {
    if (at % 2 !== 1 || at < 3) return new Set<number>();
    const before = assign(pts, path[(at - 3) >> 1]!);
    return new Set(now.labels!.flatMap((l, i) => (l !== before[i] ? [i] : [])));
  }, [pts, path, at, now.labels]);
  const log = Array.from({ length: at }, (_, i) => halfStep(pts, path, i + 1).inertia!);
  const assigning = at % 2 === 0;
  return (
    <>
      <Scatter
        label={`Sixty pebbles and three markers, ${at === 0 ? 'before any assignment' : `after ${Math.ceil(at / 2)} assignment${at > 2 ? 's' : ''}`}`}
        points={pts}
        labels={now.labels}
        centres={now.centres}
        ringed={ringed}
        x={BOX.x}
        y={BOX.y}
        equal
        ticks={TICKS}
      />
      <div className="form-row">
        <button type="button" className="small-primary" disabled={now.converged} onClick={() => setH(at + 1)}>
          {now.converged ? 'Converged' : assigning ? 'Assign' : 'Move the markers'}
        </button>
        <button type="button" className="ghost" disabled={at === 0} onClick={() => setH(0)}>
          Start over
        </button>
      </div>
      <p className="small" aria-live="polite">
        {now.inertia === null ? (
          ring.text.predict
        ) : (
          <>
            Inertia: <b>{fmt(now.inertia)}</b>
            {now.changed !== null && ` · ${now.changed} pebble${now.changed === 1 ? '' : 's'} changed colour`}
            {!now.converged && assigning && <> · {ring.text.predict}</>}
          </>
        )}
      </p>
      {log.length > 1 && <p className="small muted">Inertia so far: {log.map(fmt).join(' → ')}</p>}
      {now.converged && (
        <p className="small">
          {ring.text.converged} {ring.text.never}
        </p>
      )}
    </>
  );
}

/** The four starts run to the end, side by side in a table, one of them on the plot. */
function Starts({ ring, shown }: { ring: Ring; shown: string }) {
  const pts = ring.data.points;
  const rows = useMemo(() => ring.data.starts.map((x) => ({ ...x, ...finalOf(pts, x.path), moves: x.path.length - 1 })), [ring, pts]);
  const best = Math.min(...rows.map((r) => r.inertia));
  const row = rows.find((r) => r.id === shown)!;
  return (
    <>
      <Scatter label={`Where the start “${row.label}” stops`} points={pts} labels={row.labels} centres={row.path.at(-1)!} x={BOX.x} y={BOX.y} equal ticks={TICKS} />
      <table className="loop-table">
        <thead>
          <tr>
            <th scope="col">Start</th>
            <th scope="col">Moves</th>
            <th scope="col">Final inertia</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id} className={r.id === shown ? 'on' : ''}>
              <th scope="row">{r.label}</th>
              <td>{r.moves}</td>
              <td className={r.inertia - best < 1e-6 ? 'ok' : 'bad'}>
                {fmt(r.inertia)}
                {r.inertia - best < 1e-6 ? ' · lowest' : ''}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="small">{ring.text.starts}</p>
    </>
  );
}

/** The first start again, with the far pebble on the ring or off it. */
function Outlier({ ring, on, toggle }: { ring: Ring; on: boolean; toggle(): void }) {
  const d = ring.data;
  const first = d.starts[0]!;
  const pts = on ? [...d.points, d.outlier] : d.points;
  const path = on ? first.pathOutlier : first.path;
  const f = finalOf(pts, path);
  const end = path.at(-1)!;
  const other = (on ? first.path : first.pathOutlier).at(-1)!;
  const moved = Math.max(...end.map((c, k) => dist(c, other[k]!)));
  const sizes = end.map((_, k) => f.labels.filter((l) => l === k).length);
  return (
    <>
      <Scatter
        label={`The start “${first.label}” where it stops, ${on ? 'with' : 'without'} the outlier`}
        points={pts}
        labels={f.labels}
        centres={end}
        ghosts={on ? first.path.at(-1)! : []}
        special={on ? pts.length - 1 : null}
        x={BOX.x}
        y={BOX.y}
        equal
        ticks={TICKS}
      />
      <div className="form-row">
        <span className="small">The far pebble:</span>
        <button type="button" className="ghost" aria-pressed={on} onClick={toggle}>
          {on ? 'Take it away' : 'Put it on the ring'}
        </button>
      </div>
      <p className="small">
        Inertia: <b>{fmt(f.inertia)}</b> · groups of {sizes.join(', ')}
        {on && (
          <>
            {' '}
            · {sizes.includes(1) ? 'the outlier took a marker for itself' : `its marker moved ${moved.toFixed(2)} towards it, from the hollow diamond`}
          </>
        )}
      </p>
      {on && <p className="small">{ring.text.outlier}</p>}
    </>
  );
}
