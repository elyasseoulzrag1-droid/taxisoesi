import { router } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { Icon, type IconName } from '../../components/Icon';
import { Chips, EmptyState, Header, PerfumeRow, PrimaryButton } from '../../components/ui';
import { getDb } from '../../lib/db';
import { type Status, statusLabel, useStore } from '../../lib/store';
import { colors, fonts } from '../../lib/theme';
import { confirmAction } from '../../lib/util';

type Tab = 'owned' | Status;

const TABS: { key: Tab; label: string }[] = [
  { key: 'owned', label: 'Ma collection' },
  { key: 'tester', label: 'À tester' },
  { key: 'aime', label: "J'aime" },
  { key: 'fetiche', label: 'Fétiches' },
  { key: 'bof', label: 'Bof' },
];

const EMPTY: Record<Tab, { icon: IconName; title: string; text: string }> = {
  owned: { icon: 'library', title: 'Votre collection est vide', text: 'Ajoutez les parfums que vous possédez déjà : ils affinent vos recommandations.' },
  tester: { icon: 'bookmark', title: 'Rien à tester pour le moment', text: 'Glissez une carte vers le haut dans Découvrir pour la garder ici.' },
  aime: { icon: 'heart', title: "Pas encore de coup de cœur", text: 'Glissez à droite les parfums qui vous attirent.' },
  fetiche: { icon: 'star', title: 'Aucun fétiche', text: 'Vos parfums signature, ceux qui comptent le plus pour vous.' },
  bof: { icon: 'frown', title: 'Rien ici', text: 'Les parfums écartés apparaîtront ici.' },
};

export default function Bibliotheque() {
  const db = getDb();
  const [tab, setTab] = useState<Tab>('owned');
  const statuses = useStore((s) => s.statuses);
  const owned = useStore((s) => s.owned);

  const lists = useMemo(() => {
    const out: Record<Tab, { id: number; at: number }[]> = { owned: [], tester: [], aime: [], fetiche: [], bof: [] };
    for (const [key, at] of Object.entries(owned)) {
      const id = db.byKey.get(key);
      if (id !== undefined) out.owned.push({ id, at });
    }
    for (const [key, e] of Object.entries(statuses)) {
      const id = db.byKey.get(key);
      if (id !== undefined) out[e.s].push({ id, at: e.at });
    }
    for (const k of Object.keys(out) as Tab[]) out[k].sort((a, b) => b.at - a.at);
    return out;
  }, [db, statuses, owned]);

  const options = TABS.map((t) => ({ key: t.key, label: lists[t.key].length ? `${t.label} (${lists[t.key].length})` : t.label }));
  const data = lists[tab];

  const remove = (id: number) => {
    const p = db.perfumes[id];
    const where = tab === 'owned' ? 'de votre collection' : `de « ${statusLabel(tab as Status)} »`;
    confirmAction('Retirer ce parfum ?', `${p.name} sera retiré ${where}.`, 'Retirer', () => {
      if (tab === 'owned') useStore.getState().toggleOwned(p.key);
      else useStore.getState().setStatus(p.key, null);
    });
  };

  return (
    <View style={styles.screen}>
      <Header
        title="Bibliothèque"
        right={
          <Pressable hitSlop={12} onPress={() => router.push(`/ajouter?mode=${tab}`)} accessibilityLabel="Ajouter un parfum">
            <Icon name="plus" size={26} />
          </Pressable>
        }
      />
      <View style={styles.tabs}>
        <Chips options={options} value={tab} onChange={setTab} />
      </View>
      <FlatList
        data={data}
        keyExtractor={(x) => String(x.id)}
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 24, flexGrow: 1 }}
        ListHeaderComponent={
          tab === 'owned' && data.length > 0 ? (
            <Pressable style={({ pressed }) => [styles.dressing, pressed && { opacity: 0.85 }]} onPress={() => router.push('/dressing')}>
              <Icon name="wardrobe" size={26} color={colors.white} />
              <View style={{ flex: 1 }}>
                <Text style={styles.dressingTitle}>Mon dressing olfactif</Text>
                <Text style={styles.dressingSub}>Familles, saisons, ce qui manque à ma collection</Text>
              </View>
              <Icon name="chevron" size={18} color={colors.white} />
            </Pressable>
          ) : undefined
        }
        renderItem={({ item }) => (
          <PerfumeRow
            p={db.perfumes[item.id]}
            right={
              <Pressable hitSlop={12} onPress={() => remove(item.id)} style={{ alignSelf: 'flex-start', padding: 4 }} accessibilityLabel="Retirer">
                <Icon name="close" size={18} color={colors.faint} />
              </Pressable>
            }
          />
        )}
        ListEmptyComponent={
          <EmptyState
            {...EMPTY[tab]}
            action={
              tab === 'owned' || tab === 'fetiche' ? (
                <PrimaryButton label="Ajouter un parfum" onPress={() => router.push(`/ajouter?mode=${tab}`)} style={{ marginTop: 22 }} />
              ) : (
                <PrimaryButton label="Découvrir" onPress={() => router.navigate('/')} style={{ marginTop: 22 }} />
              )
            }
          />
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.surface },
  tabs: { paddingVertical: 12 },
  dressing: { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: colors.dark, padding: 16, marginBottom: 14 },
  dressingTitle: { fontFamily: fonts.display, fontSize: 19, color: colors.white },
  dressingSub: { fontFamily: fonts.sans, fontSize: 12.5, color: '#BDBDBD', marginTop: 2 },
});
