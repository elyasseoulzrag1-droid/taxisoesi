import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { FlatList, Linking, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { artBg, artGradient, PerfumeArt } from '../../components/PerfumeArt';
import { Icon, type IconName } from '../../components/Icon';
import { Radar } from '../../components/Radar';
import { Badge, EmptyState, GENDER_ICON, GENDER_LABEL, Gauge, Header, NoteBubble, SectionTitle } from '../../components/ui';
import { descriptionOf, fragranticaUrl, getDb, type Perfume, traitsOf, vecOf } from '../../lib/db';
import { TIER_LABEL, TIER_RANGE, tierOf } from '../../lib/prices';
import { useReco } from '../../lib/hooks';
import { affinityPct, similar } from '../../lib/reco';
import { type Status, useStore } from '../../lib/store';
import { colors, fonts, lightness, tint } from '../../lib/theme';
import { haptic, pct } from '../../lib/util';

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
const ACTIONS: { s: Status; icon: IconName; iconOn: IconName; label: string; color: string }[] = [
  { s: 'aime', icon: 'heart', iconOn: 'heartFill', label: "J'aime", color: colors.likeStrong },
  { s: 'tester', icon: 'bookmark', iconOn: 'bookmarkFill', label: 'À tester', color: '#9B7B36' },
  { s: 'fetiche', icon: 'star', iconOn: 'starFill', label: 'Fétiche', color: colors.champagne },
  { s: 'bof', icon: 'frown', iconOn: 'frown', label: 'Bof', color: colors.nopeStrong },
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
        <LinearGradient colors={artGradient(p, 0.92, 0.62)} style={[styles.art, { height: artH, paddingTop: insets.top }]}>
          <PerfumeArt perfume={p} size={artH * 0.64} photoSize={artH - insets.top - 30} />
          <View style={[styles.affinity, { top: insets.top + 14 }]}>
            <Text style={styles.affinityText}>AFFINITÉ {pct(affinityPct(scores[p.id]))}</Text>
          </View>
        </LinearGradient>

        <View style={styles.head}>
          <Text style={styles.name}>{p.name}</Text>
          <Pressable onPress={() => router.push(`/marque/${p.brandId}`)} hitSlop={8}>
            <Text style={styles.brand}>{p.brand.toUpperCase()}</Text>
          </Pressable>
          <View style={styles.badges}>
            {p.conc ? <Badge label={p.conc} /> : null}
            <Badge icon={GENDER_ICON[p.gender]} />
            {p.year ? <Badge label={String(p.year)} /> : null}
            {tier ? <Badge label={TIER_LABEL[tier]} /> : null}
          </View>
          {frag && frag.votes > 0 ? (
            <View style={styles.rating}>
              <Icon name="starFill" size={15} color={colors.champagne} />
              <Text style={styles.ratingValue}>{frag.rating.toFixed(2).replace('.', ',')}</Text>
              <Text style={styles.ratingVotes}>
                · {frag.votes.toLocaleString('fr-FR')} avis Fragrantica
              </Text>
            </View>
          ) : null}
        </View>

        <View style={styles.actions}>
          {ACTIONS.map((a) => {
            const on = status === a.s;
            return (
              <Pressable
                key={a.s}
                style={styles.action}
                onPress={() => {
                  haptic();
                  setStatus(p.key, a.s);
                }}
                accessibilityLabel={a.label}
              >
                <View style={[styles.actionCircle, on && { backgroundColor: tint(a.color, 0.78), borderColor: a.color }]}>
                  <Icon name={on ? a.iconOn : a.icon} size={24} color={on ? a.color : colors.ink} />
                </View>
                <Text style={[styles.actionLabel, on && { color: colors.ink }]}>{a.label}</Text>
              </Pressable>
            );
          })}
        </View>
        <Pressable
          onPress={() => {
            haptic('success');
            toggleOwned(p.key);
          }}
          style={[styles.ownBtn, isOwned && styles.ownBtnOn]}
        >
          <Icon name={isOwned ? 'check' : 'plus'} size={18} color={isOwned ? colors.ink : colors.white} strokeWidth={1.8} />
          <Text style={[styles.ownText, isOwned && { color: colors.ink }]}>{isOwned ? 'DANS MA COLLECTION' : 'AJOUTER À MA COLLECTION'}</Text>
        </Pressable>

        <View style={styles.tools}>
          {TOOLS.map((t) => (
            <Pressable key={t.label} style={({ pressed }) => [styles.tool, pressed && { opacity: 0.7 }]} onPress={() => router.push(t.href(p.id) as never)}>
              <Icon name={t.icon} size={20} />
              <Text style={styles.toolText}>{t.label.toUpperCase()}</Text>
            </Pressable>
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
                  <View style={[styles.accordBar, { width: `${ACCORD_WIDTHS[rank] * 100}%`, backgroundColor: a.color }]}>
                    <Text style={[styles.accordText, { color: light ? colors.ink : colors.white }]}>{a.name}</Text>
                  </View>
                </View>
              );
            })}
          </View>
        ) : null}

        <View style={styles.section}>
          <SectionTitle>Profil d’odeurs</SectionTitle>
          <View style={{ alignItems: 'center' }}>
            <Radar values={vec} size={Math.min(width - 20, 360)} variant="light" />
          </View>
        </View>

        {p.family ? (
          <View style={styles.section}>
            <SectionTitle>Famille olfactive</SectionTitle>
            <Text style={styles.family}>{p.family}</Text>
            {p.subfamily ? <Text style={styles.subfamily}>{p.subfamily}</Text> : null}
          </View>
        ) : null}

        <View style={styles.section}>
          <SectionTitle sub={traits.pyramidReal ? 'Pyramide Fragrantica' : 'Répartition estimée'}>Notes</SectionTitle>
          {layers.length === 0 ? (
            <Text style={styles.muted}>Notes non renseignées pour ce parfum.</Text>
          ) : (
            layers.map((l) => (
              <View key={l.title} style={{ marginBottom: 18 }}>
                <Text style={styles.layerTitle}>{l.title.toUpperCase()}</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 14 }}>
                  {l.ids.map((nid) => (
                    <NoteBubble key={nid} note={db.notes[nid]} size={66} />
                  ))}
                </ScrollView>
              </View>
            ))
          )}
        </View>

        <View style={[styles.section, { backgroundColor: colors.surface, paddingVertical: 28, marginTop: 20 }]}>
          <SectionTitle sub="Estimation">Utilisation</SectionTitle>
          <View style={styles.usageRow}>
            <UsageItem icon={SEASON[traits.season].icon} label={SEASON[traits.season].label} />
            <UsageItem icon={USAGE[traits.usage].icon} label={USAGE[traits.usage].label} />
            <UsageItem icon={GENDER_ICON[p.gender]} label={GENDER_LABEL[p.gender]} />
          </View>
          <View style={styles.gauges}>
            <Gauge label="Sillage" value={traits.sillage} left="Discret" right="Puissant" />
            <Gauge label="Tenue" value={traits.longevity} left="Courte" right="Longue" />
          </View>
        </View>

        <View style={styles.section}>
          <SectionTitle>Histoire</SectionTitle>
          <View style={styles.facts}>
            <Fact label="Maison" value={p.brand} onPress={() => router.push(`/marque/${p.brandId}`)} />
            {p.year ? <Fact label="Année" value={String(p.year)} /> : null}
            {p.origin ? <Fact label="Origine" value={p.origin} /> : null}
            {p.conc ? <Fact label="Concentration" value={p.conc.charAt(0) + p.conc.slice(1).toLowerCase()} /> : null}
            {tier ? <Fact label="Prix estimé (100 ml)" value={TIER_RANGE[tier]} /> : null}
          </View>
          {frag && frag.perfumers.length > 0 ? (
            <View style={styles.nez}>
              <Text style={styles.factLabel}>{frag.perfumers.length > 1 ? 'LES NEZ' : 'LE NEZ'}</Text>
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
            <SectionTitle>Parfums similaires</SectionTitle>
            <Pressable onPress={() => router.push(`/dupes?id=${p.id}` as never)} style={styles.moreLink} hitSlop={8}>
              <Text style={styles.moreText}>Alternatives moins chères et dupes</Text>
              <Icon name="chevron" size={16} color={colors.muted} />
            </Pressable>
            <FlatList
              horizontal
              data={sims}
              keyExtractor={(i) => String(i)}
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ paddingHorizontal: 16, gap: 12 }}
              renderItem={({ item }) => <SimilarCard p={db.perfumes[item]} affinity={affinityPct(scores[item])} />}
            />
          </View>
        )}

        {frag ? (
          <View style={styles.source}>
            {fragUrl ? (
              <Pressable style={({ pressed }) => [styles.fragBtn, pressed && { opacity: 0.7 }]} onPress={() => Linking.openURL(fragUrl)}>
                <Text style={styles.fragBtnText}>VOIR SUR FRAGRANTICA</Text>
                <Icon name="external" size={16} />
              </Pressable>
            ) : null}
            <Text style={styles.sourceText}>
              Notes, accords, nez et avis : Fragrantica.com Fragrance Dataset (licence CC BY-NC-SA 4.0). Sillage, tenue et prix sont des estimations.
            </Text>
          </View>
        ) : null}
      </ScrollView>

      <Pressable
        onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
        style={[styles.back, { top: insets.top + 8 }]}
        hitSlop={10}
        accessibilityLabel="Retour"
      >
        <Icon name="back" size={22} />
      </Pressable>
    </View>
  );
}

