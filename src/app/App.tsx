import { useLayoutEffect, useRef } from 'react';
import { createPortal } from 'react-dom';

import { JOURNEY } from '../content/journey';
import { DEMO_LABEL, type DemoScenario } from './demo';
import { BossFight } from './BossFight';
import { Feedback } from './Feedback';
import { Hud, WorldStrip } from './Hud';
import { RoomHost } from './interior/RoomHost';
import { MapHost } from './MapHost';
import { MapHud, useMapOnlyKey } from './MapHud';
import { Opening } from './opening/Opening';
import { Tour } from './opening/Tour';
import { Panel } from './Panel';
import { SaveNotice } from './SaveMenu';
import { useGameSound } from './gameSound';
import { SoundBoard } from './SoundControls';
import { useApp } from './store';

export function App() {
  const root = useRef<HTMLDivElement>(null);
  const mapOnly = useApp((s) => s.mapOnly);
  const opening = useApp((s) => s.opening !== null);
  const touring = useApp((s) => s.tour !== null);
  useMapOnlyKey();
  useGameSound();
  // Overlays (panel, toasts, notices) sit just below the HUD and world strip, whose height changes with the screen.
  useLayoutEffect(() => {
    const el = root.current!;
    const strip = el.querySelector('.worlds')!;
    // On the root, so overlays rendered outside the app (toasts, dialogs) see it too.
    const update = () => document.documentElement.style.setProperty('--chrome', `${Math.round(strip.getBoundingClientRect().bottom)}px`);
    const ro = new ResizeObserver(update);
    ro.observe(el.querySelector('.hud')!);
    ro.observe(strip);
    update();
    return () => ro.disconnect();
  }, [mapOnly]);
  return (
    <div className={`app${mapOnly ? ' map-only' : ''}`} ref={root}>
      {/* The game under the opening or a tour takes no focus, keys or clicks until it is over. */}
      <div className="app-game" inert={opening || touring}>
      <Hud />
      <WorldStrip />
      <MapHost />
      {mapOnly && <MapHud />}
      <Panel />
      {/* Above full-screen dialogs (the skill tree records mastery and shows its toast over itself). */}
      {createPortal(
        <>
          <SaveNotice />
          <Feedback />
        </>,
        document.body,
      )}
      <BossFight />
      <RoomHost />
      </div>
      <Opening />
      <Tour />
      {/* Over the opening too (a demo skips the title), so outside the app's stacking context. */}
      {import.meta.env.DEV && createPortal(<DemoBar />, document.body)}
    </div>
  );
}

/** Development-only switch between demo scenarios. Clearly labelled, never persisted. */
function DemoBar() {
  const demo = useApp((s) => s.demo);
  const loadDemo = useApp((s) => s.loadDemo);
  const complete = useApp((s) => s.demoComplete);
  const opening = useApp((s) => s.opening !== null);
  return (
    <section className={`demo${opening ? ' over-opening' : ''}`} aria-label="Demo controls (development only)">
      <strong>DEMO</strong>
      <select value={demo ?? 'real'} onChange={(e) => loadDemo(e.target.value as DemoScenario | 'real')} aria-label="Demo scenario">
        <option value="real">Your progress (saved)</option>
        {demo === 'edited' && (
          <option value="edited" disabled>
            Edited by demo controls
          </option>
        )}
        {(Object.keys(DEMO_LABEL) as DemoScenario[]).map((k) => (
          <option key={k} value={k}>
            {DEMO_LABEL[k]}
          </option>
        ))}
      </select>
      <button type="button" onClick={complete} title="Switch to a demo copy and record placeholder evidence for the current place. Your real progress is not touched.">
        Complete current place
      </button>
      <SoundBoard />
      {(demo || JOURNEY.demo) && <span className="muted">{demo ? 'Demo · not saved' : 'Quest texts are demo content'}</span>}
    </section>
  );
}
