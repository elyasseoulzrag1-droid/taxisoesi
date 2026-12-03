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

export function hasPhoto(id: number | undefined): boolean {
  return id !== undefined && entryOf(id) >= 0;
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

async function download(entry: number): Promise<string> {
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
    if (entry < 0 || failed.has(entry)) return { status: 'none' };
    const uri = cachedUri(entry);
    return uri ? { status: 'ready', uri } : { status: 'loading' };
  };
  const [state, setState] = useState<{ entry: number; photo: PhotoState }>(() => ({ entry, photo: initial() }));
  const current = state.entry === entry ? state.photo : initial();

  useEffect(() => {
    if (entry < 0) return;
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
