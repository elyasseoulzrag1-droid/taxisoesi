import raw from '../data/dupes_known.json';
import type { Db } from './db';

/** Dupe reconnu : alternative citee comme tres proche par plusieurs sources (blogs, forums, comparatifs). */
export interface KnownDupe {
  level: 'high' | 'medium';
  /** Parfum d'origine (celui que l'on copie) */
  original: number;
  dupe: number;
}

/** [cle du parfum d'origine, cle de l'alternative, 1 = tres proche / 0 = proche] */
const PAIRS = raw as [string, string, number][];

let index: { db: Db; map: Map<number, Map<number, KnownDupe>> } | null = null;

function indexOf(db: Db): Map<number, Map<number, KnownDupe>> {
  if (index && index.db === db) return index.map;
  const map = new Map<number, Map<number, KnownDupe>>();
  const add = (x: number, y: number, k: KnownDupe) => {
    let m = map.get(x);
    if (!m) map.set(x, (m = new Map()));
    m.set(y, k);
  };
  for (const [ka, kb, level] of PAIRS) {
    const a = db.byKey.get(ka);
    const b = db.byKey.get(kb);
    if (a === undefined || b === undefined || a === b) continue;
    const k: KnownDupe = { level: level ? 'high' : 'medium', original: a, dupe: b };
    add(a, b, k);
    add(b, a, k);
  }
  index = { db, map };
  return map;
}

export function knownDupeOf(db: Db, a: number, b: number): KnownDupe | null {
  return indexOf(db).get(a)?.get(b) ?? null;
}

/** Alternatives reconnues d'un parfum (et parfums dont il est lui-meme l'alternative). */
export function knownDupesFor(db: Db, id: number): number[] {
  return [...(indexOf(db).get(id)?.keys() ?? [])];
}
