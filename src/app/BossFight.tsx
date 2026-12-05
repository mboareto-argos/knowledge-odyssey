import { useEffect, useMemo, useRef, useState } from 'react';

import { BOSS_PORTRAITS } from '../art/v2/bosses';
import type { PixelBuffer } from '../art/pixel';
import { ACTIVITY_XP, BOSS_MASTERY_LEVEL, BOSS_PASS_LEVEL, EVIDENCE_MIN_CHARS, RUBRIC_LABEL, RUBRIC_LEVELS, type RubricLevel } from '../content/balance';
import { JOURNEY } from '../content/journey';
import { bossHp, type BossAttempt } from '../domain/journal';
import { missingPrerequisites, nodeById, nodeState } from '../domain/progress';
import { useApp } from './store';
import { formatDay } from './viewModel';

/** A pixel sprite drawn crisp at an integer scale. */
function Sprite({ buf, scale, label }: { buf: PixelBuffer; scale: number; label: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current!;
    c.getContext('2d')!.putImageData(new ImageData(buf.toRGBA() as Uint8ClampedArray<ArrayBuffer>, buf.width, buf.height), 0, 0);
  }, [buf]);
  return <canvas ref={ref} width={buf.width} height={buf.height} style={{ width: buf.width * scale, height: buf.height * scale }} className="sprite" role="img" aria-label={label} />;
}

/**
 * The boss fight: a full-screen assessment against the boss's rubric. The
 * learner rates each criterion and gives evidence; the domain decides whether
 * the boss falls. Every attempt is kept.
 */
