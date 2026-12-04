import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { FlatList, Linking, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Tap } from '../../components/motion';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { artBg, artGradient, PerfumeArt } from '../../components/PerfumeArt';
import { Icon, type IconName } from '../../components/Icon';
import { Radar } from '../../components/Radar';
import {
  AffinityPill,
  Badge,
  Card,
  EmptyState,
  GENDER_ICON,
  GENDER_LABEL,
  Gauge,
  Header,
  NoteBubble,
  RoundIcon,
  SectionTitle,
} from '../../components/ui';
import { descriptionOf, fragranticaUrl, getDb, type Perfume, traitsOf, vecOf } from '../../lib/db';
import { TIER_LABEL, TIER_RANGE, tierOf } from '../../lib/prices';
import { useReco } from '../../lib/hooks';
import { isNiche } from '../../lib/niche';
import { simPct } from '../../lib/compare';
import { affinityPct, similar } from '../../lib/reco';
import { type Status, useStore } from '../../lib/store';
import { colors, fonts, gutter, lightness, radius, shadow, softShadow } from '../../lib/theme';
import { haptic } from '../../lib/util';

const SEASON: Record<string, { icon: IconName; label: string }> = {
  froides: { icon: 'snow', label: 'Saisons froides' },
  chaudes: { icon: 'sun', label: 'Saisons chaudes' },
  toutes: { icon: 'seasons', label: 'Toutes saisons' },
};
const USAGE: Record<string, { icon: IconName; label: string }> = {
  bureau: { icon: 'briefcase', label: 'Journée, bureau' },
  sortir: { icon: 'glass', label: 'Soirée, sorties' },
  tous: { icon: 'allUsage', label: 'Tous moments' },
};
const ACCORD_WIDTHS = [1, 0.86, 0.74, 0.64, 0.56];
const TOOLS: { icon: IconName; label: string; href: (id: number) => string }[] = [
  { icon: 'dupe', label: 'Dupes', href: (id) => `/dupes?id=${id}` },
  { icon: 'compare', label: 'Comparer', href: (id) => `/comparer?a=${id}` },
  { icon: 'layers', label: 'Layering', href: (id) => `/layering?id=${id}` },
];
const ACTIONS: {
  s: Status;
  icon: IconName;
  iconOn: IconName;
  label: string;
  color: string;
}[] = [
  {
    s: 'aime',
    icon: 'heart',
    iconOn: 'heartFill',
    label: "J'aime",
    color: colors.likeStrong,
  },
  {
    s: 'tester',
    icon: 'bookmark',
    iconOn: 'bookmarkFill',
    label: 'À tester',
    color: colors.testStrong,
  },
  {
    s: 'fetiche',
    icon: 'star',
    iconOn: 'starFill',
    label: 'Fétiche',
    color: colors.champagne,
  },
  {
    s: 'bof',
    icon: 'frown',
    iconOn: 'frown',
    label: 'Bof',
    color: colors.nopeStrong,
  },
];

export default function PerfumeScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const db = getDb();
  const p = db.perfumes[Number(id)] as Perfume | undefined;
  if (!p) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg }}>
        <Header title="Parfum" back />
        <EmptyState icon="flask" title="Parfum introuvable" text="Ce parfum n'existe pas ou plus dans la base." />
      </View>
    );
  }
  return <PerfumeDetail p={p} />;
}

