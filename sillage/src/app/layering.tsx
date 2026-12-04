import { router, useLocalSearchParams } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { FadeIn, Tap } from '../components/motion';
import { artBg, PerfumeArt } from '../components/PerfumeArt';
import { Icon } from '../components/Icon';
import { PerfumePicker } from '../components/PerfumePicker';
import { Header, PrimaryButton, SectionTitle } from '../components/ui';
import { getDb } from '../lib/db';
import { bestPairs, type LayerPair, popularIds } from '../lib/layering';
import { useStore } from '../lib/store';
import { colors, fonts, gutter, radius, softShadow } from '../lib/theme';

export default function LayeringScreen() {
  const params = useLocalSearchParams<{ id?: string }>();
  const db = getDb();
  const focus = params.id !== undefined && db.perfumes[Number(params.id)] ? Number(params.id) : null;
  const owned = useStore((s) => s.owned);
  const statuses = useStore((s) => s.statuses);
  const [picking, setPicking] = useState(false);

  const mine = useMemo(() => {
    const keys = new Set([
      ...Object.keys(owned),
      ...Object.entries(statuses)
        .filter(([, e]) => e.s === 'fetiche')
        .map(([k]) => k),
    ]);
    const ids: number[] = [];
    for (const k of keys) {
      const id = db.byKey.get(k);
      if (id !== undefined) ids.push(id);
    }
    return ids;
  }, [db, owned, statuses]);

  const fromMine = useMemo(() => {
    const others = mine.filter((id) => id !== focus);
    if (focus === null) return mine.length >= 2 ? bestPairs(db, mine, null, 20) : [];
    return others.length ? bestPairs(db, others, focus, 12) : [];
  }, [db, mine, focus]);

  const fromPopular = useMemo(() => (focus !== null ? bestPairs(db, popularIds(db), focus, 8) : []), [db, focus]);
  const p = focus !== null ? db.perfumes[focus] : null;

  return (
    <View style={styles.screen}>
      <Header title="Layering" back />
      <ScrollView contentContainerStyle={{ paddingBottom: 40 }}>
        <View style={styles.hero}>
          <Icon name="layers" size={32} color={colors.champagne} />
          <Text style={styles.heroText}>
            Superposer deux parfums crée une signature unique. Vaporisez d’abord le plus riche, puis le plus léger
            par-dessus.
          </Text>
          {p ? (
            <View style={styles.focus}>
              <View style={[styles.focusArt, { backgroundColor: artBg(p, 0.8) }]}>
                <PerfumeArt perfume={p} size={62} photoSize={74} />
              </View>
              <View style={{ flex: 1, marginLeft: 12 }}>
                <Text style={styles.focusName} numberOfLines={2}>
                  {p.name}
                </Text>
                <Text style={styles.focusBrand}>{p.brand}</Text>
              </View>
              <Tap onPress={() => setPicking(true)} style={styles.change} hitSlop={8} scaleTo={0.94}>
                <Text style={styles.changeText}>Changer</Text>
              </Tap>
            </View>
          ) : (
            <PrimaryButton
              label="Partir d’un parfum"
              onPress={() => setPicking(true)}
              style={{ marginTop: 18, alignSelf: 'stretch' }}
            />
          )}
        </View>

        <View style={styles.block}>
          <SectionTitle sub={focus === null ? 'Les meilleurs duos' : 'Avec mes parfums'}>Ma collection</SectionTitle>
          {fromMine.length > 0 ? (
            fromMine.map((x, i) => (
              <FadeIn key={`${x.base}-${x.top}`} delay={Math.min(i, 5) * 50}>
                <PairCard pair={x} />
              </FadeIn>
            ))
          ) : (
            <View style={styles.emptyBox}>
              <Text style={styles.emptyText}>
                {focus === null
                  ? 'Ajoutez au moins deux parfums à votre collection (ou en fétiches) pour découvrir les meilleures associations.'
                  : 'Ajoutez des parfums à votre collection pour savoir lesquels se marient avec celui-ci.'}
              </Text>
              <PrimaryButton
                label="Ajouter à ma collection"
                onPress={() => router.push('/ajouter?mode=owned')}
                style={{ marginTop: 14 }}
              />
            </View>
          )}
        </View>

        {fromPopular.length > 0 ? (
          <View style={styles.block}>
            <SectionTitle sub="Parmi les plus connus">Idées d’associations</SectionTitle>
            {fromPopular.map((x) => (
              <PairCard key={`${x.base}-${x.top}`} pair={x} />
            ))}
          </View>
        ) : null}

        <Text style={styles.note}>
          Suggestions calculées à partir des notes, des accords et de la richesse de chaque parfum. Testez toujours sur
          la peau : une vaporisation de chaque suffit.
        </Text>
      </ScrollView>
      <PerfumePicker
        visible={picking}
        title="Parfum de départ"
        onClose={() => setPicking(false)}
        onPick={(id) => {
          setPicking(false);
          router.setParams({ id: String(id) });
        }}
      />
    </View>
  );
}

