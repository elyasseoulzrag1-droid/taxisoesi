import { type Db, N_AXES, type Perfume, traitsOf } from './db';
import { knownDupeOf, knownDupesFor, type KnownDupe } from './dupesKnown';
import { savingOf, tierOf } from './prices';

/** Ressemblance entre deux parfums, chaque critere entre 0 et 1. */
export interface Comparison {
  total: number;
  /** Notes en commun (notes exactes, matieres voisines et familles de notes) */
  notes: number;
  /** Accords percus par les membres et profil d'odeurs (radar) */
  profile: number;
  /** Evolution sur la peau : tete, coeur et fond compares etage par etage */
  evolution: number;
  longevity: number;
  sillage: number;
  shared: number[];
  /** Dupe reconnu par la communaute (blogs, forums, comparatifs) */
  known: KnownDupe | null;
}

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));

// ---------------------------------------------------------------------------
// Proximite entre notes : meme matiere (variantes), meme famille, familles voisines

/** Matieres tres proches a l'odeur (meme molecule ou variantes d'une meme matiere). */
const NOTE_GROUPS: [number, string[]][] = [
  [0.85, ['Ambre gris', 'Ambroxan', 'Bois ambré', 'Ambre sec']],
  [0.7, ['Ambre', 'Ambre salé', 'Labdanum', 'Benjoin']],
  [0.8, ['Musc', 'Musc blanc', 'Musc cachemire', 'Musc tonkin', 'Musc ambrette', "Graine d'ambrette"]],
  [0.85, ['Vanille', 'Vanilline']],
  [0.55, ['Vanille', 'Fève tonka']],
  [0.85, ['Rose', 'Eau de rose', 'Rose thé']],
  [0.85, ['Jasmin', 'Jasmin sambac', 'Jasmin de nuit']],
  [0.9, ['Poivre', 'Poivre noir']],
  [0.95, ['Tabac', 'Accord tabac']],
  [0.6, ['Cuir', 'Goudron de bouleau', 'Daim']],
  [0.6, ['Cèdre', 'Santal']],
  [0.55, ['Oud', 'Cuir']],
  [0.6, ['Encens', 'Myrrhe']],
];

/** Familles de notes voisines (la meme famille vaut SAME_CAT). */
const CAT_NEAR: [string, string, number][] = [
  ['ambre', 'ambre_gris', 0.55],
  ['ambre', 'gourmand', 0.35],
  ['ambre_gris', 'musc', 0.45],
  ['poudre', 'musc', 0.4],
  ['poudre', 'fleur', 0.3],
  ['fleur', 'fleur_blanche', 0.45],
  ['epice_chaude', 'epice_fraiche', 0.4],
  ['epice_chaude', 'gourmand', 0.25],
  ['bois', 'oud', 0.4],
  ['bois', 'mousse', 0.35],
  ['bois', 'encens', 0.3],
  ['encens', 'ambre', 0.3],
  ['cuir', 'animal', 0.4],
  ['cuir', 'tabac', 0.25],
  ['tabac', 'gourmand', 0.3],
  ['agrume', 'aromatique', 0.2],
  ['agrume', 'marin', 0.25],
  ['vert', 'aromatique', 0.4],
  ['vert', 'the', 0.3],
  ['fruit', 'gourmand', 0.25],
  ['fruit', 'agrume', 0.2],
  ['aldehyde', 'musc', 0.3],
];
const SAME_CAT = 0.42;

interface NoteKernel {
  db: Db;
  cat: Int16Array;
  catNear: Float32Array;
  nCat: number;
  pair: Map<number, number>;
}

let kernel: NoteKernel | null = null;