function UsageItem({ icon, label }: { icon: IconName; label: string }) {
  return (
    <View style={{ alignItems: 'center', flex: 1 }}>
      <View style={styles.usageCircle}>
        <Icon name={icon} size={26} strokeWidth={1.2} />
      </View>
      <Text style={styles.usageLabel}>{label}</Text>
    </View>
  );
}

function Fact({ label, value, onPress }: { label: string; value: string; onPress?: () => void }) {
  return (
    <Pressable style={styles.fact} onPress={onPress} disabled={!onPress}>
      <Text style={styles.factLabel}>{label.toUpperCase()}</Text>
      <Text style={[styles.factValue, onPress && { textDecorationLine: 'underline' }]} numberOfLines={1}>
        {value}
      </Text>
    </Pressable>
  );
}

function SimilarCard({ p, affinity }: { p: Perfume; affinity: number }) {
  return (
    <Pressable style={styles.sim} onPress={() => router.push(`/parfum/${p.id}`)}>
      <View style={[styles.simArt, { backgroundColor: artBg(p, 0.86) }]}>
        <PerfumeArt perfume={p} size={110} photoSize={140} />
      </View>
      <Text style={styles.simPct}>{pct(affinity)}</Text>
      <Text style={styles.simName} numberOfLines={2}>
        {p.name}
      </Text>
      <Text style={styles.simBrand} numberOfLines={1}>
        {p.brand.toUpperCase()}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  art: { alignItems: 'center', justifyContent: 'flex-end', paddingBottom: 18 },
  affinity: { position: 'absolute', right: 16, backgroundColor: colors.ink, paddingHorizontal: 10, paddingVertical: 6 },
  affinityText: { color: colors.white, fontFamily: fonts.sansMedium, fontSize: 11.5, letterSpacing: 1.6 },
  back: { position: 'absolute', left: 14, width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.92)', borderWidth: StyleSheet.hairlineWidth, borderColor: colors.line, alignItems: 'center', justifyContent: 'center' },
  head: { alignItems: 'center', paddingHorizontal: 24, paddingTop: 20 },
  name: { fontFamily: fonts.displayLight, fontSize: 31, lineHeight: 37, color: colors.ink, textAlign: 'center' },
  brand: { fontFamily: fonts.sans, fontSize: 13, letterSpacing: 2, color: '#6A6A6A', marginTop: 6 },
  badges: { flexDirection: 'row', marginTop: 8 },
  rating: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 12 },
  ratingValue: { fontFamily: fonts.sansMedium, fontSize: 15, color: colors.ink },
  ratingVotes: { fontFamily: fonts.sans, fontSize: 13, color: colors.muted },
  tools: { flexDirection: 'row', gap: 10, marginHorizontal: 24, marginTop: 12 },
  tool: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, borderWidth: 1, borderColor: colors.line, paddingVertical: 12 },
  toolText: { fontFamily: fonts.sansMedium, fontSize: 11.5, letterSpacing: 1.4, color: colors.ink },
  accordTrack: { backgroundColor: colors.surface, marginBottom: 6 },
  accordBar: { height: 32, justifyContent: 'center', paddingHorizontal: 12 },
  accordText: { fontFamily: fonts.sansMedium, fontSize: 13, letterSpacing: 0.6 },
  nez: { marginBottom: 16 },
  nezValue: { fontFamily: fonts.display, fontSize: 18, color: colors.ink, marginTop: 2 },
  moreLink: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, marginTop: -8, marginBottom: 16 },
  moreText: { fontFamily: fonts.sans, fontSize: 13, color: colors.muted, textDecorationLine: 'underline' },
  source: { paddingHorizontal: 24, paddingTop: 34, alignItems: 'center' },
  fragBtn: { flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderColor: colors.ink, paddingVertical: 14, paddingHorizontal: 22, marginBottom: 14 },
  fragBtnText: { fontFamily: fonts.sansMedium, fontSize: 12.5, letterSpacing: 1.8, color: colors.ink },
  sourceText: { fontFamily: fonts.sans, fontSize: 11.5, lineHeight: 17, color: colors.muted, textAlign: 'center' },
  actions: { flexDirection: 'row', justifyContent: 'center', marginTop: 22, paddingHorizontal: 12 },
  action: { alignItems: 'center', flex: 1 },
  actionCircle: { width: 56, height: 56, borderRadius: 28, borderWidth: 1, borderColor: colors.line, alignItems: 'center', justifyContent: 'center' },
  actionLabel: { fontFamily: fonts.sans, fontSize: 12, color: colors.muted, marginTop: 6, letterSpacing: 0.4 },
  ownBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, backgroundColor: colors.ink, marginHorizontal: 24, marginTop: 20, paddingVertical: 16 },
  ownBtnOn: { backgroundColor: colors.white, borderWidth: 1, borderColor: colors.ink },
  ownText: { fontFamily: fonts.sansMedium, fontSize: 13, letterSpacing: 2, color: colors.white },
  section: { paddingHorizontal: 20, paddingTop: 34 },
  family: { fontFamily: fonts.displayLight, fontSize: 28, color: colors.ink, textAlign: 'center' },
  subfamily: { fontFamily: fonts.sans, fontSize: 14, letterSpacing: 1.2, color: colors.muted, textAlign: 'center', marginTop: 4 },
  layerTitle: { fontFamily: fonts.sansMedium, fontSize: 12, letterSpacing: 2, color: colors.muted, marginBottom: 6, marginLeft: 4 },
  muted: { fontFamily: fonts.sans, color: colors.muted, textAlign: 'center' },
  usageRow: { flexDirection: 'row', marginBottom: 22 },
  usageCircle: { width: 62, height: 62, borderRadius: 31, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center' },
  usageLabel: { fontFamily: fonts.sans, fontSize: 13, color: colors.ink, marginTop: 8, textAlign: 'center' },
  gauges: { flexDirection: 'row', justifyContent: 'space-evenly', flexWrap: 'wrap', rowGap: 18 },
  facts: { flexDirection: 'row', flexWrap: 'wrap', marginBottom: 16 },
  fact: { width: '50%', paddingVertical: 8, paddingRight: 8 },
  factLabel: { fontFamily: fonts.sans, fontSize: 11, letterSpacing: 1.6, color: colors.muted },
  factValue: { fontFamily: fonts.display, fontSize: 18, color: colors.ink, marginTop: 2 },
  desc: { fontFamily: fonts.sans, fontSize: 15, lineHeight: 23, color: colors.inkSoft },
  descHint: { fontFamily: fonts.sans, fontSize: 12, color: colors.muted, marginTop: 8 },
  sim: { width: 150 },
  simArt: { height: 160, alignItems: 'center', justifyContent: 'center' },
  simPct: { fontFamily: fonts.sansMedium, fontSize: 11, letterSpacing: 1.4, color: colors.muted, marginTop: 8 },
  simName: { fontFamily: fonts.display, fontSize: 17, lineHeight: 20, color: colors.ink, marginTop: 2 },
  simBrand: { fontFamily: fonts.sans, fontSize: 11, letterSpacing: 1, color: '#7A7A7A', marginTop: 3 },
});