function PerfumeDetail({ p }: { p: Perfume }) {
  const db = getDb();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { scores } = useReco();
  const status = useStore((s) => s.statuses[p.key]?.s ?? null);
  const isOwned = useStore((s) => !!s.owned[p.key]);
  const setStatus = useStore((s) => s.setStatus);
  const toggleOwned = useStore((s) => s.toggleOwned);
  const [showFull, setShowFull] = useState(false);

  const traits = useMemo(() => traitsOf(db, p), [db, p]);
  const vec = useMemo(() => vecOf(db, p.id), [db, p]);
  const sims = useMemo(() => similar(db, p.id, 10), [db, p]);
  const desc = useMemo(() => descriptionOf(p.id), [p]);
  const fragUrl = useMemo(() => fragranticaUrl(p.id), [p]);
  const tier = tierOf(p);
  const frag = p.frag;
  const artH = Math.min(390, width * 0.95);

  const layers: { title: string; ids: number[] }[] = [
    { title: 'Notes de tête', ids: traits.pyramid[0] },
    { title: 'Notes de cœur', ids: traits.pyramid[1] },
    { title: 'Notes de fond', ids: traits.pyramid[2] },
  ].filter((l) => l.ids.length > 0);

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView contentContainerStyle={{ paddingBottom: 48 }}>
        <LinearGradient
          colors={artGradient(p, 0.92, 0.62)}
          style={[styles.art, { height: artH, paddingTop: insets.top }]}
        >
          <PerfumeArt perfume={p} size={artH * 0.64} photoSize={artH - insets.top - 56} ground />
          <AffinityPill value={affinityPct(scores[p.id])} style={[styles.affinity, { top: insets.top + 16 }]} />
        </LinearGradient>

        <View style={styles.head}>
          <Pressable onPress={() => router.push(`/marque/${p.brandId}`)} hitSlop={8}>
            <Text style={styles.brand}>{p.brand}</Text>
          </Pressable>
          <Text style={styles.name}>{p.name}</Text>
          <View style={styles.badges}>
            {p.conc ? <Badge label={p.conc.charAt(0) + p.conc.slice(1).toLowerCase()} /> : null}
            <Badge icon={GENDER_ICON[p.gender]} />
            {p.year ? <Badge label={String(p.year)} /> : null}
            {tier ? <Badge label={TIER_LABEL[tier]} /> : null}
            {isNiche(db, p) ? <Badge label="Niche" /> : null}
          </View>
          {frag && frag.votes > 0 ? (
            <View style={styles.rating}>
              <Icon name="starFill" size={15} color={colors.champagne} />
              <Text style={styles.ratingValue}>{frag.rating.toFixed(2).replace('.', ',')}</Text>
              <Text style={styles.ratingVotes}>· {frag.votes.toLocaleString('fr-FR')} avis Fragrantica</Text>
            </View>
          ) : null}
        </View>

        <View style={styles.actions}>
          {ACTIONS.map((a) => {
            const on = status === a.s;
            return (
              <Tap
                key={a.s}
                style={styles.action}
                scaleTo={0.9}
                onPress={() => {
                  haptic();
                  setStatus(p.key, a.s);
                }}
                accessibilityLabel={a.label}
              >
                <View style={[styles.actionCircle, on && { backgroundColor: a.color, borderColor: a.color }]}>
                  <Icon name={on ? a.iconOn : a.icon} size={23} color={on ? colors.white : a.color} strokeWidth={1.6} />
                </View>
                <Text style={[styles.actionLabel, on && { color: colors.ink, fontFamily: fonts.sansMedium }]}>
                  {a.label}
                </Text>
              </Tap>
            );
          })}
        </View>
        <Tap
          onPress={() => {
            haptic('success');
            toggleOwned(p.key);
          }}
          scaleTo={0.97}
          style={[styles.ownBtn, isOwned && styles.ownBtnOn]}
        >
          <Icon
            name={isOwned ? 'check' : 'wardrobe'}
            size={19}
            color={isOwned ? colors.ink : colors.white}
            strokeWidth={1.7}
          />
          <Text style={[styles.ownText, isOwned && { color: colors.ink }]}>
            {isOwned ? 'Sur mon étagère' : 'Poser sur mon étagère'}
          </Text>
        </Tap>

        <View style={styles.tools}>
          {TOOLS.map((t) => (
            <Tap key={t.label} style={styles.tool} onPress={() => router.push(t.href(p.id) as never)} scaleTo={0.94}>
              <Icon name={t.icon} size={18} color={colors.champagne} strokeWidth={1.6} />
              <Text style={styles.toolText}>{t.label}</Text>
            </Tap>
          ))}
        </View>

        {frag && frag.accords.length > 0 ? (
          <View style={styles.section}>
            <SectionTitle sub="Par ordre d’importance">Accords principaux</SectionTitle>
            {frag.accords.map((aid, rank) => {
              const a = db.accords[aid];
              const light = lightness(a.color) > 0.62;
              return (
                <View key={aid} style={styles.accordTrack}>
                  <View
                    style={[
                      styles.accordBar,
                      {
                        width: `${ACCORD_WIDTHS[rank] * 100}%`,
                        backgroundColor: a.color,
                      },
                    ]}
                  >
                    <Text style={[styles.accordText, { color: light ? colors.ink : colors.white }]}>{a.name}</Text>
                  </View>
                </View>
              );
            })}
          </View>
        ) : null}

        <View style={styles.section}>
          <SectionTitle>Profil d’odeurs</SectionTitle>
          <Card style={{ alignItems: 'center', paddingVertical: 4 }}>
            <Radar values={vec} size={Math.min(width - gutter * 2 - 10, 340)} variant="light" />
          </Card>
        </View>

        {p.family ? (
          <View style={styles.section}>
            <SectionTitle>Famille olfactive</SectionTitle>
            <Card style={styles.familyCard}>
              <View style={[styles.familyDot, { backgroundColor: p.color }]} />
              <View style={{ flex: 1 }}>
                <Text style={styles.family}>{p.family}</Text>
                {p.subfamily ? <Text style={styles.subfamily}>{p.subfamily}</Text> : null}
              </View>
            </Card>
          </View>
        ) : null}

        <View style={styles.section}>
          <SectionTitle sub={traits.pyramidReal ? 'Pyramide Fragrantica' : 'Répartition estimée'}>Notes</SectionTitle>
          {layers.length === 0 ? (
            <Text style={styles.muted}>Notes non renseignées pour ce parfum.</Text>
          ) : (
            layers.map((l) => (
              <View key={l.title} style={{ marginBottom: 18 }}>
                <Text style={styles.layerTitle}>{l.title}</Text>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={{ paddingRight: 8 }}
                  style={{ marginHorizontal: -10 }}
                >
                  {l.ids.map((nid) => (
                    <NoteBubble key={nid} note={db.notes[nid]} size={66} />
                  ))}
                </ScrollView>
              </View>
            ))
          )}
        </View>

        <View style={styles.section}>
          <SectionTitle sub="Estimation">Utilisation</SectionTitle>
          <Card style={{ paddingVertical: 22, paddingHorizontal: 10 }}>
            <View style={styles.usageRow}>
              <UsageItem icon={SEASON[traits.season].icon} label={SEASON[traits.season].label} />
              <UsageItem icon={USAGE[traits.usage].icon} label={USAGE[traits.usage].label} />
              <UsageItem icon={GENDER_ICON[p.gender]} label={GENDER_LABEL[p.gender]} />
            </View>
            <View style={styles.gauges}>
              <Gauge label="Sillage" value={traits.sillage} left="Discret" right="Puissant" />
              <Gauge label="Tenue" value={traits.longevity} left="Courte" right="Longue" />
            </View>
          </Card>
        </View>

        <View style={styles.section}>
          <SectionTitle>Histoire</SectionTitle>
          <View style={[styles.facts, styles.factsCard]}>
            <Fact label="Maison" value={p.brand} onPress={() => router.push(`/marque/${p.brandId}`)} />
            {p.year ? <Fact label="Année" value={String(p.year)} /> : null}
            {p.origin ? <Fact label="Origine" value={p.origin} /> : null}
            {p.conc ? <Fact label="Concentration" value={p.conc.charAt(0) + p.conc.slice(1).toLowerCase()} /> : null}
            {tier ? <Fact label="Prix estimé (100 ml)" value={TIER_RANGE[tier]} /> : null}
          </View>
          {frag && frag.perfumers.length > 0 ? (
            <View style={styles.nez}>
              <Text style={styles.factLabel}>{frag.perfumers.length > 1 ? 'Les nez' : 'Le nez'}</Text>
              <Text style={styles.nezValue}>{frag.perfumers.join(' et ')}</Text>
            </View>
          ) : null}
          {desc ? (
            <Pressable onPress={() => setShowFull((v) => !v)}>
              <Text style={styles.desc} numberOfLines={showFull ? undefined : 6}>
                {desc}
              </Text>
              <Text style={styles.descHint}>{showFull ? 'Réduire' : 'Lire la suite'} · texte d’origine en anglais</Text>
            </Pressable>
          ) : null}
        </View>

        {sims.length > 0 && (
          <View style={[styles.section, { paddingHorizontal: 0 }]}>
            <SectionTitle
              style={{ paddingHorizontal: gutter }}
              sub="Dans le même esprit"
              action={{
                label: 'Dupes',
                onPress: () => router.push(`/dupes?id=${p.id}` as never),
              }}
            >
              Parfums similaires
            </SectionTitle>
            <FlatList
              horizontal
              data={sims}
              keyExtractor={(i) => String(i.id)}
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ paddingHorizontal: gutter, gap: 12 }}
              renderItem={({ item }) => <SimilarCard p={db.perfumes[item.id]} sim={simPct(item.sim)} />}
            />
          </View>
        )}

        {frag ? (
          <View style={styles.source}>
            {fragUrl ? (
              <Tap style={styles.fragBtn} onPress={() => Linking.openURL(fragUrl)} scaleTo={0.96}>
                <Text style={styles.fragBtnText}>Voir sur Fragrantica</Text>
                <Icon name="external" size={15} strokeWidth={1.6} />
              </Tap>
            ) : null}
            <Text style={styles.sourceText}>
              Notes, accords, nez et avis : Fragrantica.com Fragrance Dataset (licence CC BY-NC-SA 4.0). Sillage, tenue
              et prix sont des estimations.
            </Text>
          </View>
        ) : null}
      </ScrollView>

      <RoundIcon
        icon="back"
        onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
        label="Retour"
        style={[styles.back, { top: insets.top + 10 }]}
      />
    </View>
  );
}

