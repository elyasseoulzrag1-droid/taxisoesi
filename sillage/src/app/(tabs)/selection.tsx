import { router } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { LinearGradient } from 'expo-linear-gradient';
import { FlatList, StyleSheet, Text, View } from 'react-native';
import { Icon } from '../../components/Icon';
import { FadeIn, Tap } from '../../components/motion';
import { artGradient, PerfumeArt } from '../../components/PerfumeArt';
import { AffinityPill, Chips, Header, PerfumeRow, RoundIcon } from '../../components/ui';
import { getDb } from '../../lib/db';
import { useReco } from '../../lib/hooks';
import { affinityPct, isWearable, ranked } from '../../lib/reco';
import { useStore } from '../../lib/store';
import { colors, fonts, gutter, radius, shadow } from '../../lib/theme';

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
      if (!isWearable(p)) return false;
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

  const top = filter === 'all' ? list[0] : undefined;
  const rest = top !== undefined ? list.slice(1) : list;

  return (
    <View style={styles.screen}>
      <Header
        title="Pour moi"
        subtitle="Classés selon votre profil olfactif"
        right={<RoundIcon icon="pencil" onPress={() => router.push('/preferences')} label="Ajuster mon profil" />}
      />
      <View style={{ paddingTop: 4, paddingBottom: 12 }}>
        <Chips options={options} value={filter} onChange={setFilter} />
      </View>
      <FlatList
        data={rest}
        keyExtractor={(i) => String(i)}
        contentContainerStyle={{ paddingHorizontal: gutter, paddingBottom: 24 }}
        initialNumToRender={6}
        windowSize={7}
        ListHeaderComponent={top !== undefined ? <TopPick id={top} affinity={affinityPct(scores[top])} /> : undefined}
        renderItem={({ item, index }) => {
          const p = db.perfumes[item];
          const testing = statuses[p.key]?.s === 'tester';
          const row = (
            <PerfumeRow
              p={p}
              affinity={affinityPct(scores[item])}
              right={
                <Tap
                  hitSlop={12}
                  onPress={() => setStatus(p.key, 'tester')}
                  accessibilityLabel={testing ? 'Retirer de À tester' : 'Ajouter à À tester'}
                  style={[styles.save, testing && styles.saveOn]}
                  scaleTo={0.85}
                >
                  <Icon
                    name={testing ? 'bookmarkFill' : 'bookmark'}
                    size={17}
                    color={testing ? colors.white : colors.muted}
                    strokeWidth={1.6}
                  />
                </Tap>
              }
            />
          );
          return index < 6 ? <FadeIn delay={index * 45}>{row}</FadeIn> : row;
        }}
        ListEmptyComponent={<Text style={styles.empty}>Aucun parfum ne correspond à ce filtre.</Text>}
      />
    </View>
  );
}

/** Meilleure piste, mise en avant en tete de liste. */
function TopPick({ id, affinity }: { id: number; affinity: number }) {
  const p = getDb().perfumes[id];
  return (
    <FadeIn>
      <Tap onPress={() => router.push(`/parfum/${p.id}`)} scaleTo={0.98} style={styles.topWrap}>
        <LinearGradient colors={artGradient(p, 0.86, 0.62)} style={styles.top}>
          <View style={{ flex: 1, paddingRight: 8 }}>
            <Text style={styles.topKicker}>Votre meilleure piste</Text>
            <Text style={styles.topName} numberOfLines={3}>
              {p.name}
            </Text>
            <Text style={styles.topBrand}>{p.brand}</Text>
            <AffinityPill
              value={affinity}
              style={{
                marginTop: 14,
                backgroundColor: 'rgba(255,255,255,0.9)',
              }}
            />
          </View>
          <PerfumeArt perfume={p} size={150} photoSize={184} ground />
        </LinearGradient>
      </Tap>
    </FadeIn>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  save: {
    alignSelf: 'flex-start',
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveOn: { backgroundColor: colors.testStrong },
  topWrap: { marginBottom: 16, borderRadius: radius.card, backgroundColor: colors.card, ...shadow },
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: radius.card,
    paddingLeft: 20,
    paddingRight: 8,
    paddingVertical: 12,
    overflow: 'hidden',
  },
  topKicker: {
    fontFamily: fonts.sansMedium,
    fontSize: 11,
    letterSpacing: 1.4,
    color: colors.inkSoft,
    textTransform: 'uppercase',
  },
  topName: {
    fontFamily: fonts.displayLight,
    fontSize: 27,
    lineHeight: 31,
    color: colors.ink,
    marginTop: 6,
  },
  topBrand: {
    fontFamily: fonts.sans,
    fontSize: 14,
    color: colors.inkSoft,
    marginTop: 4,
  },
  empty: {
    textAlign: 'center',
    fontFamily: fonts.sans,
    color: colors.muted,
    marginTop: 40,
  },
});