function noteKernel(db: Db): NoteKernel {
  if (kernel && kernel.db === db) return kernel;
  const cats = new Map<string, number>();
  const cat = new Int16Array(db.notes.length);
  db.notes.forEach((nt, i) => {
    if (!cats.has(nt.cat)) cats.set(nt.cat, cats.size);
    cat[i] = cats.get(nt.cat)!;
  });
  const nCat = cats.size;
  const catNear = new Float32Array(nCat * nCat);
  for (const [a, b, v] of CAT_NEAR) {
    const x = cats.get(a);
    const y = cats.get(b);
    if (x === undefined || y === undefined) continue;
    catNear[x * nCat + y] = v;
    catNear[y * nCat + x] = v;
  }
  const byName = new Map(db.notes.map((n) => [n.name, n.id]));
  const pair = new Map<number, number>();
  for (const [v, names] of NOTE_GROUPS) {
    const ids = names.map((n) => byName.get(n)).filter((x): x is number => x !== undefined);
    for (const x of ids)
      for (const y of ids) {
        if (x === y) continue;
        const k = x * 4096 + y;
        pair.set(k, Math.max(pair.get(k) ?? 0, v));
      }
  }
  kernel = { db, cat, catNear, nCat, pair };
  return kernel;
}

function noteSim(k: NoteKernel, x: number, y: number): number {
  if (x === y) return 1;
  const p = k.pair.get(x * 4096 + y);
  if (p !== undefined) return p;
  const cx = k.cat[x];
  const cy = k.cat[y];
  return cx === cy ? SAME_CAT : k.catNear[cx * k.nCat + cy];
}

/** Notes ponderees : les notes que les membres sentent le plus comptent davantage. */
function weightedNotes(p: Perfume): { ids: number[]; w: number[] } {
  const dom = p.frag?.dominant ?? [];
  const ids = p.notes;
  const w = ids.map((nid) => {
    const r = dom.indexOf(nid);
    return r < 0 ? 1 : 1 + 1.6 * (1 - r / Math.max(dom.length, 1));
  });
  return { ids, w };
}

/** Cosinus « souple » : deux notes voisines comptent en partie comme une note commune. */
function softCos(
  a: { ids: number[]; w: number[] },
  b: { ids: number[]; w: number[] },
  sim: (x: number, y: number) => number,
): number {
  if (!a.ids.length || !b.ids.length) return 0;
  const dot = (u: typeof a, v: typeof a) => {
    let s = 0;
    for (let i = 0; i < u.ids.length; i++) {
      for (let j = 0; j < v.ids.length; j++) {
        const k = sim(u.ids[i], v.ids[j]);
        if (k) s += u.w[i] * v.w[j] * k;
      }
    }
    return s;
  };
  const d = dot(a, b);
  if (d <= 0) return 0;
  return clamp01(d / Math.sqrt(dot(a, a) * dot(b, b)));
}

// ---------------------------------------------------------------------------
// Accords (perception d'ensemble votee par les membres)

const RANK = [1, 0.85, 0.7, 0.55, 0.45, 0.4];

let accordKernel: { db: Db; k: Float32Array; n: number } | null = null;

function accordSimOf(db: Db): (x: number, y: number) => number {
  if (!accordKernel || accordKernel.db !== db) {
    const n = db.accords.length;
    const k = new Float32Array(n * n);
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        if (i === j) {
          k[i * n + j] = 1;
          continue;
        }
        const a = db.accords[i].w;
        const b = db.accords[j].w;
        let d = 0;
        let na = 0;
        let nb = 0;
        for (let x = 0; x < N_AXES; x++) {
          d += a[x] * b[x];
          na += a[x] * a[x];
          nb += b[x] * b[x];
        }
        const c = na > 0 && nb > 0 ? d / Math.sqrt(na * nb) : 0;
        // Deux accords de la meme famille (vanille et sucre, rose et floral) se ressemblent en partie
        k[i * n + j] = c > 0.5 ? 0.62 * Math.pow(c, 3) : 0;
      }
    }
    accordKernel = { db, k, n };
  }
  const { k, n } = accordKernel;
  return (x, y) => k[x * n + y];
}

function weightedAccords(p: Perfume): { ids: number[]; w: number[] } | null {
  const f = p.frag;
  if (!f?.accords.length) return null;
  const w = f.accords.map((_, r) => (f.accordWeights ? Math.max(0.15, f.accordWeights[r] / 100) : (RANK[r] ?? 0.35)));
  return { ids: f.accords, w };
}

