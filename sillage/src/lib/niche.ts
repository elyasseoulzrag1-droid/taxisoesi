import type { Db, Perfume } from './db';

/**
 * Sillage est une application de parfumerie de niche. Le rang de chaque maison est calcule par
 * scripts/brand_tiers.py : niche, collection privee d'une grande maison, grande maison, grand public,
 * inspirations (dupes) ou maison inconnue. Seuls la niche et les collections privees sont proposes
 * spontanement ; tout reste consultable par la recherche.
 */

/** Avis Fragrantica minimum pour qu'un parfum soit propose de lui-meme. */
const MIN_VOTES = 20;

/** Parfum d'une maison de niche. */
export function isNiche(_db: Db, p: Perfume): boolean {
  return p.tier === 0;
}

/** Parfum qui ressemble a un vrai parfum (pas une brume, une bougie ou un coffret). */
const NOT_PERFUME =
  /hair|body|lotion|d[eé]odorant|shower|gel douche|savon|soap|candle|bougie|cr[eè]me corps|cream|after ?shave|balm|baume/i;
export function isWearable(p: Perfume): boolean {
  return !p.hidden && p.conc !== 'BRUME' && !NOT_PERFUME.test(p.name);
}

/** Selection de Sillage : niche ou collection privee, referencee sur Fragrantica avec assez d'avis. */
export function isCurated(p: Perfume): boolean {
  return (p.tier === 0 || p.tier === 1) && !!p.frag && p.frag.votes >= MIN_VOTES && isWearable(p);
}

/** Parfum connu (toutes maisons sauf inconnues), pour le mode « tout voir ». */
export function isKnown(p: Perfume): boolean {
  return p.tier !== 5 && !!p.frag && p.frag.votes >= MIN_VOTES && isWearable(p);
}

/** Libelle court du rang, pour les badges. */
export function tierBadge(p: Perfume): string | null {
  return p.tier === 0 ? 'Niche' : p.tier === 1 ? 'Collection privée' : null;
}
