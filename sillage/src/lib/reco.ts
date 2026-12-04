import { AXES, type Db, findNote, N_AXES, type Perfume, traitsOf } from './db';
import { isNiche } from './niche';
import { SCENTS } from './scents';
import type { Prefs, Status, StatusEntry } from './store';

/** Entrees du moteur : preferences + avis + collection. */
export interface RecoInput extends Omit<Prefs, 'firstName'> {
  statuses: Record<string, StatusEntry>;
  owned: Record<string, number>;
}

export interface Profile {
  /** Profil olfactif effectif (8 axes, 0..1) */
  vec: number[];
  /** Score par note (positif = aime) */
  noteScore: Float32Array;
  avoid: Set<number>;
  /** Parfums de reference (fetiches, j'aime, collection) avec leur poids */
  refs: { id: number; w: number }[];
  rated: Set<number>;
  input: RecoInput;
}

const STATUS_WEIGHT: Record<Status, number> = { fetiche: 2, aime: 1, tester: 0.25, bof: -0.8 };
const AXIS_INDEX: Record<string, number> = { A: 0, An: 1, B: 2, E: 3, Fl: 4, Fr: 5, Su: 6, V: 7 };

/** Profil de depart deduit des reponses de l'onboarding. */
export function radarFromAnswers(db: Db, scentLikes: string[], scentDislikes: string[], fetiches: number[]): number[] {
  const v = new Array(N_AXES).fill(0.18);
  for (const s of SCENTS) {
    const sign = scentLikes.includes(s.id) ? 0.55 : scentDislikes.includes(s.id) ? -0.25 : 0;
    if (!sign) continue;
    for (const [k, w] of Object.entries(s.axes)) v[AXIS_INDEX[k]] += sign * (w ?? 0);
  }
  for (const id of fetiches) {
    for (let a = 0; a < N_AXES; a++) v[a] += 0.45 * db.vecs[id * N_AXES + a];
  }
  const max = Math.max(...v);
  return v.map((x) => Math.max(0.06, Math.min(0.95, (x / max) * 0.92)));
}

export function buildProfile(db: Db, input: RecoInput): Profile {
  const vec = input.radar.map((x) => x * 3);
  const noteScore = new Float32Array(db.notes.length);
  const refs: { id: number; w: number }[] = [];
  const rated = new Set<number>();

  const entries = Object.entries(input.statuses);
  for (const [key, e] of entries) {
    const id = db.byKey.get(key);
    if (id === undefined) continue;
    rated.add(id);
    const w = STATUS_WEIGHT[e.s];
    for (let a = 0; a < N_AXES; a++) vec[a] += w * db.vecs[id * N_AXES + a] * 0.6;
    const notes = db.perfumes[id].notes;
    const nw = w / Math.sqrt(notes.length + 1);
    for (const nid of notes) noteScore[nid] += nw;
    if (e.s === 'fetiche' || e.s === 'aime') refs.push({ id, w: e.s === 'fetiche' ? 1 : 0.8 });
  }
  for (const key of Object.keys(input.owned)) {
    const id = db.byKey.get(key);
    if (id === undefined) continue;
    rated.add(id);
    if (input.statuses[key]?.s === 'bof') continue;
    for (let a = 0; a < N_AXES; a++) vec[a] += db.vecs[id * N_AXES + a] * 0.4;
    if (!refs.some((r) => r.id === id)) refs.push({ id, w: 0.7 });
  }

  for (const s of SCENTS) {
    const sign = input.scentLikes.includes(s.id) ? 0.8 : input.scentDislikes.includes(s.id) ? -0.8 : 0;
    if (!sign) continue;
    for (const name of s.notes) {
      const nid = findNote(db, name);
      if (nid >= 0) noteScore[nid] += sign;
    }
  }
  const avoid = new Set<number>();
  for (const n of input.favNotes) {
    const nid = findNote(db, n);
    if (nid >= 0) noteScore[nid] += 3;
  }
  for (const n of input.avoidNotes) {
    const nid = findNote(db, n);
    if (nid >= 0) {
      noteScore[nid] -= 6;
      avoid.add(nid);
    }
  }

  const max = Math.max(...vec, 0.0001);
  const norm = vec.map((x) => Math.max(0.04, x / max));
  refs.sort((a, b) => b.w - a.w);
  return { vec: norm, noteScore, avoid, refs: refs.slice(0, 16), rated, input };
}