function vecCos(db: Db, i: number, j: number): number {
  let d = 0;
  let ni = 0;
  let nj = 0;
  for (let a = 0; a < N_AXES; a++) {
    const x = db.vecs[i * N_AXES + a];
    const y = db.vecs[j * N_AXES + a];
    d += x * y;
    ni += x * x;
    nj += y * y;
  }
  return ni > 0 && nj > 0 ? d / Math.sqrt(ni * nj) : 0;
}

/**
 * Score brut (0..1) vers pourcentage affiche.
 * Etalonne sur des paires connues : dupes reconnus vers 85-95 %, parfums de la meme veine
 * vers 60-75 %, parfums sans rapport sous 35 %.
 */
const CURVE: [number, number][] = [
  [0, 0],
  [0.3, 0.1],
  [0.45, 0.25],
  [0.55, 0.4],
  [0.65, 0.58],
  [0.74, 0.74],
  [0.82, 0.86],
  [0.9, 0.94],
  [1, 0.99],
];

function curve(x: number): number {
  for (let i = 1; i < CURVE.length; i++) {
    const [x1, y1] = CURVE[i];
    if (x <= x1) {
      const [x0, y0] = CURVE[i - 1];
      return y0 + ((x - x0) / (x1 - x0)) * (y1 - y0);
    }
  }
  return CURVE[CURVE.length - 1][1];
}

/** Compare deux parfums sur cinq criteres. */
export function compare(db: Db, a: Perfume, b: Perfume): Comparison {
  const ta = traitsOf(db, a);
  const tb = traitsOf(db, b);
  const nk = noteKernel(db);
  const ns = (x: number, y: number) => noteSim(nk, x, y);

  const notes = softCos(weightedNotes(a), weightedNotes(b), ns);
  const sb = new Set(b.notes);
  const shared = a.notes.filter((x) => sb.has(x));

  const axes = clamp01((vecCos(db, a.id, b.id) - 0.5) / 0.5);
  const aa = weightedAccords(a);
  const ab = weightedAccords(b);
  const acc = aa && ab ? softCos(aa, ab, accordSimOf(db)) : null;
  const profile = acc === null ? axes : clamp01(0.75 * acc + 0.25 * axes);

  let evo = 0;
  let layers = 0;
  for (let l = 0; l < 3; l++) {
    const x = ta.pyramid[l];
    const y = tb.pyramid[l];
    if (!x.length && !y.length) continue;
    layers++;
    evo += softCos({ ids: x, w: x.map(() => 1) }, { ids: y, w: y.map(() => 1) }, ns);
  }
  const evolution = layers ? evo / layers : 0;

  const longevity = clamp01(1 - Math.abs(ta.longevity - tb.longevity) * 2);
  const sillage = clamp01(1 - Math.abs(ta.sillage - tb.sillage) * 2);

  // Les accords votes resument le mieux l'impression d'ensemble ; les notes listees varient
  // souvent d'une marque a l'autre pour une meme odeur, la pyramide encore davantage.
  // Sans accords votes (parfum peu connu), le profil n'est qu'estime : on reste prudent.
  const raw =
    acc === null
      ? 0.9 * (0.6 * notes + 0.25 * axes + 0.15 * evolution)
      : 0.5 * profile + 0.33 * notes + 0.1 * evolution + 0.07 * Math.max(notes, profile);
  // Une tenue ou un sillage tres differents se remarquent : petite penalite
  const traits = 1 - 0.08 * (1 - longevity) - 0.06 * (1 - sillage);
  let total = curve(clamp01(raw) * traits);

  const known = knownDupeOf(db, a.id, b.id);
  // Dupes reconnus : la ressemblance percue par la communaute prime sur les listes de notes, souvent incompletes
  if (known) total = Math.max(total, known.level === 'high' ? 0.88 + 0.1 * total : 0.68 + 0.2 * total);
  return { total, notes, profile, evolution, longevity, sillage, shared, known };
}

export type DupeMode = 'proches' | 'moinsCher' | 'tenue';

export interface Dupe {
  id: number;
  cmp: Comparison;
  saving: number | null;
}

/** En dessous, l'alternative n'a plus grand-chose a voir : on ne la propose pas. */
export const DUPE_MIN = 0.55;

