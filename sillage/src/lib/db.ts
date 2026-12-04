import { normalize } from './text';

/* Base compacte produite par scripts/build_db.py */
type RawNote = [name: string, cat: number, color: string, layer: number];
type RawPerfume = [
  brand: number,
  name: string,
  year: number,
  gender: number,
  fam: number,
  sub: number,
  notes: number[],
  conc: number,
  origin: number,
  texture: number,
  frag?: RawFrag,
];
/**
 * Donnees Fragrantica : tete, coeur, fond, accords, parfumeurs, note x100, votes ; puis, pour les fiches
 * recentes : tenue (1-5) x100, sillage (1-4) x100, rapport qualite/prix (1-5) x100, popularite recente,
 * poids des accords (0-100) et notes dominantes.
 */
type RawFrag = [
  top: number[],
  mid: number[],
  base: number[],
  accords: number[],
  perfumers: number[],
  rating: number,
  votes: number,
  longevity?: number,
  sillage?: number,
  priceValue?: number,
  pop?: number,
  accordWeights?: number[],
  dominant?: number[],
];
interface RawDb {
  v: number;
  source: string;
  axes: string[];
  cats: { k: string; w: Record<string, number> }[];
  accords?: { n: string; c: string; w: Record<string, number> }[];
  perfumers?: string[];
  notes: RawNote[];
  fams: { n: string; w: Record<string, number> }[];
  subs: { n: string; w: Record<string, number> }[];
  concs: string[];
  origins: string[];
  brands: string[];
  notable: number[];
  /** Rang de chaque maison (voir Tier) */
  tiers?: number[];
  /** Parfums des collections privees des grandes maisons */
  prive?: number[];
  /** Parfums a ne jamais suggerer (enfants, brumes, coffrets...) */
  hide?: number[];
  /** Doublons d'une meme fiche : invisibles partout */
  dupes?: number[];
  p: RawPerfume[];
}

/** 0 niche, 1 collection privee, 2 grande maison, 3 grand public, 4 inspirations (dupes), 5 maison inconnue. */
export type Tier = 0 | 1 | 2 | 3 | 4 | 5;
export const TIER_LABELS = ['Niche', 'Collection privée', 'Grande maison', 'Grand public', 'Inspiration', 'Confidentiel'];

export const AXES = ['Agrumes', 'Animales', 'Boisées', 'Épicées', 'Florales', 'Fruitées', 'Sucrées', 'Vertes'] as const;
export type AxisName = (typeof AXES)[number];
export const N_AXES = 8;
const AXIS_KEYS: Record<string, number> = { A: 0, An: 1, B: 2, E: 3, Fl: 4, Fr: 5, Su: 6, V: 7 };

export type Gender = 'F' | 'M' | 'U';
export type Season = 'froides' | 'chaudes' | 'toutes';
export type Usage = 'bureau' | 'sortir' | 'tous';

export interface NoteInfo {
  id: number;
  name: string;
  cat: string;
  color: string;
  layer: 0 | 1 | 2;
  search: string;
  count: number;
}

export interface AccordInfo {
  id: number;
  name: string;
  color: string;
  /** Poids sur les 8 axes */
  w: number[];
}

/** Donnees issues de Fragrantica (quand le parfum y a ete retrouve). */
export interface FragInfo {
  pyramid: [number[], number[], number[]];
  /** Accords principaux, du plus marque au moins marque */
  accords: number[];
  perfumers: string[];
  /** Note moyenne des membres, sur 5 */
  rating: number;
  votes: number;
  /** Tenue et sillage votes par les membres (0..1), null si inconnus */
  longevity: number | null;
  sillage: number | null;
  /** Rapport qualite/prix vote par les membres (1 a 5), 0 si inconnu */
  priceValue: number;
  /** Popularite recente (0 si inconnue) */
  pop: number;
  /** Intensite de chaque accord (0..100), dans l'ordre de `accords` */
  accordWeights: number[] | null;
  /** Notes que les membres sentent le plus, de la plus forte a la plus discrete */
  dominant: number[];
}

