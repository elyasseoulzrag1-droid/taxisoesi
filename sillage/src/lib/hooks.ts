import { useIsFocused } from 'expo-router';
import { useDeferredValue, useMemo, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { getDb } from './db';
import { buildProfile, type Profile, type RecoInput, scoreAll } from './reco';
import { useStore } from './store';

type StoreState = ReturnType<typeof useStore.getState>;

function pickInput(s: StoreState): RecoInput {
  return {
    onboarded: s.onboarded,
    sex: s.sex,
    age: s.age,
    radar: s.radar,
    favNotes: s.favNotes,
    avoidNotes: s.avoidNotes,
    scentLikes: s.scentLikes,
    scentDislikes: s.scentDislikes,
    changeReason: s.changeReason,
    season: s.season,
    usage: s.usage,
    unique: s.unique,
    allDay: s.allDay,
    explore: s.explore,
    statuses: s.statuses,
    owned: s.owned,
  };
}

export function useRecoInput(): RecoInput {
  return useStore(useShallow(pickInput));
}

/** Entrees actuelles, hors rendu (callbacks). */
export function currentInput(): RecoInput {
  return pickInput(useStore.getState());
}

let cache: { sig: string; profile: Profile; scores: Float32Array } | null = null;

/** Profil + scores de tous les parfums, partages entre ecrans. */
export function computeReco(input: RecoInput): { profile: Profile; scores: Float32Array } {
  const sig = JSON.stringify(input);
  if (cache && cache.sig === sig) return cache;
  const db = getDb();
  const profile = buildProfile(db, input);
  const scores = scoreAll(db, profile);
  cache = { sig, profile, scores };
  return cache;
}

/** Ne recalcule que lorsque l'ecran est visible. */
export function useReco(): { profile: Profile; scores: Float32Array } {
  const input = useRecoInput();
  const focused = useIsFocused();
  const [frozen, setFrozen] = useState(input);
  if (focused && frozen !== input) setFrozen(input);
  const current = focused ? input : frozen;
  // Le recalcul (quelques milliers de parfums) passe apres la reponse visuelle au toucher.
  const deferred = useDeferredValue(current);
  return useMemo(() => computeReco(deferred), [deferred]);
}
