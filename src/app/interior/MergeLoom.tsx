import { useMemo, useState } from 'react';

import type { AssistantId } from '../../content/assistants';
import type { StudyKit } from '../../content/studyKits';
import type { Merge, Pair } from '../../domain/tokens';
import { mergeLoomPrompt } from '../../domain/prompts';
import { AssistantPicker, assistantOf, PromptBox, Segmented } from './shared';
import type { Update, Visit } from './visit';

type Loom = NonNullable<StudyKit['loom']>;
type S = Visit['loom'];

/** A token as the loom shows it, with its spaces made visible. */
export const shown = (t: string) => t.replace(/ /g, '␣');
const join = ([a, b]: Pair) => `${shown(a)} + ${shown(b)}`;
const pair = (m: Merge) => join(m.pair);
/** The pairs that tied, three at most. */
const tied = (ties: readonly Pair[]) => (ties.length > 3 ? `${ties.slice(0, 3).map(join).join('; ')} and ${ties.length - 3} more` : ties.map(join).join('; '));

function Tokens({ tokens }: { tokens: readonly string[] }) {
  return (
    <span className="tokens">
      {tokens.map((t, i) => (
        <span key={i} className="token">
          {shown(t)}
        </span>
      ))}
    </span>
  );
}

/**
 * The Merge Loom (ADR 0033, proposal §8.1): text as bytes, byte-pair merges on
 * a small corpus one pull at a time, new words encoded with them, and a
 * sentence trained with and without a split. Every merge is made offline by
 * scripts/hut-data.ts; nothing is trained here, and nothing is kept past the visit.
 */
