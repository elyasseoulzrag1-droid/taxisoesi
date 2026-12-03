import { type Db, type Gender, N_AXES, type Perfume, search, type Season, traitsOf, type Usage } from './db';
import { type Tier, tierOf } from './prices';
import { normalize } from './text';

/**
 * Sommelier : comprend une demande ecrite en francais courant
 * (« un parfum feminin, sensuel, gourmand, avec un sillage puissant »)
 * et la traduit en criteres. Tout se fait sur le telephone, sans serveur.
 */
export interface SommelierQuery {
  gender: Gender | null;
  /** Poids voulus sur les 8 axes */
  axes: number[];
  notes: number[];
  avoid: number[];
  sillage: 'fort' | 'discret' | null;
  tenue: boolean;
  season: Season | null;
  usage: Usage | null;
  maxTier: Tier | null;
  minTier: Tier | null;
  like: number | null;
  /** Criteres compris, a afficher */
  chips: string[];
}

export interface SommelierResult {
  id: number;
  score: number;
  why: string[];
}

type AxisW = Partial<Record<'A' | 'An' | 'B' | 'E' | 'Fl' | 'Fr' | 'Su' | 'V', number>>;
const AX: Record<string, number> = { A: 0, An: 1, B: 2, E: 3, Fl: 4, Fr: 5, Su: 6, V: 7 };

const FACETS: { re: RegExp; label: string; w: AxisW; notes?: string[]; usage?: Usage }[] = [
  { re: /\b(gourmand|gourmande|gourmands|sucre|sucree|sucres|dessert|patisserie|bonbon|vanille)\b/, label: 'Gourmand', w: { Su: 1 } },
  { re: /\b(boise|boisee|boises|bois)\b/, label: 'Boisé', w: { B: 1 } },
  { re: /\b(frais|fraiche|fraicheur|rafraichissant|fraiches)\b/, label: 'Frais', w: { A: 0.6, V: 0.6 } },
  { re: /\b(floral|florale|floraux|fleuri|fleurie|fleurs)\b/, label: 'Floral', w: { Fl: 1 } },
  { re: /\b(fruite|fruitee|fruites|fruits?)\b/, label: 'Fruité', w: { Fr: 1 } },
  { re: /\b(epice|epicee|epices|epicees)\b/, label: 'Épicé', w: { E: 1 } },
  { re: /\b(agrumes?|hesperide|hesperidee|citronne|citronnee|zeste)\b/, label: 'Hespéridé', w: { A: 1 } },
  { re: /\b(vert|verte|herbace|herbacee|nature|jardin|feuilles)\b/, label: 'Vert', w: { V: 1 } },
  { re: /\b(cuir|cuire|cuirs)\b/, label: 'Cuir', w: { An: 0.7, B: 0.3 }, notes: ['Cuir', 'Daim'] },
  { re: /\b(animal|animale|animalique|bestial)\b/, label: 'Animal', w: { An: 1 } },
  { re: /\b(aquatique|marin|marine|ocean|mer|plage|iode|iodee)\b/, label: 'Aquatique', w: { A: 0.5, V: 0.5 }, notes: ['Notes marines', 'Sel marin', 'Notes ozoniques'] },
  { re: /\b(poudre|poudree|poudres|cosmetique|rouge a levres)\b/, label: 'Poudré', w: { Fl: 0.6, Su: 0.3 }, notes: ['Iris', 'Violette', 'Héliotrope', 'Notes poudrées'] },
  { re: /\b(musque|musquee|musc|muscs|propre|clean|savon|savonneux|linge)\b/, label: 'Musqué', w: { An: 0.4, Fl: 0.2 }, notes: ['Musc', 'Musc blanc'] },
  { re: /\b(ambre|ambree|oriental|orientale|chaud|chaude|chaleureux|chaleureuse)\b/, label: 'Ambré', w: { Su: 0.55, E: 0.25, B: 0.2 } },
  { re: /\b(sensuel|sensuelle|sexy|seduisant|seduisante|seduction|envoutant|envoutante|charnel)\b/, label: 'Sensuel', w: { Su: 0.5, An: 0.5 }, usage: 'sortir' },
  { re: /\b(elegant|elegante|chic|classe|raffine|raffinee|sophistique)\b/, label: 'Élégant', w: { Fl: 0.4, B: 0.2 }, notes: ['Iris', 'Aldéhydes'] },
  { re: /\b(doux|douce|reconfortant|reconfortante|cocooning|cosy|regressif|regressive|cocon)\b/, label: 'Doux', w: { Su: 0.6, An: 0.2 }, notes: ['Musc'] },
  { re: /\b(intense|profond|profonde|sombre|mysterieux|mysterieuse|noir)\b/, label: 'Intense', w: { B: 0.4, An: 0.3, E: 0.3 } },
  { re: /\b(fume|fumee|smoky|feu de bois)\b/, label: 'Fumé', w: { B: 0.6, E: 0.4 }, notes: ['Fumée', 'Encens', 'Goudron de bouleau'] },
  { re: /\b(solaire|ensoleille|monoi|tropical|exotique)\b/, label: 'Solaire', w: { Fl: 0.5, Su: 0.3, Fr: 0.2 }, notes: ['Noix de coco', 'Tiaré', 'Notes solaires'] },
];