export interface Brand {
  id: number;
  name: string;
  notable: boolean;
  count: number;
  search: string;
  /** 0 niche, 2 grande maison, 3 grand public, 4 copies, 5 inconnue */
  tier: Tier;
  /** Avis Fragrantica cumules sur tous ses parfums : la notoriete de la maison */
  votes: number;
}

export interface Perfume {
  id: number;
  key: string;
  brandId: number;
  brand: string;
  name: string;
  year: number;
  gender: Gender;
  famIdx: number;
  subIdx: number;
  family: string | null;
  subfamily: string | null;
  notes: number[];
  conc: string | null;
  concIdx: number;
  origin: string | null;
  texture: number;
  notable: boolean;
  color: string;
  search: string;
  frag: FragInfo | null;
  tier: Tier;
  /** Parfum pour enfant, brume, coffret : jamais suggere */
  hidden: boolean;
  /** Doublon d'une autre fiche : ni suggere, ni cherche */
  duplicate: boolean;
}

export interface Traits {
  season: Season;
  usage: Usage;
  sillage: number;
  longevity: number;
  pyramid: [number[], number[], number[]];
  /** Pyramide officielle (Fragrantica) ou estimee a partir des notes */
  pyramidReal: boolean;
}

export interface Db {
  perfumes: Perfume[];
  /** Fiches et maisons visibles (sans les doublons) */
  stats: { perfumes: number; brands: number };
  notes: NoteInfo[];
  brands: Brand[];
  accords: AccordInfo[];
  /** Vecteurs radar (8 valeurs 0..1 par parfum), a plat. */
  vecs: Float32Array;
  byKey: Map<string, number>;
  families: string[];
  /** Poids de chaque categorie de notes sur les 8 axes */
  catAxes: Record<string, number[]>;
  source: string;
}

const FAMILY_COLORS = ['#B9B9B9', '#7D7D7D', '#949494', '#9C9C9C', '#C2C2C2', '#727272', '#555555'];

let cache: Db | null = null;

export function perfumeKey(brand: string, name: string): string {
  return `${normalize(brand)}::${normalize(name)}`;
}

