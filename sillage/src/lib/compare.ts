import { type Db, N_AXES, type Perfume, traitsOf } from './db';
import { savingOf, tierOf } from './prices';

/** Ressemblance entre deux parfums, chaque critere entre 0 et 1. */
export interface Comparison {
  total: number;
  /** Notes en commun (notes exactes et familles de notes) */
  notes: number;
  /** Accords et profil d'odeurs (radar) */
  profile: number;
  /** Evolution sur la peau : tete, coeur et fond compares etage par etage */
  evolution: number;
  longevity: number;
  sillage: number;
  shared: number[];
}

let catIndex: { db: Db; ids: Int16Array; n: number } | null = null;

function catsOf(db: Db): { ids: Int16Array; n: number } {
  if (catIndex && catIndex.db === db) return catIndex;
  const map = new Map<string, number>();
  const ids = new Int16Array(db.notes.length);
  db.notes.forEach((nt, i) => {
    if (!map.has(nt.cat)) map.set(nt.cat, map.size);
    ids[i] = map.get(nt.cat)!;
  });
  catIndex = { db, ids, n: map.size };
  return catIndex;
}

function setCos(a: number[], b: number[]): { cos: number; shared: number[] } {
  if (!a.length || !b.length) return { cos: 0, shared: [] };
  const sb = new Set(b);
  const shared = a.filter((x) => sb.has(x));
  return { cos: shared.length / Math.sqrt(a.length * b.length), shared };
}

function catCos(db: Db, a: number[], b: number[]): number {
  if (!a.length || !b.length) return 0;
  const { ids, n } = catsOf(db);
  const va = new Float32Array(n);
  const vb = new Float32Array(n);
  for (const x of a) va[ids[x]]++;
  for (const x of b) vb[ids[x]]++;
  let d = 0;
  let na = 0;
  let nb = 0;
  for (let i = 0; i < n; i++) {
    d += va[i] * vb[i];
    na += va[i] * va[i];
    nb += vb[i] * vb[i];
  }
  return d / Math.sqrt(na * nb);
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

const RANK = [1, 0.85, 0.7, 0.55, 0.45];

function accordSim(a: Perfume, b: Perfume): number | null {
  if (!a.frag?.accords.length || !b.frag?.accords.length) return null;
  const wa = new Map(a.frag.accords.map((x, r) => [x, RANK[r]]));
  const wb = new Map(b.frag.accords.map((x, r) => [x, RANK[r]]));
  let inter = 0;
  let union = 0;
  for (const k of new Set([...wa.keys(), ...wb.keys()])) {
    const x = wa.get(k) ?? 0;
    const y = wb.get(k) ?? 0;
    inter += Math.min(x, y);
    union += Math.max(x, y);
  }
  return union > 0 ? inter / union : 0;
}

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));

/** Compare deux parfums sur cinq criteres. */
export function compare(db: Db, a: Perfume, b: Perfume): Comparison {
  const ta = traitsOf(db, a);
  const tb = traitsOf(db, b);

  const exact = setCos(a.notes, b.notes);
  const fam = catCos(db, a.notes, b.notes);
  const notes = clamp01(Math.pow(0.6 * exact.cos + 0.4 * fam, 0.75));

  const cos = clamp01((vecCos(db, a.id, b.id) - 0.55) / 0.45);
  const acc = accordSim(a, b);
  const profile = clamp01(acc === null ? cos : Math.pow(0.5 * cos + 0.5 * acc, 0.85));

  let evo = 0;
  let layers = 0;
  for (let l = 0; l < 3; l++) {
    const x = ta.pyramid[l];
    const y = tb.pyramid[l];
    if (!x.length && !y.length) continue;
    layers++;
    evo += 0.5 * setCos(x, y).cos + 0.5 * catCos(db, x, y);
  }
  const evolution = clamp01(Math.pow(layers ? evo / layers : 0, 0.7));

  const longevity = clamp01(1 - Math.abs(ta.longevity - tb.longevity) * 2.2);
  const sillage = clamp01(1 - Math.abs(ta.sillage - tb.sillage) * 2.2);

  // Courbe qui ecarte les parfums vaguement proches (souvent 50 a 60 % brut) des vrais jumeaux
  const total = Math.pow(clamp01(0.34 * notes + 0.3 * profile + 0.16 * evolution + 0.1 * longevity + 0.1 * sillage), 1.4);
  return { total, notes, profile, evolution, longevity, sillage, shared: exact.shared };
}

export type DupeMode = 'proches' | 'moinsCher' | 'tenue';

export interface Dupe {
  id: number;
  cmp: Comparison;
  saving: number | null;
}

/**
 * Alternatives a un parfum : les plus ressemblants, filtres selon le mode.
 * moinsCher : maison d'une gamme de prix inferieure ; tenue : tenue estimee superieure.
 */
export function findDupes(db: Db, id: number, mode: DupeMode, count = 30): Dupe[] {
  const p = db.perfumes[id];
  const tier = tierOf(p);
  const longevity = traitsOf(db, p).longevity;
  if (mode === 'moinsCher' && tier === null) return [];
  const mask = new Uint8Array(db.notes.length);
  for (const nid of p.notes) mask[nid] = 1;
  const firstWord = p.name.split(' ')[0].toLowerCase();

  // Pre-selection rapide sur le profil et les notes communes, puis comparaison complete
  const pre: { i: number; s: number }[] = [];
  for (let i = 0; i < db.perfumes.length; i++) {
    if (i === id) continue;
    const q = db.perfumes[i];
    if (q.brandId === p.brandId && q.name.split(' ')[0].toLowerCase() === firstWord) continue;
    if (q.hidden || (q.tier === 5 && !q.frag)) continue;
    if (mode === 'moinsCher') {
      const t = tierOf(q);
      if (t === null || t >= tier!) continue;
    }
    const c = vecCos(db, id, i);
    if (c < 0.82) continue;
    let inter = 0;
    for (const nid of q.notes) inter += mask[nid];
    if (inter === 0) continue;
    pre.push({ i, s: c + inter / Math.sqrt(p.notes.length * q.notes.length) });
  }
  pre.sort((x, y) => y.s - x.s);

  const out: Dupe[] = [];
  for (const { i } of pre.slice(0, 400)) {
    const q = db.perfumes[i];
    if (mode === 'tenue' && traitsOf(db, q).longevity < longevity + 0.06) continue;
    out.push({ id: i, cmp: compare(db, p, q), saving: savingOf(p, q) });
  }
  // Tri par pourcentage affiche, puis par notoriete a egalite
  out.sort((x, y) => simPct(y.cmp.total) - simPct(x.cmp.total) || popularity(db.perfumes[y.id]) - popularity(db.perfumes[x.id]));

  // Pas plus de trois alternatives par maison
  const perBrand = new Map<number, number>();
  const res: Dupe[] = [];
  for (const d of out) {
    const b = db.perfumes[d.id].brandId;
    const c = perBrand.get(b) ?? 0;
    if (c >= 3) continue;
    perBrand.set(b, c + 1);
    res.push(d);
    if (res.length >= count) break;
  }
  return res;
}

/** Petit bonus aux parfums connus (beaucoup d'avis), pour proposer des alternatives faciles a trouver. */
function popularity(p: Perfume): number {
  const v = p.frag?.votes ?? 0;
  return Math.min(0.04, Math.log10(1 + v) / 100) + (p.notable ? 0.01 : 0);
}

/** Pourcentage affiche (arrondi). */
export function simPct(x: number): number {
  return Math.round(clamp01(x) * 100);
}