const NEGATION = /\b(sans|pas de|pas d|pas trop de|pas trop d|pas trop|pas|jamais de|evite|eviter|deteste|horreur de|allergique a|allergique au|aucun|aucune|ni)\s+(?:la |le |les |l |du |de la |des )?$/;

/** Analyse la demande. */
export function parseRequest(db: Db, input: string): SommelierQuery {
  const text = ` ${normalize(input).replace(/[’']/g, ' ').replace(/[^a-z0-9€%\s-]/g, ' ').replace(/\s+/g, ' ')} `;
  const q: SommelierQuery = {
    gender: null,
    axes: new Array(N_AXES).fill(0),
    notes: [],
    avoid: [],
    sillage: null,
    tenue: false,
    season: null,
    usage: null,
    maxTier: null,
    minTier: null,
    like: null,
    chips: [],
  };
  const chip = (c: string) => {
    if (!q.chips.includes(c)) q.chips.push(c);
  };

  if (/\b(mixte|unisexe|unisex|non genre)\b/.test(text)) {
    q.gender = 'U';
    chip('Mixte');
  } else if (/\b(feminin|feminine|femme|femmes|pour elle|ma copine|ma femme|ma mere|woman|women)\b/.test(text)) {
    q.gender = 'F';
    chip('Féminin');
  } else if (/\b(masculin|masculine|homme|hommes|pour lui|mon copain|mon mari|mon pere|man|men)\b/.test(text)) {
    q.gender = 'M';
    chip('Masculin');
  }

  const addNote = (name: string, avoid: boolean) => {
    const nid = db.notes.findIndex((n) => n.name === name);
    if (nid < 0) return;
    const list = avoid ? q.avoid : q.notes;
    if (!list.includes(nid)) list.push(nid);
  };

  for (const f of FACETS) {
    const m = f.re.exec(text);
    if (!m) continue;
    const before = text.slice(0, m.index);
    if (NEGATION.test(before)) {
      chip(`Pas ${f.label.toLowerCase()}`);
      for (const [k, w] of Object.entries(f.w)) q.axes[AX[k]] -= (w ?? 0) * 0.8;
      continue;
    }
    chip(f.label);
    for (const [k, w] of Object.entries(f.w)) q.axes[AX[k]] += w ?? 0;
    f.notes?.forEach((n) => addNote(n, false));
    if (f.usage && !q.usage) q.usage = f.usage;
  }

  // Notes citees, la plus longue d'abord (« fleur d'oranger » avant « orange »)
  const notes = db.notes
    .filter((n) => n.search.length >= 3 && !n.name.startsWith('Notes') && !n.name.startsWith('Accord'))
    .sort((x, y) => y.search.length - x.search.length);
  let rest = text;
  for (const n of notes) {
    const key = ` ${n.search.replace(/[’']/g, ' ').replace(/-/g, ' ')} `;
    const variants = [key, key.replace(/ $/, 's ')];
    for (const v of variants) {
      const idx = rest.indexOf(v);
      if (idx < 0) continue;
      const avoid = NEGATION.test(rest.slice(0, idx + 1));
      addNote(n.name, avoid);
      chip(avoid ? `Sans ${n.name.toLowerCase()}` : n.name);
      rest = rest.slice(0, idx) + ' '.repeat(v.length) + rest.slice(idx + v.length);
      break;
    }
  }

  if (/\b(sillage (puissant|fort|important|enorme|marque)|puissant|puissante|qui se remarque|qu on remarque|projette|projection|beast mode|qui se sent de loin)\b/.test(text)) {
    q.sillage = 'fort';
    chip('Sillage puissant');
  } else if (/\b(discret|discrete|leger|legere|intime|proche de la peau|subtil|subtile|pas trop fort)\b/.test(text)) {
    q.sillage = 'discret';
    chip('Discret');
  }
  if (/\b(tenue|tient|tenace|longue duree|toute la journee|longtemps|du matin au soir|qui dure)\b/.test(text)) {
    q.tenue = true;
    chip('Longue tenue');
  }
  if (/\b(ete|estival|estivale|chaleur|vacances|soleil|canicule)\b/.test(text)) {
    q.season = 'chaudes';
    chip('Été');
  } else if (/\b(hiver|hivernal|automne|froid|noel|neige)\b/.test(text)) {
    q.season = 'froides';
    chip('Hiver');
  }
  const usageText = text.replace(/toute la journee|du matin au soir|tous les jours/g, ' ');
  if (/\b(bureau|travail|boulot|quotidien|journee|reunion|ecole|fac)\b/.test(usageText)) {
    q.usage = 'bureau';
    chip('Journée');
  } else if (/\b(soiree|sortir|sortie|nuit|rendez vous|rencard|date|mariage|fete|club|diner)\b/.test(usageText)) {
    q.usage = 'sortir';
    chip('Soirée');
  }

  const price = /moins de (\d+)\s*(euros?|€|e)?/.exec(text);
  if (price) {
    const n = Number(price[1]);
    q.maxTier = n < 45 ? 1 : n < 90 ? 2 : n < 180 ? 3 : 4;
    chip(`Moins de ${n} €`);
  } else if (/\b(pas cher|pas chere|petit prix|petits prix|abordable|bon marche|budget|economique|dupe|dupes)\b/.test(text)) {
    q.maxTier = 2;
    chip('Petit prix');
  } else if (/\b(luxe|luxueux|niche|haut de gamme|prestige|exclusif)\b/.test(text)) {
    q.minTier = 3;
    chip('Haut de gamme');
  }

  const ref = /\b(comme|ressemble a|ressemblant a|qui rappelle|dans le style de|dans l esprit de|facon|proche de|similaire a|genre)\s+(.+)$/.exec(text);
  if (ref) {
    const words = ref[2].trim().split(' ').slice(0, 6);
    for (let k = words.length; k >= 1 && q.like === null; k--) {
      const phrase = words.slice(0, k).join(' ');
      if (phrase.length < 4) continue;
      const hit = search(db, phrase, 3).perfumes.find((p) => phrase.includes(normalize(p.name)) || normalize(p.name).startsWith(phrase));
      if (hit) {
        q.like = hit.id;
        chip(`Comme ${hit.name}`);
      }
    }
  }
  return q;
}

