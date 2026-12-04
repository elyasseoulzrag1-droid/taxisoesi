import { router, useLocalSearchParams } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';
import { FadeIn, Tap } from '../components/motion';
import { artBg, PerfumeArt } from '../components/PerfumeArt';
import { Icon } from '../components/Icon';
import { PerfumePicker } from '../components/PerfumePicker';
import { Chips, Header, PrimaryButton } from '../components/ui';
import { type Dupe, type DupeMode, findDupes, simPct } from '../lib/compare';
import { getDb, type Perfume } from '../lib/db';
import { TIER_LABEL, TIER_RANGE, tierOf } from '../lib/prices';
import { colors, fonts, gutter, radius, softShadow, tint } from '../lib/theme';

const MODES: { key: DupeMode; label: string }[] = [
  { key: 'moinsCher', label: 'Moins chers' },
  { key: 'proches', label: 'Les plus proches' },
  { key: 'tenue', label: 'Meilleure tenue' },
];

const HINTS: Record<DupeMode, string> = {
  moinsCher: 'Parfums de maisons plus abordables, classés par ressemblance.',
  proches: 'Les parfums qui lui ressemblent le plus, toutes maisons confondues.',
  tenue: 'Même esprit, avec une tenue estimée supérieure.',
};

export default function DupesScreen() {
  const params = useLocalSearchParams<{ id?: string }>();
  const db = getDb();
  const pid = params.id !== undefined && db.perfumes[Number(params.id)] ? Number(params.id) : null;
  const p = pid !== null ? db.perfumes[pid] : null;
  const [picking, setPicking] = useState(false);
  const [modeChoice, setModeChoice] = useState<DupeMode | null>(null);
  const mode: DupeMode = modeChoice ?? (p && tierOf(p) !== null ? 'moinsCher' : 'proches');

  const list = useMemo(() => (pid === null ? [] : findDupes(db, pid, mode, 30)), [db, pid, mode]);

  return (
    <View style={styles.screen}>
      <Header title="Dupes" back />
      <FlatList
        data={list}
        keyExtractor={(d) => String(d.id)}
        contentContainerStyle={{ paddingBottom: 30 }}
        initialNumToRender={6}
        ListHeaderComponent={
          <View>
            <Hero p={p} onChange={() => setPicking(true)} />
            {p ? (
              <>
                <View style={{ paddingTop: 16 }}>
                  <Chips options={MODES} value={mode} onChange={setModeChoice} />
                </View>
                <Text style={styles.hint}>{HINTS[mode]}</Text>
              </>
            ) : null}
          </View>
        }
        renderItem={({ item, index }) =>
          index < 6 ? (
            <FadeIn delay={index * 45}>
              <DupeRow d={item} original={p!} />
            </FadeIn>
          ) : (
            <DupeRow d={item} original={p!} />
          )
        }
        ListEmptyComponent={
          p ? (
            <Text style={styles.empty}>
              {mode === 'moinsCher' && tierOf(p) === null
                ? 'Le prix de cette maison est inconnu : impossible de chercher moins cher. Essayez « Les plus proches ».'
                : mode === 'moinsCher' && tierOf(p) === 1
                  ? 'Ce parfum est déjà dans la gamme de prix la plus abordable.'
                  : 'Aucune alternative assez proche trouvée.'}
            </Text>
          ) : undefined
        }
      />
      <PerfumePicker
        visible={picking}
        title="Parfum de départ"
        onClose={() => setPicking(false)}
        onPick={(id) => {
          setPicking(false);
          setModeChoice(null);
          router.setParams({ id: String(id) });
        }}
      />
    </View>
  );
}

function Hero({ p, onChange }: { p: Perfume | null; onChange: () => void }) {
  if (!p) {
    return (
      <View style={styles.hero}>
        <Icon name="dupe" size={34} color={colors.champagne} />
        <Text style={styles.heroTitle}>Trouvez votre dupe</Text>
        <Text style={styles.heroText}>
          Une alternative moins chère, plus tenace ou simplement très proche d’un parfum que vous aimez. La ressemblance
          est calculée sur les notes, les accords, l’évolution sur la peau, la tenue et le sillage.
        </Text>
        <PrimaryButton label="Choisir un parfum" onPress={onChange} style={{ marginTop: 22, alignSelf: 'stretch' }} />
      </View>
    );
  }
  const tier = tierOf(p);
  return (
    <View style={[styles.hero, styles.heroRow]}>
      <Tap
        style={[styles.heroArt, { backgroundColor: artBg(p, 0.8) }]}
        onPress={() => router.push(`/parfum/${p.id}`)}
        scaleTo={0.95}
      >
        <PerfumeArt perfume={p} size={92} photoSize={112} />
      </Tap>
      <View style={{ flex: 1, marginLeft: 16 }}>
        <Text style={styles.heroCaps}>Votre parfum</Text>
        <Text style={styles.heroName} numberOfLines={2}>
          {p.name}
        </Text>
        <Text style={styles.heroBrand} numberOfLines={1}>
          {p.brand}
        </Text>
        <Text style={styles.heroPrice}>{tier ? `${TIER_LABEL[tier]} · ${TIER_RANGE[tier]}` : 'Prix inconnu'}</Text>
        <Tap onPress={onChange} style={styles.change} hitSlop={8} scaleTo={0.94}>
          <Text style={styles.changeText}>Changer</Text>
        </Tap>
      </View>
    </View>
  );
}

