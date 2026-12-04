import { climateOf, type Db, type Perfume } from './db';
import { isNiche } from './niche';
import { tierOf } from './prices';
import { DEFAULT_DECK_FILTERS, type DeckFilters, type Era } from './store';

export const ERA_LABEL: Record<Era, string> = {
  old: 'Classiques (avant 2000)',
  mid: '2000 à 2014',
  new: 'Récents (2015 et après)',
};

export function eraOf(year: number): Era | null {
  if (!year) return null;
  return year < 2000 ? 'old' : year < 2015 ? 'mid' : 'new';
}

// Saison et moment de chaque parfum, calcules une fois (0 = pas encore calcule).
let climate: Uint8Array | null = null;
const SEASON_CODE = { chaudes: 1, froides: 2, toutes: 3 } as const;
const USAGE_CODE = { bureau: 4, sortir: 8, tous: 12 } as const;

function climateCode(db: Db, p: Perfume): number {
  if (!climate) climate = new Uint8Array(db.perfumes.length);
  let c = climate[p.id];
  if (c === 0) {
    const { season, usage } = climateOf(db, p);
    c = SEASON_CODE[season] | USAGE_CODE[usage];
    climate[p.id] = c;
  }
  return c;
}

// Gamme de prix par maison (0 = inconnue, 255 = pas encore calculee).
let tiers: Uint8Array | null = null;
function tierCode(db: Db, p: Perfume): number {
  if (!tiers) tiers = new Uint8Array(db.brands.length).fill(255);
  let t = tiers[p.brandId];
  if (t === 255) {
    t = tierOf(p) ?? 0;
    tiers[p.brandId] = t;
  }
  return t;
}

/** Nombre de filtres actifs (la mise en avant de la niche par defaut n'en est pas un). */
export function activeFilterCount(f: DeckFilters): number {
  return (
    (f.niche !== DEFAULT_DECK_FILTERS.niche ? 1 : 0) +
    f.genders.length +
    f.families.length +
    f.tiers.length +
    f.seasons.length +
    f.usages.length +
    f.eras.length
  );
}

/** Le parfum passe-t-il les filtres ? Une liste vide laisse tout passer. */
export function matchesFilters(db: Db, f: DeckFilters, p: Perfume): boolean {
  if (f.niche === 'only' && !isNiche(db, p)) return false;
  if (f.niche === 'boost' && p.tier > 1) return false;
  if (f.genders.length && !f.genders.includes(p.gender)) return false;
  if (f.families.length && !f.families.includes(p.famIdx)) return false;
  if (f.tiers.length && !f.tiers.includes(tierCode(db, p))) return false;
  if (f.eras.length) {
    const era = eraOf(p.year);
    if (!era || !f.eras.includes(era)) return false;
  }
  if (f.seasons.length || f.usages.length) {
    const c = climateCode(db, p);
    if (f.seasons.length && !f.seasons.some((s) => c & SEASON_CODE[s])) return false;
    if (f.usages.length && !f.usages.some((u) => c & USAGE_CODE[u])) return false;
  }
  return true;
}

/** Nombre de parfums de la base qui passent les filtres. */
export function countMatches(db: Db, f: DeckFilters, accept: (p: Perfume) => boolean): number {
  let n = 0;
  for (const p of db.perfumes) if (accept(p) && matchesFilters(db, f, p)) n++;
  return n;
}