export function isEmptyQuery(q: SommelierQuery): boolean {
  return q.chips.length === 0;
}

/** Parfums qui repondent le mieux a la demande. */
export function answer(db: Db, q: SommelierQuery, personal: Float32Array | null, count = 30): SommelierResult[] {
  const like = q.like !== null ? db.perfumes[q.like] : null;
  // « comme X mais plus boise » : on part du profil de X et on le decale vers les facettes demandees
  const target = q.axes.map((x, a) => Math.max(0, (like ? db.vecs[like.id * N_AXES + a] : 0) + (like ? 0.6 : 1) * x));
  const hasAxes = target.some((x) => x > 0);
  const negative = q.axes.map((x) => Math.max(0, -x));
  let tn = 0;
  for (const x of target) tn += x * x;
  tn = Math.sqrt(tn);
  const likeNotes = new Set(like?.notes ?? []);
  const wanted = new Set(q.notes);
  const avoid = new Set(q.avoid);

  const scored: SommelierResult[] = [];
  for (let i = 0; i < db.perfumes.length; i++) {
    const p = db.perfumes[i];
    if (like && (i === like.id || (p.brandId === like.brandId && p.name.split(' ')[0] === like.name.split(' ')[0]))) continue;
    if (q.gender === 'F' && p.gender === 'M') continue;
    if (q.gender === 'M' && p.gender === 'F') continue;
    if (q.gender === 'U' && p.gender !== 'U') continue;
    if (p.notes.some((n) => avoid.has(n))) continue;
    if (q.maxTier || q.minTier) {
      const t = tierOf(p);
      if (t === null) continue;
      if (q.maxTier && t > q.maxTier) continue;
      if (q.minTier && t < q.minTier) continue;
    }

    let s = 0;
    let wsum = 0;
    if (hasAxes) {
      let d = 0;
      let pn = 0;
      let neg = 0;
      for (let a = 0; a < N_AXES; a++) {
        const v = db.vecs[i * N_AXES + a];
        d += target[a] * v;
        pn += v * v;
        neg += negative[a] * v;
      }
      const cos = pn > 0 ? d / (tn * Math.sqrt(pn)) : 0;
      s += 0.5 * Math.max(0, (cos - 0.4) / 0.6) - 0.2 * neg;
      wsum += 0.5;
    }
    let hits = 0;
    if (wanted.size) {
      for (const n of p.notes) if (wanted.has(n)) hits++;
      s += 0.4 * (hits / wanted.size);
      wsum += 0.4;
    }
    if (like) {
      let inter = 0;
      for (const n of p.notes) if (likeNotes.has(n)) inter++;
      let d = 0;
      let pn = 0;
      let ln = 0;
      for (let a = 0; a < N_AXES; a++) {
        const v = db.vecs[i * N_AXES + a];
        const w = db.vecs[like.id * N_AXES + a];
        d += v * w;
        pn += v * v;
        ln += w * w;
      }
      const cos = pn > 0 && ln > 0 ? d / Math.sqrt(pn * ln) : 0;
      s += 0.5 * (0.5 * Math.max(0, (cos - 0.6) / 0.4) + 0.5 * Math.min(1, (inter / Math.sqrt(p.notes.length * like.notes.length || 1)) * 1.6));
      wsum += 0.5;
    }
    if (wsum === 0 && personal) {
      s += personal[i];
      wsum += 1;
    }
    if (wsum === 0) continue;
    s /= wsum;
    if (s < 0.25) continue;

    if (q.sillage || q.tenue || q.season || q.usage) {
      const t = traitsOf(db, p);
      if (q.sillage === 'fort') s *= t.sillage >= 0.55 ? 1 + (t.sillage - 0.55) : 0.6;
      if (q.sillage === 'discret') s *= t.sillage <= 0.45 ? 1.1 : 0.65;
      if (q.tenue) s *= t.longevity >= 0.6 ? 1 + (t.longevity - 0.6) : 0.7;
      if (q.season) s *= t.season === q.season ? 1.08 : t.season === 'toutes' ? 1 : 0.75;
      if (q.usage) s *= t.usage === q.usage ? 1.08 : t.usage === 'tous' ? 1 : 0.8;
    }
    if (personal) s *= 0.85 + 0.3 * personal[i];
    if (like && !q.gender && like.gender !== 'U' && p.gender !== 'U' && p.gender !== like.gender) s *= 0.8;
    // Privilegie les parfums connus et faciles a trouver
    const pop = Math.max(Math.min(1, Math.log10(1 + (p.frag?.votes ?? 0)) / 3.5), p.notable ? 0.7 : 0.3);
    s *= 0.7 + 0.3 * pop;
    scored.push({ id: i, score: s, why: [] });
  }
  scored.sort((x, y) => y.score - x.score);

  const perBrand = new Map<number, number>();
  const out: SommelierResult[] = [];
  for (const r of scored) {
    const p = db.perfumes[r.id];
    const c = perBrand.get(p.brandId) ?? 0;
    if (c >= 2) continue;
    perBrand.set(p.brandId, c + 1);
    r.why = explain(db, p, q);
    out.push(r);
    if (out.length >= count) break;
  }
  return out;
}

function explain(db: Db, p: Perfume, q: SommelierQuery): string[] {
  const why: string[] = [];
  const wanted = new Set(q.notes);
  for (const n of p.notes) if (wanted.has(n)) why.push(db.notes[n].name);
  if (p.frag?.accords.length) why.push(...p.frag.accords.slice(0, 2).map((a) => db.accords[a].name));
  const t = traitsOf(db, p);
  if (q.sillage === 'fort' && t.sillage >= 0.55) why.push('Sillage puissant');
  if (q.tenue && t.longevity >= 0.6) why.push('Bonne tenue');
  if (why.length < 3) {
    if (p.family) why.push(p.family);
    for (const n of p.notes.slice(0, 2)) why.push(db.notes[n].name);
  }
  return [...new Set(why)].slice(0, 4);
}

export const EXAMPLES = [
  'Un parfum féminin, sensuel et gourmand, avec un sillage puissant',
  'Quelque chose de frais pour le bureau en été',
  'Un boisé masculin pour l’hiver qui tient toute la journée',
  'Un parfum comme Baccarat Rouge 540 mais pas cher',
  'Une rose élégante sans patchouli',
  'Un parfum mixte, poudré et discret',
];
