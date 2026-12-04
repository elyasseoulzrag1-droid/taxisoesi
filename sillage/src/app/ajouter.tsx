import { router, useLocalSearchParams } from 'expo-router';
import React, { useDeferredValue, useMemo, useState } from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';
import { Icon } from '../components/Icon';
import { Tap } from '../components/motion';
import { SearchField } from '../components/SearchField';
import { Header, PerfumeRow } from '../components/ui';
import { getDb, search } from '../lib/db';
import { type Status, useStore } from '../lib/store';
import { colors, fonts, shadow } from '../lib/theme';
import { haptic } from '../lib/util';

type Mode = 'owned' | Status;

const TITLES: Record<Mode, string> = {
  owned: 'Ma collection',
  tester: 'À tester',
  aime: "J'aime",
  fetiche: 'Fétiches',
  bof: 'Bof',
};

export default function AddPerfume() {
  const params = useLocalSearchParams<{ mode?: string }>();
  const mode: Mode = params.mode && params.mode in TITLES ? (params.mode as Mode) : 'owned';
  const db = getDb();
  const [q, setQ] = useState('');
  const dq = useDeferredValue(q);
  const results = useMemo(() => search(db, dq, 60).perfumes, [db, dq]);
  const owned = useStore((s) => s.owned);
  const statuses = useStore((s) => s.statuses);
  const [added, setAdded] = useState(0);

  const isOn = (key: string) => (mode === 'owned' ? !!owned[key] : statuses[key]?.s === mode);
  const toggle = (key: string) => {
    const st = useStore.getState();
    const was = isOn(key);
    if (mode === 'owned') st.toggleOwned(key);
    else st.setStatus(key, was ? null : mode);
    if (!was) {
      haptic('success');
      setAdded((n) => n + 1);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Header title={`Ajouter · ${TITLES[mode]}`} large={false} onClose={() => router.back()} />
      <View style={{ paddingHorizontal: 20, paddingBottom: 10 }}>
        <SearchField value={q} onChange={setQ} placeholder="Nom du parfum ou de la maison…" autoFocus />
      </View>
      <FlatList
        data={results}
        keyExtractor={(p) => String(p.id)}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 100 }}
        renderItem={({ item }) => {
          const on = isOn(item.key);
          return (
            <PerfumeRow
              p={item}
              compact
              onPress={() => toggle(item.key)}
              right={
                <View
                  style={[
                    styles.btn,
                    on && {
                      backgroundColor: colors.champagne,
                      borderColor: colors.champagne,
                    },
                  ]}
                >
                  <Icon
                    name={on ? 'check' : 'plus'}
                    size={18}
                    color={on ? colors.white : colors.ink}
                    strokeWidth={1.8}
                  />
                </View>
              }
            />
          );
        }}
        ListEmptyComponent={
          <Text style={styles.hint}>
            {dq.trim().length === 0
              ? `Tapez le nom d'un parfum ou d'une maison parmi ${db.perfumes.length.toLocaleString('fr-FR')} références.`
              : `Aucun résultat pour « ${dq.trim()} ». Essayez avec moins de mots, ou le nom de la maison seul.`}
          </Text>
        }
      />
      {added > 0 && (
        <Tap style={styles.done} onPress={() => router.back()} scaleTo={0.95}>
          <Text style={styles.doneText}>Terminer ({added})</Text>
        </Tap>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  btn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hint: {
    fontFamily: fonts.sans,
    fontSize: 14,
    lineHeight: 20,
    color: colors.muted,
    textAlign: 'center',
    marginTop: 40,
    paddingHorizontal: 30,
  },
  done: {
    position: 'absolute',
    bottom: 30,
    alignSelf: 'center',
    backgroundColor: colors.ink,
    borderRadius: 999,
    paddingHorizontal: 30,
    paddingVertical: 15,
    ...shadow,
  },
  doneText: { fontFamily: fonts.sansMedium, fontSize: 15, color: colors.white },
});
