import { router, useLocalSearchParams } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { artBg, PerfumeArt } from '../components/PerfumeArt';
import { Icon } from '../components/Icon';
import { PerfumePicker } from '../components/PerfumePicker';
import { arcPath, GENDER_LABEL, Header, SectionTitle } from '../components/ui';
import { compare, simPct } from '../lib/compare';
import { getDb, type Perfume, traitsOf } from '../lib/db';
import { savingOf, TIER_LABEL, TIER_PRICE, TIER_RANGE, tierOf } from '../lib/prices';
import { colors, fonts, gutter, radius, softShadow, tint } from '../lib/theme';

type Slot = 'a' | 'b';

const SEASON: Record<string, string> = {
  froides: 'Saisons froides',
  chaudes: 'Saisons chaudes',
  toutes: 'Toutes saisons',
};
const USAGE: Record<string, string> = {
  bureau: 'Journée',
  sortir: 'Soirée',
  tous: 'Tous moments',
};

function level(x: number): string {
  if (x >= 0.9) return 'Jumeaux olfactifs';
  if (x >= 0.78) return 'Très proches';
  if (x >= 0.6) return 'Air de famille';
  if (x >= 0.38) return 'Quelques points communs';
  return 'Très différents';
}

function word(x: number): string {
  return x >= 0.75 ? 'Longue' : x >= 0.5 ? 'Moyenne' : 'Courte';
}
function power(x: number): string {
  return x >= 0.62 ? 'Puissant' : x >= 0.42 ? 'Modéré' : 'Discret';
}

export default function CompareScreen() {
  const params = useLocalSearchParams<{ a?: string; b?: string }>();
  const db = getDb();
  const get = (v?: string) => (v !== undefined && db.perfumes[Number(v)] ? db.perfumes[Number(v)] : null);
  const a = get(params.a);
  const b = get(params.b);
  const [picking, setPicking] = useState<Slot | null>(null);

  const cmp = useMemo(() => (a && b ? compare(db, a, b) : null), [db, a, b]);

  return (
    <View style={styles.screen}>
      <Header title="Comparer" back />
      <ScrollView contentContainerStyle={{ paddingBottom: 40 }}>
        <View style={styles.pair}>
          <Side p={a} onPick={() => setPicking('a')} />
          <View style={styles.vs}>
            <Text style={styles.vsText}>VS</Text>
          </View>
          <Side p={b} onPick={() => setPicking('b')} />
        </View>

        {!cmp || !a || !b ? (
          <Text style={styles.intro}>
            Choisissez deux parfums pour mesurer leur ressemblance : notes, accords, évolution sur la peau, tenue et
            sillage. Pratique pour vérifier un dupe avant d’acheter.
          </Text>
        ) : (
          <Result a={a} b={b} cmp={cmp} />
        )}
      </ScrollView>
      <PerfumePicker
        visible={picking !== null}
        title={picking === 'a' ? 'Premier parfum' : 'Second parfum'}
        onClose={() => setPicking(null)}
        onPick={(id) => {
          const slot = picking;
          setPicking(null);
          if (slot) router.setParams({ [slot]: String(id) });
        }}
      />
    </View>
  );
}

function Side({ p, onPick }: { p: Perfume | null; onPick: () => void }) {
  if (!p) {
    return (
      <Pressable style={styles.side} onPress={onPick} accessibilityLabel="Choisir un parfum">
        <View style={[styles.sideArt, styles.sideEmpty]}>
          <Icon name="plus" size={30} color={colors.muted} />
        </View>
        <Text style={styles.sideHint}>Choisir</Text>
      </Pressable>
    );
  }
  const tier = tierOf(p);
  return (
    <View style={styles.side}>
      <Pressable
        style={[styles.sideArt, { backgroundColor: artBg(p, 0.84) }]}
        onPress={() => router.push(`/parfum/${p.id}`)}
      >
        <PerfumeArt perfume={p} size={120} photoSize={152} />
      </Pressable>
      <Text style={styles.sideName} numberOfLines={2}>
        {p.name}
      </Text>
      <Text style={styles.sideBrand} numberOfLines={1}>
        {p.brand}
      </Text>
      <Text style={styles.sidePrice}>{tier ? TIER_LABEL[tier] : 'Prix inconnu'}</Text>
      <Pressable onPress={onPick} hitSlop={8}>
        <Text style={styles.sideChange}>Changer</Text>
      </Pressable>
    </View>
  );
}

