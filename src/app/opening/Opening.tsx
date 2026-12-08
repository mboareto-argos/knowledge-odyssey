import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

import { narrator } from '../../audio/narrator';
import { voiceOn } from '../../audio/sound';
import { JOURNEY } from '../../content/journey';
import { NAME_QUESTION_ID, prologueId } from '../../content/narration';
import { NAME_AFTER, NAME_QUESTION, PROLOGUE, TAGLINE, written } from '../../content/opening';
import { PLAYER_DEFAULTS } from '../../content/player';
import { downloadSave, RESET_WORD, SaveDialog } from '../SaveMenu';
import { useApp } from '../store';
import { hud } from '../viewModel';
import { ago, hasProgress, type Opening as Step } from './flow';
import { GuidePages } from './GuidePages';
import { ChroniclerSprite, TitleVista } from './OpeningArt';
import { ProloguePlayer } from './ProloguePlayer';
import { MuteButton } from '../SoundControls';
import { useOpeningMusic } from './Sound';

/**
 * The opening (ADR 0030): the title on every launch, then — for a new
 * journey — the Chronicler's prologue and the name. The title stands over
 * the vista of the six worlds.
 */
export function Opening() {
  const opening = useApp((s) => s.opening);
  if (!opening) return null;
  return createPortal(<OpeningScreen step={opening} />, document.body);
}

function OpeningScreen({ step }: { step: Step }) {
  const go = useApp((s) => s.openingDo);
  const labelled = step.step === 'title' ? 'opening-title' : 'opening-heading';
  useOpeningMusic(step.step);

  // Escape steps back where there is a step to go back to; the title itself has nowhere to go.
  useEffect(() => {
    if (step.step !== 'confirm' && step.step !== 'guide') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || useApp.getState().overlays.length) return;
      go('back');
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [step.step, go]);

  return (
    <div className={`opening at-${step.step}`} role="dialog" aria-modal="true" aria-labelledby={labelled}>
      {step.step !== 'prologue' && step.step !== 'written' && <TitleVista />}
      <div className="opening-body" key={step.step}>
        {step.step === 'title' && <Title />}
        {step.step === 'confirm' && <Confirm />}
        {step.step === 'prologue' && <Prologue replay={step.replay} />}
        {step.step === 'name' && <NameStep />}
        {step.step === 'written' && <Written />}
        {step.step === 'guide' && <Guide />}
      </div>
      <MuteButton className="sound-button opening-sound" label />
    </div>
  );
}

function Title() {
  const s = useApp();
  const progress = hasProgress(s);
  const [importing, setImporting] = useState(false);
  const h = hud(JOURNEY, s.ledger, s.name);
  const saved =
    s.save.status === 'off' ? 'Not saving — storage blocked' : s.save.savedAt ? `Saved on this device · ${ago(s.save.savedAt, new Date())}` : 'Saved on this device';
  return (
    <>
      <header className="title-logo">
        <h1 id="opening-title">The Knowledge Odyssey</h1>
        <p className="tagline">{TAGLINE}</p>
      </header>
      <nav className="title-menu" aria-label="Title menu">
        {progress && (
          <button type="button" className="title-continue" onClick={() => s.openingDo('continue')} autoFocus>
            <span className="title-item">Continue</span>
            <span className="continue-who">{h.name}</span>
            <span className="continue-where">
              Level {h.level} — {h.title} · {h.worldTitle}
            </span>
            <span className="continue-where">{h.mission}</span>
            <span className="continue-saved">{saved}</span>
          </button>
        )}
        <button type="button" className="title-item" onClick={() => s.openingDo('newJourney')} autoFocus={!progress}>
          New journey
        </button>
        <button type="button" className="title-item" onClick={() => setImporting(true)}>
          Import a save
        </button>
        <button type="button" className="title-item" onClick={() => s.openingDo('guide')}>
          How the journey works
        </button>
        <button type="button" className="title-item" onClick={() => s.openingDo('replay')}>
          {s.prologueSeen ? 'Replay the prologue' : 'Watch the prologue'}
        </button>
      </nav>
      <footer className="title-foot">
        <span>v{__APP_VERSION__}</span>
        <span>{s.save.status === 'off' ? 'This browser is blocking storage: use Export to keep a copy' : 'Your progress is saved on this device'}</span>
      </footer>
      {importing && createPortal(<SaveDialog onClose={() => setImporting(false)} />, document.body)}
    </>
  );
}

/** A card of the opening: kicker, heading and body. */
function Card({ kicker, title, children }: { kicker: string; title: string; children: ReactNode }) {
  return (
    <section className="opening-card">
      <span className="kicker">{kicker}</span>
      <h2 id="opening-heading">{title}</h2>
      {children}
    </section>
  );
}

