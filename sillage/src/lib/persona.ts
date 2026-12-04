import { AXES, type Db, findNote, type Perfume, traitsOf } from './db';
import type { Profile } from './reco';
import type { StatusEntry } from './store';

/** Une figure par famille dominante : le titre du profil. */
const ARCHETYPES = [
  {
    title: "L'Âme solaire",
    text: "Vous aimez la lumière : zestes pétillants, fraîcheur nette et parfums qui donnent de l'élan dès le matin.",
  },
  {
    title: 'Le Magnétisme',
    text: 'Vous cherchez la présence : muscs, cuirs et ambres qui laissent sur la peau une trace sensuelle et assumée.',
  },
  {
    title: 'La Forêt intérieure',
    text: 'Les bois vous ressemblent : profonds, calmes et élégants, avec une tenue qui rassure.',
  },
  {
    title: 'La Flamme épicée',
    text: 'Vous aimez la chaleur et le caractère : poivres, cardamome et cannelle, des parfums qui ne passent pas inaperçus.',
  },
  {
    title: 'Le Jardin secret',
    text: 'Les fleurs sont votre langage, du bouquet lumineux à la fleur blanche plus capiteuse.',
  },
  {
    title: "L'Éclat fruité",
    text: "Vous aimez l'énergie juteuse des fruits, la bonne humeur et les sillages qui donnent le sourire.",
  },
  {
    title: 'Le Cocon gourmand',
    text: 'Vanille, caramel, fève tonka : vous aimez les parfums qui enveloppent comme un pull tout doux.',
  },
  {
    title: 'Le Souffle vert',
    text: 'Herbe coupée, feuilles froissées, thé : vous cherchez le naturel et le grand air.',
  },
];

const NOUN = ['Agrumes', 'Notes animales', 'Bois', 'Épices', 'Fleurs', 'Fruits', 'Gourmandises', 'Notes vertes'];
const TOUCH = ['hespéridée', 'animale', 'boisée', 'épicée', 'florale', 'fruitée', 'gourmande', 'verte'];
const SECOND_TEXT = [
  "Une pointe d'agrumes vient éclairer l'ensemble.",
  'Une note animale, musquée ou cuirée, lui donne du relief.',
  'Un fond boisé lui apporte de la profondeur.',
  'Quelques épices viennent le réchauffer.',
  'Une touche florale l’adoucit.',
  'Un accent fruité le rend plus joyeux.',
  'Une facette gourmande le rend réconfortant.',
  'Une nuance verte lui garde de la fraîcheur.',
];

/** Paliers d'experience, calcules a partir des swipes, avis et flacons. */
const LEVELS = [
  { min: 0, name: 'Éveil' },
  { min: 20, name: 'Curiosité' },
  { min: 60, name: 'Passion' },
  { min: 140, name: 'Expertise' },
  { min: 280, name: 'Virtuosité' },
];

export interface Persona {
  title: string;
  tagline: string;
  portrait: string;
  primary: number;
  secondary: number;
  /** Part de chaque axe (0..1), triee de la plus forte a la plus faible. */
  dna: { axis: number; name: string; share: number }[];
}

export function personaOf(profile: Profile): Persona {
  const vec = profile.vec;
  const order = vec.map((v, a) => ({ v, a })).sort((x, y) => y.v - x.v);
  const primary = order[0].a;
  const secondary = order[1].a;
  const sum = vec.reduce((s, v) => s + v, 0) || 1;
  const dna = order.map(({ v, a }) => ({
    axis: a,
    name: AXES[a],
    share: v / sum,
  }));
  const close = order[1].v > order[0].v * 0.9;
  const tagline = close
    ? `${NOUN[primary]} et ${NOUN[secondary].toLowerCase()}, à parts presque égales`
    : `${NOUN[primary]} avant tout, avec une touche ${TOUCH[secondary]}`;
  return {
    title: ARCHETYPES[primary].title,
    tagline,
    portrait: `${ARCHETYPES[primary].text} ${SECOND_TEXT[secondary]}`,
    primary,
    secondary,
    dna,
  };
}

