import { router } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';
import { Icon } from '../../components/Icon';
import { FadeIn, Tap } from '../../components/motion';
import { PerfumeArt } from '../../components/PerfumeArt';
import { Chips, Header, PerfumeRow, RoundIcon } from '../../components/ui';
import { getDb } from '../../lib/db';
import { useReco } from '../../lib/hooks';
import { isCurated, tierBadge } from '../../lib/niche';
import { affinityPct, isWearable, ranked, whyForMe, whyText } from '../../lib/reco';
import { useStore } from '../../lib/store';
import { colors, fonts, gutter, radius } from '../../lib/theme';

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
      // Maisons suivies : toutes, meme les grandes marques ; sinon la selection niche de Sillage.
      if (filter === 'suivies') return followedSet.has(p.brand) && isWearable(p);
      if (!isCurated(p)) return false;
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
  const db = getDb();
  const { profile } = useReco();
  const p = db.perfumes[id];
  const reason = whyText(db, whyForMe(db, profile, id));
  const badge = tierBadge(p);
  return (
    <FadeIn>
      <Tap onPress={() => router.push(`/parfum/${p.id}`)} scaleTo={0.98} style={styles.top}>
        <View style={styles.topText}>
          <Text style={styles.topKicker}>Votre meilleure piste</Text>
          <Text style={styles.topName} numberOfLines={3}>
            {p.name}
          </Text>
          <View style={styles.topBrandRow}>
            <Text style={styles.topBrand} numberOfLines={1}>
              {p.brand}
            </Text>
            {badge ? <Text style={styles.topBadge}>{badge}</Text> : null}
          </View>
          {reason ? (
            <Text style={styles.topReason} numberOfLines={2}>
              {reason}
            </Text>
          ) : null}
          <View style={styles.topAffinity}>
            <Text style={styles.topPct}>
              {affinity}
              <Text style={styles.topPctUnit}> %</Text>
            </Text>
            <Text style={styles.topPctLabel}>Affinité</Text>
          </View>
        </View>
        <PerfumeArt perfume={p} size={150} photoSize={190} />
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
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 18,
    paddingLeft: 20,
    paddingRight: 6,
    paddingVertical: 18,
    backgroundColor: colors.card,
    borderRadius: radius.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.faint,
  },
  topText: { flex: 1, paddingRight: 6 },
  topKicker: {
    fontFamily: fonts.sansMedium,
    fontSize: 10.5,
    letterSpacing: 2.4,
    color: colors.champagne,
    textTransform: 'uppercase',
  },
  topName: {
    fontFamily: fonts.displayLight,
    fontSize: 27,
    lineHeight: 31,
    color: colors.ink,
    marginTop: 8,
  },
  topBrandRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 6 },
  topBrand: {
    flexShrink: 1,
    fontFamily: fonts.sansMedium,
    fontSize: 10.5,
    letterSpacing: 1.6,
    textTransform: 'uppercase',
    color: colors.inkSoft,
  },
  topBadge: {
    fontFamily: fonts.sansMedium,
    fontSize: 8.5,
    letterSpacing: 1.2,
    textTransform: 'uppercase',
    color: colors.champagne,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.champagne,
    paddingHorizontal: 5,
    paddingVertical: 1.5,
  },
  topReason: {
    fontFamily: fonts.sans,
    fontSize: 12.5,
    lineHeight: 17,
    color: colors.inkSoft,
    marginTop: 10,
  },
  topAffinity: { flexDirection: 'row', alignItems: 'baseline', gap: 8, marginTop: 14 },
  topPct: { fontFamily: fonts.displayLight, fontSize: 34, lineHeight: 38, color: colors.ink },
  topPctUnit: { fontSize: 16 },
  topPctLabel: {
    fontFamily: fonts.sansMedium,
    fontSize: 10,
    letterSpacing: 2,
    textTransform: 'uppercase',
    color: colors.muted,
  },
  empty: {
    textAlign: 'center',
    fontFamily: fonts.sans,
    color: colors.muted,
    marginTop: 40,
  },
});
