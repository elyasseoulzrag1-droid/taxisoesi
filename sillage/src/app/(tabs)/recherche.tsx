import { router } from 'expo-router';
import React, { useDeferredValue, useMemo, useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Monogram } from '../../components/Monogram';
import { SearchField } from '../../components/SearchField';
import { Header, PerfumeRow, SectionTitle } from '../../components/ui';
import { getDb, search } from '../../lib/db';
import { colors, fonts } from '../../lib/theme';
import { plural } from '../../lib/text';

export default function Recherche() {
  const db = getDb();
  const [query, setQuery] = useState('');
  const deferred = useDeferredValue(query);
  const { width } = useWindowDimensions();
  const result = useMemo(() => search(db, deferred, 80), [db, deferred]);

  const houses = useMemo(
    () => db.brands.filter((b) => b.notable).sort((a, b) => a.name.localeCompare(b.name, 'fr')),
    [db],
  );
  const cell = Math.floor((width - 32) / 3);

  return (
    <View style={styles.screen}>
      <Header title="Rechercher" />
      <View style={styles.searchWrap}>
        <SearchField value={query} onChange={setQuery} placeholder="Un parfum, une maison…" />
      </View>

      {deferred.trim().length === 0 ? (
        <ScrollView contentContainerStyle={{ paddingVertical: 22, paddingHorizontal: 16 }} keyboardShouldPersistTaps="handled">
          <SectionTitle sub={`${db.perfumes.length.toLocaleString('fr-FR')} parfums · ${db.brands.length.toLocaleString('fr-FR')} maisons`}>
            Grandes maisons
          </SectionTitle>
          <View style={styles.grid}>
            {houses.map((b) => (
              <Pressable key={b.id} style={[styles.cell, { width: cell }]} onPress={() => router.push(`/marque/${b.id}`)}>
                <Monogram name={b.name} size={Math.min(76, cell - 26)} />
                <Text style={styles.cellName} numberOfLines={2}>
                  {b.name}
                </Text>
              </Pressable>
            ))}
          </View>
        </ScrollView>
      ) : (
        <FlatList
          data={result.perfumes}
          keyExtractor={(p) => String(p.id)}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 24 }}
          ListHeaderComponent={
            result.brands.length > 0 ? (
              <View style={{ marginTop: 16, marginBottom: 8 }}>
                <Text style={styles.label}>MAISONS</Text>
                {result.brands.map((b) => (
                  <Pressable key={b.id} style={styles.brandRow} onPress={() => router.push(`/marque/${b.id}`)}>
                    <Monogram name={b.name} size={46} />
                    <View style={{ flex: 1, marginLeft: 14 }}>
                      <Text style={styles.brandName}>{b.name}</Text>
                      <Text style={styles.brandCount}>{plural(b.count, 'parfum', 'parfums')}</Text>
                    </View>
                  </Pressable>
                ))}
                {result.perfumes.length > 0 && <Text style={[styles.label, { marginTop: 18 }]}>PARFUMS</Text>}
              </View>
            ) : (
              <View style={{ height: 16 }} />
            )
          }
          renderItem={({ item }) => <PerfumeRow p={item} compact />}
          ListEmptyComponent={
            result.brands.length === 0 ? <Text style={styles.empty}>Aucun résultat pour « {deferred.trim()} ».</Text> : undefined
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.surface },
  searchWrap: { backgroundColor: colors.bg, paddingHorizontal: 16, paddingBottom: 14 },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { alignItems: 'center', paddingVertical: 12 },
  cellName: { fontFamily: fonts.sans, fontSize: 12.5, color: colors.inkSoft, marginTop: 8, textAlign: 'center', paddingHorizontal: 4 },
  label: { fontFamily: fonts.sansMedium, fontSize: 12, letterSpacing: 2.2, color: colors.muted, marginBottom: 10 },
  brandRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.white, padding: 12, marginBottom: 8 },
  brandName: { fontFamily: fonts.serif, fontSize: 24, color: colors.ink },
  brandCount: { fontFamily: fonts.sans, fontSize: 12, color: colors.muted, marginTop: 2 },
  empty: { textAlign: 'center', fontFamily: fonts.sans, color: colors.muted, marginTop: 40 },
});