function Result({ a, b, cmp }: { a: Perfume; b: Perfume; cmp: ReturnType<typeof compare> }) {
  const db = getDb();
  const ta = traitsOf(db, a);
  const tb = traitsOf(db, b);
  const total = simPct(cmp.total);
  const size = 168;
  const r = 70;

  const saveAB = savingOf(a, b);
  const saveBA = savingOf(b, a);
  const cheap = saveAB ? b : saveBA ? a : null;
  const pricey = saveAB ? a : saveBA ? b : null;
  const saving = saveAB ?? saveBA;

  const bars: { label: string; value: number }[] = [
    { label: 'Notes olfactives', value: cmp.notes },
    { label: 'Accords et profil', value: cmp.profile },
    { label: 'Évolution sur la peau', value: cmp.evolution },
    { label: 'Tenue', value: cmp.longevity },
    { label: 'Sillage', value: cmp.sillage },
  ];

  const rows: { label: string; a: string; b: string }[] = [
    { label: 'Famille', a: a.family ?? '?', b: b.family ?? '?' },
    { label: 'Genre', a: GENDER_LABEL[a.gender], b: GENDER_LABEL[b.gender] },
    {
      label: 'Année',
      a: a.year ? String(a.year) : '?',
      b: b.year ? String(b.year) : '?',
    },
    { label: 'Tenue estimée', a: word(ta.longevity), b: word(tb.longevity) },
    { label: 'Sillage estimé', a: power(ta.sillage), b: power(tb.sillage) },
    { label: 'Saison', a: SEASON[ta.season], b: SEASON[tb.season] },
    { label: 'Moment', a: USAGE[ta.usage], b: USAGE[tb.usage] },
    {
      label: 'Note Fragrantica',
      a: a.frag?.votes ? `${a.frag.rating.toFixed(1).replace('.', ',')} / 5` : '?',
      b: b.frag?.votes ? `${b.frag.rating.toFixed(1).replace('.', ',')} / 5` : '?',
    },
    { label: 'Prix estimé', a: priceText(a), b: priceText(b) },
    {
      label: 'Nez',
      a: a.frag?.perfumers.join(', ') || '?',
      b: b.frag?.perfumers.join(', ') || '?',
    },
  ];

  return (
    <View>
      <View style={styles.scoreBox}>
        <View
          style={{
            width: size,
            height: size,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
            <Circle cx={size / 2} cy={size / 2} r={r} stroke={colors.surfaceAlt} strokeWidth={6} fill="none" />
            {total > 0 && (
              <Path
                d={arcPath(size / 2, size / 2, r, -90, -90 + 359.9 * (total / 100))}
                stroke={colors.champagne}
                strokeWidth={6}
                fill="none"
                strokeLinecap="round"
              />
            )}
          </Svg>
          <Text style={styles.scoreValue}>{total}&#8239;%</Text>
          <Text style={styles.scoreCaps}>de ressemblance</Text>
        </View>
        <Text style={styles.level}>{level(cmp.total)}</Text>
        {cmp.known ? (
          <Text style={styles.known}>
            {cmp.known.level === 'high'
              ? `${db.perfumes[cmp.known.dupe].name} est un dupe reconnu de ${db.perfumes[cmp.known.original].name}`
              : `Souvent cité comme alternative à ${db.perfumes[cmp.known.original].name}`}
          </Text>
        ) : null}
      </View>

      <View style={styles.card}>
        {bars.map((x) => (
          <View key={x.label} style={{ marginBottom: 14 }}>
            <View style={styles.barHead}>
              <Text style={styles.barLabel}>{x.label}</Text>
              <Text style={styles.barValue}>{simPct(x.value)}&#8239;%</Text>
            </View>
            <View style={styles.track}>
              <View style={[styles.fill, { width: `${simPct(x.value)}%` }]} />
            </View>
          </View>
        ))}
        <Text style={styles.small}>Tenue et sillage sont estimés à partir de la composition.</Text>
      </View>

      {saving && cheap && pricey ? (
        <View style={[styles.card, styles.saveCard]}>
          <View style={styles.saveHead}>
            <Icon name="euro" size={20} color={colors.likeStrong} />
            <Text style={styles.saveTitle}>Économie potentielle</Text>
          </View>
          <Text style={styles.saveValue}>≈ {saving}&#8239;€</Text>
          <Text style={styles.saveText}>
            {cheap.name} ({cheap.brand}) coûte environ {TIER_PRICE[tierOf(cheap)!]} € contre{' '}
            {TIER_PRICE[tierOf(pricey)!]} € pour {pricey.name}. Prix indicatifs pour 100 ml, estimés selon la gamme de
            la maison.
          </Text>
        </View>
      ) : null}

      {cmp.shared.length > 0 ? (
        <View style={styles.block}>
          <SectionTitle sub={`${cmp.shared.length} en commun`}>Notes partagées</SectionTitle>
          <View style={styles.chips}>
            {cmp.shared.map((nid) => (
              <View key={nid} style={styles.chip}>
                <View style={[styles.dot, { backgroundColor: db.notes[nid].color }]} />
                <Text style={styles.chipText}>{db.notes[nid].name}</Text>
              </View>
            ))}
          </View>
        </View>
      ) : null}

      {a.frag?.accords.length || b.frag?.accords.length ? (
        <View style={styles.block}>
          <SectionTitle>Accords principaux</SectionTitle>
          <View style={styles.twoCols}>
            {[a, b].map((p) => (
              <View key={p.id} style={{ flex: 1 }}>
                {(p.frag?.accords ?? []).map((aid) => {
                  const ac = db.accords[aid];
                  const both = a.frag?.accords.includes(aid) && b.frag?.accords.includes(aid);
                  return (
                    <View key={aid} style={[styles.accord, { borderLeftColor: ac.color }, both && styles.accordBoth]}>
                      <Text style={[styles.accordText, both && { fontFamily: fonts.sansMedium }]}>{ac.name}</Text>
                    </View>
                  );
                })}
                {!p.frag?.accords.length ? <Text style={styles.small}>Non renseignés</Text> : null}
              </View>
            ))}
          </View>
        </View>
      ) : null}

      <View style={styles.block}>
        <SectionTitle>En détail</SectionTitle>
        <View style={styles.table}>
          {rows.map((r2) => (
            <View key={r2.label} style={styles.tableRow}>
              <Text style={styles.cell}>{r2.a}</Text>
              <Text style={styles.cellLabel}>{r2.label}</Text>
              <Text style={[styles.cell, { textAlign: 'right' }]}>{r2.b}</Text>
            </View>
          ))}
        </View>
      </View>

      <Pressable style={styles.dupeLink} onPress={() => router.push(`/dupes?id=${a.id}` as never)}>
        <Text style={styles.dupeLinkText}>Autres alternatives à {a.name}</Text>
        <Icon name="chevron" size={16} color={colors.ink} />
      </Pressable>
    </View>
  );
}

function priceText(p: Perfume): string {
  const t = tierOf(p);
  return t ? TIER_RANGE[t].charAt(0).toUpperCase() + TIER_RANGE[t].slice(1) : 'Inconnu';
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  pair: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingHorizontal: 12,
    paddingTop: 10,
  },
  side: { flex: 1, alignItems: 'center' },
  sideArt: {
    width: '100%',
    height: 170,
    borderRadius: radius.card,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  sideEmpty: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    borderStyle: 'dashed',
  },
  sideHint: {
    fontFamily: fonts.sansMedium,
    fontSize: 14,
    color: colors.champagne,
    marginTop: 10,
  },
  sideName: {
    fontFamily: fonts.display,
    fontSize: 18,
    lineHeight: 21,
    color: colors.ink,
    textAlign: 'center',
    marginTop: 10,
  },
  sideBrand: {
    fontFamily: fonts.sans,
    fontSize: 12.5,
    color: colors.muted,
    marginTop: 3,
    textAlign: 'center',
  },
  sidePrice: {
    fontFamily: fonts.sansMedium,
    fontSize: 12,
    color: colors.inkSoft,
    marginTop: 6,
  },
  sideChange: {
    fontFamily: fonts.sansMedium,
    fontSize: 13,
    color: colors.champagne,
    marginTop: 6,
  },
  vs: {
    width: 34,
    height: 170,
    alignItems: 'center',
    justifyContent: 'center',
  },
  vsText: { fontFamily: fonts.display, fontSize: 16, color: colors.muted },
  intro: {
    fontFamily: fonts.sans,
    fontSize: 15,
    lineHeight: 23,
    color: colors.muted,
    textAlign: 'center',
    paddingHorizontal: 28,
    marginTop: 30,
  },
  scoreBox: { alignItems: 'center', marginTop: 26 },
  scoreValue: {
    fontFamily: fonts.displayLight,
    fontSize: 38,
    color: colors.ink,
    lineHeight: 45,
  },
  scoreCaps: { fontFamily: fonts.sans, fontSize: 12.5, color: colors.muted },
  level: {
    fontFamily: fonts.display,
    fontSize: 21,
    color: colors.ink,
    marginTop: 8,
  },
  known: {
    fontFamily: fonts.sansMedium,
    fontSize: 10.5,
    letterSpacing: 1.4,
    textTransform: 'uppercase',
    color: colors.muted,
    textAlign: 'center',
    marginTop: 8,
    paddingHorizontal: 24,
  },
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.card,
    marginHorizontal: gutter,
    marginTop: 22,
    padding: 18,
    ...softShadow,
  },
  barHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  barLabel: { fontFamily: fonts.sans, fontSize: 14.5, color: colors.ink },
  barValue: { fontFamily: fonts.sansMedium, fontSize: 14.5, color: colors.ink },
  track: {
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.surface,
    overflow: 'hidden',
  },
  fill: { height: 6, borderRadius: 3, backgroundColor: colors.champagne },
  small: {
    fontFamily: fonts.sans,
    fontSize: 12,
    lineHeight: 17,
    color: colors.muted,
  },
  saveCard: {
    backgroundColor: tint(colors.likeStrong, 0.9),
    shadowOpacity: 0,
    boxShadow: 'none',
  } as object,
  saveHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  saveTitle: {
    fontFamily: fonts.sansMedium,
    fontSize: 14,
    color: colors.likeStrong,
  },
  saveValue: {
    fontFamily: fonts.displayLight,
    fontSize: 33,
    color: colors.ink,
    marginTop: 4,
  },
  saveText: {
    fontFamily: fonts.sans,
    fontSize: 13.5,
    lineHeight: 20,
    color: colors.inkSoft,
    marginTop: 4,
  },
  block: { paddingHorizontal: gutter, paddingTop: 32 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  dot: { width: 10, height: 10, borderRadius: 5 },
  chipText: { fontFamily: fonts.sans, fontSize: 14, color: colors.ink },
  twoCols: { flexDirection: 'row', gap: 14 },
  accord: {
    borderLeftWidth: 4,
    paddingVertical: 7,
    paddingHorizontal: 10,
    backgroundColor: colors.card,
    borderRadius: 8,
    marginBottom: 6,
  },
  accordBoth: { backgroundColor: colors.accentSoft },
  accordText: { fontFamily: fonts.sans, fontSize: 13.5, color: colors.ink },
  table: {
    backgroundColor: colors.card,
    borderRadius: radius.card,
    paddingHorizontal: 14,
    ...softShadow,
  },
  tableRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.line,
    paddingVertical: 11,
  },
  cell: { flex: 1, fontFamily: fonts.sans, fontSize: 14, color: colors.ink },
  cellLabel: {
    width: 108,
    textAlign: 'center',
    fontFamily: fonts.sans,
    fontSize: 12,
    color: colors.muted,
  },
  dupeLink: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 28,
    marginHorizontal: gutter,
    backgroundColor: colors.card,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.line,
    paddingVertical: 14,
  },
  dupeLinkText: {
    fontFamily: fonts.sansMedium,
    fontSize: 14,
    color: colors.ink,
  },
});