function UsageItem({ icon, label }: { icon: IconName; label: string }) {
  return (
    <View style={{ alignItems: 'center', flex: 1 }}>
      <View style={styles.usageCircle}>
        <Icon name={icon} size={24} color={colors.champagne} strokeWidth={1.4} />
      </View>
      <Text style={styles.usageLabel}>{label}</Text>
    </View>
  );
}

function Fact({ label, value, onPress }: { label: string; value: string; onPress?: () => void }) {
  return (
    <Pressable style={styles.fact} onPress={onPress} disabled={!onPress}>
      <Text style={styles.factLabel}>{label}</Text>
      <Text style={[styles.factValue, onPress && { color: '#8A6A3F' }]} numberOfLines={1}>
        {value}
      </Text>
    </Pressable>
  );
}

function SimilarCard({ p, sim }: { p: Perfume; sim: number }) {
  return (
    <Tap style={styles.sim} onPress={() => router.push(`/parfum/${p.id}`)} scaleTo={0.96}>
      <View style={[styles.simArt, { backgroundColor: artBg(p, 0.86) }]}>
        <PerfumeArt perfume={p} size={110} photoSize={140} />
      </View>
      <View style={styles.simPct}>
        <Text style={styles.simPctValue}>{sim}&#8239;%</Text>
        <Text style={styles.simPctLabel}>Ressemblance</Text>
      </View>
      <Text style={styles.simName} numberOfLines={2}>
        {p.name}
      </Text>
      <Text style={styles.simBrand} numberOfLines={1}>
        {p.brand}
      </Text>
    </Tap>
  );
}