export function BossFight() {
  const id = useApp((s) => s.bossFight);
  const close = useApp((s) => s.openBossFight);
  useEffect(() => {
    if (!id) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close(null);
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [id, close]);
  if (!id) return null;
  return <Fight key={id} id={id} onClose={() => close(null)} />;
}

function Fight({ id, onClose }: { id: string; onClose(): void }) {
  const ledger = useApp((s) => s.ledger);
  const fight = useApp((s) => s.fightBoss);
  // Opened from inside the boss's room (ADR 0022): drawn over the room.
  const overRoom = useApp((s) => s.interior !== null);
  const n = nodeById(JOURNEY, id);
  const world = JOURNEY.worlds.find((w) => w.id === n.world)!;
  const rubric = n.rubric ?? [];
  const state = nodeState(JOURNEY, ledger.progress, id);
  const record = ledger.records[id];
  const attempts = record?.attempts ?? [];
  const last = attempts.at(-1) ?? null;
  const missing = missingPrerequisites(JOURNEY, ledger.progress, id);
  const portrait = useMemo(() => BOSS_PORTRAITS[n.world]?.(state !== 'locked'), [n.world, state]);

  const [scores, setScores] = useState<Record<string, RubricLevel>>({});
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<BossAttempt | null>(null);

  const draftHp = bossHp(n, scores);
  const hp = result ? result.hp : last && !Object.keys(scores).length ? last.hp : draftHp;
  const ready = rubric.every((c) => scores[c.id] && (scores[c.id] === 'notYet' || (notes[c.id] ?? '').trim().length >= EVIDENCE_MIN_CHARS));
  const canFight = state !== 'locked' && state !== 'mastered';

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const r = fight(id, scores, notes);
    if ('error' in r) setError(r.error);
    else {
      setError(null);
      setResult(r.outcome.boss);
    }
  };

  return (
    <div className={`boss-screen${overRoom ? ' over-room' : ''}`} role="dialog" aria-modal="true" aria-labelledby="boss-title">
      <div className="boss-card">
        <button type="button" className="close" onClick={onClose} aria-label="Leave the boss fight" autoFocus>
          ×
        </button>
        <header className="boss-head">
          <div className={`boss-portrait ${result ? (result.passed ? 'fallen' : 'hit') : ''}`}>{portrait && <Sprite buf={portrait} scale={2} label={`${world.boss.name}`} />}</div>
          <div>
            <span className="kicker">World {String(world.n).padStart(2, '0')} · Boss fight</span>
            <h2 id="boss-title" className="boss-name">
              {world.boss.name}
            </h2>
            <p>{n.summary}</p>
            <div className="hp" role="meter" aria-label="Boss health" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(hp * 100)}>
              <span style={{ width: `${Math.round(hp * 100)}%` }} />
              <em>{Math.round(hp * 100)}%</em>
            </div>
          </div>
        </header>

        {result && (
          <p className={`verdict ${result.passed ? 'win' : 'hold'}`} role="status">
            {result.passed
              ? result.mastered
                ? `Mastered! Every criterion is strong.${result.xp ? ` +${result.xp} XP` : ''}`
                : `Defeated! +${result.xp} XP. Rate every criterion strong in a later fight to master it.`
              : 'Not yet — the boss holds. Review what is missing and come back; this attempt stays in your history.'}
          </p>
        )}

        <div className="boss-cols">
          <section>
            <h3>Contents assessed</h3>
            <ul className="tags">
              {n.topics.map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ul>
            <h3>Objectives</h3>
            <ul>
              {n.objectives.map((o) => (
                <li key={o}>{o}</li>
              ))}
            </ul>
            <h3>To defeat it</h3>
            <p>
              Every criterion must reach <b>{RUBRIC_LABEL[BOSS_PASS_LEVEL]}</b>, each backed by evidence. All at <b>{RUBRIC_LABEL[BOSS_MASTERY_LEVEL]}</b> masters it. Reward: +
              {ACTIVITY_XP.bossPassed} XP, once.
            </p>
            {attempts.length > 0 && (
              <>
                <h3>Past attempts</h3>
                <ol className="history">
                  {attempts.map((a, i) => (
                    <li key={i}>
                      <time dateTime={a.at}>{formatDay(a.at)}</time> {a.passed ? (a.mastered ? 'Mastered' : 'Defeated') : 'Not yet'} · {Math.round(a.hp * 100)}% left
                      {a.demo && <span className="demo-tag"> demo</span>}
                    </li>
                  ))}
                </ol>
              </>
            )}
          </section>

          <section>
            {state === 'locked' ? (
              <>
                <h3>Sealed</h3>
                <p className="hint-line">
                  {missing.length} of {n.requires.length} required places still to complete:
                </p>
                <ul className="prereqs">
                  {missing.map((m) => (
                    <li key={m.id} className="missing">
                      {m.title}
                    </li>
                  ))}
                </ul>
              </>
            ) : !canFight ? (
              <p className="verdict win">This boss is mastered.</p>
            ) : (
              <form onSubmit={submit} className="rubric">
                <h3>Assessment</h3>
                <p className="muted small">Rate yourself honestly against each criterion and say what shows it. Your record keeps every answer.</p>
                {rubric.map((c) => (
                  <fieldset key={c.id}>
                    <legend>{c.label}</legend>
                    <p className="small">{c.description}</p>
                    <div className="levels">
                      {RUBRIC_LEVELS.map((lv) => (
                        <label key={lv} className={scores[c.id] === lv ? 'on' : ''}>
                          <input type="radio" name={c.id} value={lv} checked={scores[c.id] === lv} onChange={() => setScores({ ...scores, [c.id]: lv })} />
                          {RUBRIC_LABEL[lv]}
                        </label>
                      ))}
                    </div>
                    {scores[c.id] && scores[c.id] !== 'notYet' && (
                      <textarea
                        aria-label={`Evidence for ${c.label}`}
                        placeholder={`Evidence (at least ${EVIDENCE_MIN_CHARS} characters): what you did, links, results`}
                        rows={3}
                        value={notes[c.id] ?? ''}
                        onChange={(e) => setNotes({ ...notes, [c.id]: e.target.value })}
                      />
                    )}
                  </fieldset>
                ))}
                {error && (
                  <p className="error" role="alert">
                    {error}
                  </p>
                )}
                <button type="submit" className="primary" disabled={!ready}>
                  {result && !result.passed ? 'Fight again' : 'Face the boss'}
                </button>
              </form>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
