import { Directory, File, Paths } from 'expo-file-system';
import { fetch } from 'expo/fetch';
import { inflateSync } from 'fflate';
import { useEffect, useState } from 'react';
import { Platform } from 'react-native';

/**
 * Vraies photos de flacons.
 *
 * Les photos sont dans l'archive images.zip du jeu de donnees doevent/perfume (Hugging Face).
 * L'appli ne telecharge jamais l'archive : pour chaque parfum elle demande seulement les octets
 * de sa photo (requete HTTP « Range », ~35 Ko), les decompresse et les garde en cache
 * (fichier sur le telephone, memoire sur le web). src/data/photos.json est produit par
 * scripts/build_photos.py.
 *
 * Pour passer plus tard sur votre propre hebergement (CDN), il suffit de remplacer
 * `download()` par une simple adresse d'image par parfum.
 *
 * Version artefact claude.ai (sans acces a Internet) : la page fixe `window.__SILLAGE_PHOTOS__`.
 * Une adresse : les photos sont lues dans les paquets publies avec l'app (scripts/build_artifact.py).
 * `false` : pas de photos, les flacons sont illustres. `window.__SILLAGE_PHOTO_CUT__` indique que
 * ces photos sont detourees.
 */

interface PhotoData {
  v: number;
  url: string;
  /** Positions des fichiers de l'archive, codees en ecarts. */
  o: number[];
  /** Pour chaque parfum : 1 + numero de sa photo, ou 0. */
  p: number[];
}

const MAX_PARALLEL = 6;
const URL_TTL = 6 * 3600 * 1000;

let data: PhotoData | null = null;
let starts: Float64Array | null = null;

function photoData(): PhotoData {
  if (!data) {
    data = require('../data/photos.json') as PhotoData;
    const s = new Float64Array(data.o.length);
    let acc = 0;
    for (let i = 0; i < data.o.length; i++) {
      acc += data.o[i];
      s[i] = acc;
    }
    starts = s;
  }
  return data;
}

/** Numero de la photo d'un parfum dans l'archive, ou -1. */
function entryOf(id: number): number {
  const d = photoData();
  return (d.p[id] ?? 0) - 1;
}

/** Ou trouver les photos : archive en ligne, paquets publies avec l'app, ou aucune. */
type Source = { kind: 'archive' } | { kind: 'packs'; base: string } | { kind: 'none' };

let source: Source | null = null;
function photoSource(): Source {
  if (!source) {
    const flag =
      Platform.OS === 'web' && typeof window !== 'undefined'
        ? (window as unknown as { __SILLAGE_PHOTOS__?: string | false }).__SILLAGE_PHOTOS__
        : undefined;
    source =
      typeof flag === 'string' ? { kind: 'packs', base: flag } : flag === false ? { kind: 'none' } : { kind: 'archive' };
  }
  return source;
}

/**
 * Photos detourees (fond transparent, flacon pose en bas du cadre) : version artefact, dont les
 * paquets sont prepares par scripts/build_artifact.py. Ailleurs, les photos gardent leur fond blanc.
 */
export function photosAreCut(): boolean {
  if (photoSource().kind !== 'packs' || typeof window === 'undefined') return false;
  return (window as unknown as { __SILLAGE_PHOTO_CUT__?: boolean }).__SILLAGE_PHOTO_CUT__ === true;
}

export function hasPhoto(id: number | undefined): boolean {
  return id !== undefined && photoSource().kind !== 'none' && entryOf(id) >= 0;
}

// ---------------------------------------------------------------------------
// Caches

const ready = new Map<number, string>();
const failed = new Set<number>();
const inflight = new Map<number, Promise<string | null>>();

let dir: Directory | null = null;
function cacheDir(): Directory | null {
  if (Platform.OS === 'web') return null;
  if (!dir) {
    try {
      dir = new Directory(Paths.cache, `photos-${photoData().v}`);
      if (!dir.exists) dir.create({ intermediates: true, idempotent: true });
    } catch {
      dir = null;
    }
  }
  return dir;
}

function cachedFile(entry: number): File | null {
  const d = cacheDir();
  return d ? new File(d, `${entry}.jpg`) : null;
}

/** Adresse deja disponible (memoire ou disque), sans attendre. */
function cachedUri(entry: number): string | null {
  const hit = ready.get(entry);
  if (hit) return hit;
  const f = cachedFile(entry);
  if (f?.exists) {
    ready.set(entry, f.uri);
    return f.uri;
  }
  return null;
}