export function MergeLoom({ loom, s, update, journal }: { loom: Loom; s: S; update: Update<'loom'>; journal?: { label: string; go(): void } }) {
  const station = loom.stations.find((x) => x.id === s.station) ?? loom.stations[0]!;
  const [ai, setAi] = useState<AssistantId>('chatgpt');
  const prompt = useMemo(() => mergeLoomPrompt(), []);
  return (
    <>
      <h2 id="ipanel-title">The Merge Loom</h2>
      <ol className="loop-stations" aria-label="The Merge Loom, station by station">
        {loom.stations.map((x) => (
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
      {station.id === 'bytes' && <Bytes loom={loom} s={s} update={update} />}
      {station.id === 'merges' && <Merges loom={loom} s={s} update={update} />}
      {station.id === 'encode' && <Encode loom={loom} s={s} update={update} />}
      {station.id === 'split' && <Split loom={loom} s={s} update={update} />}
      <p className="small">
        Further reading:{' '}
        <a href={loom.reference.url} target="_blank" rel="noreferrer noopener">
          {loom.reference.title} ↗
        </a>
      </p>
      <details>
        <summary>Byte-pair encoding by hand with an AI tutor</summary>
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

function Bytes({ loom, s, update }: { loom: Loom; s: S; update: Update<'loom'> }) {
  const rows = loom.data.bytes;
  const next = rows[s.revealed];
  const [typed, setTyped] = useState('');
  const [last, setLast] = useState<boolean | null>(null);
  const reveal = () => {
    if (!next) return;
    setLast(typed.trim() !== '' && Number(typed) === next.bytes.length);
    setTyped('');
    update((v) => ({ ...v, revealed: v.revealed + 1 }));
  };
  return (
    <>
      <div className="table-scroll">
        <table className="loop-table">
          <thead>
            <tr>
              <th scope="col">Text</th>
              <th scope="col">Characters</th>
              <th scope="col">Bytes</th>
              <th scope="col">UTF-8</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={r.text} className={i === s.revealed ? 'on' : ''}>
                <th scope="row">"{r.text}"</th>
                <td>{[...r.text].length}</td>
                <td>{i < s.revealed ? r.bytes.length : '?'}</td>
                <td className="bytes-cell">{i < s.revealed ? r.bytes.join(' ') : ''}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {last !== null && (
        <p className="small" aria-live="polite">
          <b className={last ? 'ok' : 'error'}>{last ? 'Right.' : 'Not this time.'}</b>
        </p>
      )}
      {next ? (
        <div className="form-row">
          <label className="small" htmlFor="loom-bytes">
            Bytes in "{next.text}":
          </label>
          <input id="loom-bytes" className="num-input" inputMode="numeric" value={typed} onChange={(e) => setTyped(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && reveal()} />
          <button type="button" className="small-primary" onClick={reveal}>
            Reveal
          </button>
        </div>
      ) : (
        <>
          <p className="small">{loom.text.bytes}</p>
          <button type="button" className="ghost" onClick={() => (update((v) => ({ ...v, revealed: 0 })), setLast(null))}>
            Start again
          </button>
        </>
      )}
    </>
  );
}

function Merges({ loom, s, update }: { loom: Loom; s: S; update: Update<'loom'> }) {
  const d = loom.data;
  const done = d.merges.slice(0, s.merged);
  const next = d.merges[s.merged];
  const words = s.merged === 0 ? d.corpus.map(([w]) => [...w]) : d.merges[s.merged - 1]!.words;
  const tokens = s.merged === 0 ? d.symbols : d.merges[s.merged - 1]!.tokens;
  const [typed, setTyped] = useState('');
  const [last, setLast] = useState<boolean | null>(null);
  const pull = () => {
    if (!next) return;
    setLast(typed.trim() === '' ? null : typed.replace(/\s|\+/g, '') === next.pair.join(''));
    setTyped('');
    update((v) => ({ ...v, merged: v.merged + 1 }));
  };
  const latest = done[done.length - 1];
  return (
    <>
      <div className="table-scroll">
        <table className="loop-table loom-words">
          <thead>
            <tr>
              <th scope="col">Word</th>
              <th scope="col">×</th>
              <th scope="col">Tokens</th>
            </tr>
          </thead>
          <tbody>
            {d.corpus.map(([w, c], i) => (
              <tr key={w}>
                <th scope="row">{w}</th>
                <td>{c}</td>
                <td>
                  <Tokens tokens={words[i]!} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="small" aria-live="polite">
        {s.merged === 0 ? `${d.symbols} symbols, before any merge.` : `${tokens} tokens after ${s.merged} merge${s.merged === 1 ? '' : 's'}.`}{' '}
        {latest && (
          <>
            {last !== null && <b className={last ? 'ok' : 'error'}>{last ? 'Right.' : 'Not this time.'} </b>}
            Merge {s.merged}: {pair(latest)}, {latest.count} times
            {latest.ties.length > 0 ? `, tied with ${tied(latest.ties)}: the pair met first wins` : ''}.
          </>
        )}
      </p>
      {next ? (
        <div className="form-row">
          <label className="small" htmlFor="loom-pair">
            Next pair:
          </label>
          <input id="loom-pair" className="num-input" placeholder="wo" value={typed} onChange={(e) => setTyped(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && pull()} />
          <button type="button" className="small-primary" onClick={pull}>
            Pull the loom
          </button>
        </div>
      ) : (
        <>
          <p className="small">{loom.text.merges}</p>
          <button type="button" className="ghost" onClick={() => (update((v) => ({ ...v, merged: 0 })), setLast(null))}>
            Start again
          </button>
        </>
      )}
      {done.length > 0 && <MergeTable merges={done} />}
    </>
  );
}

function MergeTable({ merges }: { merges: readonly Merge[] }) {
  return (
    <div className="table-scroll">
      <table className="loop-table">
        <thead>
          <tr>
            <th scope="col">#</th>
            <th scope="col">Merge</th>
            <th scope="col">Count</th>
            <th scope="col">Tied</th>
            <th scope="col">Tokens</th>
          </tr>
        </thead>
        <tbody>
          {merges.map((m, i) => (
            <tr key={i}>
              <th scope="row">{i + 1}</th>
              <td>{pair(m)}</td>
              <td>{m.count}</td>
              <td>{m.ties.length ? tied(m.ties) : '—'}</td>
              <td>{m.tokens}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Encode({ loom, s, update }: { loom: Loom; s: S; update: Update<'loom'> }) {
  const e = loom.data.encodings;
  return (
    <>
      <p className="small">The merges, in order: {loom.data.merges.map((m) => m.pair.join('')).map((p, i) => `${i + 1}. ${shown(p)}`).join(' · ')}</p>
      <ul className="loom-encodings">
        {e.map((x, i) => (
          <li key={x.word}>
            <b>{x.word}</b> → {i < s.encoded ? <Tokens tokens={x.tokens} /> : <span className="muted">?</span>}
          </li>
        ))}
      </ul>
      {s.encoded < e.length ? (
        <button type="button" className="small-primary" onClick={() => update((v) => ({ ...v, encoded: v.encoded + 1 }))}>
          Encode “{e[s.encoded]!.word}”
        </button>
      ) : (
        <>
          <p className="small">{loom.text.encode}</p>
          <button type="button" className="ghost" onClick={() => update((v) => ({ ...v, encoded: 0 }))}>
            Start again
          </button>
        </>
      )}
    </>
  );
}

function Split({ loom, s, update }: { loom: Loom; s: S; update: Update<'loom'> }) {
  const d = loom.data.sentence;
  const merges = s.split === 'raw' ? d.raw : d.pieces;
  return (
    <>
      <p className="small">
        “{d.text}”: {d.bytes} bytes.
      </p>
      <div className="form-row stacked">
        <span className="small">Train it:</span>
        <Segmented
          label="Train the sentence"
          value={s.split}
          options={[
            ['raw', 'As running text'],
            ['pieces', 'Within a split'],
          ]}
          onChange={(v) => update((x) => ({ ...x, split: v }))}
        />
      </div>
      {s.split === 'pieces' && (
        <p className="small">
          The pieces: <Tokens tokens={d.split} />
        </p>
      )}
      <MergeTable merges={merges} />
      <p className="small">{loom.text.split}</p>
    </>
  );
}
