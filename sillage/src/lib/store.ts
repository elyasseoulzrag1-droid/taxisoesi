import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { Season, Usage } from './db';

export type Status = 'bof' | 'tester' | 'aime' | 'fetiche';

export interface Prefs {
  onboarded: boolean;
  sex: 'F' | 'M' | null;
  age: number | null;
  /** Profil olfactif declare (8 axes, 0..1) */
  radar: number[];
  /** Noms (francais) des notes favorites / a eviter */
  favNotes: string[];
  avoidNotes: string[];
  scentLikes: string[];
  scentDislikes: string[];
  changeReason: 'arrete' | 'esprit' | null;
  season: 'any' | Season;
  usage: 'any' | Usage;
  /** Ne doit sentir comme personne d'autre */
  unique: boolean;
  /** Doit tenir du matin au soir */
  allDay: boolean;
  /** Chercher quelque chose de different */
  explore: boolean;
}

export interface StatusEntry {
  s: Status;
  at: number;
}

interface State extends Prefs {
  /** Cle parfum -> avis */
  statuses: Record<string, StatusEntry>;
  /** Cle parfum -> date d'ajout a la collection */
  owned: Record<string, number>;
  followed: string[];
  swipes: number;
  lastAction: { key: string; prev: StatusEntry | null } | null;
  hydrated: boolean;

  setPrefs: (p: Partial<Prefs>) => void;
  setStatus: (key: string, s: Status | null, fromSwipe?: boolean) => void;
  toggleOwned: (key: string) => void;
  toggleFollow: (brand: string) => void;
  toggleNote: (list: 'favNotes' | 'avoidNotes', note: string) => void;
  undo: () => string | null;
  resetProfile: () => void;
  resetAll: () => void;
}

export const DEFAULT_RADAR = [0.3, 0.3, 0.3, 0.3, 0.3, 0.3, 0.3, 0.3];

const defaultPrefs: Prefs = {
  onboarded: false,
  sex: null,
  age: null,
  radar: DEFAULT_RADAR,
  favNotes: [],
  avoidNotes: [],
  scentLikes: [],
  scentDislikes: [],
  changeReason: null,
  season: 'any',
  usage: 'any',
  unique: false,
  allDay: false,
  explore: false,
};

export const useStore = create<State>()(
  persist(
    (set, get) => ({
      ...defaultPrefs,
      statuses: {},
      owned: {},
      followed: [],
      swipes: 0,
      lastAction: null,
      hydrated: false,

      setPrefs: (p) => set(p),

      setStatus: (key, s, fromSwipe) => {
        const prev = get().statuses[key] ?? null;
        const statuses = { ...get().statuses };
        if (s === null || prev?.s === s) delete statuses[key];
        else statuses[key] = { s, at: Date.now() };
        set({
          statuses,
          lastAction: { key, prev },
          swipes: get().swipes + (fromSwipe ? 1 : 0),
        });
      },

      toggleOwned: (key) => {
        const owned = { ...get().owned };
        if (owned[key]) delete owned[key];
        else owned[key] = Date.now();
        set({ owned });
      },

      toggleFollow: (brand) => {
        const f = get().followed;
        set({ followed: f.includes(brand) ? f.filter((b) => b !== brand) : [...f, brand] });
      },

      toggleNote: (list, note) => {
        const other = list === 'favNotes' ? 'avoidNotes' : 'favNotes';
        const cur = get()[list];
        const next = cur.includes(note) ? cur.filter((n) => n !== note) : [...cur, note];
        set({ [list]: next, [other]: get()[other].filter((n) => n !== note) } as Partial<State>);
      },

      undo: () => {
        const la = get().lastAction;
        if (!la) return null;
        const statuses = { ...get().statuses };
        if (la.prev) statuses[la.key] = la.prev;
        else delete statuses[la.key];
        set({ statuses, lastAction: null, swipes: Math.max(0, get().swipes - 1) });
        return la.key;
      },

      resetProfile: () => set({ ...defaultPrefs }),

      resetAll: () => set({ ...defaultPrefs, statuses: {}, owned: {}, followed: [], swipes: 0, lastAction: null }),
    }),
    {
      name: 'sillage-v1',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: ({ hydrated, lastAction, ...rest }) => {
        void hydrated;
        void lastAction;
        return Object.fromEntries(Object.entries(rest).filter(([, v]) => typeof v !== 'function'));
      },
      onRehydrateStorage: () => () => {
        useStore.setState({ hydrated: true });
      },
    },
  ),
);

export function statusLabel(s: Status): string {
  return { bof: 'Bof', tester: 'À tester', aime: "J'aime", fetiche: 'Fétiche' }[s];
}
