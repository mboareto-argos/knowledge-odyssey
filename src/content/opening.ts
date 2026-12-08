import { ACTIVITY_XP, BOSS_PASS_LEVEL, EVIDENCE_MIN_CHARS, RUBRIC_LABEL, RUBRIC_LEVELS } from './balance';
import { GEAR_SLOTS, ITEMS } from './items';
import { JOURNEY } from './journey';
import { LEARNER } from './learner';
import { MASTERY, SKILL_GROUPS, SKILL_LEVELS, SKILLS } from './skills';

/**
 * The words of the opening (ADR 0030): the title's tagline, the Chronicler's
 * prologue, the name step and the guide. Numbers are read from the journey, so
 * the text cannot drift from the content.
 */
export const TAGLINE = 'A year-long journey from engineer to AI engineer.';

/** The narrator who keeps the journal of the Odyssey. */
export const CHRONICLER = 'The Chronicler';

/** One panel of the prologue: what the scene shows (for art and screen readers) and what is said. */
export interface ProloguePanel {
  readonly scene: string;
  readonly text: string;
}

export const PROLOGUE: readonly ProloguePanel[] = [
  {
    scene: 'A stone gate at the end of a road; beyond it, mist and six shapes on the horizon.',
    text: 'Beyond the gate lie six worlds, each one built on the last.',
  },
  {
    scene: 'A sweep across the six worlds and their landmarks.',
    text: 'Fields where numbers hold the ground together. A forest that learns. A city of scribes, islands of agents, an empire of machines — and, at the edge, what no one knows yet.',
  },
  {
    scene: 'Six guardians in a row, one for each world.',
    text: 'Each world ends at a guardian. None of them can be talked past. They yield only to what you can show.',
  },
  {
    scene: 'The explorer at night, before screens of logs and running services, then standing up with a hat and a lantern.',
    text: 'You are an engineer. You have built systems that never sleep. Now you set out to understand the minds you will build next.',
  },
  {
    scene: 'The Chronicler, with a large open book that writes itself.',
    text: 'I keep the journal of the Odyssey. I write down only what you prove — a notebook, a result, an explanation in your own words. No shortcut ever reaches these pages.',
  },
  {
    scene: 'The explorer on the road; ahead, the fire of the first camp is lit.',
    text: 'A year, a little every day. The first camp is lit. Your Odyssey begins.',
  },
];

/** The name step comes after this many panels; the rest follows the name. */
export const NAME_AFTER = 5;

export const NAME_QUESTION = 'How shall the journal call you?';
export const written = (name: string, title: string, level: number) => `Then it is written: ${name}, ${title}, level ${level}.`;

