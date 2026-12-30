import { useEffect, useLayoutEffect, useMemo, useReducer, useRef, useState } from 'react';

import { heroWearing } from '../../art/v2/gear';
import { interiorOf, type Interior as InteriorDef, type InteriorPoint } from '../../content/interiors';
import { JOURNEY } from '../../content/journey';
import { studyKit } from '../../content/studyKits';
import { wornGear } from '../../domain/items';
import { coverage } from '../../engine/interiorCamera';
import { createInteriorView, type InteriorView } from '../../engine/interiorView';
import { effects } from '../../audio/effects';
import { floorOf } from '../gameSound';
import { MuteButton } from '../SoundControls';
import { Glyph } from '../PixelArt';
import { useApp } from '../store';
import { nodePanel, type NodePanel } from '../viewModel';
import { ContourTable } from './ContourTable';
import { Kit } from './Kit';
import { LabelSorter } from './LabelSorter';
import { LearningLoop } from './LearningLoop';
import { Archive, English, KIND_ICON, Lesson, Mentor, OralPrep, Practice, Resources } from './panels';
import { warmupPassed } from './Route';
import { CurveBench } from './CurveBench';
import { ParcelMap } from './ParcelMap';
import { ThresholdGate } from './ThresholdGate';
import { SortingRing } from './SortingRing';
import { LensStone } from './LensStone';
import { EmberReview } from './EmberReview';
import { FirstLantern } from './FirstLantern';
import { FlawedLedger } from './FlawedLedger';
import { FoldingGlass } from './FoldingGlass';
import { FourFlames } from './FourFlames';
import { FourTotems } from './FourTotems';
import { GazingCircle } from './GazingCircle';
import { LoadedDice } from './LoadedDice';
import { MoonPool } from './MoonPool';
import { DuellingHeads } from './DuellingHeads';
import { SilverCup } from './SilverCup';
import { CourierWindow } from './CourierWindow';
import { ProofDesk } from './ProofDesk';
import { StencilPress } from './StencilPress';
import { TollScale } from './TollScale';
import { MergeLoom } from './MergeLoom';
import { RootsOfBlame } from './RootsOfBlame';
import { SporeField } from './SporeField';
import { ThreeWinds } from './ThreeWinds';
import { ReckoningTablets } from './ReckoningTablets';
import { useRoomOnly } from './roomOnly';
import { roomStateOf } from './roomState';
import { SlopeScope } from './SlopeScope';
import { TallyBoard } from './TallyBoard';
import { TwinLanterns } from './TwinLanterns';
import { newVisit, visitReducer, type Update, type Visit, type VisitAction } from './visit';

/**
 * Inside a place: the room is the interface. The explorer walks to the
 * furniture and people, and each opens a panel over the side of the room
 * that shows part of the place's own data, or records evidence through the
 * journal like the map's panel does. The map stays mounted underneath, so
 * leaving shows it exactly as it was.
 */
export function Interior() {
  const place = useApp((s) => s.interior);
  if (!place) return null;
  const def = interiorOf(place);
  return def ? <Room key={place} def={def} /> : null;
}

/** The "!" goes over the mentor until greeted, then over the next point of the suggested route not opened yet. */
function freshPoints(def: InteriorDef, greeted: boolean, visited: ReadonlySet<string>): string[] {
  if (!greeted) return def.points.filter((q) => q.kind === 'mentor').map((q) => q.id);
  const next = def.route?.find((id) => !visited.has(id));
  return next ? [next] : [];
}