export function getDb(): Db {
  if (cache) return cache;
  const raw: RawDb = require('../data/perfumes.json');

  const notable = new Set(raw.notable);
  const brandCounts = new Array(raw.brands.length).fill(0);
  const noteCounts = new Array(raw.notes.length).fill(0);

  const catWeights = raw.cats.map((c) => toAxisArray(c.w));
  const famWeights = raw.fams.map((f) => toAxisArray(f.w));
  const subWeights = raw.subs.map((s) => toAxisArray(s.w));
  const accords: AccordInfo[] = (raw.accords ?? []).map((a, id) => ({
    id,
    name: a.n,
    color: grayHex(a.c),
    w: toAxisArray(a.w),
  }));
  const perfumerNames = raw.perfumers ?? [];
  const tiers = raw.tiers ?? [];
  const prive = new Set(raw.prive ?? []);
  const hide = new Set(raw.hide ?? []);
  const dupes = new Set(raw.dupes ?? []);

  // Charte noir et blanc : les couleurs des notes deviennent des gris de meme clarte
  for (const nt of raw.notes) nt[2] = grayHex(nt[2]);
  const notes: NoteInfo[] = raw.notes.map(([name, cat, color, layer], id) => ({
    id,
    name,
    cat: raw.cats[cat].k,
    color,
    layer: layer as 0 | 1 | 2,
    search: normalize(name),
    count: 0,
  }));

  const n = raw.p.length;
  const vecs = new Float32Array(n * N_AXES);
  const perfumes: Perfume[] = new Array(n);
  const byKey = new Map<string, number>();
  const acc = new Float32Array(N_AXES);

  for (let i = 0; i < n; i++) {
    const [b, name, year, g, fam, sub, pnotes, conc, origin, texture, rf] = raw.p[i];
    const brand = raw.brands[b];
    if (!dupes.has(i)) brandCounts[b]++;

    acc.fill(0);
    for (const nid of pnotes) {
      noteCounts[nid]++;
      const w = catWeights[raw.notes[nid][1]];
      for (let a = 0; a < N_AXES; a++) acc[a] += w[a];
    }
    if (fam >= 0) for (let a = 0; a < N_AXES; a++) acc[a] += famWeights[fam][a];
    if (sub >= 0) for (let a = 0; a < N_AXES; a++) acc[a] += subWeights[sub][a];
    // Les accords Fragrantica resument la perception d'ensemble : poids fort, decroissant avec le rang
    if (rf) {
      const aw = rf[11];
      rf[3].forEach((aid, rank) => {
        const w = accords[aid].w;
        const k = 2.2 * (aw ? Math.max(0.2, aw[rank] / 100) : ACCORD_RANK[rank] ?? 0.3);
        for (let a = 0; a < N_AXES; a++) acc[a] += k * w[a];
      });
    }
    let max = 0;
    for (let a = 0; a < N_AXES; a++) if (acc[a] > max) max = acc[a];
    let top = 0;
    for (let a = 0; a < N_AXES; a++) {
      const v = max > 0 ? Math.sqrt(acc[a] / max) : 0;
      vecs[i * N_AXES + a] = v;
      if (v > vecs[i * N_AXES + top]) top = a;
    }

    const key = perfumeKey(brand, name);
    if (!dupes.has(i) || !byKey.has(key)) byKey.set(key, i);
    perfumes[i] = {
      id: i,
      key,
      brandId: b,
      brand,
      name,
      year,
      gender: g === 0 ? 'F' : g === 1 ? 'M' : 'U',
      famIdx: fam,
      subIdx: sub,
      family: fam >= 0 ? raw.fams[fam].n : null,
      subfamily: sub >= 0 ? raw.subs[sub].n : null,
      notes: pnotes,
      conc: conc >= 0 ? raw.concs[conc] : null,
      concIdx: conc,
      origin: origin >= 0 ? raw.origins[origin] : null,
      texture,
      notable: notable.has(b),
      color: pickColor(pnotes, raw, top, fam),
      search: normalize(`${brand} ${name}`),
      frag: rf
        ? {
            pyramid: [rf[0], rf[1], rf[2]],
            accords: rf[3],
            perfumers: rf[4].map((x) => perfumerNames[x]),
            rating: rf[5] / 100,
            votes: rf[6],
            longevity: rf[7] ? Math.max(0, Math.min(1, (rf[7] / 100 - 1) / 4)) : null,
            sillage: rf[8] ? Math.max(0, Math.min(1, (rf[8] / 100 - 1) / 3)) : null,
            priceValue: rf[9] ? rf[9] / 100 : 0,
            pop: rf[10] ?? 0,
            accordWeights: rf[11] ?? null,
            dominant: rf[12] ?? [],
          }
        : null,
      tier: (prive.has(i) ? 1 : (tiers[b] ?? 5)) as Tier,
      hidden: hide.has(i) || dupes.has(i),
      duplicate: dupes.has(i),
    };
  }

  notes.forEach((nt) => (nt.count = noteCounts[nt.id]));

  const brandVotes = new Array<number>(raw.brands.length).fill(0);
  for (const p of perfumes) brandVotes[p.brandId] += p.frag?.votes ?? 0;
  const brands: Brand[] = raw.brands.map((name, id) => ({
    id,
    name,
    notable: notable.has(id),
    count: brandCounts[id],
    search: normalize(name),
    tier: (tiers[id] ?? 5) as Tier,
    votes: brandVotes[id],
  }));

  const catAxes: Record<string, number[]> = {};
  raw.cats.forEach((c, i) => (catAxes[c.k] = catWeights[i]));
  cache = {
    perfumes,
    stats: { perfumes: n - dupes.size, brands: brands.filter((b) => b.count > 0).length },
    notes,
    brands,
    accords,
    vecs,
    byKey,
    families: raw.fams.map((f) => f.n),
    catAxes,
    source: raw.source,
  };
  return cache;
}