/**
 * Alternatives a un parfum : les plus ressemblants, filtres selon le mode.
 * moinsCher : maison d'une gamme de prix inferieure ; tenue : tenue estimee superieure.
 * Les dupes reconnus par la communaute passent devant.
 */
export function findDupes(db: Db, id: number, mode: DupeMode, count = 30): Dupe[] {
  const p = db.perfumes[id];
  const tier = tierOf(p);
  const longevity = traitsOf(db, p).longevity;
  if (mode === 'moinsCher' && tier === null) return [];
  const mask = new Uint8Array(db.notes.length);
  for (const nid of p.notes) mask[nid] = 1;
  const firstWord = p.name.split(' ')[0].toLowerCase();
  const known = new Set(knownDupesFor(db, id));

  const accept = (i: number) => {
    if (i === id) return false;
    const q = db.perfumes[i];
    if (q.duplicate) return false;
    if (q.brandId === p.brandId && q.name.split(' ')[0].toLowerCase() === firstWord) return false;
    if (mode === 'moinsCher') {
      const t = tierOf(q);
      if (t === null || t >= tier!) return false;
    }
    return true;
  };

  // Pre-selection rapide sur le profil et les notes communes, puis comparaison complete
  const pre: { i: number; s: number }[] = [];
  for (let i = 0; i < db.perfumes.length; i++) {
    if (known.has(i) || !accept(i)) continue;
    const q = db.perfumes[i];
    // Alternatives faciles a trouver : parfums connus des membres de Fragrantica
    if (q.hidden || (!q.frag && p.frag)) continue;
    const c = vecCos(db, id, i);
    if (c < 0.8) continue;
    let inter = 0;
    for (const nid of q.notes) inter += mask[nid];
    if (inter === 0 && c < 0.93) continue;
    pre.push({ i, s: c + inter / Math.sqrt(p.notes.length * q.notes.length) });
  }
  pre.sort((x, y) => y.s - x.s);

  const out: Dupe[] = [];
  for (const i of [...known].filter(accept)) {
    out.push({ id: i, cmp: compare(db, p, db.perfumes[i]), saving: savingOf(p, db.perfumes[i]) });
  }
  for (const { i } of pre.slice(0, 500)) {
    const q = db.perfumes[i];
    if (mode === 'tenue' && traitsOf(db, q).longevity < longevity + 0.06) continue;
    const cmp = compare(db, p, q);
    if (cmp.total < DUPE_MIN) continue;
    out.push({ id: i, cmp, saving: savingOf(p, q) });
  }
  // Dupes reconnus d'abord ; les alternatives simplement « souvent comparees » se melent aux autres
  // avec un petit avantage, puis la notoriete departage les egalites.
  const rank = (d: Dupe) =>
    (d.cmp.known?.level === 'high' ? 2 : 0) +
    d.cmp.total +
    (d.cmp.known ? 0.03 : 0) +
    popularity(db.perfumes[d.id]);
  out.sort((x, y) => rank(y) - rank(x));

  // Pas plus de trois alternatives par maison (hors dupes reconnus)
  const perBrand = new Map<number, number>();
  const res: Dupe[] = [];
  for (const d of out) {
    const b = db.perfumes[d.id].brandId;
    const c = perBrand.get(b) ?? 0;
    if (c >= 3 && !d.cmp.known) continue;
    perBrand.set(b, c + 1);
    res.push(d);
    if (res.length >= count) break;
  }
  return res;
}

/** Petit bonus aux parfums connus (beaucoup d'avis), pour proposer des alternatives faciles a trouver. */
function popularity(p: Perfume): number {
  const v = p.frag?.votes ?? 0;
  return Math.min(0.035, Math.log10(1 + v) / 120) + (p.notable ? 0.005 : 0);
}

/** Pourcentage affiche (arrondi). */
export function simPct(x: number): number {
  return Math.round(clamp01(x) * 100);
}

/** Ressemblance rapide 0..1 (sans le detail), pour classer « dans le meme esprit ». */
export function similarity(db: Db, a: Perfume, b: Perfume): number {
  return compare(db, a, b).total;
}

export { knownDupesFor };