function Room({ def }: { def: InteriorDef }) {
  const ledger = useApp((s) => s.ledger);
  const leave = useApp((s) => s.leaveInterior);
  const looks = useApp((s) =>
    Object.values(wornGear(JOURNEY, s.progress, s.equipped))
      .map((i) => i.look)
      .join('+'),
  );
  const root = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const view = useRef<InteriorView | null>(null);
  const roomOnly = useRoomOnly();
  const mapOnly = useApp((s) => s.mapOnly);
  const setMapOnly = useApp((s) => s.setMapOnly);
  const [open, setOpen] = useState<string | null>(null);
  const [near, setNear] = useState<string | null>(null);
  const [greeted, setGreeted] = useState(false);
  const [leaving, setLeaving] = useState(false);
  // What the learner does during this visit; dropped when the room unmounts on leaving.
  const [visit, dispatch] = useReducer(visitReducer, undefined, newVisit);
  const visited = visit.visited;
  const p = nodePanel(JOURNEY, ledger, def.place);
  // The room's art follows its place's state: a fight won over the room changes it at once (ADR 0022).
  const roomState = useMemo(() => roomStateOf(JOURNEY, ledger, def.place), [ledger, def.place]);
  const roomStateRef = useRef(roomState);
  roomStateRef.current = roomState;

  // Kept in refs so the canvas, created once, reads the latest state.
  const state = useRef({ open, greeted, visited });
  state.current = { open, greeted, visited };

  const exit = () => {
    if (leaving) return;
    setLeaving(true);
    window.setTimeout(leave, matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 260);
  };
  const exitRef = useRef(exit);
  exitRef.current = exit;

  useEffect(() => {
    const v = createInteriorView(stage.current!, def, heroWearing(looks ? looks.split('+') : []), {
      state: roomStateRef.current,
      open: () => state.current.open,
      fresh: () => freshPoints(def, state.current.greeted, state.current.visited),
      busy: (e) => {
        // The boss fight over the room takes the keys (ADR 0022), and so does the Chronicler's tour (ADR 0030).
        if (useApp.getState().bossFight || useApp.getState().tour) return true;
        const t = e.target as HTMLElement | null;
        if (!t) return false;
        if (t.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName)) return true;
        return ['Enter', 'Space'].includes(e.code) && ['BUTTON', 'A', 'SUMMARY'].includes(t.tagName);
      },
      onUse: (id) => {
        effects.play('point');
        setOpen(id);
        dispatch({ type: 'visit', id });
      },
      onNear: setNear,
      onLeave: () => exitRef.current(),
      onStep: () => effects.step(floorOf(def.place)),
    });
    view.current = v;
    return () => v.destroy();
    // The room is built once per interior; the explorer's gear is updated below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [def]);
  useEffect(() => view.current?.setHero(heroWearing(looks ? looks.split('+') : [])), [looks]);
  useEffect(() => view.current?.setRoomState(roomState), [roomState]);

  // H shows or hides the bar, as on the map; a phone on its side always has the room only.
  const toggle = useRef(() => {});
  toggle.current = () => {
    if (!roomOnly.forced) setMapOnly(!mapOnly);
  };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== 'h' || e.metaKey || e.ctrlKey || e.altKey || useApp.getState().bossFight || useApp.getState().tour) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName))) return;
      toggle.current();
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // Escape closes the boss fight first, or skips the tour; the room stays as it was.
      if (e.key !== 'Escape' || useApp.getState().bossFight || useApp.getState().tour) return;
      if (state.current.open) setOpen(null);
      else exitRef.current();
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, []);

  const point = def.points.find((q) => q.id === open) ?? null;
  const go = (id: string) => (open === id ? setOpen(null) : view.current?.go(id));

  // What the HUD and an open panel hide of the room, measured, so the camera keeps the explorer clear of them.
  useLayoutEffect(() => {
    const el = root.current;
    const st = stage.current;
    if (!el || !st) return;
    const pick = (sel: string) => [...el.querySelectorAll<HTMLElement>(sel)];
    const measure = () => {
      const s = st.getBoundingClientRect();
      const rect = (e: HTMLElement) => e.getBoundingClientRect();
      const hud = coverage(s, pick('.room-plate, .room-corner, .interior-dock').map(rect));
      const panel = coverage(s, pick('.interior-panel').map(rect));
      view.current?.setInsets(hud, panel);
      const dock = el.querySelector<HTMLElement>('.interior-dock');
      if (dock) el.style.setProperty('--dock-h', `${Math.ceil(s.bottom - dock.getBoundingClientRect().top)}px`);
    };
    measure();
    const ro = new ResizeObserver(measure);
    for (const e of [st, ...pick('.room-plate, .room-corner, .interior-dock, .interior-panel')]) ro.observe(e);
    el.addEventListener('animationend', measure);
    addEventListener('resize', measure);
    return () => {
      ro.disconnect();
      el.removeEventListener('animationend', measure);
      removeEventListener('resize', measure);
    };
  }, [roomOnly.on, roomOnly.forced, open]);

  const progress = (
    <div className="interior-progress" aria-label={`Progress here: ${p.stateLabel}, ${p.xpEarned} of ${p.xp} XP`}>
      <span className={`kicker state-${p.state}`}>{p.stateLabel}</span>
      <span className="bar" aria-hidden="true">
        <span style={{ width: `${(100 * p.xpEarned) / Math.max(1, p.xp)}%` }} />
      </span>
      <b>
        {p.xpEarned}/{p.xp} XP
      </b>
    </div>
  );
  const eye = roomOnly.forced ? null : (
    <button type="button" className="hud-btn room-toggle" onClick={() => toggle.current()} aria-pressed={roomOnly.on} title={roomOnly.on ? 'Show the bar (H)' : 'Hide the bar, room only (H)'}>
      <Glyph name="eye" scale={2} />
      <span className="toggle-label">{roomOnly.on ? 'Show bar' : 'Room only'}</span>
    </button>
  );

  return (
    <div ref={root} className={`interior${leaving ? ' leaving' : ''}${point ? ' has-panel' : ''}${roomOnly.on ? ' room-only' : ''}`} role="dialog" aria-modal="true" aria-labelledby="interior-title" style={{ '--points': def.points.length } as React.CSSProperties}>
      {roomOnly.on ? (
        <>
          <div className="room-plate">
            <h2 id="interior-title">{def.name}</h2>
            {progress}
          </div>
          <div className="room-corner">
            <button type="button" className="hud-btn leave" onClick={exit} aria-label="Back to the map" title="Back to the map (Esc)">
              <span aria-hidden="true">↩</span>
            </button>
            {eye}
            <MuteButton />
          </div>
        </>
      ) : (
        <header className="interior-bar">
          <div>
            <span className="kicker">
              {p.world} · {p.title}
            </span>
            <h2 id="interior-title">{def.name}</h2>
          </div>
          {progress}
          {eye}
          <MuteButton />
          <button type="button" className="ghost leave" onClick={exit}>
            <span aria-hidden="true">↩</span> <span className="leave-label">Back to the map</span>
          </button>
        </header>
      )}

      <div className="interior-stage" ref={stage} />

      <nav className="interior-dock" aria-label="Places in this room">
        {def.points.map((q) => (
          <button
            key={q.id}
            type="button"
            className={`${q.id === open ? 'on' : ''}${q.id === near ? ' near' : ''}`}
            onClick={() => go(q.id)}
            aria-pressed={q.id === open}
            data-kind={q.kind}
            aria-label={roomOnly.on ? q.label : undefined}
            title={roomOnly.on ? `${q.label} — ${q.hint}` : q.hint}
          >
            <span aria-hidden="true">{KIND_ICON[q.kind]}</span>
            <span className="dock-label">{q.label}</span>
          </button>
        ))}
        <span className="interior-help muted small" aria-hidden="true">
          WASD or arrows to walk · E to use · or tap
        </span>
      </nav>

      {point && (
        <aside className="panel interior-panel" aria-labelledby="ipanel-title">
          <button type="button" className="close" onClick={() => setOpen(null)} aria-label="Close">
            ×
          </button>
          <span className="kicker">
            <span aria-hidden="true">{KIND_ICON[point.kind]}</span> {point.label}
          </span>
          <PointPanel def={def} point={point} p={p} greeted={greeted} onGreeted={() => setGreeted(true)} visit={visit} dispatch={dispatch} onGo={go} />
        </aside>
      )}
    </div>
  );
}

