import { router } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { Icon } from '../../components/Icon';
import { Chips, Header, PerfumeRow } from '../../components/ui';
import { getDb } from '../../lib/db';
import { useReco } from '../../lib/hooks';
import { affinityPct, ranked } from '../../lib/reco';
import { useStore } from '../../lib/store';
import { colors, fonts } from '../../lib/theme';
import { pct } from '../../lib/util';

type Filter = 'all' | 'suivies' | `f${number}`;

export default function Selection() {
  const db = getDb();
  const { profile, scores } = useReco();
  const followed = useStore((s) => s.followed);
  const statuses = useStore((s) => s.statuses);
  const setStatus = useStore((s) => s.setStatus);
  const [filter, setFilter] = useState<Filter>('all');

  const options = useMemo(() => {
    const o: { key: Filter; label: string }[] = [{ key: 'all', label: 'Tout' }];
    if (followed.length) o.push({ key: 'suivies', label: 'Maisons suivies' });
    db.families.forEach((f, i) => o.push({ key: `f${i}`, label: f }));
    return o;
  }, [db, followed.length]);

  const list = useMemo(() => {
    const followedSet = new Set(followed);
    const fam = filter.startsWith('f') ? Number(filter.slice(1)) : -1;
    const all = ranked(db, scores, profile, 500, (p) => {
      if (filter === 'suivies') return followedSet.has(p.brand);
      if (fam >= 0) return p.famIdx === fam;
      return true;
    });
    // Diversite : pas plus de deux parfums par maison, sauf filtre maisons suivies
    if (filter === 'suivies') return all.slice(0, 120);
    const perBrand = new Map<number, number>();
    const out: number[] = [];
    for (const i of all) {
      const b = db.perfumes[i].brandId;
      const c = perBrand.get(b) ?? 0;
      if (c >= 2) continue;
      perBrand.set(b, c + 1);
      out.push(i);
      if (out.length >= 120) break;
    }
    return out;
  }, [db, scores, profile, filter, followed]);

  return (
    <View style={styles.screen}>
      <Header
        title="Sélection"
        right={
          <Pressable hitSlop={12} onPress={() => router.push('/preferences')} accessibilityLabel="Éditer mon profil">
            <Icon name="pencil" size={22} />
          </Pressable>
        }
      />
      <View style={styles.sub}>
        <Text style={styles.subText}>POUR MOI</Text>
      </View>
      <View style={{ paddingVertical: 12 }}>
        <Chips options={options} value={filter} onChange={setFilter} />
      </View>
      <FlatList
        data={list}
        keyExtractor={(i) => String(i)}
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 24 }}
        initialNumToRender={6}
        windowSize={7}
        renderItem={({ item }) => {
          const p = db.perfumes[item];
          const testing = statuses[p.key]?.s === 'tester';
          return (
            <View>
              <View style={styles.band}>
                <Text style={styles.bandText}>AFFINITÉ {pct(affinityPct(scores[item]))}</Text>
              </View>
              <PerfumeRow
                p={p}
                right={
                  <Pressable
                    hitSlop={12}
                    onPress={() => setStatus(p.key, 'tester')}
                    accessibilityLabel={testing ? 'Retirer de À tester' : 'Ajouter à À tester'}
                    style={{ alignSelf: 'flex-start', padding: 4 }}
                  >
                    <Icon name={testing ? 'bookmarkFill' : 'bookmark'} size={22} color={testing ? '#9B7B36' : colors.faint} />
                  </Pressable>
                }
              />
            </View>
          );
        }}
        ListEmptyComponent={<Text style={styles.empty}>Aucun parfum ne correspond à ce filtre.</Text>}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.surface },
  sub: { backgroundColor: colors.bg, alignItems: 'center', paddingBottom: 12 },
  subText: { fontFamily: fonts.sansMedium, fontSize: 12, letterSpacing: 2.4, color: colors.muted },
  band: { backgroundColor: colors.ink, alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 5 },
  bandText: { color: colors.white, fontFamily: fonts.sansMedium, fontSize: 11, letterSpacing: 1.6 },
  empty: { textAlign: 'center', fontFamily: fonts.sans, color: colors.muted, marginTop: 40 },
});