const placesPerWorld = Math.round(JOURNEY.nodes.length / JOURNEY.worlds.length);
const xps = Object.entries(ACTIVITY_XP).filter(([k]) => k !== 'bossPassed').map(([, v]) => v);
const bossRubric = JOURNEY.nodes.find((n) => n.kind === 'boss')?.rubric ?? [];
const relics = ITEMS.filter((i) => i.kind === 'relic').length;
const gear = ITEMS.filter((i) => i.kind === 'gear').length;
const list = (xs: readonly string[]) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`);

/** A page of the guide, How the journey works. */
export interface GuidePage {
  readonly id: string;
  readonly title: string;
  readonly lines: readonly string[];
}

export const GUIDE: readonly GuidePage[] = [
  {
    id: 'journey',
    title: 'The journey',
    lines: [
      `${JOURNEY.worlds.length} worlds and ${JOURNEY.nodes.length} places, about ${placesPerWorld} to a world, from the maths underneath to AI systems in production.`,
      'Each world opens with a checkpoint camp, then two main places, a side place, a discovery and a challenge, and ends at a boss that opens the next world.',
      'Places open in order on the map: lit ones are open, locked ones open as you finish what comes before.',
      `About a year at ${LEARNER.session}.`,
    ],
  },
  {
    id: 'place',
    title: 'A place',
    lines: [
      'Open a place on the map and step inside. Its mentor has the steps, a suggested route and a warm-up.',
      'Required steps complete the place; mastery steps master it. Some steps are recorded in labelled parts.',
      `You earn XP only for the evidence you record — ${Math.min(...xps)} to ${Math.max(...xps)} XP a step, paid once: a notebook, a result, an explanation in your own words (at least ${EVIDENCE_MIN_CHARS} characters).`,
      `Checks ask whether you can do it without help, on the scale ${list(RUBRIC_LEVELS.map((l) => RUBRIC_LABEL[l].split(' — ')[0]!))}. They pay no XP; they guide what to review.`,
    ],
  },
  {
    id: 'skills',
    title: 'Skills and mastery',
    lines: [
      `${SKILLS.length} skills in ${SKILL_GROUPS.length} groups, drawn as a tree in the player menu.`,
      `Each skill has three levels — ${list(SKILL_LEVELS.map((l) => MASTERY[l].name))}: explain it, then solve and implement, then teach, compare and defend.`,
      'Mastery is proven with evidence of its own, never bought with XP.',
    ],
  },
  {
    id: 'bosses',
    title: 'Bosses',
    lines: [
      `A boss opens when its world's required places are done. It asks you to show ${bossRubric.length} things: ${list(bossRubric.map((c) => c.label.toLowerCase()))}.`,
      `Rate each one honestly and give the evidence; every one must reach "${RUBRIC_LABEL[BOSS_PASS_LEVEL]}". A win pays ${ACTIVITY_XP.bossPassed} XP.`,
      'Not yet? Every attempt is kept, and you can try again whenever you are ready.',
    ],
  },
  {
    id: 'items',
    title: 'Items and gear',
    lines: [
      `${relics} relics, one from each boss, and ${gear} pieces of gear, earned by Silver mastery, for ${GEAR_SLOTS.length} slots.`,
      'Gear changes how the explorer looks, and each piece opens an optional place in its world.',
      'Use an item from the hotbar (1–9) or the inventory to see what it opens.',
    ],
  },
  {
    id: 'tutor',
    title: 'Your AI tutor',
    lines: [
      'Lesson points hold prompts ready to copy into the AI assistant you use. They are sized to a study session and adapt to the checks you have marked.',
      'Nothing is sent from here: the game only keeps what you record.',
      'Ask the tutor to quiz you and to push back. The evidence you record is still yours to write.',
    ],
  },
  {
    id: 'english',
    title: 'English',
    lines: [
      `Every place but the boss has an English step among its mastery steps — reading, listening, speaking or writing about what you studied, ${ACTIVITY_XP.englishPractice} XP; a challenge asks for a technical presentation (${ACTIVITY_XP.englishPresentation} XP).`,
      'Explaining it without notes, in English, is the last test that you understood it.',
    ],
  },
  {
    id: 'save',
    title: 'Your save',
    lines: [
      'Your progress is saved in this browser, on this device only. Two open tabs merge what each recorded.',
      'Use Save → Export JSON every week to keep a copy, and Import JSON to bring it to another device.',
      'Clearing the browser data erases the save. An exported file is your backup.',
      'The game can be installed as an app and opens offline after the first visit.',
    ],
  },
  {
    id: 'day',
    title: 'A study day',
    lines: [
      `A suggested routine for ${LEARNER.session}:`,
      'Warm up — recall yesterday without looking.',
      'Read or watch the place’s materials.',
      'A lesson with your AI tutor.',
      'The exercise, by hand or in code.',
      'Record the evidence while it is fresh.',
      'Five minutes of English.',
    ],
  },
];

/** The Chronicler's tour of the map, after a new journey (ADR 0030). */
export function mapTourLines(o: { readonly places: number; readonly worlds: number; readonly bossNeeds: number; readonly camp: string }): readonly string[] {
  return [
    'Your name, level and XP. XP comes only from what you record. Levels bring titles, not shortcuts.',
    `${o.places} places in ${o.worlds} worlds. Each world ends at a boss; this one needs ${o.bossNeeds} places first.`,
    `Lit places are open. Locked ones open as you finish what comes before. Your first stop is ${o.camp}.`,
    'Your character, items and skills — and this guide. Mastery is proven, never bought.',
    'Your journal lives on this device. Export a copy every week — Save, then Export.',
    `Walk to ${o.camp} and step inside. Its mentor will show you the rest.`,
  ];
}

/** The tour of the first room entered, named after that room's own points. */
export function roomTourLines(o: { readonly mentor: string; readonly resources?: string; readonly lesson?: string; readonly practice?: string; readonly kit?: string }): readonly string[] {
  const at = [o.resources && `read and watch at the ${o.resources}`, o.lesson && `learn with an AI tutor at the ${o.lesson}`, o.practice && `record your evidence at the ${o.practice}`].filter(Boolean) as string[];
  const first = at.length ? `${at[0]![0]!.toUpperCase()}${at[0]!.slice(1)}` : '';
  return [
    `Every place has a mentor — here, ${o.mentor.replace(/^The /, 'the ')}: the steps, a suggested route and a warm-up.`,
    [at.length ? `${list([first, ...at.slice(1)])}.` : '', o.kit ? `Here, the ${o.kit} sets up your tools first.` : 'Some places set up your tools first.'].filter(Boolean).join(' '),
    'Record each step with evidence. Prove the checks. Explain it without notes, and in English. Then move on.',
  ];
}