interface PanelProps {
  def: InteriorDef;
  point: InteriorPoint;
  p: NodePanel;
  greeted: boolean;
  onGreeted(): void;
  visit: Visit;
  dispatch(a: VisitAction): void;
  /** Walk to a point and open it. */
  onGo(id: string): void;
}

function PointPanel({ def, point, p, greeted, onGreeted, visit, dispatch, onGo }: PanelProps) {
  const kit = studyKit(def.place);
  // Stable setters for each slice of the visit (dispatch never changes).
  const up = useMemo(
    () => ({
      kit: ((next) => dispatch({ type: 'kit', next })) as Update<'kit'>,
      loop: ((next) => dispatch({ type: 'loop', next })) as Update<'loop'>,
      sorter: ((next) => dispatch({ type: 'sorter', next })) as Update<'sorter'>,
      cards: ((next) => dispatch({ type: 'cards', next })) as Update<'cards'>,
      warmup: ((next) => dispatch({ type: 'warmup', next })) as Update<'warmup'>,
      scope: ((next) => dispatch({ type: 'scope', next })) as Update<'scope'>,
      contour: ((next) => dispatch({ type: 'contour', next })) as Update<'contour'>,
      tally: ((next) => dispatch({ type: 'tally', next })) as Update<'tally'>,
      parcels: ((next) => dispatch({ type: 'parcels', next })) as Update<'parcels'>,
      bench: ((next) => dispatch({ type: 'bench', next })) as Update<'bench'>,
      gate: ((next) => dispatch({ type: 'gate', next })) as Update<'gate'>,
      ring: ((next) => dispatch({ type: 'ring', next })) as Update<'ring'>,
      lens: ((next) => dispatch({ type: 'lens', next })) as Update<'lens'>,
      tablets: ((next) => dispatch({ type: 'tablets', next })) as Update<'tablets'>,
      ledger: ((next) => dispatch({ type: 'ledger', next })) as Update<'ledger'>,
      lantern: ((next) => dispatch({ type: 'lantern', next })) as Update<'lantern'>,
      twins: ((next) => dispatch({ type: 'twins', next })) as Update<'twins'>,
      embers: ((next) => dispatch({ type: 'embers', next })) as Update<'embers'>,
      glass: ((next) => dispatch({ type: 'glass', next })) as Update<'glass'>,
      flames: ((next) => dispatch({ type: 'flames', next })) as Update<'flames'>,
      roots: ((next) => dispatch({ type: 'roots', next })) as Update<'roots'>,
      winds: ((next) => dispatch({ type: 'winds', next })) as Update<'winds'>,
      loom: ((next) => dispatch({ type: 'loom', next })) as Update<'loom'>,
      spores: ((next) => dispatch({ type: 'spores', next })) as Update<'spores'>,
      circle: ((next) => dispatch({ type: 'circle', next })) as Update<'circle'>,
      totems: ((next) => dispatch({ type: 'totems', next })) as Update<'totems'>,
      pool: ((next) => dispatch({ type: 'pool', next })) as Update<'pool'>,
      cup: ((next) => dispatch({ type: 'cup', next })) as Update<'cup'>,
      duels: ((next) => dispatch({ type: 'duels', next })) as Update<'duels'>,
      dice: ((next) => dispatch({ type: 'dice', next })) as Update<'dice'>,
      toll: ((next) => dispatch({ type: 'toll', next })) as Update<'toll'>,
      drafts: ((next) => dispatch({ type: 'drafts', next })) as Update<'drafts'>,
      stencil: ((next) => dispatch({ type: 'stencil', next })) as Update<'stencil'>,
      courier: ((next) => dispatch({ type: 'courier', next })) as Update<'courier'>,
    }),
    [dispatch],
  );
  const practice = def.points.find((q) => q.kind === 'practice');
  const journal = practice && { label: practice.label, go: () => onGo(practice.id) };
  switch (point.kind) {
    case 'mentor':
      return <Mentor def={def} point={point} p={p} greeted={greeted} onGreeted={onGreeted} visited={visit.visited} onGo={onGo} warmup={visit.warmup} updateWarmup={up.warmup} />;
    case 'resources':
      return <Resources p={p} />;
    case 'lesson':
      return <Lesson place={def.place} p={p} warmup={warmupPassed(kit, visit.warmup)} />;
    case 'practice':
      return <Practice p={p} />;
    case 'archive':
      return <Archive def={def} p={p} />;
    case 'english':
      // A boss's English point prepares the explain criterion's oral (ADR 0022).
      if (kit?.oral) return <OralPrep place={def.place} oral={kit.oral} />;
      return <English place={def.place} p={p} vocabulary={kit?.vocabulary} cards={visit.cards} updateCards={up.cards} warmup={warmupPassed(kit, visit.warmup)} />;
    case 'kit':
      return kit?.setup ? <Kit setup={kit.setup} s={visit.kit} update={up.kit} journal={journal} /> : <Missing point={point} />;
    case 'explorable':
      if (point.widget === 'learningLoop' && kit?.loop) return <LearningLoop loop={kit.loop} s={visit.loop} update={up.loop} journal={journal} />;
      if (point.widget === 'labelSorter' && kit?.sorter) return <LabelSorter sorter={kit.sorter} s={visit.sorter} update={up.sorter} journal={journal} />;
      if (point.widget === 'slopeScope' && kit?.scope) return <SlopeScope scope={kit.scope} s={visit.scope} update={up.scope} journal={journal} />;
      if (point.widget === 'contourTable' && kit?.contour) return <ContourTable contour={kit.contour} s={visit.contour} update={up.contour} journal={journal} />;
      if (point.widget === 'tallyBoard' && kit?.tally) return <TallyBoard tally={kit.tally} s={visit.tally} update={up.tally} journal={journal} />;
      if (point.widget === 'parcelMap' && kit?.parcels) return <ParcelMap parcels={kit.parcels} s={visit.parcels} update={up.parcels} journal={journal} />;
      if (point.widget === 'curveBench' && kit?.bench) return <CurveBench bench={kit.bench} s={visit.bench} update={up.bench} journal={journal} />;
      if (point.widget === 'thresholdGate' && kit?.gate) return <ThresholdGate gate={kit.gate} s={visit.gate} update={up.gate} journal={journal} />;
      if (point.widget === 'sortingRing' && kit?.ring) return <SortingRing ring={kit.ring} s={visit.ring} update={up.ring} journal={journal} />;
      if (point.widget === 'lensStone' && kit?.lens) return <LensStone lens={kit.lens} s={visit.lens} update={up.lens} journal={journal} />;
      if (point.widget === 'reckoningTablets' && kit?.tablets) return <ReckoningTablets tablets={kit.tablets} s={visit.tablets} update={up.tablets} journal={journal} />;
      if (point.widget === 'flawedLedger' && kit?.ledger) return <FlawedLedger ledger={kit.ledger} s={visit.ledger} update={up.ledger} journal={journal} />;
      if (point.widget === 'firstLantern' && kit?.lantern) return <FirstLantern lantern={kit.lantern} s={visit.lantern} update={up.lantern} journal={journal} />;
      if (point.widget === 'twinLanterns' && kit?.twins) return <TwinLanterns twins={kit.twins} s={visit.twins} update={up.twins} journal={journal} />;
      if (point.widget === 'emberReview' && kit?.embers) return <EmberReview embers={kit.embers} s={visit.embers} update={up.embers} journal={journal} />;
      if (point.widget === 'foldingGlass' && kit?.glass) return <FoldingGlass glass={kit.glass} s={visit.glass} update={up.glass} journal={journal} />;
      if (point.widget === 'fourFlames' && kit?.flames) return <FourFlames flames={kit.flames} s={visit.flames} update={up.flames} journal={journal} />;
      if (point.widget === 'rootsOfBlame' && kit?.roots) return <RootsOfBlame roots={kit.roots} s={visit.roots} update={up.roots} journal={journal} />;
      if (point.widget === 'threeWinds' && kit?.winds) return <ThreeWinds winds={kit.winds} s={visit.winds} update={up.winds} journal={journal} />;
      if (point.widget === 'mergeLoom' && kit?.loom) return <MergeLoom loom={kit.loom} s={visit.loom} update={up.loom} journal={journal} />;
      if (point.widget === 'sporeField' && kit?.spores) return <SporeField spores={kit.spores} s={visit.spores} update={up.spores} journal={journal} />;
      if (point.widget === 'gazingCircle' && kit?.circle) return <GazingCircle circle={kit.circle} s={visit.circle} update={up.circle} journal={journal} />;
      if (point.widget === 'fourTotems' && kit?.totems) return <FourTotems totems={kit.totems} s={visit.totems} update={up.totems} journal={journal} />;
      if (point.widget === 'moonPool' && kit?.pool) return <MoonPool pool={kit.pool} s={visit.pool} update={up.pool} journal={journal} />;
      if (point.widget === 'duellingHeads' && kit?.duels) return <DuellingHeads duels={kit.duels} s={visit.duels} update={up.duels} journal={journal} />;
      if (point.widget === 'silverCup' && kit?.cup) return <SilverCup cup={kit.cup} s={visit.cup} update={up.cup} journal={journal} />;
      if (point.widget === 'loadedDice' && kit?.dice) return <LoadedDice dice={kit.dice} s={visit.dice} update={up.dice} journal={journal} />;
      if (point.widget === 'tollScale' && kit?.toll) return <TollScale toll={kit.toll} s={visit.toll} update={up.toll} journal={journal} />;
      if (point.widget === 'proofDesk' && kit?.drafts) return <ProofDesk drafts={kit.drafts} s={visit.drafts} update={up.drafts} journal={journal} />;
      if (point.widget === 'stencilPress' && kit?.stencil) return <StencilPress stencil={kit.stencil} s={visit.stencil} update={up.stencil} journal={journal} />;
      if (point.widget === 'courierWindow' && kit?.courier) return <CourierWindow courier={kit.courier} s={visit.courier} update={up.courier} journal={journal} />;
      return <Missing point={point} />;
  }
}

/** A point whose study material is missing (a test keeps this from happening): it still opens, and says so. */
function Missing({ point }: { point: InteriorPoint }) {
  return (
    <>
      <h2 id="ipanel-title">{point.label}</h2>
      <p>{point.hint}</p>
      <p className="coming-soon">Nothing is laid out here yet.</p>
    </>
  );
}
