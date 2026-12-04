import React, { useDeferredValue, useMemo, useState } from 'react';
import { FlatList, Modal, StyleSheet, Text, View } from 'react-native';
import { getDb, type Perfume, search } from '../lib/db';
import { useStore } from '../lib/store';
import { colors, fonts } from '../lib/theme';
import { SearchField } from './SearchField';
import { Header, PerfumeRow } from './ui';

/** Fenetre de choix d'un parfum : recherche, et sans recherche les parfums de l'utilisateur. */
export function PerfumePicker({
  visible,
  title,
  onPick,
  onClose,
}: {
  visible: boolean;
  title: string;
  onPick: (id: number) => void;
  onClose: () => void;
}) {
  const db = getDb();
  const [q, setQ] = useState('');
  const dq = useDeferredValue(q);
  const owned = useStore((s) => s.owned);
  const statuses = useStore((s) => s.statuses);

  const mine = useMemo(() => {
    const keys = new Set([
      ...Object.keys(owned),
      ...Object.entries(statuses)
        .filter(([, e]) => e.s === 'fetiche' || e.s === 'aime' || e.s === 'tester')
        .map(([k]) => k),
    ]);
    const out: Perfume[] = [];
    for (const k of keys) {
      const id = db.byKey.get(k);
      if (id !== undefined) out.push(db.perfumes[id]);
    }
    return out;
  }, [db, owned, statuses]);

  const results = useMemo(() => (dq.trim() ? search(db, dq, 60).perfumes : mine), [db, dq, mine]);

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View style={styles.screen}>
        <Header title={title} large={false} onClose={onClose} />
        <View style={{ paddingHorizontal: 20, paddingBottom: 10 }}>
          <SearchField value={q} onChange={setQ} placeholder="Nom du parfum ou de la maison…" autoFocus />
        </View>
        <FlatList
          data={results}
          keyExtractor={(p) => String(p.id)}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 30 }}
          ListHeaderComponent={
            !dq.trim() && mine.length > 0 ? <Text style={styles.label}>Mes parfums</Text> : undefined
          }
          renderItem={({ item }) => (
            <PerfumeRow
              p={item}
              compact
              onPress={() => {
                setQ('');
                onPick(item.id);
              }}
            />
          )}
          ListEmptyComponent={
            <Text style={styles.hint}>
              {dq.trim() ? `Aucun résultat pour « ${dq.trim()} ».` : 'Tapez le nom d’un parfum ou d’une maison.'}
            </Text>
          }
        />
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  label: {
    fontFamily: fonts.sansMedium,
    fontSize: 14,
    color: colors.inkSoft,
    marginTop: 8,
    marginBottom: 8,
  },
  hint: {
    fontFamily: fonts.sans,
    fontSize: 15,
    lineHeight: 22,
    color: colors.muted,
    textAlign: 'center',
    marginTop: 40,
    paddingHorizontal: 20,
  },
});
