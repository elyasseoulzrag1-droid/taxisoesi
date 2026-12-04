import { router } from 'expo-router';
import React, { useMemo } from 'react';
import { FlatList, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { artBg, PerfumeArt } from '../components/PerfumeArt';
import { Icon, type IconName } from '../components/Icon';
import { Radar } from '../components/Radar';
import { FadeIn, Tap } from '../components/motion';
import { Shelf } from '../components/Shelf';
import { AffinityPill, Card, EmptyState, Header, PrimaryButton, SectionTitle } from '../components/ui';
import { AXES, getDb, N_AXES, traitsOf } from '../lib/db';
import { useReco } from '../lib/hooks';
import { TIER_PRICE, tierOf } from '../lib/prices';
import { affinityPct } from '../lib/reco';
import { useStore } from '../lib/store';
import { colors, fonts, gutter, radius, softShadow, tint } from '../lib/theme';

const AXIS_ADJ = ['hespéridé', 'animal', 'boisé', 'épicé', 'floral', 'fruité', 'gourmand', 'vert'];
const SEASONS: { key: string; icon: IconName; label: string }[] = [
  { key: 'chaudes', icon: 'sun', label: 'Été' },
  { key: 'froides', icon: 'snow', label: 'Hiver' },
  { key: 'toutes', icon: 'seasons', label: 'Toute l’année' },
];
const USAGES: { key: string; icon: IconName; label: string }[] = [
  { key: 'bureau', icon: 'briefcase', label: 'Journée' },
  { key: 'sortir', icon: 'glass', label: 'Soirée' },
  { key: 'tous', icon: 'allUsage', label: 'Polyvalent' },
];

interface Gap {
  title: string;
  text: string;
  ids: number[];
}

export default function DressingScreen() {
  const db = getDb();
  const owned = useStore((s) => s.owned);
  const statuses = useStore((s) => s.statuses);
  const { profile, scores } = useReco();
  const { width } = useWindowDimensions();

  const ids = useMemo(
    () =>
      Object.keys(owned)
        .map((k) => db.byKey.get(k))
        .filter((x): x is number => x !== undefined),
    [db, owned],
  );
  const wishlist = useMemo(() => Object.values(statuses).filter((e) => e.s === 'tester').length, [statuses]);

  const stats = useMemo(() => {
    if (!ids.length) return null;
    const fam = new Map<string, number>();
    const season: Record<string, number> = {
      chaudes: 0,
      froides: 0,
      toutes: 0,
    };
    const usage: Record<string, number> = { bureau: 0, sortir: 0, tous: 0 };
    const acc = new Map<number, number>();
    const brands = new Set<number>();
    const avg = new Array(N_AXES).fill(0);
    const maxAxis = new Array(N_AXES).fill(0);
    let value = 0;
    let priced = 0;
    for (const id of ids) {
      const p = db.perfumes[id];
      const t = traitsOf(db, p);
      fam.set(p.family ?? 'Autre', (fam.get(p.family ?? 'Autre') ?? 0) + 1);
      season[t.season]++;
      usage[t.usage]++;
      brands.add(p.brandId);
      p.frag?.accords.forEach((a, r) => acc.set(a, (acc.get(a) ?? 0) + (5 - r)));
      for (let a = 0; a < N_AXES; a++) {
        const v = db.vecs[id * N_AXES + a];
        avg[a] += v / ids.length;
        maxAxis[a] = Math.max(maxAxis[a], v);
      }
      const tier = tierOf(p);
      if (tier) {
        value += TIER_PRICE[tier];
        priced++;
      }
    }
    const families = [...fam.entries()].sort((a, b) => b[1] - a[1]);
    const accords = [...acc.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([a]) => a);

    // Ce qui manque : facettes absentes, saisons ou moments non couverts
    const owns = new Set(ids);
    let order: number[] | null = null;
    const pick = (test: (id: number) => boolean, n = 6) => {
      const out: number[] = [];
      if (!order) order = Array.from(scores.keys()).sort((a, b) => scores[b] - scores[a]);
      for (const i of order) {
        if (owns.has(i) || profile.rated.has(i) || !test(i)) continue;
        out.push(i);
        if (out.length >= n) break;
      }
      return out;
    };
    const gaps: Gap[] = [];
    const missingAxes = maxAxis
      .map((v, a) => ({ v, a }))
      .filter((x) => x.v < 0.62)
      .sort((x, y) => profile.vec[y.a] - profile.vec[x.a])
      .slice(0, 2);
    for (const { a } of missingAxes) {
      gaps.push({
        title: `Un parfum ${AXIS_ADJ[a]}`,
        text: `Aucun parfum vraiment ${AXIS_ADJ[a]} dans votre collection. Voici ceux qui vous iraient le mieux.`,
        ids: pick((i) => {
          let top = 0;
          for (let k = 1; k < N_AXES; k++) if (db.vecs[i * N_AXES + k] > db.vecs[i * N_AXES + top]) top = k;
          return top === a && scores[i] > 0.3;
        }),
      });
    }
    if (season.chaudes + season.toutes === 0)
      gaps.push({
        title: 'Un parfum d’été',
        text: 'Rien de léger pour les beaux jours.',
        ids: pick((i) => traitsOf(db, db.perfumes[i]).season === 'chaudes'),
      });
    if (season.froides + season.toutes === 0)
      gaps.push({
        title: 'Un parfum d’hiver',
        text: 'Rien de chaleureux pour les saisons froides.',
        ids: pick((i) => traitsOf(db, db.perfumes[i]).season === 'froides'),
      });
    if (usage.sortir + usage.tous === 0)
      gaps.push({
        title: 'Un parfum de soirée',
        text: 'Votre collection manque d’un parfum qui se remarque le soir.',
        ids: pick((i) => traitsOf(db, db.perfumes[i]).usage === 'sortir'),
      });
    if (usage.bureau + usage.tous === 0)
      gaps.push({
        title: 'Un parfum de journée',
        text: 'Un parfum discret pour le bureau compléterait votre dressing.',
        ids: pick((i) => traitsOf(db, db.perfumes[i]).usage === 'bureau'),
      });

    return {
      families,
      season,
      usage,
      accords,
      brands: brands.size,
      avg,
      value,
      priced,
      gaps: gaps.filter((g) => g.ids.length > 0),
    };
  }, [db, ids, scores, profile]);

  return (
    <View style={styles.screen}>
      <Header title="Analyse du dressing" back />
      {!stats ? (
        <EmptyState
          icon="wardrobe"
          title="Votre dressing est vide"
          text="Ajoutez les parfums que vous possédez : vous verrez vos familles préférées, ce qui manque à votre collection et des idées pour la compléter."
          action={
            <PrimaryButton
              label="Ajouter un parfum"
              onPress={() => router.push('/ajouter?mode=owned')}
              style={{ marginTop: 22 }}
            />
          }
        />
      ) : (
        <ScrollView contentContainerStyle={{ paddingBottom: 40 }}>
          <View style={{ paddingHorizontal: gutter, paddingTop: 6 }}>
            <Shelf
              groups={[{ key: 'apercu', items: ids.map((i) => db.perfumes[i]) }]}
              compact
              maxItems={4}
              width={width - gutter * 2}
              onOpen={(p) => router.push(`/parfum/${p.id}`)}
            />
            <View style={styles.kpis}>
              <Kpi value={String(ids.length)} label={ids.length > 1 ? 'flacons' : 'flacon'} />
              <Kpi value={String(stats.brands)} label={stats.brands > 1 ? 'maisons' : 'maison'} />
              <Kpi value={String(wishlist)} label="à tester" />
            </View>
            {stats.priced > 0 ? (
              <Text style={styles.value}>
                Valeur estimée : environ {stats.value.toLocaleString('fr-FR')} €
                {stats.priced < ids.length ? ` (${stats.priced} flacons au prix connu)` : ''}
              </Text>
            ) : null}
          </View>

          <FadeIn delay={80} style={styles.block}>
            <SectionTitle sub="Le profil moyen de vos flacons">Le caractère de ma collection</SectionTitle>
            <Card style={{ alignItems: 'center', paddingVertical: 6 }}>
              <Radar values={stats.avg} size={Math.min(width - gutter * 2 - 10, 320)} variant="light" />
            </Card>
          </FadeIn>

          <View style={styles.block}>
            <SectionTitle>Familles</SectionTitle>
            <Card style={{ padding: 18 }}>
              {stats.families.map(([name, n]) => (
                <View key={name} style={styles.barRow}>
                  <Text style={styles.barLabel}>{name}</Text>
                  <View style={styles.track}>
                    <View style={[styles.fill, { width: `${(n / ids.length) * 100}%` }]} />
                  </View>
                  <Text style={styles.barValue}>{n}</Text>
                </View>
              ))}
            </Card>
          </View>

          <View style={styles.block}>
            <SectionTitle>Saisons et moments</SectionTitle>
            <View style={styles.tiles}>
              {SEASONS.map((s) => (
                <Tile key={s.key} icon={s.icon} label={s.label} n={stats.season[s.key]} />
              ))}
            </View>
            <View style={[styles.tiles, { marginTop: 10 }]}>
              {USAGES.map((s) => (
                <Tile key={s.key} icon={s.icon} label={s.label} n={stats.usage[s.key]} />
              ))}
            </View>
          </View>

          {stats.accords.length > 0 ? (
            <View style={styles.block}>
              <SectionTitle>Vos accords signature</SectionTitle>
              <View style={styles.accords}>
                {stats.accords.map((a) => (
                  <View key={a} style={[styles.accord, { backgroundColor: tint(db.accords[a].color, 0.55) }]}>
                    <Text style={styles.accordText}>{db.accords[a].name}</Text>
                  </View>
                ))}
              </View>
            </View>
          ) : null}

          <View style={styles.block}>
            <SectionTitle sub={stats.gaps.length ? 'Pour compléter votre collection' : undefined}>
              Ce qui manque
            </SectionTitle>
            {stats.gaps.length === 0 ? (
              <Text style={styles.ok}>
                Votre collection couvre toutes les saisons, tous les moments et les grandes familles. Bravo.
              </Text>
            ) : (
              stats.gaps.map((g) => (
                <View key={g.title} style={{ marginBottom: 22 }}>
                  <Text style={styles.gapTitle}>{g.title}</Text>
                  <Text style={styles.gapText}>{g.text}</Text>
                  <FlatList
                    horizontal
                    data={g.ids}
                    keyExtractor={(i) => String(i)}
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={{ gap: 10, paddingTop: 10 }}
                    renderItem={({ item }) => {
                      const p = db.perfumes[item];
                      return (
                        <Tap style={styles.sug} onPress={() => router.push(`/parfum/${p.id}`)} scaleTo={0.96}>
                          <View style={[styles.sugArt, { backgroundColor: artBg(p, 0.86) }]}>
                            <PerfumeArt perfume={p} size={92} photoSize={124} />
                            <AffinityPill value={affinityPct(scores[item])} style={styles.sugPct} />
                          </View>
                          <Text style={styles.sugName} numberOfLines={2}>
                            {p.name}
                          </Text>
                          <Text style={styles.sugBrand} numberOfLines={1}>
                            {p.brand}
                          </Text>
                        </Tap>
                      );
                    }}
                  />
                </View>
              ))
            )}
          </View>

          <View style={styles.block}>
            <Card style={{ overflow: 'hidden' }}>
              <LinkRow icon="layers" label="Associer mes flacons (layering)" onPress={() => router.push('/layering')} />
              <LinkRow
                icon="bookmark"
                label={`Ma liste à tester : ${wishlist}`}
                onPress={() => router.navigate('/bibliotheque')}
                last
              />
            </Card>
          </View>
          <Text style={styles.foot}>
            Saisons, moments et valeur sont des estimations ({AXES.length} axes olfactifs, gammes de prix par maison).
          </Text>
        </ScrollView>
      )}
    </View>
  );
}

function Kpi({ value, label }: { value: string; label: string }) {
  return (
    <View style={styles.kpi}>
      <Text style={styles.kpiValue}>{value}</Text>
      <Text style={styles.kpiLabel}>{label}</Text>
    </View>
  );
}

function Tile({ icon, label, n }: { icon: IconName; label: string; n: number }) {
  return (
    <View style={[styles.tile, n === 0 && { opacity: 0.45 }]}>
      <Icon name={icon} size={22} color={colors.champagne} strokeWidth={1.4} />
      <Text style={styles.tileN}>{n}</Text>
      <Text style={styles.tileLabel}>{label}</Text>
    </View>
  );
}

function LinkRow({
  icon,
  label,
  onPress,
  last,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
  last?: boolean;
}) {
  return (
    <Tap style={[styles.link, !last && styles.linkBorder]} onPress={onPress} scaleTo={0.99}>
      <View style={styles.linkIcon}>
        <Icon name={icon} size={18} color={colors.champagne} strokeWidth={1.5} />
      </View>
      <Text style={styles.linkText}>{label}</Text>
      <Icon name="chevron" size={15} color={colors.faint} strokeWidth={1.8} />
    </Tap>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  kpis: { flexDirection: 'row', gap: 8, marginTop: 14 },
  kpi: {
    flex: 1,
    alignItems: 'center',
    backgroundColor: colors.card,
    borderRadius: radius.tile,
    paddingVertical: 12,
    ...softShadow,
  },
  kpiValue: { fontFamily: fonts.displayLight, fontSize: 28, color: colors.ink },
  kpiLabel: { fontFamily: fonts.sans, fontSize: 12, color: colors.muted },
  value: {
    fontFamily: fonts.sans,
    fontSize: 13,
    color: colors.muted,
    marginTop: 10,
    textAlign: 'center',
  },
  block: { paddingHorizontal: gutter, paddingTop: 30 },
  barRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
  barLabel: {
    width: 96,
    fontFamily: fonts.sans,
    fontSize: 14,
    color: colors.ink,
  },
  track: {
    flex: 1,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.surface,
    overflow: 'hidden',
  },
  fill: { height: 8, borderRadius: 4, backgroundColor: colors.champagne },
  barValue: {
    width: 28,
    textAlign: 'right',
    fontFamily: fonts.sansMedium,
    fontSize: 14,
    color: colors.ink,
  },
  tiles: { flexDirection: 'row', gap: 10 },
  tile: {
    flex: 1,
    alignItems: 'center',
    backgroundColor: colors.card,
    borderRadius: radius.tile,
    paddingVertical: 14,
    ...softShadow,
  },
  tileN: {
    fontFamily: fonts.display,
    fontSize: 23,
    color: colors.ink,
    marginTop: 4,
  },
  tileLabel: { fontFamily: fonts.sans, fontSize: 12.5, color: colors.muted },
  accords: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  accord: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radius.pill,
  },
  accordText: {
    fontFamily: fonts.sansMedium,
    fontSize: 13.5,
    color: colors.ink,
  },
  ok: {
    fontFamily: fonts.sans,
    fontSize: 15,
    lineHeight: 22,
    color: colors.inkSoft,
  },
  gapTitle: { fontFamily: fonts.display, fontSize: 18, color: colors.ink },
  gapText: {
    fontFamily: fonts.sans,
    fontSize: 14,
    lineHeight: 20,
    color: colors.muted,
    marginTop: 2,
  },
  sug: { width: 140 },
  sugArt: {
    height: 150,
    borderRadius: radius.tile,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  sugPct: {
    position: 'absolute',
    top: 8,
    left: 8,
    backgroundColor: 'rgba(255,255,255,0.9)',
  },
  sugName: {
    fontFamily: fonts.display,
    fontSize: 15.5,
    lineHeight: 19,
    color: colors.ink,
    marginTop: 8,
  },
  sugBrand: {
    fontFamily: fonts.sans,
    fontSize: 12,
    color: colors.muted,
    marginTop: 2,
  },
  link: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  linkBorder: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.line,
  },
  linkIcon: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  linkText: {
    flex: 1,
    fontFamily: fonts.sans,
    fontSize: 15,
    color: colors.ink,
  },
  foot: {
    fontFamily: fonts.sans,
    fontSize: 11.5,
    lineHeight: 17,
    color: colors.muted,
    textAlign: 'center',
    paddingHorizontal: 28,
    marginTop: 18,
  },
});
