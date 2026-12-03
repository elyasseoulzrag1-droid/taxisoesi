import { useLocalSearchParams } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';
import { Monogram } from '../../components/Monogram';
import { Chips, EmptyState, Header, PerfumeRow, PrimaryButton } from '../../components/ui';
import { getDb } from '../../lib/db';
import { useReco } from '../../lib/hooks';
import { affinityPct } from '../../lib/reco';
import { useStore } from '../../lib/store';
import { colors, fonts } from '../../lib/theme';
import { plural } from '../../lib/text';
import { pct } from '../../lib/util';

type Sort = 'affinite' | 'recent' | 'az';
const SORTS: { key: Sort; label: string }[] = [
  { key: 'affinite', label: 'Affinité' },
  { key: 'recent', label: 'Plus récents' },
  { key: 'az', label: 'A à Z' },
];

export default function BrandScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const db = getDb();
  const brand = db.brands[Number(id)];
  const { scores } = useReco();
  const followed = useStore((s) => (brand ? s.followed.includes(brand.name) : false));
  const [sort, setSort] = useState<Sort>('affinite');

  const items = useMemo(() => {
    if (!brand) return [];
    const list = db.perfumes.filter((p) => p.brandId === brand.id);
    if (sort === 'affinite') list.sort((a, b) => scores[b.id] - scores[a.id]);
    else if (sort === 'recent') list.sort((a, b) => b.year - a.year);
    else list.sort((a, b) => a.name.localeCompare(b.name, 'fr'));
    return list;
  }, [db, brand, sort, scores]);

  const origin = useMemo(() => {
    const c = new Map<string, number>();
    for (const p of items) if (p.origin) c.set(p.origin, (c.get(p.origin) ?? 0) + 1);
    return [...c.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
  }, [items]);

  if (!brand) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg }}>
        <Header title="Maison" back />
        <EmptyState icon="flask" title="Maison introuvable" text="Cette maison n'existe pas dans la base." />
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <Header title="" back />
      <FlatList
        data={items}
        keyExtractor={(p) => String(p.id)}
        initialNumToRender={8}
        contentContainerStyle={{ paddingBottom: 30 }}
        ListHeaderComponent={
          <View>
            <View style={styles.hero}>
              <Monogram name={brand.name} size={96} dark />
              <Text style={styles.name}>{brand.name}</Text>
              <Text style={styles.meta}>
                {plural(brand.count, 'parfum', 'parfums')}
                {origin ? ` · ${origin}` : ''}
              </Text>
              <PrimaryButton
                label={followed ? 'Maison suivie' : 'Suivre cette maison'}
                light={followed}
                onPress={() => useStore.getState().toggleFollow(brand.name)}
                style={[{ marginTop: 18, minWidth: 220 }, followed && { borderWidth: 1, borderColor: colors.ink }]}
              />
            </View>
            <View style={{ paddingVertical: 14 }}>
              <Chips options={SORTS} value={sort} onChange={setSort} />
            </View>
          </View>
        }
        renderItem={({ item }) => (
          <View style={{ paddingHorizontal: 16 }}>
            <PerfumeRow p={item} right={<Text style={styles.pct}>{pct(affinityPct(scores[item.id]))}</Text>} />
          </View>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.surface },
  hero: { alignItems: 'center', backgroundColor: colors.bg, paddingBottom: 26, paddingHorizontal: 24 },
  name: { fontFamily: fonts.displayLight, fontSize: 30, color: colors.ink, marginTop: 14, textAlign: 'center' },
  meta: { fontFamily: fonts.sans, fontSize: 13, letterSpacing: 0.8, color: colors.muted, marginTop: 4 },
  pct: { fontFamily: fonts.sansMedium, fontSize: 12, letterSpacing: 1, color: colors.muted, alignSelf: 'flex-start' },
});