/** Score brut 0..1 de chaque parfum. */
export function scoreAll(db: Db, profile: Profile): Float32Array {
  const n = db.perfumes.length;
  const out = new Float32Array(n);
  const pv = profile.vec;
  let pn = 0;
  for (let a = 0; a < N_AXES; a++) pn += pv[a] * pv[a];
  pn = Math.sqrt(pn);

  // Masques de notes des parfums de reference
  const refMasks = profile.refs.map((r) => {
    const m = new Uint8Array(db.notes.length);
    for (const nid of db.perfumes[r.id].notes) m[nid] = 1;
    return { id: r.id, w: r.w, mask: m, len: db.perfumes[r.id].notes.length };
  });
  const hasRefs = refMasks.length > 0;
  const { sex, season, usage, unique, allDay, explore } = profile.input;
  const needTraits = season !== 'any' || usage !== 'any' || allDay;

  for (let i = 0; i < n; i++) {
    const p = db.perfumes[i];
    const o = i * N_AXES;
    let dot = 0;
    let qn = 0;
    for (let a = 0; a < N_AXES; a++) {
      const q = db.vecs[o + a];
      dot += pv[a] * q;
      qn += q * q;
    }
    const cos = qn > 0 ? dot / (pn * Math.sqrt(qn)) : 0;
    let sAxes = Math.max(0, Math.min(1, (cos - 0.5) / 0.48));
    if (explore) sAxes = Math.max(0, Math.min(1, 1.15 - sAxes));

    let ns = 0;
    let avoided = 0;
    for (const nid of p.notes) {
      ns += profile.noteScore[nid];
      if (profile.avoid.has(nid)) avoided++;
    }
    const sNotes = (Math.tanh(ns / Math.sqrt(p.notes.length + 1) / 1.2) + 1) / 2;

    let sRefs = 0;
    if (hasRefs) {
      for (const r of refMasks) {
        let inter = 0;
        for (const nid of p.notes) inter += r.mask[nid];
        const jac = inter / (p.notes.length + r.len - inter || 1);
        let d = 0;
        let rn = 0;
        for (let a = 0; a < N_AXES; a++) {
          const rv = db.vecs[r.id * N_AXES + a];
          d += rv * db.vecs[o + a];
          rn += rv * rv;
        }
        const c = qn > 0 && rn > 0 ? d / Math.sqrt(qn * rn) : 0;
        const sim = r.w * (0.55 * Math.max(0, (c - 0.5) / 0.5) + 0.45 * Math.min(1, jac * 1.8));
        if (sim > sRefs) sRefs = sim;
      }
      if (explore) sRefs = 0.5 * (1 - sRefs);
    }

    let score = hasRefs ? 0.5 * sAxes + 0.22 * sNotes + 0.28 * sRefs : 0.7 * sAxes + 0.3 * sNotes;

    if (avoided) score *= Math.pow(0.55, avoided);
    if (sex === 'F' && p.gender === 'M') score *= 0.72;
    if (sex === 'M' && p.gender === 'F') score *= 0.72;
    if (unique && p.notable && MAINSTREAM.has(p.brand)) score *= 0.85;
    if (unique && !p.notable) score *= 1.02;
    if (p.notable) score *= 1.03;
    if (needTraits) {
      const t = traitsOf(db, p);
      if (season !== 'any' && t.season !== season && t.season !== 'toutes' && season !== 'toutes') score *= 0.82;
      if (usage !== 'any' && t.usage !== usage && t.usage !== 'tous' && usage !== 'tous') score *= 0.88;
      if (allDay && t.longevity < 0.5) score *= 0.85;
    }
    out[i] = Math.min(1, score);
  }
  return out;
}

const MAINSTREAM = new Set([
  'Dior', 'Chanel', 'Yves Saint Laurent', 'Lancôme', 'Giorgio Armani', 'Hugo Boss', 'Calvin Klein', 'Versace',
  'Dolce & Gabbana', 'Carolina Herrera', 'Rabanne', 'Jean Paul Gaultier', 'Mugler', 'Givenchy', 'Gucci', 'Burberry',
  'Prada', 'Valentino', 'Azzaro', 'Lacoste', 'Davidoff', 'Montblanc', 'Narciso Rodriguez', 'Viktor & Rolf',
]);

/** Affinite affichee en pourcentage. */
export function affinityPct(raw: number): number {
  const x = Math.max(0, Math.min(1, raw));
  return Math.round(20 + 79 * Math.pow(x, 1.6));
}

/** Ecarte brumes, soins et bougies des suggestions mises en avant. */
const NOT_PERFUME =
  /hair|body|lotion|d[eé]odorant|shower|gel|savon|soap|candle|bougie|cr[eè]me|cream|after ?shave|balm|baume/i;
export function isWearable(p: Perfume): boolean {
  return p.conc !== 'BRUME' && !NOT_PERFUME.test(p.name);
}

