import { useEffect, useRef, useState } from 'react';

import { prologueScene, SCENE_FRAME_MS, SCENE_FRAMES, SCENE_H, SCENE_W } from '../../art/v2/opening/prologue';
import { narrator } from '../../audio/narrator';
import { voiceOn } from '../../audio/sound';
import { NAME_QUESTION_ID } from '../../content/narration';
import { NARRATION_SECONDS } from '../../content/narration.data';
import { PROLOGUE, CHRONICLER } from '../../content/opening';
import { useApp } from '../store';
import { reducedMotion } from './OpeningArt';
import { lettersAt, press, startReading, tick, TYPE_MS, typedOut, type PrologueLine } from './reading';

/**
 * How a line is being typed: waiting for the narrator to start (not long),
 * on its own clock, or in step with the voice since it started.
 */
type Pace = { readonly at: number } & ({ readonly mode: 'wait' | 'free' } | { readonly mode: 'voice'; readonly start: number; readonly seconds: number });

/** How long a line waits for its voice before it is typed without it. */
const VOICE_WAIT_MS = 1500;

/** The largest whole scale at which a scene fits the room the layout gives it. */
function useSceneScale(): number {
  const pick = () => {
    const w = innerWidth;
    const h = innerHeight;
    // A phone on its side puts the text beside the scene; otherwise it goes below.
    const side = h <= 480 && w >= 600;
    const fit = side ? Math.min((w * 0.56 - 24) / SCENE_W, (h - 32) / SCENE_H) : Math.min((w - 32) / SCENE_W, (h * 0.56) / SCENE_H);
    return Math.max(1, Math.floor(fit));
  };
  const [scale, setScale] = useState(pick);
  useEffect(() => {
    const on = () => setScale(pick());
    addEventListener('resize', on);
    return () => removeEventListener('resize', on);
  }, []);
  return scale;
}

/** The frames of the scene on screen, painted once each; another scene's are let go. */
const frames = new Map<string, ImageData>();
let framesOf = -1;
function frameData(scene: number, frame: number): ImageData {
  if (scene !== framesOf) {
    frames.clear();
    framesOf = scene;
  }
  const key = `${scene}:${frame}`;
  let d = frames.get(key);
  if (!d) {
    const buf = prologueScene(scene, frame);
    d = new ImageData(buf.toRGBA() as Uint8ClampedArray<ArrayBuffer>, buf.width, buf.height);
    frames.set(key, d);
  }
  return d;
}

