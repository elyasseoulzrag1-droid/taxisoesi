import { type Db, N_AXES, type Perfume, traitsOf } from './db';
import { isCurated } from './niche';
import { hasPhoto } from './photos';

/** Une association de deux parfums a superposer. */
export interface LayerPair {
  /** Parfum a vaporiser en premier (le plus riche) */
  base: number;
  /** Parfum a vaporiser par-dessus */
  top: number;
  score: number;
  /** Notes communes qui font le lien */
  shared: number[];
  /** Notes que le second apporte */
  brings: number[];
  /** Phrase d'explication */
  why: string;
  result: string;
  /** Detail du score (0..1) : notes en commun, contraste utile, ecart de richesse, accord classique */
  parts: { harmony: number; contrast: number; balance: number; accord: number };
  /** Vaporisations conseillees : fond puis voile */
  spray: [number, number];
}

const ADJ = ['hespéridé', 'animal', 'boisé', 'épicé', 'floral', 'fruité', 'gourmand', 'vert'];

// Associations classiques (axes dominants, ordre indifferent) : bonus et explication
const RULES: { a: number; b: number; s: number; why: string }[] = [
  { a: 6, b: 0, s: 1, why: 'Le duo classique : les agrumes allègent la douceur et la rendent plus lumineuse.' },
  { a: 6, b: 4, s: 0.9, why: 'Les fleurs gagnent en rondeur et en chaleur sur une base gourmande.' },
  { a: 2, b: 0, s: 0.85, why: 'La fraîcheur des agrumes réveille les bois sans les écraser.' },
  { a: 2, b: 4, s: 0.9, why: 'Un floral boisé : les bois donnent de la tenue et de la profondeur aux fleurs.' },
  { a: 6, b: 3, s: 0.9, why: 'Épices et douceur se répondent pour un sillage chaleureux.' },
  { a: 2, b: 3, s: 0.85, why: 'Les épices relèvent les bois : un mélange chic et chaud.' },
  { a: 6, b: 5, s: 0.8, why: 'Fruits et notes sucrées : un mélange gourmand et joyeux.' },
  { a: 4, b: 5, s: 0.8, why: 'Un floral fruité frais et facile à porter.' },
  { a: 7, b: 2, s: 0.8, why: 'Le vert apporte de l’air à une base boisée.' },
  { a: 1, b: 4, s: 0.75, why: 'Le musc et les notes animales donnent un effet peau aux fleurs.' },
  { a: 1, b: 2, s: 0.7, why: 'Bois et notes animales : un mélange profond et sensuel.' },
  { a: 0, b: 4, s: 0.7, why: 'Les agrumes rendent le bouquet floral plus pétillant.' },
  { a: 7, b: 0, s: 0.6, why: 'Un mélange très frais, idéal par temps chaud.' },
];
const CLASHES: { a: number; b: number; why: string }[] = [
  { a: 5, b: 1, why: 'Attention : fruits et notes animales se marient rarement bien.' },
  { a: 6, b: 7, why: 'Attention : le gourmand et le vert peuvent se contrarier.' },
];

const CLAMP = (x: number) => Math.max(0, Math.min(1, x));

function vec(db: Db, id: number): number[] {
  const out = new Array(N_AXES);
  for (let a = 0; a < N_AXES; a++) out[a] = db.vecs[id * N_AXES + a];
  return out;
}

function cosine(x: number[], y: number[]): number {
  let d = 0;
  let nx = 0;
  let ny = 0;
  for (let a = 0; a < x.length; a++) {
    d += x[a] * y[a];
    nx += x[a] * x[a];
    ny += y[a] * y[a];
  }
  return nx > 0 && ny > 0 ? d / Math.sqrt(nx * ny) : 0;
}

function topAxis(v: number[]): number {
  let best = 0;
  for (let a = 1; a < v.length; a++) if (v[a] > v[best]) best = a;
  return best;
}

/** Plus la valeur est haute, plus le parfum est riche (a poser en premier). */
function weight(db: Db, p: Perfume, v: number[]): number {
  const t = traitsOf(db, p);
  return t.longevity + 0.5 * t.sillage + 0.3 * v[6] + 0.3 * v[1] + 0.2 * v[2] - 0.3 * v[0] - 0.2 * v[7];
}

