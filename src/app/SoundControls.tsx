import { useState } from 'react';

import { soundIcon } from '../art/v2/opening/icons';
import { effects } from '../audio/effects';
import { music } from '../audio/music';
import { EFFECT_IDS, SFX, type EffectId } from '../audio/sfx';
import { anyHeard, KIND_LABEL, SOUND_KINDS, soundState } from '../audio/sound';
import { PixelCanvas } from './PixelArt';
import { useApp } from './store';

/**
 * The mute button (ADR 0032), on the opening, the map's bar and the rooms:
 * silences everything, or brings back what was on. M does the same anywhere.
 * The music, effects and voice switches and the volume are in the menu.
 */
export function MuteButton({ className = 'hud-btn', label = false }: { className?: string; label?: boolean }) {
  const sound = useApp((s) => s.sound);
  const toggle = useApp((s) => s.toggleMute);
  const on = anyHeard(sound);
  const name = on ? 'Sound on' : 'Muted';
  return (
    <button
      type="button"
      className={`mute-button ${className}`}
      aria-label={`Sound: ${name}. Press to ${on ? 'mute' : 'unmute'} (M)`}
      title={`${on ? 'Mute' : 'Unmute'} (M)`}
      onClick={(e) => {
        e.stopPropagation();
        music.unlock();
        toggle();
      }}
    >
      {/* In the bars it is as tall as the other buttons' glyphs; on the opening, larger, with its word. */}
      <PixelCanvas buf={soundIcon(soundState(sound))} scale={label ? 2 : 1} />
      {label && <span className="sound-label">{name}</span>}
    </button>
  );
}

/** The menu's Sound section: music, effects and voice on or off, and the volume over all of them. */
export function SoundSettings() {
  const sound = useApp((s) => s.sound);
  const set = useApp((s) => s.setSound);
  const pct = Math.round(sound.volume * 100);
  return (
    <section className="sound-settings" aria-labelledby="sound-title">
      <h3 id="sound-title" className="guide-tours-title">
        Sound
      </h3>
      <div className="sound-switches">
        {SOUND_KINDS.map((k) => (
          <button key={k} type="button" role="switch" aria-checked={sound[k]} className={`sound-switch${sound[k] ? ' on' : ''}`} onClick={() => set({ [k]: !sound[k] })}>
            <span className="switch-track" aria-hidden="true">
              <span />
            </span>
            {KIND_LABEL[k]}
          </button>
        ))}
      </div>
      <label className="sound-volume">
        <span>Volume</span>
        <input type="range" min={0} max={100} step={5} value={pct} onChange={(e) => set({ volume: Number(e.target.value) / 100 })} aria-valuetext={`${pct}%`} />
        <output>{pct}%</output>
      </label>
      <p className="muted small">
        {sound.muted ? 'Muted: press M or the sound button to hear these again.' : 'M mutes everything, anywhere in the game.'}
      </p>
    </section>
  );
}

/** Development only: one button per effect, to hear them in the game (docs/proposals/game-audio.md §3.2). */
export function SoundBoard() {
  const [open, setOpen] = useState(false);
  const play = (id: EffectId) => {
    music.unlock();
    effects.play(id, { force: true });
  };
  return (
    <details className="sound-board" open={open} onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary>Sound board</summary>
      {open && (
        <div className="sound-board-grid">
          {EFFECT_IDS.map((id) => (
            <button key={id} type="button" onClick={(e) => (e.stopPropagation(), play(id))} title={SFX[id].name}>
              {id}
            </button>
          ))}
        </div>
      )}
    </details>
  );
}