/** A prologue scene, crisp at a whole scale, looping its frames unless motion is reduced. */
export function SceneCanvas({ scene, scale, still }: { scene: number; scale: number; still: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [frame, setFrame] = useState(0);
  useEffect(() => {
    setFrame(0);
    if (still) return;
    const t = setInterval(() => setFrame((f) => (f + 1) % SCENE_FRAMES), SCENE_FRAME_MS);
    return () => clearInterval(t);
  }, [scene, still]);
  useEffect(() => {
    ref.current?.getContext('2d')?.putImageData(frameData(scene, frame), 0, 0);
  }, [scene, frame]);
  return (
    <canvas
      ref={ref}
      width={SCENE_W}
      height={SCENE_H}
      className="pixel prologue-scene"
      style={{ width: SCENE_W * scale, height: SCENE_H * scale }}
      role="img"
      aria-label={PROLOGUE[scene]?.scene}
    />
  );
}

/**
 * Lines of the prologue over their scenes, typed a letter at a time. A tap,
 * a click, Enter or Space on Next completes the line, then goes on; Skip (or
 * Escape) ends the reading at once. With reduced motion the text is whole and
 * the scenes still.
 */
export function ProloguePlayer({ lines, last, onDone }: { lines: readonly PrologueLine[]; last: string; onDone(): void }) {
  const [still] = useState(reducedMotion);
  const [r, setR] = useState(() => startReading(lines, still));
  const scale = useSceneScale();
  const line = lines[r.at]!;
  const done = typedOut(r, lines);
  const speaking = useApp((s) => voiceOn(s.sound));

  // The narrator speaks the line, when the sound allows it and the line has a voice (ADR 0031).
  const speaks = (l: PrologueLine) => speaking && !!l.voice && NARRATION_SECONDS[l.voice] !== undefined && narrator.ready;
  const [paceState, setPace] = useState<Pace>({ at: -1, mode: 'free' });
  const pace: Pace = !speaking ? { at: r.at, mode: 'free' } : paceState.at === r.at ? paceState : { at: r.at, mode: speaks(line) ? 'wait' : 'free' };

  useEffect(() => {
    if (speaking) narrator.preload([...lines.flatMap((l) => (l.voice ? [l.voice] : [])), NAME_QUESTION_ID]);
  }, [lines, speaking]);

  // Each new line: its voice starts and the typing follows it; without one, the typing goes on alone.
  useEffect(() => {
    const at = r.at;
    const id = line.voice;
    if (!id || !speaks(line)) {
      setPace({ at, mode: 'free' });
      return;
    }
    let live = true;
    setPace({ at, mode: 'wait' });
    const giveUp = setTimeout(() => setPace((p) => (p.at === at && p.mode === 'wait' ? { at, mode: 'free' } : p)), VOICE_WAIT_MS);
    void narrator.say(id).then((ok) => {
      if (!live) return;
      clearTimeout(giveUp);
      setPace((p) => (ok ? { at, mode: 'voice', start: performance.now(), seconds: NARRATION_SECONDS[id]! } : p.mode === 'wait' ? { at, mode: 'free' } : p));
    });
    return () => {
      live = false;
      clearTimeout(giveUp);
      narrator.stop();
    };
    // Once per line; the sound setting is handled below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lines, r.at]);

  // Muted mid-line: the voice stops, and the line types on alone, even if the sound comes back.
  useEffect(() => {
    if (speaking) return;
    narrator.stop();
    setPace({ at: r.at, mode: 'free' });
    // Only when the setting changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [speaking]);

  // Letters follow the clock, not the count of ticks, so a slow or throttled timer only types in bigger steps.
  const paceKey = pace.mode === 'voice' ? pace.start : pace.mode;
  useEffect(() => {
    if (done || pace.mode === 'wait') return;
    const len = line.text.length;
    const start = performance.now();
    const from = r.shown;
    const target = () => (pace.mode === 'voice' ? lettersAt(len, performance.now() - pace.start, pace.seconds) : from + lettersAt(len - from, performance.now() - start));
    const t = setInterval(() => setR((x) => (x.at === r.at ? tick(x, lines, target() - x.shown) : x)), TYPE_MS);
    return () => clearInterval(t);
    // Restart only for a new line, the same one completed or a new pace, not on every letter.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [done, lines, r.at, paceKey]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onDone();
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [onDone]);

  const advance = () => {
    // Next while the line is still being typed completes it, and cuts the voice short.
    if (!done) narrator.stop();
    const next = press(r, lines, still);
    if (next) setR(next);
    else onDone();
  };

  return (
    <div className="prologue" onClick={advance}>
      <div className="prologue-stage">
        <SceneCanvas scene={line.scene} scale={scale} still={still} />
      </div>
      <div className="prologue-text">
        <span className="kicker">{CHRONICLER}</span>
        {/* The whole line, hidden, holds the box's height while the visible one is typed over it. */}
        <p className="prologue-line" aria-hidden="true">
          <span className="whole">{line.text}</span>
          <span className="typed">
            {line.text.slice(0, r.shown)}
            {!done && <span className="caret" />}
          </span>
        </p>
        <p className="sr" aria-live="polite">
          {line.text}
        </p>
        <div className="prologue-controls">
          <span className="prologue-count">{line.n ? `${line.n} / ${PROLOGUE.length}` : ''}</span>
          <button
            type="button"
            className="ghost prologue-skip"
            onClick={(e) => {
              e.stopPropagation();
              onDone();
            }}
          >
            Skip
          </button>
          <button
            type="button"
            className="small-primary"
            onClick={(e) => {
              e.stopPropagation();
              advance();
            }}
            autoFocus
          >
            {done && r.at === lines.length - 1 ? last : 'Next'}
          </button>
        </div>
      </div>
    </div>
  );
}