/** Evalue la superposition de deux parfums. */
export function layerPair(db: Db, a: Perfume, b: Perfume): LayerPair {
  const va = vec(db, a.id);
  const vb = vec(db, b.id);
  const wa = weight(db, a, va);
  const wb = weight(db, b, vb);
  const [base, top] = wa >= wb ? [a, b] : [b, a];
  const tBase = traitsOf(db, base);
  const tTop = traitsOf(db, top);

  const cos = cosine(va, vb);
  const baseSet = new Set(base.notes);
  const shared = top.notes.filter((n) => baseSet.has(n));
  const harmony = CLAMP(0.5 * (shared.length / Math.sqrt(base.notes.length * top.notes.length || 1)) * 2 + 0.5 * CLAMP((cos - 0.5) / 0.4));
  // Ni trop pareil (aucun interet), ni trop eloigne (risque de cacophonie)
  const complement = CLAMP(1 - Math.abs(cos - 0.8) / 0.22);
  const balance = CLAMP(Math.abs(wa - wb) / 0.35);

  const xa = topAxis(va);
  const xb = topAxis(vb);
  let ruleScore = 0.35;
  let why = '';
  const rule = RULES.find((r) => (r.a === xa && r.b === xb) || (r.a === xb && r.b === xa));
  if (rule) {
    ruleScore = rule.s;
    why = rule.why;
  } else if (xa === xb) {
    ruleScore = 0.4;
    why = `Deux parfums ${ADJ[xa]}s : le mélange renforce ce caractère et ajoute de la nuance.`;
  }
  const clash = CLASHES.find((r) => (r.a === xa && r.b === xb) || (r.a === xb && r.b === xa));
  if (clash) {
    ruleScore = 0.05;
    why = clash.why;
  }
  let penalty = 1;
  if (tBase.sillage > 0.7 && tTop.sillage > 0.7) {
    penalty = 0.8;
    why += ' Deux parfums puissants : une seule vaporisation de chaque suffit.';
  }
  if (!why) why = `Un mélange ${ADJ[xa]} et ${ADJ[xb]}.`;

  const sum = va.map((x, i) => x + vb[i]);
  const order = sum.map((v, i) => ({ v, i })).sort((p, q) => q.v - p.v);
  const result = order[1].v > order[0].v * 0.8 ? `${ADJ[order[0].i]} et ${ADJ[order[1].i]}` : ADJ[order[0].i];

  const topLayer = tTop.pyramid[0].length ? tTop.pyramid[0] : top.notes;
  const brings = topLayer.filter((n) => !baseSet.has(n)).slice(0, 3);

  const raw = (0.3 * harmony + 0.25 * complement + 0.3 * ruleScore + 0.15 * balance) * penalty;
  // Le voile plus puissant que le fond : une seule touche, sinon il couvre tout
  const spray: [number, number] = tTop.sillage > tBase.sillage + 0.1 ? [2, 1] : tBase.sillage > 0.7 ? [1, 1] : [2, 2];
  return {
    base: base.id,
    top: top.id,
    score: CLAMP(Math.pow(raw, 0.8)),
    shared: shared.slice(0, 4),
    brings,
    why: why.trim(),
    result,
    parts: { harmony, contrast: complement, balance, accord: ruleScore },
    spray,
  };
}

/** Meilleures associations parmi une liste, eventuellement autour d'un parfum donne. */
export function bestPairs(db: Db, ids: number[], focus: number | null, count = 20): LayerPair[] {
  const out: LayerPair[] = [];
  const uniq = [...new Set(ids)];
  if (focus !== null) {
    for (const id of uniq) if (id !== focus) out.push(layerPair(db, db.perfumes[focus], db.perfumes[id]));
  } else {
    for (let i = 0; i < uniq.length; i++)
      for (let j = i + 1; j < uniq.length; j++) out.push(layerPair(db, db.perfumes[uniq[i]], db.perfumes[uniq[j]]));
  }
  out.sort((x, y) => y.score - x.score);
  return out.slice(0, count);
}

let curated: number[] | null = null;

/**
 * Vivier de parfums de niche pour les idees d'associations : maisons de niche et collections privees,
 * bien notes et suivis par les membres, photographies de preference, quatre par maison au plus.
 */
export function curatedIds(db: Db, count = 320): number[] {
  if (!curated) {
    const scored = db.perfumes
      .filter((p) => isCurated(p) && p.frag!.votes >= 150 && p.frag!.rating >= 3.7)
      .map((p) => ({
        id: p.id,
        b: p.brandId,
        s: Math.log10(p.frag!.votes) * (p.frag!.rating - 2.5) * (hasPhoto(p.id) ? 1.25 : 1) * (p.tier === 0 ? 1.1 : 1),
      }))
      .sort((x, y) => y.s - x.s);
    const per = new Map<number, number>();
    curated = [];
    for (const x of scored) {
      const c = per.get(x.b) ?? 0;
      if (c >= 4) continue;
      per.set(x.b, c + 1);
      curated.push(x.id);
    }
  }
  return curated.slice(0, count);
}

/** Ancien nom, garde pour compatibilite : le vivier est desormais la niche. */
export const popularIds = curatedIds;

/** Duos signature de la maison : meilleures associations parmi les grands noms de la niche. */
export function signatureDuos(db: Db, count = 8): LayerPair[] {
  const pool = curatedIds(db, 36);
  const pairs = bestPairs(db, pool, null, 60);
  // Un parfum ne revient pas plus de deux fois
  const seen = new Map<number, number>();
  const out: LayerPair[] = [];
  for (const x of pairs) {
    if ((seen.get(x.base) ?? 0) >= 2 || (seen.get(x.top) ?? 0) >= 2) continue;
    seen.set(x.base, (seen.get(x.base) ?? 0) + 1);
    seen.set(x.top, (seen.get(x.top) ?? 0) + 1);
    out.push(x);
    if (out.length >= count) break;
  }
  return out;
}
