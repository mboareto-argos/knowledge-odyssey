import { useEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import { createPortal } from 'react-dom';

import { heroWearing } from '../art/v2/gear';
import { portraitWearing } from '../art/v2/portrait';
import type { GlyphName } from '../art/v2/ui';
import { JOURNEY } from '../content/journey';
import { worldUnlocked } from '../domain/progress';
import type { GearSlot } from '../content/items';
import { MASTERY, SKILL_LEVELS } from '../content/skills';
import { Glyph, ItemIcon, PixelCanvas, SlotOutline } from './PixelArt';
import { GuidePages } from './opening/GuidePages';
import { Medal, SkillsTab } from './SkillTree';
import { SoundSettings } from './SoundControls';
import { useApp } from './store';
import { hud, inventory, itemUsable, skillTree, STATE_LABEL, type InventoryView, type ItemView, type SlotView } from './viewModel';

const TABS = [
  { id: 'character', label: 'Character', icon: 'character' },
  { id: 'inventory', label: 'Inventory', icon: 'pack' },
  { id: 'skills', label: 'Skills', icon: 'skills' },
  { id: 'guide', label: 'Guide', icon: 'guide' },
] as const satisfies readonly { id: string; label: string; icon: GlyphName }[];
export type MenuTab = (typeof TABS)[number]['id'];

/** The HUD button that opens the player menu. */
export function MenuButton() {
  const [tab, setTab] = useState<MenuTab | null>(null);
  const ledger = useApp((s) => s.ledger);
  const equipped = useApp((s) => s.equipped);
  const inv = useMemo(() => inventory(JOURNEY, ledger, equipped), [ledger, equipped]);
  return (
    <>
      <button type="button" className="hud-btn" onClick={() => setTab('character')} aria-haspopup="dialog" title="Character, inventory and skills">
        <Glyph name="pack" scale={2} />
        Menu
        {inv.held > 0 && <span className="count">{inv.held}</span>}
      </button>
      {/* At the top of the page, above the HUD and world strip (the HUD has its own stacking level). */}
      {tab && createPortal(<PlayerMenu tab={tab} onTab={setTab} onClose={() => setTab(null)} />, document.body)}
    </>
  );
}

/**
 * The player menu: who the explorer is and what they carry. Tabs for the
 * character (with the gear worn), the inventory and the skill tree; more tabs
 * (quest log, achievements) fit here later.
 */
function PlayerMenu({ tab, onTab, onClose }: { tab: MenuTab; onTab(t: MenuTab): void; onClose(): void }) {
  const name = useApp((s) => s.name);
  const demo = useApp((s) => s.ledger.hasDemo);
  const [skill, setSkill] = useState<string | null>(null);
  const [item, setItem] = useState<string | null>(null);
  const [picker, setPicker] = useState<GearSlot | null>(null);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);

  useEffect(() => {
    const { setOverlay } = useApp.getState();
    setOverlay('menu', true);
    return () => setOverlay('menu', false);
  }, []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (e.key !== 'Escape' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT') return;
      // Esc steps back: closes a slot picker, or goes from a chosen skill or item to the list, then closes.
      if (tab === 'character' && picker) {
        setPicker(null);
        document.getElementById(`slot-${picker}`)?.focus();
      } else if (tab === 'skills' && skill) setSkill(null);
      else if (tab === 'inventory' && item) setItem(null);
      else onClose();
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [tab, skill, item, picker, onClose]);

  const showOnMap = (place: string, world: string) => {
    const s = useApp.getState();
    onClose();
    if (s.view !== world) s.openWorld(world);
    s.select(place);
  };
  /** Arrow keys move between tabs (the tab list is one stop for Tab). */
  const onTabKey = (e: ReactKeyboardEvent, i: number) => {
    const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    const to = e.key === 'Home' ? 0 : e.key === 'End' ? TABS.length - 1 : (i + step + TABS.length) % TABS.length;
    if (!step && e.key !== 'Home' && e.key !== 'End') return;
    e.preventDefault();
    onTab(TABS[to]!.id);
    tabs.current[to]?.focus();
  };

  return (
    <div className="menu-screen" role="dialog" aria-modal="true" aria-labelledby="menu-title">
      <div className="menu-card">
        <i className="stud tl" aria-hidden="true" />
        <i className="stud tr" aria-hidden="true" />
        <i className="stud bl" aria-hidden="true" />
        <i className="stud br" aria-hidden="true" />
        <header className="menu-head">
          <div className="menu-title plaque">
            <span className="kicker">Explorer</span>
            <h2 id="menu-title">{name}</h2>
          </div>
          <div className="menu-tabs" role="tablist" aria-label="Player menu">
            {TABS.map((t, i) => (
              <button
                key={t.id}
                ref={(el) => {
                  tabs.current[i] = el;
                }}
                type="button"
                role="tab"
                id={`tab-${t.id}`}
                aria-selected={tab === t.id}
                aria-controls={`panel-${t.id}`}
                tabIndex={tab === t.id ? 0 : -1}
                className={tab === t.id ? 'active' : ''}
                onClick={() => onTab(t.id)}
                onKeyDown={(e) => onTabKey(e, i)}
              >
                <Glyph name={t.icon} scale={2} />
                <span>{t.label}</span>
              </button>
            ))}
          </div>
          {demo && <span className="demo-tag">Includes demo data</span>}
          <button type="button" className="close" onClick={onClose} aria-label="Close the menu" autoFocus>
            ×
          </button>
        </header>
        <div className="menu-body" role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`}>
          {tab === 'character' && <CharacterTab picker={picker} onPicker={setPicker} onInventory={() => onTab('inventory')} />}
          {tab === 'inventory' && (
            <InventoryTab
              selected={item}
              onSelect={setItem}
              onShow={showOnMap}
              onUse={(id) => {
                onClose();
                useApp.getState().useItem(id);
              }}
            />
          )}
          {tab === 'skills' && <SkillsTab selected={skill} onSelect={setSkill} onShow={showOnMap} />}
          {tab === 'guide' && <GuideTab onClose={onClose} />}
        </div>
      </div>
    </div>
  );
}

// ── Character ──

/** Where each slot sits around the portrait: three on the left, two on the right. */
const SLOT_SIDE: Readonly<Record<GearSlot, 'left' | 'right'>> = { head: 'left', body: 'left', hands: 'left', tool: 'right', feet: 'right' };

function CharacterTab({ picker, onPicker, onInventory }: { picker: GearSlot | null; onPicker(s: GearSlot | null): void; onInventory(): void }) {
  const ledger = useApp((s) => s.ledger);
  const name = useApp((s) => s.name);
  const equipped = useApp((s) => s.equipped);
  const h = hud(JOURNEY, ledger, name);
  const inv = useMemo(() => inventory(JOURNEY, ledger, equipped), [ledger, equipped]);
  const tree = useMemo(() => skillTree(JOURNEY, ledger), [ledger]);
  const pct = h.xpNext === null ? 100 : Math.round(h.levelProgress * 100);
  const side = (s: 'left' | 'right') =>
    inv.slots
      .filter((x) => SLOT_SIDE[x.slot] === s)
      .map((x) => <GearSlotView key={x.slot} slot={x} side={s} open={picker === x.slot} onOpen={(o) => onPicker(o ? x.slot : null)} />);

  return (
    <div className="tab-panel character">
      <section className="doll" aria-label="Your explorer and the gear worn">
        <div className="doll-grid">
          <div className="doll-side left">{side('left')}</div>
          <Portrait looks={inv.looks} />
          <div className="doll-side right">{side('right')}</div>
        </div>
        <p className="small muted doll-note">
          <OnMap looks={inv.looks} />
          {inv.looks.length ? 'Your gear shows on the map too.' : 'Gear you earn will show here and on the map.'}
        </p>
      </section>

      <section className="sheet frame-inset" aria-label="Your progress">
        <header className="sheet-head">
          <Glyph name="level" scale={4} />
          <div>
            <span className="kicker">Level {h.level}</span>
            <h3>{h.title}</h3>
          </div>
        </header>
        <div className="bar xp" role="progressbar" aria-label="XP to the next level" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
          <span style={{ width: `${pct}%` }} />
        </div>
        <ul className="stat-grid">
          <Stat icon="xp" label="XP" value={`${h.xp}`} note={h.xpNext === null ? 'Top level' : `${h.xpNext - h.xp} to level ${h.level + 1}`} />
          <Stat icon="places" label="Places" value={`${h.completed}/${h.total}`} note="completed" />
          <Stat icon="worlds" label="Worlds" value={`${h.worldsCleared}/${JOURNEY.worlds.length}`} note="cleared" />
          <Stat icon="items" label="Items" value={`${inv.held}/${inv.total}`} note="found" />
          <li className="stat wide">
            <Glyph name="mastery" scale={3} />
            <span className="stat-label">Mastery</span>
            <span className="stat-medals">
              {SKILL_LEVELS.map((l) => (
                <span key={l} title={`${MASTERY[l].name}: ${MASTERY[l].meaning}`}>
                  <Medal level={l} /> <b>{tree.reached[l]}</b> <span className="small muted">{MASTERY[l].name}</span>
                </span>
              ))}
            </span>
          </li>
        </ul>
        <button type="button" className="ghost sheet-more" onClick={onInventory}>
          Open the inventory →
        </button>
      </section>
    </div>
  );
}

function Stat({ icon, label, value, note }: { icon: GlyphName; label: string; value: string; note: string }) {
  return (
    <li className="stat">
      <Glyph name={icon} scale={3} />
      <span className="stat-label">{label}</span>
      <span className="stat-value">{value}</span>
      <span className="stat-note small muted">{note}</span>
    </li>
  );
}

/** A gear slot beside the portrait; it opens a picker of the gear held for it. */
function GearSlotView({ slot: s, side, open, onOpen }: { slot: SlotView; side: 'left' | 'right'; open: boolean; onOpen(open: boolean): void }) {
  const equip = useApp((st) => st.equip);
  const btn = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const onOpenRef = useRef(onOpen);
  onOpenRef.current = onOpen;
  const close = (focus: boolean) => {
    onOpen(false);
    if (focus) btn.current?.focus();
  };
  useEffect(() => {
    if (!open) return;
    menu.current?.querySelector<HTMLElement>('[role="menuitemradio"]')?.focus();
    const away = (e: PointerEvent) => {
      const t = e.target as Node;
      if (!menu.current?.contains(t) && !btn.current?.contains(t)) onOpenRef.current(false);
    };
    document.addEventListener('pointerdown', away);
    return () => document.removeEventListener('pointerdown', away);
  }, [open]);
  const onMenuKey = (e: ReactKeyboardEvent) => {
    const items = [...(menu.current?.querySelectorAll<HTMLElement>('[role="menuitemradio"]') ?? [])];
    const i = items.indexOf(document.activeElement as HTMLElement);
    const step = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
    if (step && items.length) {
      e.preventDefault();
      items[(i + step + items.length) % items.length]!.focus();
    } else if (e.key === 'Tab') close(false);
  };
  const choose = (id: string | null) => {
    equip(s.slot, id);
    close(true);
  };
  const label = `${s.label}: ${s.worn ? s.worn.name : 'empty'}`;

  return (
    <div className={`gear-slot ${side} slot-${s.slot}`}>
      <button
        ref={btn}
        id={`slot-${s.slot}`}
        type="button"
        className={`slot-btn ${s.worn ? 'filled' : 'empty'} ${open ? 'open' : ''}`}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={label}
        title={label}
        onClick={() => onOpen(!open)}
      >
        {s.worn ? <ItemIcon look={s.worn.look} scale={4} /> : <SlotOutline slot={s.slot} scale={4} />}
        {s.choices.length > 1 && <span className="slot-count">{s.choices.length}</span>}
      </button>
      <span className="slot-name" aria-hidden="true">
        {s.label}
      </span>
      {open && (
        <div ref={menu} className="slot-picker" role="menu" aria-label={`${s.label} gear`} onKeyDown={onMenuKey}>
          <p className="picker-title">{s.label}</p>
          {s.choices.map((c) => (
            <button key={c.id} type="button" role="menuitemradio" aria-checked={c.worn} className={c.worn ? 'on' : ''} onClick={() => choose(c.id)}>
              <ItemIcon look={c.look} scale={2} />
              <span>{c.name}</span>
              {c.worn && <em>Worn</em>}
            </button>
          ))}
          {s.choices.length > 0 && (
            <button type="button" role="menuitemradio" aria-checked={!s.worn} className={!s.worn ? 'on' : ''} onClick={() => choose(null)}>
              <SlotOutline slot={s.slot} scale={2} />
              <span>Nothing</span>
            </button>
          )}
          {s.missing.map((m) => (
            <div key={m.id} className="picker-missing">
              <ItemIcon look={m.look} held={false} scale={2} />
              <span>
                <b>{m.name}</b>
                <span className="small muted">{m.how}</span>
              </span>
            </div>
          ))}
          {!s.choices.length && (
            <button type="button" role="menuitemradio" aria-checked={true} className="picker-close" onClick={() => close(true)}>
              <span>Nothing to wear here yet</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}

/** The explorer's detailed portrait, breathing, wearing the gear; the map sprite beside it. */
function Portrait({ looks }: { looks: readonly string[] }) {
  const frames = portraitWearing(looks);
  const frame = useBreath();
  const label = looks.length ? `Your explorer, wearing ${looks.length} piece${looks.length > 1 ? 's' : ''} of gear` : 'Your explorer, in travelling clothes';
  return (
    <div className="stage">
      <PixelCanvas buf={frames[frame]!} scale={4} className="portrait" label={label} />
      <div className="pedestal" aria-hidden="true" />
    </div>
  );
}

/** The explorer as the map draws it. */
function OnMap({ looks }: { looks: readonly string[] }) {
  const frame = useBreath();
  return <PixelCanvas buf={heroWearing(looks).idle.down[frame]!} scale={2} className="on-map" />;
}

/** A two-frame idle loop shared by the menu's figures (still with reduced motion). */
function useBreath(): number {
  const [frame, setFrame] = useState(0);
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const t = setInterval(() => setFrame((f) => 1 - f), 700);
    return () => clearInterval(t);
  }, []);
  return frame;
}

// ── Inventory ──

function InventoryTab({ selected, onSelect, onShow, onUse }: { selected: string | null; onSelect(id: string | null): void; onShow(place: string, world: string): void; onUse(id: string): void }) {
  const ledger = useApp((s) => s.ledger);
  const equipped = useApp((s) => s.equipped);
  const inv: InventoryView = useMemo(() => inventory(JOURNEY, ledger, equipped), [ledger, equipped]);
  const all = [...inv.gear, ...inv.relics];
  const item = all.find((i) => i.id === selected) ?? null;
  const [hover, setHover] = useState<string | null>(null);
  const caption = all.find((i) => i.id === (hover ?? selected));

  const grid = (title: string, icon: GlyphName, hint: string, items: readonly ItemView[]) => (
    <section className="item-section" aria-label={title}>
      <h3 className="section-title">
        <Glyph name={icon} scale={2} /> {title} <span className="section-count">{items.filter((i) => i.held).length}/{items.length}</span>
      </h3>
      <p className="small muted">{hint}</p>
      <ul className="slot-grid">
        {items.map((i) => (
          <li key={i.id}>
            <button
              type="button"
              className={`inv-slot ${i.kind} ${i.held ? 'held' : 'unknown'} ${i.id === selected ? 'active' : ''} ${i.worn ? 'worn' : ''}`}
              onClick={() => onSelect(i.id)}
              onMouseEnter={() => setHover(i.id)}
              onMouseLeave={() => setHover(null)}
              onFocus={() => setHover(i.id)}
              onBlur={() => setHover(null)}
              aria-current={i.id === selected ? 'true' : undefined}
              aria-label={`${i.name}${i.held ? '' : ' (not found yet)'}${i.worn ? ', worn' : ''}`}
              title={i.held ? i.name : `${i.name} — not found yet`}
            >
              <ItemIcon look={i.look} held={i.held} scale={4} />
              {i.worn && (
                <span className="worn-badge" aria-hidden="true">
                  E
                </span>
              )}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );

  return (
    <div className={`tab-panel split ${item ? 'has-detail' : ''}`}>
      <div className="split-body">
        <div className="split-list inventory-list">
          {grid('Gear', 'items', 'Earned with Silver mastery. Each piece opens optional places, and you can wear it.', inv.gear)}
          {grid('Relics', 'mastery', 'One for each guardian you defeat: the key to the next world.', inv.relics)}
          <p className="slot-caption" aria-hidden="true">
            {caption ? (
              <>
                <b>{caption.name}</b> <span className="muted">{caption.held ? (caption.kind === 'relic' ? 'Relic' : `Gear · ${caption.slotLabel}`) : 'Not found yet'}</span>
              </>
            ) : (
              <span className="muted">Point at an item to see its name.</span>
            )}
          </p>
          <p className="legend-line small muted">
            <i className="key gear" /> Gear <i className="key relic" /> Relic <i className="key unknown" /> Not found yet <span className="worn-badge static">E</span> Worn
          </p>
        </div>
        {item ? (
          <ItemDetail key={item.id} item={item} onBack={() => onSelect(null)} onShow={onShow} onUse={onUse} />
        ) : (
          <aside className="item-detail split-detail empty">
            <div className="detail-card ornate">
              <p className="muted">Choose an item to see what it does and how to earn it.</p>
              <p className="small muted">
                Items are never bought or dropped at random. Each one comes from something you proved: a guardian defeated, or a level of skill mastery written up with evidence.
              </p>
            </div>
          </aside>
        )}
      </div>
    </div>
  );
}

function ItemDetail({ item, onBack, onShow, onUse }: { item: ItemView; onBack(): void; onShow(place: string, world: string): void; onUse(id: string): void }) {
  const equip = useApp((s) => s.equip);
  const progress = useApp((s) => s.progress);
  return (
    <article className="item-detail split-detail" aria-labelledby="item-title">
      <button type="button" className="ghost back" onClick={onBack}>
        ← All items
      </button>
      <div className={`detail-card ornate ${item.kind}`}>
      <div className="item-hero">
        <span className={`medallion ${item.kind} ${item.held ? 'held' : 'unknown'}`}>
          <ItemIcon look={item.look} held={item.held} scale={6} />
        </span>
        <div>
          <span className="kicker">{item.kind === 'relic' ? 'Relic' : `Gear · ${item.slotLabel}`}</span>
          <h2 id="item-title">{item.name}</h2>
          <p className={`status-chip ${item.held ? (item.worn ? 'worn' : 'held') : 'unknown'}`}>
            {item.held ? (item.worn ? 'In your pack · worn' : 'In your pack') : 'Not found yet'}
            {item.demo && <span className="demo-tag"> · demo data</span>}
          </p>
        </div>
      </div>
      <p>{item.summary}</p>

      <h3>What it does</h3>
      <p>{item.purpose}</p>

      <h3>{item.held ? 'Earned by' : 'How to earn it'}</h3>
      <p>{item.how}</p>

      {item.opens.length > 0 && (
        <>
          <h3>Opens</h3>
          <ul className="skill-places">
            {item.opens.map((p) => (
              <li key={p.id}>
                <span>
                  {p.title} <span className={`small state-${p.state}`}>· {STATE_LABEL[p.state]}</span>
                </span>
                <button type="button" className="ghost" onClick={() => onShow(p.id, p.world)} disabled={!worldUnlocked(JOURNEY, progress, p.world)}>
                  Show on map
                </button>
              </li>
            ))}
          </ul>
          <p className="small muted">An optional place: the main path never needs this item.</p>
        </>
      )}
      {item.opensWorld && (
        <>
          <h3>Opens</h3>
          <p>{item.opensWorld}</p>
        </>
      )}

      {item.held && (item.kind === 'gear' || item.opensWorld) && (
        <div className="form-row item-actions">
          <span className="small muted">{item.kind === 'gear' ? 'Use it to see the way it opens; wear it to change how your explorer looks.' : 'Use it to see the world it opens.'}</span>
          <span className="buttons">
            {item.kind === 'gear' && item.slot && (
              <button type="button" className="ghost" onClick={() => equip(item.slot!, item.worn ? null : item.id)}>
                {item.worn ? 'Take off' : 'Wear'}
              </button>
            )}
            <button type="button" className="small-primary" onClick={() => onUse(item.id)} disabled={!itemUsable(JOURNEY, item, progress)}>
              Use
            </button>
          </span>
        </div>
      )}
      </div>
    </article>
  );
}


/** How the journey works, and the Chronicler's tours to see again (ADR 0030). */
function GuideTab({ onClose }: { onClose(): void }) {
  const s = useApp();
  const [noted, setNoted] = useState(false);
  return (
    <div className="guide-tab">
      <GuidePages />
      <h3 className="guide-tours-title">The Chronicler’s tours</h3>
      <div className="save-actions">
        <button
          type="button"
          className="ghost"
          disabled={s.interior !== null}
          onClick={() => {
            onClose();
            s.startTour('map');
          }}
        >
          Show the map tour
        </button>
        <button
          type="button"
          className="ghost"
          disabled={noted || !s.toursSeen.room}
          onClick={() => {
            s.setToursSeen({ ...s.toursSeen, room: false });
            setNoted(true);
          }}
        >
          Show the room tour in the next room
        </button>
      </div>
      {(noted || !s.toursSeen.room) && (
        <p className="ok small" role="status">
          The room tour will play in the next place you enter.
        </p>
      )}
      <SoundSettings />
    </div>
  );
}