// ---------------------------------------------------------------------------
// Telechargement

const queue: (() => void)[] = [];
let active = 0;

/** File d'attente limitee ; les dernieres demandes (ce qui est a l'ecran) passent en premier. */
function schedule<T>(task: () => Promise<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    queue.push(() => {
      active++;
      task()
        .then(resolve, reject)
        .finally(() => {
          active--;
          pump();
        });
    });
    pump();
  });
}

function pump() {
  while (active < MAX_PARALLEL && queue.length) queue.pop()!();
}

let resolved: { url: string; at: number } | null = null;
let resolving: Promise<string> | null = null;

/** Adresse directe de l'archive apres redirection (evite un aller-retour par photo). */
function archiveUrl(): Promise<string> {
  if (resolved && Date.now() - resolved.at < URL_TTL) return Promise.resolve(resolved.url);
  if (!resolving) {
    const base = photoData().url;
    resolving = (async () => {
      const ctrl = new AbortController();
      try {
        const res = await fetch(base, { headers: { Range: 'bytes=0-0' }, signal: ctrl.signal });
        // Seule l'adresse finale nous interesse : on n'attend jamais le contenu.
        const url = res.url || base;
        ctrl.abort();
        if (res.status !== 206 && res.status !== 200) return base;
        resolved = { url, at: Date.now() };
        return url;
      } catch {
        return base;
      }
    })().finally(() => {
      resolving = null;
    });
  }
  return resolving;
}

async function rangeRequest(url: string, start: number, end: number): Promise<Uint8Array> {
  const ctrl = new AbortController();
  const res = await fetch(url, { headers: { Range: `bytes=${start}-${end}` }, signal: ctrl.signal });
  if (res.status !== 206) {
    // Le serveur renverrait l'archive entiere (875 Mo) : on coupe tout de suite.
    ctrl.abort();
    throw new Error(`HTTP ${res.status}`);
  }
  return new Uint8Array(await res.arrayBuffer());
}

/** Extrait la photo d'un enregistrement de l'archive (en-tete local + donnees). */
function unzipRecord(rec: Uint8Array): Uint8Array {
  const view = new DataView(rec.buffer, rec.byteOffset, rec.byteLength);
  if (view.getUint32(0, true) !== 0x04034b50) throw new Error('en-tete zip introuvable');
  const method = view.getUint16(8, true);
  const start = 30 + view.getUint16(26, true) + view.getUint16(28, true);
  const body = rec.subarray(start);
  const out = method === 8 ? inflateSync(body) : method === 0 ? body : null;
  if (!out || out[0] !== 0xff || out[1] !== 0xd8) throw new Error('photo illisible');
  return out;
}

// ---------------------------------------------------------------------------
// Paquets de photos (version artefact)

interface PackIndex {
  type: string;
  /** Pour chaque paquet : [photo, taille, photo, taille...] dans l'ordre du fichier. */
  packs: number[][];
}

interface PackSlot {
  pack: number;
  start: number;
  length: number;
}

const MAX_PACKS = 40;

let packIndex: Promise<{ type: string; slots: Map<number, PackSlot> }> | null = null;
/** Paquets lus en entier (quand le serveur ignore les requetes partielles), les plus recents en dernier. */
const packCache = new Map<number, Promise<ArrayBuffer>>();
let rangeOk: boolean | null = null;