export function ranked(db: Db, scores: Float32Array, profile: Profile, limit = 300, filter?: (p: Perfume) => boolean): number[] {
  const idx: number[] = [];
  for (let i = 0; i < scores.length; i++) {
    if (profile.rated.has(i)) continue;
    if (filter && !filter(db.perfumes[i])) continue;
    idx.push(i);
  }
  idx.sort((a, b) => scores[b] - scores[a]);
  return idx.slice(0, limit);
}

export interface DeckOptions {
  /** boost : la niche est mise en avant ; only : rien qu'elle ; all : aucun traitement particulier. */
  niche: 'boost' | 'only' | 'all';
  /** Filtre supplementaire (filtres choisis dans « Decouvrir »). */
  filter?: (p: Perfume) => boolean;
}

/**
 * Paquet de cartes a swiper : surtout les meilleures affinites, un peu de decouverte.
 * En mode « boost », deux cartes sur trois viennent des meilleures maisons de niche.
 */
export function buildDeck(
  db: Db,
  scores: Float32Array,
  profile: Profile,
  exclude: Set<number>,
  count = 12,
  opts: DeckOptions = { niche: 'boost' },
): number[] {
  const accept = (p: Perfume) =>
    isWearable(p) && (opts.niche !== 'only' || isNiche(db, p)) && (!opts.filter || opts.filter(p));
  const order = ranked(db, scores, profile, 6000, accept).filter((i) => !exclude.has(i));
  const top = order.slice(0, 450);
  const wild = order.slice(450, 4000);
  const niche = opts.niche === 'boost' ? order.filter((i) => isNiche(db, db.perfumes[i])).slice(0, 300) : [];
  const deck: number[] = [];
  const used = new Set<number>();
  let lastBrand = -1;
  let guard = 0;
  while (deck.length < count && guard++ < 2000) {
    const slot = deck.length;
    const pool = wild.length > 0 && slot % 6 === 5 ? wild : niche.length > 0 && slot % 3 !== 2 ? niche : top;
    if (pool.length === 0) break;
    const best = scores[pool[0]];
    // Tirage pondere
    let total = 0;
    const weights = pool.map((i) => {
      const p = db.perfumes[i];
      const w =
        used.has(i) || p.brandId === lastBrand ? 0 : Math.exp((scores[i] - best) / 0.06) * (p.notable ? 1.8 : 1);
      total += w;
      return w;
    });
    if (total === 0) {
      if (pool === top) break;
      // Ce tiroir est epuise : on continue avec le classement general.
      if (pool === niche) niche.length = 0;
      else wild.length = 0;
      continue;
    }
    let r = Math.random() * total;
    let pick = pool[0];
    for (let k = 0; k < pool.length; k++) {
      r -= weights[k];
      if (r <= 0) {
        pick = pool[k];
        break;
      }
    }
    used.add(pick);
    deck.push(pick);
    lastBrand = db.perfumes[pick].brandId;
  }
  return deck;
}

/** Parfums les plus proches d'un parfum donne. */
export function similar(db: Db, id: number, count = 10): number[] {
  const p = db.perfumes[id];
  const mask = new Uint8Array(db.notes.length);
  for (const nid of p.notes) mask[nid] = 1;
  const o = id * N_AXES;
  let pn = 0;
  for (let a = 0; a < N_AXES; a++) pn += db.vecs[o + a] ** 2;
  pn = Math.sqrt(pn);
  const firstWord = p.name.split(' ')[0].toLowerCase();

  const scored: { i: number; s: number }[] = [];
  for (let i = 0; i < db.perfumes.length; i++) {
    if (i === id) continue;
    const q = db.perfumes[i];
    if (q.brandId === p.brandId && q.name.split(' ')[0].toLowerCase() === firstWord) continue;
    let inter = 0;
    for (const nid of q.notes) inter += mask[nid];
    if (inter === 0) continue;
    const jac = inter / (p.notes.length + q.notes.length - inter);
    let d = 0;
    let qn = 0;
    for (let a = 0; a < N_AXES; a++) {
      const v = db.vecs[i * N_AXES + a];
      d += db.vecs[o + a] * v;
      qn += v * v;
    }
    const cos = d / (pn * Math.sqrt(qn) || 1);
    const s = 0.5 * cos + 0.5 * jac + (q.famIdx === p.famIdx ? 0.04 : 0) + (q.notable ? 0.07 : 0);
    scored.push({ i, s });
  }
  scored.sort((a, b) => b.s - a.s);
  const out: number[] = [];
  const perBrand = new Map<number, number>();
  for (const { i } of scored) {
    const b = db.perfumes[i].brandId;
    const c = perBrand.get(b) ?? 0;
    if (c >= 2) continue;
    perBrand.set(b, c + 1);
    out.push(i);
    if (out.length >= count) break;
  }
  return out;
}