export function levelOf(points: number): {
  name: string;
  next: string | null;
  progress: number;
  index: number;
} {
  let i = 0;
  while (i + 1 < LEVELS.length && points >= LEVELS[i + 1].min) i++;
  const cur = LEVELS[i];
  const next = LEVELS[i + 1];
  return {
    name: cur.name,
    next: next ? next.name : null,
    progress: next ? (points - cur.min) / (next.min - cur.min) : 1,
    index: i,
  };
}

export interface Rhythm {
  seasons: { key: string; share: number }[];
  usages: { key: string; share: number }[];
  /** Sillage et tenue moyens (0..1) des parfums aimes. */
  sillage: number;
  longevity: number;
}

/** Saisons, moments et intensite des parfums aimes et possedes. */
export function rhythmOf(db: Db, profile: Profile): Rhythm | null {
  if (profile.refs.length === 0) return null;
  const seasons: Record<string, number> = { chaudes: 0, froides: 0, toutes: 0 };
  const usages: Record<string, number> = { bureau: 0, sortir: 0, tous: 0 };
  let sillage = 0;
  let longevity = 0;
  let total = 0;
  for (const r of profile.refs) {
    const t = traitsOf(db, db.perfumes[r.id]);
    seasons[t.season] += r.w;
    usages[t.usage] += r.w;
    sillage += t.sillage * r.w;
    longevity += t.longevity * r.w;
    total += r.w;
  }
  const norm = (rec: Record<string, number>) => Object.entries(rec).map(([key, v]) => ({ key, share: v / total }));
  return {
    seasons: norm(seasons),
    usages: norm(usages),
    sillage: sillage / total,
    longevity: longevity / total,
  };
}

/** Notes que vos avis mettent le plus en avant. */
export function signatureNotes(db: Db, profile: Profile, count = 6): number[] {
  const avoid = profile.avoid;
  const out: { id: number; s: number }[] = [];
  profile.noteScore.forEach((s, id) => {
    if (s <= 0.35 || avoid.has(id)) return;
    const n = db.notes[id];
    if (n.name.startsWith('Notes') || n.name.startsWith('Accord')) return;
    out.push({ id, s });
  });
  out.sort((a, b) => b.s - a.s);
  const ids = out.slice(0, count).map((x) => x.id);
  // Complete avec les favorites declarees
  for (const name of profile.input.favNotes) {
    if (ids.length >= count) break;
    const id = findNote(db, name);
    if (id >= 0 && !ids.includes(id)) ids.push(id);
  }
  return ids;
}

/** Maisons les plus presentes parmi vos coups de coeur et vos flacons. */
export function favoriteHouses(db: Db, profile: Profile, count = 4): { brandId: number; n: number }[] {
  const tally = new Map<number, number>();
  for (const r of profile.refs) {
    const b = db.perfumes[r.id].brandId;
    tally.set(b, (tally.get(b) ?? 0) + 1);
  }
  return [...tally.entries()]
    .map(([brandId, n]) => ({ brandId, n }))
    .sort((a, b) => b.n - a.n || db.brands[a.brandId].name.localeCompare(db.brands[b.brandId].name, 'fr'))
    .slice(0, count);
}

/** Parfum signature : celui choisi, sinon le premier fetiche possede, sinon le premier fetiche. */
export function signatureOf(
  db: Db,
  chosen: string | null,
  statuses: Record<string, StatusEntry>,
  owned: Record<string, number>,
): Perfume | null {
  if (chosen) {
    const id = db.byKey.get(chosen);
    if (id !== undefined) return db.perfumes[id];
  }
  const fetiches = Object.entries(statuses)
    .filter(([, e]) => e.s === 'fetiche')
    .sort((a, b) => a[1].at - b[1].at)
    .map(([k]) => k);
  const key = fetiches.find((k) => owned[k]) ?? fetiches[0];
  if (!key) return null;
  const id = db.byKey.get(key);
  return id !== undefined ? db.perfumes[id] : null;
}

export const AXIS_TOUCH = TOUCH;