function loadPackIndex(base: string) {
  if (!packIndex) {
    packIndex = (async () => {
      const res = await globalThis.fetch(`${base}index.json`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const idx = (await res.json()) as PackIndex;
      const slots = new Map<number, PackSlot>();
      idx.packs.forEach((list, pack) => {
        let start = 0;
        for (let i = 0; i < list.length; i += 2) {
          slots.set(list[i], { pack, start, length: list[i + 1] });
          start += list[i + 1];
        }
      });
      return { type: idx.type, slots };
    })();
    packIndex.catch(() => {
      packIndex = null;
    });
  }
  return packIndex;
}

function wholePack(url: string, pack: number): Promise<ArrayBuffer> {
  let p = packCache.get(pack);
  if (p) {
    packCache.delete(pack);
  } else {
    p = globalThis.fetch(url).then((res) => {
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return res.arrayBuffer();
    });
    p.catch(() => packCache.delete(pack));
  }
  packCache.set(pack, p);
  if (packCache.size > MAX_PACKS) packCache.delete(packCache.keys().next().value!);
  return p;
}

function isWebp(b: Uint8Array) {
  return b.length > 12 && b[0] === 0x52 && b[1] === 0x49 && b[8] === 0x57 && b[9] === 0x45;
}

async function fromPack(base: string, entry: number): Promise<string> {
  const { type, slots } = await loadPackIndex(base);
  const slot = slots.get(entry);
  if (!slot) throw new Error('photo absente');
  const url = `${base}${slot.pack}.webp`;
  const end = slot.start + slot.length;
  let bytes: Uint8Array | null = null;
  if (rangeOk !== false && !packCache.has(slot.pack)) {
    // Requete partielle : seulement les octets de la photo.
    const res = await globalThis.fetch(url, { headers: { Range: `bytes=${slot.start}-${end - 1}` } });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const buf = await res.arrayBuffer();
    if (res.status === 206 && buf.byteLength === slot.length && isWebp(new Uint8Array(buf))) {
      rangeOk = true;
      bytes = new Uint8Array(buf);
    } else if (res.status === 200 && buf.byteLength >= end) {
      // Le serveur a renvoye le paquet entier : on le garde pour ses autres photos.
      rangeOk = false;
      packCache.set(slot.pack, Promise.resolve(buf));
      bytes = new Uint8Array(buf, slot.start, slot.length);
    } else {
      rangeOk = false;
    }
  }
  if (!bytes) bytes = new Uint8Array(await wholePack(url, slot.pack), slot.start, slot.length);
  if (!isWebp(bytes)) throw new Error('photo illisible');
  return URL.createObjectURL(new Blob([bytes as BlobPart], { type }));
}

// ---------------------------------------------------------------------------

async function download(entry: number): Promise<string> {
  const src = photoSource();
  if (src.kind === 'packs') return fromPack(src.base, entry);
  if (src.kind === 'none') throw new Error('pas de photos');
  photoData();
  const s = starts!;
  const from = s[entry];
  const to = s[entry + 1] - 1;
  let url = await archiveUrl();
  let rec: Uint8Array;
  try {
    rec = await rangeRequest(url, from, to);
  } catch {
    // Adresse signee expiree : on la redemande une fois.
    resolved = null;
    url = await archiveUrl();
    rec = await rangeRequest(url, from, to);
  }
  const jpeg = unzipRecord(rec);
  const f = cachedFile(entry);
  if (f) {
    await f.write(jpeg);
    return f.uri;
  }
  return URL.createObjectURL(new Blob([jpeg as BlobPart], { type: 'image/jpeg' }));
}

function loadEntry(entry: number): Promise<string | null> {
  const hit = cachedUri(entry);
  if (hit) return Promise.resolve(hit);
  if (failed.has(entry)) return Promise.resolve(null);
  let p = inflight.get(entry);
  if (!p) {
    p = schedule(() => download(entry))
      .then((uri) => {
        ready.set(entry, uri);
        return uri;
      })
      .catch(() => {
        failed.add(entry);
        return null;
      })
      .finally(() => inflight.delete(entry));
    inflight.set(entry, p);
  }
  return p;
}

/** Signale qu'une photo ne s'affiche pas (fichier abime) : on n'insistera plus. */
export function markPhotoBroken(id: number) {
  const entry = entryOf(id);
  if (entry < 0) return;
  failed.add(entry);
  ready.delete(entry);
  try {
    const f = cachedFile(entry);
    if (f?.exists) f.delete();
  } catch {
    // rien a faire
  }
}

export type PhotoState = { status: 'none' } | { status: 'loading' } | { status: 'ready'; uri: string };

/** Photo d'un parfum : `none` (pas de photo), `loading`, puis `ready` avec son adresse. */
export function usePhoto(id: number | undefined): PhotoState {
  const entry = id === undefined ? -1 : entryOf(id);
  const initial = (): PhotoState => {
    if (entry < 0 || failed.has(entry) || photoSource().kind === 'none') return { status: 'none' };
    const uri = cachedUri(entry);
    return uri ? { status: 'ready', uri } : { status: 'loading' };
  };
  const [state, setState] = useState<{ entry: number; photo: PhotoState }>(() => ({ entry, photo: initial() }));
  const current = state.entry === entry ? state.photo : initial();

  useEffect(() => {
    if (entry < 0 || photoSource().kind === 'none') return;
    let alive = true;
    loadEntry(entry).then((uri) => {
      if (alive) setState({ entry, photo: uri ? { status: 'ready', uri } : { status: 'none' } });
    });
    return () => {
      alive = false;
    };
  }, [entry]);

  return current;
}