const ACCORD_RANK = [1, 0.85, 0.7, 0.55, 0.45, 0.35];

/** Gris de meme clarte que la couleur donnee (« #D1213F » -> « #5B5B5B »). */
function grayHex(hex: string): string {
  if (!hex || hex[0] !== '#' || hex.length < 7) return hex;
  const n = parseInt(hex.slice(1, 7), 16);
  const l = Math.round(0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255));
  const h = l.toString(16).padStart(2, '0');
  return `#${h}${h}${h}`;
}

function toAxisArray(w: Record<string, number>): number[] {
  const out = new Array(N_AXES).fill(0);
  for (const k of Object.keys(w)) out[AXIS_KEYS[k]] += w[k];
  return out;
}

const AXIS_CATS: string[][] = [
  ['agrume', 'marin'],
  ['animal', 'cuir', 'musc', 'oud', 'ambre_gris'],
  ['bois', 'oud', 'mousse'],
  ['epice_fraiche', 'epice_chaude', 'encens'],
  ['fleur', 'fleur_blanche', 'poudre'],
  ['fruit'],
  ['gourmand', 'ambre', 'tabac'],
  ['vert', 'aromatique', 'the'],
];

function pickColor(pnotes: number[], raw: RawDb, topAxis: number, fam: number): string {
  const wanted = AXIS_CATS[topAxis];
  for (const nid of pnotes) {
    const [, cat, color] = raw.notes[nid];
    if (wanted.includes(raw.cats[cat].k)) return color;
  }
  if (pnotes.length > 0) return raw.notes[pnotes[0]][2];
  return fam >= 0 ? FAMILY_COLORS[fam] : '#9F9F9F';
}

export function vecOf(db: Db, id: number): number[] {
  const out = new Array(N_AXES);
  for (let a = 0; a < N_AXES; a++) out[a] = db.vecs[id * N_AXES + a];
  return out;
}

const CONC_BONUS: Record<string, number> = {
  EXTRAIT: 0.22,
  PARFUM: 0.16,
  'ÉLIXIR': 0.16,
  'EAU DE PARFUM': 0.08,
  'EAU DE TOILETTE': -0.06,
  COLOGNE: -0.16,
  BRUME: -0.24,
};

/** Saison et moment estimes (calcul leger, sans la pyramide). */
export function climateOf(db: Db, p: Perfume): { season: Season; usage: Usage; diff: number } {
  const v = vecOf(db, p.id);
  let marine = 0;
  for (const nid of p.notes) if (db.notes[nid].cat === 'marin') marine++;
  const warmth = v[6] + 0.8 * v[3] + 0.8 * v[1] + 0.5 * v[2] + 0.25 * p.texture;
  const fresh = v[0] + v[7] + 0.3 * marine - 0.25 * p.texture;
  const diff = warmth - fresh;
  const season: Season = diff > 0.75 ? 'froides' : diff < -0.1 ? 'chaudes' : 'toutes';
  const usage: Usage = warmth > 2.1 || v[1] > 0.75 ? 'sortir' : fresh > warmth * 0.9 ? 'bureau' : 'tous';
  return { season, usage, diff };
}

