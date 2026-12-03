import { useEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import { createPortal } from 'react-dom';

import { heroWearing } from '../art/v2/gear';
import type { Facing } from '../art/sprites/character';
import { JOURNEY } from '../content/journey';
import { worldUnlocked, type Progress } from '../domain/progress';
import type { GearSlot } from '../content/items';
import { MASTERY, SKILL_LEVELS } from '../content/skills';
import { ItemIcon, PixelCanvas } from './PixelArt';
import { Medal, SkillsTab } from './SkillTree';
import { useApp } from './store';
import { hud, inventory, skillTree, STATE_LABEL, type InventoryView, type ItemView } from './viewModel';

const TABS = [
  { id: 'character', label: 'Character' },
  { id: 'inventory', label: 'Inventory' },
  { id: 'skills', label: 'Skills' },
] as const;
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
        <span className="pack-icon" aria-hidden="true" />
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
      // Esc steps back: from a chosen skill or item to the list, then closes.
      if (tab === 'skills' && skill) setSkill(null);
      else if (tab === 'inventory' && item) setItem(null);
      else onClose();
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [tab, skill, item, onClose]);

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
        <header className="menu-head">
          <div className="menu-title">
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
                {t.label}
              </button>
            ))}
          </div>
          {demo && <span className="demo-tag">Includes demo data</span>}
          <button type="button" className="close" onClick={onClose} aria-label="Close the menu" autoFocus>
            ×
          </button>
        </header>
        <div className="menu-body" role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`}>
          {tab === 'character' && <CharacterTab onInventory={() => onTab('inventory')} />}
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
        </div>
      </div>
    </div>
  );
}

// ── Character ──

const TURN: readonly Facing[] = ['down', 'left', 'up', 'right'];

function CharacterTab({ onInventory }: { onInventory(): void }) {
  const ledger = useApp((s) => s.ledger);
  const name = useApp((s) => s.name);
  const equipped = useApp((s) => s.equipped);
  const equip = useApp((s) => s.equip);
  const h = hud(JOURNEY, ledger, name);
  const inv = useMemo(() => inventory(JOURNEY, ledger, equipped), [ledger, equipped]);
  const tree = useMemo(() => skillTree(JOURNEY, ledger), [ledger]);
  const [facing, setFacing] = useState(0);
  const pct = h.xpNext === null ? 100 : Math.round(h.levelProgress * 100);

  return (
    <div className="tab-panel character">
      <section className="avatar" aria-label="Your explorer">
        <Avatar looks={inv.looks} facing={TURN[facing]!} />
        <div className="turn">
          <button type="button" className="ghost" onClick={() => setFacing((facing + 3) % 4)} aria-label="Turn left">
            ◀
          </button>
          <button type="button" className="ghost" onClick={() => setFacing((facing + 1) % 4)} aria-label="Turn right">
            ▶
          </button>
        </div>
        <p className="small muted">{inv.looks.length ? 'Your gear shows on the map too.' : 'Gear you earn will show here and on the map.'}</p>
      </section>

      <section className="sheet">
        <div className="sheet-level">
          <span className="lvl">Lv {h.level}</span>
          <span>{h.title}</span>
        </div>
        <div className="bar xp" role="progressbar" aria-label="XP to the next level" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
          <span style={{ width: `${pct}%` }} />
        </div>
        <p className="small muted">{h.xpNext === null ? `${h.xp} XP — top level` : `${h.xp} / ${h.xpNext} XP`}</p>
        <dl className="facts sheet-facts">
          <dt>Places</dt>
          <dd>
            {h.completed}/{h.total} completed
          </dd>
          <dt>Worlds</dt>
          <dd>
            {h.worldsCleared}/{JOURNEY.worlds.length} cleared
          </dd>
          <dt>Items</dt>
          <dd>
            {inv.held}/{inv.total} found
          </dd>
          <dt>Mastery</dt>
          <dd className="sheet-medals">
            {SKILL_LEVELS.map((l) => (
              <span key={l}>
                <Medal level={l} /> {tree.reached[l]} {MASTERY[l].name}
              </span>
            ))}
          </dd>
        </dl>

        <h3>Equipment</h3>
        <ul className="slots">
          {inv.slots.map((s) => (
            <li key={s.slot} className={s.worn ? 'filled' : ''}>
              <span className="slot-icon">{s.worn ? <ItemIcon look={s.worn.look} /> : <i className="empty-slot" aria-hidden="true" />}</span>
              <label htmlFor={`slot-${s.slot}`} className="slot-label">
                {s.label}
              </label>
              {s.choices.length ? (
                <select id={`slot-${s.slot}`} value={s.worn?.id ?? ''} onChange={(e) => equip(s.slot as GearSlot, e.target.value || null)}>
                  <option value="">Nothing</option>
                  {s.choices.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              ) : (
                <span id={`slot-${s.slot}`} className="small muted">
                  Empty
                </span>
              )}
            </li>
          ))}
        </ul>
        <button type="button" className="ghost" onClick={onInventory}>
          See all items →
        </button>
      </section>
    </div>
  );
}

/** The explorer drawn large, breathing, wearing the gear. */
function Avatar({ looks, facing }: { looks: readonly string[]; facing: Facing }) {
  const sheet = heroWearing(looks);
  const [frame, setFrame] = useState(0);
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const t = setInterval(() => setFrame((f) => 1 - f), 520);
    return () => clearInterval(t);
  }, []);
  const label = looks.length ? `Your explorer, wearing ${looks.length} piece${looks.length > 1 ? 's' : ''} of gear` : 'Your explorer, in travelling clothes';
  return (
    <div className="avatar-stage">
      <PixelCanvas buf={sheet.idle[facing][frame]!} scale={7} label={label} />
    </div>
  );
}

// ── Inventory ──

function InventoryTab({ selected, onSelect, onShow, onUse }: { selected: string | null; onSelect(id: string | null): void; onShow(place: string, world: string): void; onUse(id: string): void }) {
  const ledger = useApp((s) => s.ledger);
  const equipped = useApp((s) => s.equipped);
  const inv: InventoryView = useMemo(() => inventory(JOURNEY, ledger, equipped), [ledger, equipped]);
  const item = [...inv.gear, ...inv.relics].find((i) => i.id === selected) ?? null;

  const grid = (title: string, hint: string, items: readonly ItemView[]) => (
    <section className="item-section" aria-label={title}>
      <h3>
        {title} <span className="muted small">· {items.filter((i) => i.held).length}/{items.length}</span>
      </h3>
      <p className="small muted">{hint}</p>
      <ul className="item-grid">
        {items.map((i) => (
          <li key={i.id}>
            <button
              type="button"
              className={`item-tile ${i.held ? 'held' : 'unknown'} ${i.id === selected ? 'active' : ''}`}
              onClick={() => onSelect(i.id)}
              aria-current={i.id === selected ? 'true' : undefined}
              aria-label={`${i.name}${i.held ? '' : ' (not found yet)'}${i.worn ? ', worn' : ''}`}
            >
              <ItemIcon look={i.look} held={i.held} scale={4} />
              <span className="item-name">{i.name}</span>
              {i.worn && <span className="worn-tag">Worn</span>}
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
          {grid('Gear', 'Earned with Silver mastery. Each piece opens optional places, and you can wear it.', inv.gear)}
          {grid('Relics', 'One for each guardian you defeat: the key to the next world.', inv.relics)}
        </div>
        {item ? (
          <ItemDetail key={item.id} item={item} onBack={() => onSelect(null)} onShow={onShow} onUse={onUse} />
        ) : (
          <aside className="item-detail split-detail empty">
            <p className="muted">Choose an item to see what it does and how to earn it.</p>
            <p className="small muted">
              Items are never bought or dropped at random. Each one comes from something you proved: a guardian defeated, or a level of skill mastery written up with evidence.
            </p>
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
      <div className="item-hero">
        <ItemIcon look={item.look} held={item.held} scale={7} />
        <div>
          <span className="kicker">{item.kind === 'relic' ? 'Relic' : `Gear · ${item.slotLabel}`}</span>
          <h2 id="item-title">{item.name}</h2>
          <p className={`small ${item.held ? 'ok' : 'muted'}`}>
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
            <button type="button" className="small-primary" onClick={() => onUse(item.id)} disabled={!usable(item, progress)}>
              Use
            </button>
          </span>
        </div>
      )}
    </article>
  );
}

/** An item can be used once the map it plays on is open. */
function usable(item: ItemView, progress: Progress): boolean {
  return item.kind === 'relic' || item.opens.some((p) => worldUnlocked(JOURNEY, progress, p.world));
}