const FACETS: { label: string; color: string }[] = [
  { label: 'hespéridée', color: '#D9B21E' },
  { label: 'animale', color: '#7A5A48' },
  { label: 'boisée', color: '#9A7A3A' },
  { label: 'épicée', color: '#B5452E' },
  { label: 'florale', color: '#C77A8C' },
  { label: 'fruitée', color: '#EE7F1E' },
  { label: 'gourmande', color: '#E0A060' },
  { label: 'verte', color: '#6FA35A' },
];

/** Facettes aimees, pour l'analyse du profil. */
export function facetsOf(db: Db, profile: Profile): { label: string; color: string }[] {
  const order = profile.vec.map((v, a) => ({ v, a })).sort((x, y) => y.v - x.v);
  const out = order.filter((x) => x.v > 0.45).slice(0, 4).map((x) => FACETS[x.a]);
  // Facettes de texture deduites des notes
  const catScore: Record<string, number> = {};
  profile.noteScore.forEach((s, nid) => {
    if (s > 0) catScore[db.notes[nid].cat] = (catScore[db.notes[nid].cat] ?? 0) + s;
  });
  const extra: { label: string; color: string; s: number }[] = [
    { label: 'crémeuse', color: '#D2A08A', s: (catScore.gourmand ?? 0) * 0.6 + (catScore.fleur_blanche ?? 0) * 0.3 },
    { label: 'poudrée', color: '#A799CD', s: catScore.poudre ?? 0 },
    { label: 'musquée', color: '#9C8F86', s: catScore.musc ?? 0 },
    { label: 'aquatique', color: '#6F9FD8', s: catScore.marin ?? 0 },
    { label: 'ambrée', color: '#C88A3F', s: catScore.ambre ?? 0 },
  ];
  extra.sort((a, b) => b.s - a.s);
  for (const e of extra) {
    if (out.length >= 5) break;
    if (e.s > 0.8 && !out.some((f) => f.label === e.label)) out.push({ label: e.label, color: e.color });
  }
  if (out.length === 0) out.push(FACETS[order[0].a]);
  return out;
}

/** Notes que l'utilisateur aimera probablement (hors favorites). */
export function suggestedNotes(db: Db, profile: Profile, count = 3): number[] {
  const fav = new Set(profile.input.favNotes.map((n) => findNote(db, n)));
  const scored = db.notes
    .filter((nt) => !fav.has(nt.id) && !profile.avoid.has(nt.id) && nt.count > 150 && !nt.name.startsWith('Notes') && !nt.name.startsWith('Accord'))
    .map((nt) => {
      const w = CAT_AXES[nt.cat] ?? [];
      let s = 0;
      for (const [a, x] of w) s += profile.vec[a] * x;
      s += profile.noteScore[nt.id] * 0.35;
      s += Math.log10(nt.count) * 0.05;
      return { id: nt.id, s };
    })
    .sort((a, b) => b.s - a.s);
  return scored.slice(0, count).map((x) => x.id);
}

const CAT_AXES: Record<string, [number, number][]> = {
  agrume: [[0, 1]],
  marin: [[7, 0.5], [0, 0.5]],
  fruit: [[5, 1]],
  fleur: [[4, 1]],
  fleur_blanche: [[4, 1]],
  poudre: [[4, 0.7], [6, 0.3]],
  vert: [[7, 1]],
  aromatique: [[7, 0.7], [3, 0.2]],
  the: [[7, 0.8]],
  epice_fraiche: [[3, 1]],
  epice_chaude: [[3, 1], [6, 0.25]],
  bois: [[2, 1]],
  mousse: [[2, 0.6], [7, 0.4]],
  oud: [[2, 0.8], [1, 0.5]],
  ambre: [[6, 0.55], [3, 0.25], [2, 0.2]],
  encens: [[2, 0.5], [3, 0.5]],
  ambre_gris: [[1, 0.5], [2, 0.3]],
  musc: [[1, 0.55], [4, 0.25]],
  animal: [[1, 1]],
  cuir: [[1, 0.6], [2, 0.3]],
  gourmand: [[6, 1]],
  tabac: [[2, 0.4], [6, 0.35], [3, 0.25]],
  aldehyde: [[0, 0.4], [4, 0.4]],
};

export function topAxisName(vec: number[]): string {
  let best = 0;
  for (let a = 1; a < vec.length; a++) if (vec[a] > vec[best]) best = a;
  return AXES[best];
}