const styles = StyleSheet.create({
  art: {
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingBottom: 18,
    overflow: 'hidden',
  },
  affinity: {
    position: 'absolute',
    right: 16,
    backgroundColor: 'rgba(255,255,255,0.92)',
  },
  back: { position: 'absolute', left: 16 },
  head: { alignItems: 'center', paddingHorizontal: 24, paddingTop: 22 },
  brand: {
    fontFamily: fonts.sansMedium,
    fontSize: 12,
    letterSpacing: 1.6,
    color: colors.champagne,
    textTransform: 'uppercase',
  },
  name: {
    fontFamily: fonts.displayLight,
    fontSize: 32,
    lineHeight: 38,
    color: colors.ink,
    textAlign: 'center',
    marginTop: 6,
  },
  badges: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    marginTop: 8,
  },
  rating: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 12 },
  ratingValue: {
    fontFamily: fonts.sansMedium,
    fontSize: 15,
    color: colors.ink,
  },
  ratingVotes: { fontFamily: fonts.sans, fontSize: 13, color: colors.muted },
  tools: {
    flexDirection: 'row',
    gap: 8,
    marginHorizontal: gutter,
    marginTop: 12,
  },
  tool: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    backgroundColor: colors.card,
    borderRadius: radius.pill,
    paddingVertical: 12,
    ...softShadow,
  },
  toolText: { fontFamily: fonts.sansMedium, fontSize: 13.5, color: colors.ink },
  accordTrack: {
    backgroundColor: colors.surface,
    marginBottom: 7,
    borderRadius: 0,
    overflow: 'hidden',
  },
  accordBar: {
    height: 34,
    justifyContent: 'center',
    paddingHorizontal: 14,
  },
  accordText: { fontFamily: fonts.sansMedium, fontSize: 13.5 },
  nez: { marginBottom: 16, paddingHorizontal: 4 },
  nezValue: {
    fontFamily: fonts.display,
    fontSize: 18,
    color: colors.ink,
    marginTop: 2,
  },
  source: { paddingHorizontal: 24, paddingTop: 34, alignItems: 'center' },
  fragBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.card,
    borderRadius: radius.pill,
    paddingVertical: 13,
    paddingHorizontal: 22,
    marginBottom: 14,
  },
  fragBtnText: {
    fontFamily: fonts.sansMedium,
    fontSize: 14,
    color: colors.ink,
  },
  sourceText: {
    fontFamily: fonts.sans,
    fontSize: 11.5,
    lineHeight: 17,
    color: colors.muted,
    textAlign: 'center',
  },
  actions: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: 22,
    paddingHorizontal: 12,
  },
  action: { alignItems: 'center', flex: 1 },
  actionCircle: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: 'center',
    justifyContent: 'center',
    ...softShadow,
  },
  actionLabel: {
    fontFamily: fonts.sans,
    fontSize: 12.5,
    color: colors.muted,
    marginTop: 7,
  },
  ownBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    backgroundColor: colors.ink,
    borderRadius: radius.button,
    marginHorizontal: gutter,
    marginTop: 22,
    paddingVertical: 16,
    ...shadow,
  },
  ownBtnOn: {
    backgroundColor: colors.accentSoft,
    shadowOpacity: 0,
    elevation: 0,
    boxShadow: 'none',
  } as object,
  ownText: {
    fontFamily: fonts.sansMedium,
    fontSize: 15.5,
    color: colors.white,
  },
  section: { paddingHorizontal: gutter, paddingTop: 34 },
  familyCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 18,
  },
  familyDot: { width: 34, height: 34, borderRadius: 17 },
  family: { fontFamily: fonts.display, fontSize: 21, color: colors.ink },
  subfamily: {
    fontFamily: fonts.sans,
    fontSize: 14,
    color: colors.muted,
    marginTop: 2,
  },
  layerTitle: {
    fontFamily: fonts.sansMedium,
    fontSize: 14,
    color: colors.inkSoft,
    marginBottom: 6,
  },
  muted: { fontFamily: fonts.sans, color: colors.muted },
  usageRow: { flexDirection: 'row', marginBottom: 22 },
  usageCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  usageLabel: {
    fontFamily: fonts.sans,
    fontSize: 13,
    color: colors.ink,
    marginTop: 8,
    textAlign: 'center',
  },
  gauges: {
    flexDirection: 'row',
    justifyContent: 'space-evenly',
    flexWrap: 'wrap',
    rowGap: 18,
  },
  facts: { flexDirection: 'row', flexWrap: 'wrap', marginBottom: 18 },
  factsCard: {
    backgroundColor: colors.card,
    borderRadius: radius.card,
    paddingHorizontal: 18,
    paddingVertical: 10,
    ...softShadow,
  },
  fact: { width: '50%', paddingVertical: 8, paddingRight: 8 },
  factLabel: { fontFamily: fonts.sans, fontSize: 12, color: colors.muted },
  factValue: {
    fontFamily: fonts.display,
    fontSize: 17,
    color: colors.ink,
    marginTop: 2,
  },
  desc: {
    fontFamily: fonts.sans,
    fontSize: 15,
    lineHeight: 23,
    color: colors.inkSoft,
  },
  descHint: {
    fontFamily: fonts.sansMedium,
    fontSize: 12.5,
    color: colors.champagne,
    marginTop: 8,
  },
  sim: { width: 150 },
  simArt: {
    height: 170,
    borderRadius: radius.tile,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  simPct: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 6,
    marginTop: 10,
    paddingBottom: 6,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.line,
  },
  simPctValue: { fontFamily: fonts.displayLight, fontSize: 19, color: colors.ink },
  simPctLabel: {
    fontFamily: fonts.sansMedium,
    fontSize: 8.5,
    letterSpacing: 1.4,
    textTransform: 'uppercase',
    color: colors.muted,
  },
  simName: {
    fontFamily: fonts.display,
    fontSize: 16,
    lineHeight: 20,
    color: colors.ink,
    marginTop: 8,
  },
  simBrand: {
    fontFamily: fonts.sans,
    fontSize: 12,
    color: colors.muted,
    marginTop: 2,
  },
});