function DupeRow({ d, original }: { d: Dupe; original: Perfume }) {
  const db = getDb();
  const q = db.perfumes[d.id];
  const tier = tierOf(q);
  const value = simPct(d.cmp.total);
  return (
    <Tap
      style={styles.row}
      scaleTo={0.98}
      onPress={() => router.push(`/comparer?a=${original.id}&b=${q.id}` as never)}
      accessibilityLabel={`${q.name}, ${value} % de ressemblance`}
    >
      <View style={[styles.rowArt, { backgroundColor: artBg(q, 0.86) }]}>
        <PerfumeArt perfume={q} size={84} photoSize={102} />
      </View>
      <View style={{ flex: 1, marginLeft: 14 }}>
        <Text style={styles.rowName} numberOfLines={2}>
          {q.name}
        </Text>
        <Text style={styles.rowBrand} numberOfLines={1}>
          {q.brand}
        </Text>
        <View style={styles.simLine}>
          <Text style={styles.simValue}>{value}&#8239;%</Text>
          <Text style={styles.simLabel}>de ressemblance</Text>
        </View>
        <View style={styles.track}>
          <View style={[styles.fill, { width: `${value}%` }]} />
        </View>
        <View style={styles.tags}>
          {d.cmp.known ? (
            <View style={[styles.tag, styles.knownTag]}>
              <Icon name="check" size={11} color={colors.white} strokeWidth={2} />
              <Text style={[styles.tagText, { color: colors.white }]}>
                {d.cmp.known.level === 'high' ? 'Dupe reconnu' : 'Souvent comparé'}
              </Text>
            </View>
          ) : null}
          <View style={styles.tag}>
            <Text style={styles.tagText}>{tier ? TIER_LABEL[tier] : 'Prix ?'}</Text>
          </View>
          {d.saving ? (
            <View style={[styles.tag, styles.saveTag]}>
              <Text style={[styles.tagText, { color: colors.likeStrong }]}>≈ {d.saving} € d’économie</Text>
            </View>
          ) : null}
        </View>
      </View>
      <Icon name="chevron" size={16} color={colors.faint} strokeWidth={1.8} />
    </Tap>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  hero: {
    backgroundColor: colors.surface,
    marginHorizontal: gutter,
    marginTop: 4,
    padding: 20,
    alignItems: 'center',
  },
  heroRow: { flexDirection: 'row', alignItems: 'center', padding: 14 },
  heroTitle: {
    fontFamily: fonts.displayLight,
    fontSize: 27,
    color: colors.ink,
    marginTop: 10,
  },
  heroText: {
    fontFamily: fonts.sans,
    fontSize: 14.5,
    lineHeight: 22,
    color: colors.inkSoft,
    textAlign: 'center',
    marginTop: 8,
  },
  heroArt: {
    width: 104,
    height: 124,
    borderRadius: radius.tile,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  heroCaps: {
    fontFamily: fonts.sansMedium,
    fontSize: 11,
    letterSpacing: 1.4,
    color: colors.champagne,
    textTransform: 'uppercase',
  },
  heroName: {
    fontFamily: fonts.display,
    fontSize: 21,
    lineHeight: 25,
    color: colors.ink,
    marginTop: 4,
  },
  heroBrand: {
    fontFamily: fonts.sans,
    fontSize: 13,
    color: colors.muted,
    marginTop: 3,
  },
  heroPrice: {
    fontFamily: fonts.sans,
    fontSize: 13,
    color: colors.inkSoft,
    marginTop: 6,
  },
  change: {
    alignSelf: 'flex-start',
    backgroundColor: colors.card,
    borderRadius: radius.pill,
    paddingHorizontal: 14,
    paddingVertical: 6,
    marginTop: 10,
  },
  changeText: { fontFamily: fonts.sansMedium, fontSize: 13, color: colors.ink },
  hint: {
    fontFamily: fonts.sans,
    fontSize: 13,
    lineHeight: 19,
    color: colors.muted,
    paddingHorizontal: gutter,
    paddingTop: 12,
    paddingBottom: 4,
  },
  empty: {
    fontFamily: fonts.sans,
    fontSize: 15,
    lineHeight: 22,
    color: colors.muted,
    textAlign: 'center',
    paddingHorizontal: 28,
    marginTop: 30,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.card,
    borderRadius: radius.card,
    marginHorizontal: gutter,
    marginTop: 10,
    padding: 10,
    ...softShadow,
  },
  rowArt: {
    width: 88,
    height: 112,
    borderRadius: radius.tile,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  rowName: {
    fontFamily: fonts.display,
    fontSize: 18,
    lineHeight: 22,
    color: colors.ink,
  },
  rowBrand: {
    fontFamily: fonts.sansMedium,
    fontSize: 11.5,
    letterSpacing: 1.1,
    color: colors.muted,
    marginTop: 3,
    textTransform: 'uppercase',
  },
  simLine: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 6,
    marginTop: 8,
  },
  simValue: { fontFamily: fonts.sansMedium, fontSize: 17, color: colors.ink },
  simLabel: { fontFamily: fonts.sans, fontSize: 12.5, color: colors.muted },
  track: {
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.surface,
    marginTop: 5,
    marginRight: 8,
    overflow: 'hidden',
  },
  fill: { height: 4, borderRadius: 2, backgroundColor: colors.champagne },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 },
  tag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.surface,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  knownTag: { backgroundColor: colors.ink },
  saveTag: { backgroundColor: tint(colors.likeStrong, 0.86) },
  tagText: {
    fontFamily: fonts.sansMedium,
    fontSize: 11.5,
    color: colors.inkSoft,
  },
});