function PairCard({ pair }: { pair: LayerPair }) {
  const db = getDb();
  const base = db.perfumes[pair.base];
  const top = db.perfumes[pair.top];
  const score = Math.round(pair.score * 100);
  return (
    <View style={styles.card}>
      <View style={styles.duo}>
        <Tap
          style={[styles.duoArt, { backgroundColor: artBg(base, 0.82) }]}
          onPress={() => router.push(`/parfum/${base.id}`)}
          scaleTo={0.95}
        >
          <PerfumeArt perfume={base} size={78} photoSize={94} />
          <Text style={styles.step}>1</Text>
        </Tap>
        <Text style={styles.plus}>+</Text>
        <Tap
          style={[styles.duoArt, { backgroundColor: artBg(top, 0.82) }]}
          onPress={() => router.push(`/parfum/${top.id}`)}
          scaleTo={0.95}
        >
          <PerfumeArt perfume={top} size={78} photoSize={94} />
          <Text style={styles.step}>2</Text>
        </Tap>
        <View style={styles.score}>
          <Text style={styles.scoreValue}>{score}&#8239;%</Text>
          <Text style={styles.scoreLabel}>harmonie</Text>
        </View>
      </View>
      <Text style={styles.names}>
        <Text style={styles.strong}>1. {base.name}</Text>
        <Text style={styles.brandSmall}> ({base.brand})</Text>
        {'\n'}
        <Text style={styles.strong}>2. {top.name}</Text>
        <Text style={styles.brandSmall}> ({top.brand})</Text>
      </Text>
      <Text style={styles.result}>Résultat : un accord {pair.result}</Text>
      <Text style={styles.why}>{pair.why}</Text>
      {pair.shared.length > 0 || pair.brings.length > 0 ? (
        <View style={styles.tags}>
          {pair.shared.length > 0 ? (
            <Text style={styles.tag}>
              <Text style={styles.tagLabel}>Le lien · </Text>
              {pair.shared.map((n) => db.notes[n].name).join(', ')}
            </Text>
          ) : null}
          {pair.brings.length > 0 ? (
            <Text style={styles.tag}>
              <Text style={styles.tagLabel}>Le 2 apporte · </Text>
              {pair.brings.map((n) => db.notes[n].name).join(', ')}
            </Text>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  hero: {
    backgroundColor: colors.accentSoft,
    borderRadius: radius.card,
    marginHorizontal: gutter,
    marginTop: 4,
    padding: 20,
    alignItems: 'center',
  },
  heroText: {
    fontFamily: fonts.sans,
    fontSize: 14.5,
    lineHeight: 22,
    color: colors.inkSoft,
    textAlign: 'center',
    marginTop: 10,
  },
  focus: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'stretch',
    marginTop: 18,
    backgroundColor: colors.card,
    borderRadius: radius.tile,
    padding: 10,
  },
  focusArt: {
    width: 64,
    height: 78,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  focusName: {
    fontFamily: fonts.display,
    fontSize: 18,
    lineHeight: 21,
    color: colors.ink,
  },
  focusBrand: {
    fontFamily: fonts.sans,
    fontSize: 13,
    color: colors.muted,
    marginTop: 3,
  },
  change: {
    backgroundColor: colors.surface,
    borderRadius: radius.pill,
    paddingHorizontal: 12,
    paddingVertical: 6,
    marginLeft: 8,
  },
  changeText: { fontFamily: fonts.sansMedium, fontSize: 13, color: colors.ink },
  block: { paddingTop: 30, paddingHorizontal: gutter },
  emptyBox: {
    backgroundColor: colors.card,
    borderRadius: radius.card,
    padding: 20,
    ...softShadow,
  },
  emptyText: {
    fontFamily: fonts.sans,
    fontSize: 14.5,
    lineHeight: 22,
    color: colors.muted,
    textAlign: 'center',
  },
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.card,
    padding: 14,
    marginBottom: 12,
    ...softShadow,
  },
  duo: { flexDirection: 'row', alignItems: 'center' },
  duoArt: {
    width: 82,
    height: 100,
    borderRadius: radius.tile,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  step: {
    position: 'absolute',
    top: 6,
    left: 8,
    fontFamily: fonts.sansMedium,
    fontSize: 12,
    color: colors.inkSoft,
  },
  plus: {
    fontFamily: fonts.displayLight,
    fontSize: 25,
    color: colors.champagne,
    marginHorizontal: 8,
  },
  score: { flex: 1, alignItems: 'flex-end' },
  scoreValue: {
    fontFamily: fonts.displayLight,
    fontSize: 28,
    color: colors.ink,
  },
  scoreLabel: { fontFamily: fonts.sans, fontSize: 12, color: colors.muted },
  names: { marginTop: 12, lineHeight: 22 },
  strong: { fontFamily: fonts.sansMedium, fontSize: 14.5, color: colors.ink },
  brandSmall: { fontFamily: fonts.sans, fontSize: 13, color: colors.muted },
  result: {
    fontFamily: fonts.display,
    fontSize: 17,
    color: colors.ink,
    marginTop: 10,
  },
  why: {
    fontFamily: fonts.sans,
    fontSize: 14,
    lineHeight: 21,
    color: colors.inkSoft,
    marginTop: 4,
  },
  tags: { marginTop: 10, gap: 4 },
  tag: { fontFamily: fonts.sans, fontSize: 13, color: colors.ink },
  tagLabel: {
    fontFamily: fonts.sansMedium,
    fontSize: 13,
    color: colors.champagne,
  },
  note: {
    fontFamily: fonts.sans,
    fontSize: 12,
    lineHeight: 18,
    color: colors.muted,
    textAlign: 'center',
    paddingHorizontal: 28,
    marginTop: 20,
  },
});
