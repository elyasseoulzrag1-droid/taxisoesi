import { router } from 'expo-router';
import React, { useDeferredValue, useMemo, useState } from 'react';
import { FlatList, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Icon, type IconName } from '../../components/Icon';
import { Monogram } from '../../components/Monogram';
import { FadeIn, Tap } from '../../components/motion';
import { SearchField } from '../../components/SearchField';
import { Header, PerfumeRow, SectionTitle } from '../../components/ui';
import { getDb, search } from '../../lib/db';
import { colors, fonts, gutter, radius, softShadow } from '../../lib/theme';
import { plural } from '../../lib/text';

const TOOLS: { icon: IconName; title: string; sub: string; href: string }[] = [
  {
    icon: 'dupe',
    title: 'Trouver un dupe',
    sub: 'Moins cher, plus tenace',
    href: '/dupes',
  },
  {
    icon: 'compare',
    title: 'Comparer',
    sub: 'Deux parfums côte à côte',
    href: '/comparer',
  },
  {
    icon: 'chat',
    title: 'Sommelier',
    sub: 'Décrivez, je trouve',
    href: '/sommelier',
  },
  {
    icon: 'layers',
    title: 'Layering',
    sub: 'Associer mes parfums',
    href: '/layering',
  },
];

export default function Recherche() {
  const db = getDb();
  const [query, setQuery] = useState('');
  const deferred = useDeferredValue(query);
  const { width } = useWindowDimensions();
  const result = useMemo(() => search(db, deferred, 80), [db, deferred]);

  // Les maisons de niche les plus suivies par les membres de Fragrantica
  const houses = useMemo(
    () =>
      db.brands
        .filter((b) => b.tier === 0 && b.count > 0)
        .sort((a, b) => b.votes - a.votes)
        .slice(0, 36),
    [db],
  );
  const nicheCount = useMemo(() => db.brands.filter((b) => b.tier === 0 && b.count > 0).length, [db]);
  const cell = Math.floor((width - gutter * 2) / 3);

  return (
    <View style={styles.screen}>
      <Header title="Explorer" subtitle="Parfums, maisons et outils" />
      <View style={styles.searchWrap}>
        <SearchField value={query} onChange={setQuery} placeholder="Un parfum, une maison…" />
      </View>

      {deferred.trim().length === 0 ? (
        <ScrollView
          contentContainerStyle={{
            paddingTop: 10,
            paddingBottom: 26,
            paddingHorizontal: gutter,
          }}
          keyboardShouldPersistTaps="handled"
        >
          <SectionTitle>Outils</SectionTitle>
          <View style={styles.tools}>
            {TOOLS.map((t, i) => (
              <FadeIn key={t.href} delay={i * 50} style={styles.toolWrap}>
                <Tap
                  style={styles.tool}
                  onPress={() => router.push(t.href as never)}
                  accessibilityLabel={t.title}
                  scaleTo={0.96}
                >
                  <View style={styles.toolIcon}>
                    <Icon name={t.icon} size={22} color={colors.champagne} strokeWidth={1.5} />
                  </View>
                  <Text style={styles.toolTitle}>{t.title}</Text>
                  <Text style={styles.toolSub}>{t.sub}</Text>
                </Tap>
              </FadeIn>
            ))}
          </View>
          <SectionTitle
            sub={`Les plus suivies · ${nicheCount.toLocaleString('fr-FR')} maisons de niche référencées`}
          >
            Maisons de niche
          </SectionTitle>
          <View style={styles.grid}>
            {houses.map((b) => (
              <Tap
                key={b.id}
                style={[styles.cell, { width: cell }]}
                onPress={() => router.push(`/marque/${b.id}`)}
                scaleTo={0.94}
              >
                <Monogram name={b.name} size={Math.min(72, cell - 30)} />
                <Text style={styles.cellName} numberOfLines={2}>
                  {b.name}
                </Text>
              </Tap>
            ))}
          </View>
        </ScrollView>
      ) : (
        <FlatList
          data={result.perfumes}
          keyExtractor={(p) => String(p.id)}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          contentContainerStyle={{
            paddingHorizontal: gutter,
            paddingBottom: 24,
          }}
          ListHeaderComponent={
            result.brands.length > 0 ? (
              <View style={{ marginTop: 16, marginBottom: 8 }}>
                <Text style={styles.label}>Maisons</Text>
                {result.brands.map((b) => (
                  <Tap key={b.id} style={styles.brandRow} onPress={() => router.push(`/marque/${b.id}`)} scaleTo={0.98}>
                    <Monogram name={b.name} size={46} />
                    <View style={{ flex: 1, marginLeft: 14 }}>
                      <Text style={styles.brandName}>{b.name}</Text>
                      <Text style={styles.brandCount}>{plural(b.count, 'parfum', 'parfums')}</Text>
                    </View>
                    <Icon name="chevron" size={15} color={colors.faint} strokeWidth={1.8} />
                  </Tap>
                ))}
                {result.perfumes.length > 0 && <Text style={[styles.label, { marginTop: 18 }]}>Parfums</Text>}
              </View>
            ) : (
              <View style={{ height: 16 }} />
            )
          }
          renderItem={({ item }) => <PerfumeRow p={item} compact />}
          ListEmptyComponent={
            result.brands.length === 0 ? (
              <Text style={styles.empty}>Aucun résultat pour « {deferred.trim()} ».</Text>
            ) : undefined
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  searchWrap: { paddingHorizontal: gutter, paddingTop: 4, paddingBottom: 12 },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  tools: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 10,
    marginBottom: 30,
  },
  toolWrap: { width: '48.5%' },
  tool: {
    backgroundColor: colors.card,
    borderRadius: radius.card,
    padding: 16,
    minHeight: 128,
    ...softShadow,
  },
  toolIcon: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  toolTitle: {
    fontFamily: fonts.display,
    fontSize: 18,
    color: colors.ink,
    marginTop: 12,
  },
  toolSub: {
    fontFamily: fonts.sans,
    fontSize: 12.5,
    color: colors.muted,
    marginTop: 2,
  },
  cell: { alignItems: 'center', paddingVertical: 12 },
  cellName: {
    fontFamily: fonts.sans,
    fontSize: 12.5,
    color: colors.inkSoft,
    marginTop: 8,
    textAlign: 'center',
    paddingHorizontal: 4,
  },
  label: {
    fontFamily: fonts.sansMedium,
    fontSize: 14,
    color: colors.inkSoft,
    marginBottom: 10,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.card,
    borderRadius: radius.tile,
    padding: 12,
    marginBottom: 8,
    ...softShadow,
  },
  brandName: { fontFamily: fonts.display, fontSize: 19, color: colors.ink },
  brandCount: {
    fontFamily: fonts.sans,
    fontSize: 12.5,
    color: colors.muted,
    marginTop: 2,
  },
  empty: {
    textAlign: 'center',
    fontFamily: fonts.sans,
    color: colors.muted,
    marginTop: 40,
  },
});
