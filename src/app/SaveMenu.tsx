import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

import { JOURNEY } from '../content/journey';
import { fold } from '../domain/journal';
import { effects } from '../audio/effects';
import { exportFileName, parseSave, serialize, type ParsedSave } from '../persistence/save';
import { useApp, type SaveStatus } from './store';

const STATUS_TEXT: Record<SaveStatus['status'], string> = {
  saved: 'Saved on this device',
  off: 'Not saving — storage blocked',
  demo: 'Not saving — demo running',
  error: 'Not saved — storage problem',
};

const WHEN = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
export const RESET_WORD = 'start over';

/** What importing a file would bring in. */
export interface ImportSummary {
  readonly name: string;
  readonly savedAt: string;
  readonly events: number;
  readonly xp: number;
  readonly level: string;
  readonly completed: number;
  readonly ignored: number;
  readonly demo: boolean;
}

export function summarizeImport(save: ParsedSave): ImportSummary {
  const l = fold(JOURNEY, save.journal);
  return {
    name: save.name,
    savedAt: save.savedAt,
    events: save.journal.events.length,
    xp: l.xp,
    level: `Level ${l.level.level} — ${l.level.title}`,
    completed: Object.values(l.progress.nodes).filter((s) => s === 'completed' || s === 'mastered').length,
    ignored: l.ignored,
    demo: l.hasDemo,
  };
}

/** Download a save as a JSON file; returns the file's name. */
export function downloadSave(data: Parameters<typeof serialize>[0], now = new Date()): string {
  const url = URL.createObjectURL(new Blob([serialize(data, now)], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = exportFileName(now);
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return a.download;
}

/** The save button in the HUD, its menu, and the notice banner. */
export function SaveMenu() {
  const save = useApp((s) => s.save);
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className={`save-btn ${save.status}`} onClick={() => setOpen(true)} aria-haspopup="dialog" title={STATUS_TEXT[save.status]}>
        <i aria-hidden="true" />
        Save
      </button>
      {/* At the top of the page, above the HUD and world strip (the HUD has its own stacking level). */}
      {open && createPortal(<SaveDialog onClose={() => setOpen(false)} />, document.body)}
    </>
  );
}

export function SaveNotice() {
  const notice = useApp((s) => s.save.notice);
  const set = useApp((s) => s.setSaveStatus);
  if (!notice) return null;
  return (
    <div className="notice" role="alert">
      <p>{notice}</p>
      <button type="button" className="ghost" onClick={() => set({ notice: null })}>
        Got it
      </button>
    </div>
  );
}

export function SaveDialog({ onClose }: { onClose(): void }) {
  const s = useApp();
  const real = s.demo ? s.real : { name: s.name, journal: s.journal };
  const [pending, setPending] = useState<{ save: ParsedSave; summary: ImportSummary } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [resetting, setResetting] = useState(false);
  const [word, setWord] = useState('');
  const [done, setDone] = useState<string | null>(null);
  const file = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const { setOverlay } = useApp.getState();
    setOverlay('save', true);
    return () => setOverlay('save', false);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [onClose]);

  const exportNow = () => {
    if (!real) return;
    setDone(`Exported ${downloadSave(real)}.`);
    effects.play('save');
  };

  const pick = async (f: File | undefined) => {
    setError(null);
    setPending(null);
    setDone(null);
    if (!f) return;
    const r = parseSave(await f.text());
    if (!r.ok) setError(`This file cannot be imported: ${r.error}.`);
    else setPending({ save: r.save, summary: summarizeImport(r.save) });
    if (file.current) file.current.value = '';
  };

  return (
    <div className="save-screen" role="dialog" aria-modal="true" aria-labelledby="save-title" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="save-card">
        <button type="button" className="close" onClick={onClose} aria-label="Close" autoFocus>
          ×
        </button>
        <span className="kicker">Save</span>
        <h2 id="save-title">Your progress</h2>
        <p className={`save-status ${s.save.status}`}>
          <i aria-hidden="true" />
          {STATUS_TEXT[s.save.status]}
          {s.save.status === 'saved' && s.save.savedAt && ` · ${WHEN.format(new Date(s.save.savedAt))}`}
        </p>
        {s.save.notice && <p className="hint-line">{s.save.notice}</p>}
        {s.demo && <p className="muted small">A demo is running. Export, import and reset act on your real progress, which the demo does not touch.</p>}

        <h3>Backup</h3>
        <p className="small">The save lives in this browser only. Export a JSON file to keep a copy or move to another device.</p>
        <div className="save-actions">
          <button type="button" className="small-primary" onClick={exportNow} disabled={!real}>
            Export JSON
          </button>
          <button type="button" className="ghost" onClick={() => file.current?.click()}>
            Import JSON…
          </button>
          <input ref={file} type="file" accept="application/json,.json" hidden onChange={(e) => void pick(e.target.files?.[0])} aria-label="Choose a save file to import" />
        </div>
        {done && (
          <p className="ok small" role="status">
            {done}
          </p>
        )}
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}

        {pending && (
          <section className="confirm" aria-label="Import summary">
            <h3>Replace your progress with this file?</h3>
            <dl className="facts">
              <dt>Character</dt>
              <dd>{pending.summary.name}</dd>
              <dt>Saved</dt>
              <dd>{WHEN.format(new Date(pending.summary.savedAt))}</dd>
              <dt>Progress</dt>
              <dd>
                {pending.summary.level} · {pending.summary.xp} XP · {pending.summary.completed} {pending.summary.completed === 1 ? 'place' : 'places'} completed
              </dd>
              <dt>Events</dt>
              <dd>
                {pending.summary.events}
                {pending.summary.ignored > 0 && <span className="error"> · {pending.summary.ignored} break the rules and will be ignored</span>}
              </dd>
            </dl>
            {pending.summary.demo && <p className="hint-line">This file contains demo data.</p>}
            <p className="small">Your current progress will be replaced. Export it first if you may want it back.</p>
            <div className="save-actions">
              <button
                type="button"
                className="small-primary"
                onClick={() => {
                  s.replaceProgress(pending.save);
                  effects.play('save');
                  setPending(null);
                  setDone('Progress imported.');
                }}
              >
                Replace my progress
              </button>
              <button type="button" className="ghost" onClick={() => setPending(null)}>
                Cancel
              </button>
            </div>
          </section>
        )}

        <h3>Start over</h3>
        {!resetting ? (
          <button type="button" className="ghost danger" onClick={() => setResetting(true)}>
            Reset progress…
          </button>
        ) : (
          <form
            className="confirm"
            onSubmit={(e) => {
              e.preventDefault();
              if (word.trim().toLowerCase() !== RESET_WORD) return;
              s.resetProgress();
              setResetting(false);
              setWord('');
              setDone('Progress reset. The journey starts again at the first camp.');
            }}
          >
            <p className="small">
              This erases every mission, piece of evidence and boss attempt on this device. It cannot be undone unless you exported a copy. Type <b>{RESET_WORD}</b> to confirm.
            </p>
            <input className="text-input" value={word} onChange={(e) => setWord(e.target.value)} aria-label={`Type ${RESET_WORD} to confirm`} autoFocus />
            <div className="save-actions">
              <button type="submit" className="small-primary danger" disabled={word.trim().toLowerCase() !== RESET_WORD}>
                Erase my progress
              </button>
              <button type="button" className="ghost" onClick={() => setResetting(false)}>
                Cancel
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