function Confirm() {
  const s = useApp();
  const [word, setWord] = useState('');
  const [done, setDone] = useState<string | null>(null);
  const ok = word.trim().toLowerCase() === RESET_WORD;
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (ok) s.openingDo('confirmReset');
  };
  return (
    <Card kicker="New journey" title="Start a new journey?">
      <p>
        This erases the progress of <b>{s.name}</b> on this device — every mission, piece of evidence and boss attempt. It cannot be undone unless you export a copy first.
      </p>
      <div className="save-actions">
        <button type="button" className="small-primary" onClick={() => setDone(`Exported ${downloadSave({ name: s.name, journal: s.journal, equipped: s.equipped })}.`)} autoFocus>
          Export a copy first
        </button>
      </div>
      {done && (
        <p className="ok small" role="status">
          {done}
        </p>
      )}
      <form className="confirm" onSubmit={submit}>
        <label className="small" htmlFor="reset-word">
          Type <b>{RESET_WORD}</b> to erase your progress and begin again.
        </label>
        <input id="reset-word" className="text-input" aria-label={`Type ${RESET_WORD} to confirm`} value={word} onChange={(e) => setWord(e.target.value)} autoComplete="off" />
        <div className="save-actions">
          <button type="submit" className="small-primary danger" disabled={!ok}>
            Erase and start over
          </button>
          <button type="button" className="ghost" onClick={() => s.openingDo('back')}>
            Cancel
          </button>
        </div>
      </form>
    </Card>
  );
}

/** The prologue's panels; a new journey stops before the last, which follows the name. */
function Prologue({ replay }: { replay: boolean }) {
  const go = useApp((s) => s.openingDo);
  const lines = useMemo(() => PROLOGUE.slice(0, replay ? PROLOGUE.length : NAME_AFTER).map((p, i) => ({ scene: i, text: p.text, n: i + 1, voice: prologueId(i) })), [replay]);
  return <ProloguePlayer lines={lines} last={replay ? 'Back to the title' : 'Continue'} onDone={() => go('prologueDone')} />;
}

function NameStep() {
  const rename = useApp((s) => s.rename);
  const go = useApp((s) => s.openingDo);
  const [name, setName] = useState('');
  const speaking = useApp((s) => voiceOn(s.sound));
  // The Chronicler asks the question aloud (ADR 0031); muted, it stops.
  useEffect(() => {
    if (!speaking) return;
    void narrator.say(NAME_QUESTION_ID);
    return () => narrator.stop();
  }, [speaking]);
  return (
    <Card kicker="The Chronicler" title={NAME_QUESTION}>
      <ChroniclerSprite scale={3} className="chronicler-portrait" />
      <form
        className="name-step"
        onSubmit={(e) => {
          e.preventDefault();
          rename(name);
          go('named');
        }}
      >
        <label className="small" htmlFor="journal-name">
          Your name in the journal (up to {PLAYER_DEFAULTS.maxNameLength} letters). Left empty, it stays <b>{PLAYER_DEFAULTS.name}</b>.
        </label>
        <input
          id="journal-name"
          className="text-input"
          value={name}
          maxLength={PLAYER_DEFAULTS.maxNameLength}
          placeholder={PLAYER_DEFAULTS.name}
          onChange={(e) => setName(e.target.value)}
          autoComplete="nickname"
          autoFocus
        />
        <div className="save-actions">
          <button type="submit" className="small-primary">
            Write it down
          </button>
        </div>
      </form>
    </Card>
  );
}

/** The name written in the journal, then the last panel: the road to the first camp. */
function Written() {
  const name = useApp((s) => s.name);
  const level = useApp((s) => s.ledger.level);
  const go = useApp((s) => s.openingDo);
  const lines = useMemo(
    () => [
      { scene: NAME_AFTER - 1, text: written(name, level.title, level.level) },
      ...PROLOGUE.slice(NAME_AFTER).map((p, i) => ({ scene: NAME_AFTER + i, text: p.text, n: NAME_AFTER + i + 1, voice: prologueId(NAME_AFTER + i) })),
    ],
    [name, level.title, level.level],
  );
  return <ProloguePlayer lines={lines} last="Begin the journey" onDone={() => go('begin')} />;
}

function Guide() {
  const go = useApp((s) => s.openingDo);
  return (
    <Card kicker="Guide" title="How the journey works">
      <GuidePages />
      <div className="save-actions">
        <button type="button" className="small-primary" onClick={() => go('back')} autoFocus>
          Back to the title
        </button>
      </div>
    </Card>
  );
}
