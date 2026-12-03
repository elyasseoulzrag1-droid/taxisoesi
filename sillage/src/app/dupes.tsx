import { router, useLocalSearchParams } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { artBg, PerfumeArt } from '../components/PerfumeArt';
import { Icon } from '../components/Icon';
import { PerfumePicker } from '../components/PerfumePicker';
import { Chips, Header, PrimaryButton } from '../components/ui';
import { type Dupe, type DupeMode, findDupes, simPct } from '../lib/compare';
import { getDb, type Perfume } from '../lib/db';
import { TIER_LABEL, TIER_RANGE, tierOf } from '../lib/prices';
import { colors, fonts, tint } from '../lib/theme';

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
        renderItem={({ item }) => <DupeRow d={item} original={p!} />}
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
          Une alternative moins chère, plus tenace ou simplement très proche d’un parfum que vous aimez. La ressemblance est calculée sur les
          notes, les accords, l’évolution sur la peau, la tenue et le sillage.
        </Text>
        <PrimaryButton label="Choisir un parfum" light onPress={onChange} style={{ marginTop: 22, alignSelf: 'stretch' }} />
      </View>
    );
  }
  const tier = tierOf(p);
  return (
    <View style={[styles.hero, styles.heroRow]}>
      <Pressable style={[styles.heroArt, { backgroundColor: artBg(p, 0.8) }]} onPress={() => router.push(`/parfum/${p.id}`)}>
        <PerfumeArt perfume={p} size={92} photoSize={112} />
      </Pressable>
      <View style={{ flex: 1, marginLeft: 16 }}>
        <Text style={styles.heroCaps}>VOTRE PARFUM</Text>
        <Text style={styles.heroName} numberOfLines={2}>
          {p.name}
        </Text>
        <Text style={styles.heroBrand} numberOfLines={1}>
          {p.brand.toUpperCase()}
        </Text>
        <Text style={styles.heroPrice}>{tier ? `${TIER_LABEL[tier]} · ${TIER_RANGE[tier]}` : 'Prix inconnu'}</Text>
        <Pressable onPress={onChange} style={styles.change} hitSlop={8}>
          <Text style={styles.changeText}>CHANGER</Text>
        </Pressable>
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
    <Pressable
      style={({ pressed }) => [styles.row, pressed && { opacity: 0.85 }]}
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
          {q.brand.toUpperCase()}
        </Text>
        <View style={styles.simLine}>
          <Text style={styles.simValue}>{value}&#8239;%</Text>
          <Text style={styles.simLabel}>de ressemblance</Text>
        </View>
        <View style={styles.track}>
          <View style={[styles.fill, { width: `${value}%` }]} />
        </View>
        <View style={styles.tags}>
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
      <Icon name="chevron" size={18} color={colors.faint} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.surface },
  hero: { backgroundColor: colors.dark, padding: 22, alignItems: 'center' },
  heroRow: { flexDirection: 'row', alignItems: 'center' },
  heroTitle: { fontFamily: fonts.displayLight, fontSize: 26, color: colors.white, marginTop: 10 },
  heroText: { fontFamily: fonts.sans, fontSize: 14.5, lineHeight: 22, color: '#CFCFCF', textAlign: 'center', marginTop: 8 },
  heroArt: { width: 104, height: 124, alignItems: 'center', justifyContent: 'center' },
  heroCaps: { fontFamily: fonts.sansMedium, fontSize: 11, letterSpacing: 2, color: colors.champagne },
  heroName: { fontFamily: fonts.display, fontSize: 21, lineHeight: 25, color: colors.white, marginTop: 4 },
  heroBrand: { fontFamily: fonts.sans, fontSize: 12, letterSpacing: 1.6, color: '#BDBDBD', marginTop: 4 },
  heroPrice: { fontFamily: fonts.sans, fontSize: 13, color: '#E4E4E4', marginTop: 8 },
  change: { alignSelf: 'flex-start', borderWidth: 1, borderColor: '#8A8A8A', paddingHorizontal: 12, paddingVertical: 6, marginTop: 10 },
  changeText: { fontFamily: fonts.sansMedium, fontSize: 11, letterSpacing: 1.6, color: colors.white },
  hint: { fontFamily: fonts.sans, fontSize: 13, lineHeight: 19, color: colors.muted, paddingHorizontal: 20, paddingTop: 12, paddingBottom: 6 },
  empty: { fontFamily: fonts.sans, fontSize: 15, lineHeight: 22, color: colors.muted, textAlign: 'center', paddingHorizontal: 28, marginTop: 30 },
  row: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.white, marginHorizontal: 16, marginTop: 10, padding: 12 },
  rowArt: { width: 88, height: 112, alignItems: 'center', justifyContent: 'center' },
  rowName: { fontFamily: fonts.display, fontSize: 18, lineHeight: 21, color: colors.ink },
  rowBrand: { fontFamily: fonts.sans, fontSize: 11.5, letterSpacing: 1.4, color: '#7A7A7A', marginTop: 3 },
  simLine: { flexDirection: 'row', alignItems: 'baseline', gap: 6, marginTop: 8 },
  simValue: { fontFamily: fonts.sansMedium, fontSize: 17, color: colors.ink },
  simLabel: { fontFamily: fonts.sans, fontSize: 12.5, color: colors.muted },
  track: { height: 3, backgroundColor: colors.surfaceAlt, marginTop: 5, marginRight: 8 },
  fill: { height: 3, backgroundColor: colors.ink },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 },
  tag: { backgroundColor: '#EFEFEF', paddingHorizontal: 8, paddingVertical: 4 },
  saveTag: { backgroundColor: tint(colors.likeStrong, 0.86) },
  tagText: { fontFamily: fonts.sansMedium, fontSize: 11, letterSpacing: 0.4, color: '#6A6A6A' },
});