/** Caracteristiques estimees (saison, usage, sillage, tenue, pyramide). */
export function traitsOf(db: Db, p: Perfume): Traits {
  const { season, usage, diff } = climateOf(db, p);

  const real = !!p.frag && p.frag.pyramid.some((l) => l.length > 0);
  const layers: [number[], number[], number[]] = real
    ? [[...p.frag!.pyramid[0]], [...p.frag!.pyramid[1]], [...p.frag!.pyramid[2]]]
    : [[], [], []];
  if (!real) {
    for (const nid of p.notes) layers[db.notes[nid].layer].push(nid);
    // Garantit au moins une note par etage quand c'est possible
    if (layers[0].length === 0 && layers[1].length > 1) layers[0].push(layers[1].shift()!);
    if (layers[1].length === 0 && layers[2].length > 1) layers[1].push(layers[2].shift()!);
    if (layers[1].length === 0 && layers[0].length > 1) layers[1].push(layers[0].pop()!);
    if (layers[2].length === 0 && layers[1].length > 1) layers[2].push(layers[1].pop()!);
  }

  const total = layers[0].length + layers[1].length + layers[2].length;
  const baseShare = total ? layers[2].length / total : 0.4;
  const bonus = p.conc ? CONC_BONUS[p.conc] ?? 0 : 0;
  const clamp = (x: number) => Math.max(0.08, Math.min(0.95, x));
  // Les votes des membres priment sur l'estimation quand ils existent.
  const estSillage = clamp(0.38 + 0.12 * diff + bonus + 0.06 * p.texture);
  const estLongevity = clamp(0.3 + 0.45 * baseShare + 0.06 * diff + bonus + 0.05 * p.texture);
  const sillage = p.frag?.sillage != null ? clamp(0.15 + 0.8 * p.frag.sillage) : estSillage;
  const longevity = p.frag?.longevity != null ? clamp(0.1 + 0.85 * p.frag.longevity) : estLongevity;

  return { season, usage, sillage, longevity, pyramid: layers, pyramidReal: real };
}

let descCache: string[] | null = null;
export function descriptionOf(id: number): string {
  if (!descCache) {
    descCache = require('../data/descriptions.json') as string[];
  }
  return descCache[id] ?? '';
}

let fragCache: string[] | null = null;
/** Adresse de la fiche Fragrantica, si le parfum provient de ce jeu de donnees. */
export function fragranticaUrl(id: number): string | null {
  if (!fragCache) {
    fragCache = require('../data/fragrantica.json') as string[];
  }
  const path = fragCache[id];
  return path ? `https://www.fragrantica.com/perfume/${path}.html` : null;
}

export interface SearchResult {
  perfumes: Perfume[];
  brands: Brand[];
}

export function search(db: Db, query: string, limit = 60): SearchResult {
  const q = normalize(query.trim());
  if (q.length === 0) return { perfumes: [], brands: [] };
  const tokens = q.split(/\s+/).filter(Boolean);

  const scored: { p: Perfume; s: number }[] = [];
  for (const p of db.perfumes) {
    if (p.duplicate) continue;
    let ok = true;
    for (const t of tokens) {
      if (!p.search.includes(t)) {
        ok = false;
        break;
      }
    }
    if (!ok) continue;
    const nameN = normalize(p.name);
    let s = 0;
    if (nameN === q) s += 8;
    if (nameN.startsWith(q)) s += 4;
    if (p.search.startsWith(q)) s += 2;
    if (nameN.includes(q)) s += 2;
    if (p.notable) s += 1.5;
    if (p.frag) s += Math.log10(1 + p.frag.votes) * 0.5;
    s -= nameN.length / 60;
    s += Math.max(0, p.year - 1990) / 200;
    scored.push({ p, s });
  }
  scored.sort((a, b) => b.s - a.s);

  const brands = db.brands
    .filter((b) => b.count > 0 && tokens.every((t) => b.search.includes(t)))
    .sort((a, b) => Number(b.search.startsWith(q)) - Number(a.search.startsWith(q)) || Number(b.notable) - Number(a.notable) || b.count - a.count)
    .slice(0, 6);

  return { perfumes: scored.slice(0, limit).map((x) => x.p), brands };
}

export function searchNotes(db: Db, query: string): NoteInfo[] {
  const q = normalize(query.trim());
  const list = q ? db.notes.filter((nt) => nt.search.includes(q)) : db.notes;
  return [...list].sort((a, b) => b.count - a.count);
}

export function findNote(db: Db, name: string): number {
  const q = normalize(name);
  const nt = db.notes.find((x) => x.search === q);
  return nt ? nt.id : -1;
}
