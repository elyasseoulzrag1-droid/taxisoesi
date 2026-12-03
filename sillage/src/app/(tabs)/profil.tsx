import { router } from 'expo-router';
import React, { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon, type IconName } from '../../components/Icon';
import { Radar } from '../../components/Radar';
import { Curve, NoteBubble, SectionTitle } from '../../components/ui';
import { getDb } from '../../lib/db';
import { useReco } from '../../lib/hooks';
import { facetsOf, suggestedNotes, topAxisName } from '../../lib/reco';
import { useStore } from '../../lib/store';
import { colors, fonts } from '../../lib/theme';
import { confirmAction } from '../../lib/util';

function joinFr(items: string[]): string {
  if (items.length <= 1) return items.join('');
  return `${items.slice(0, -1).join(', ')} et ${items[items.length - 1]}`;
}

export default function Profil() {
  const db = getDb();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { profile } = useReco();
  const statuses = useStore((s) => s.statuses);
  const owned = useStore((s) => s.owned);
  const swipes = useStore((s) => s.swipes);
  const favNotes = useStore((s) => s.favNotes);
  const explore = useStore((s) => s.explore);

  const facets = useMemo(() => facetsOf(db, profile), [db, profile]);
  const suggestions = useMemo(() => suggestedNotes(db, profile, 3), [db, profile]);
  const counts = useMemo(() => {
    const c = { aime: 0, fetiche: 0, tester: 0, bof: 0 };
    for (const e of Object.values(statuses)) c[e.s]++;
    return c;
  }, [statuses]);
  const refs = profile.refs.slice(0, 3).map((r) => db.perfumes[r.id]);

  const analysis = [
    `Votre signature olfactive est ${joinFr(facets.map((f) => f.label))}.`,
    `Vos préférences penchent nettement vers les notes ${topAxisName(profile.vec).toLowerCase()}.`,
    refs.length ? `Vos repères : ${joinFr(refs.map((p) => p.name))}.` : 'Ajoutez vos parfums fétiches pour affiner ces résultats.',
    explore ? 'Le mode « Sortir de ma zone » est actif : Découvrir vous propose volontairement des pistes différentes.' : '',
  ]
    .filter(Boolean)
    .join(' ');

  const radarSize = Math.min(width - 24, 380);

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.bg }} contentContainerStyle={{ paddingBottom: 40 }}>
      <View style={[styles.dark, { paddingTop: insets.top + 10 }]}>
        <Text style={styles.title}>Mon profil</Text>
        <Text style={styles.subtitle}>DOMINANTE {topAxisName(profile.vec).toUpperCase()}</Text>
        <View style={{ alignItems: 'center', marginTop: 6 }}>
          <Radar values={profile.vec} size={radarSize} variant="dark" />
        </View>
        <View style={styles.stats}>
          <Stat n={swipes} label="Swipes" />
          <Stat n={Object.keys(owned).length} label="Collection" />
          <Stat n={counts.aime} label="J'aime" />
          <Stat n={counts.fetiche} label="Fétiches" />
        </View>
      </View>
      <Curve color={colors.dark} bg={colors.bg} height={30} />

      <View style={styles.section}>
        <SectionTitle>Analyse de mon profil</SectionTitle>
        <View style={styles.facets}>
          {facets.map((f) => (
            <View key={f.label} style={styles.facet}>
              <View style={[styles.facetDot, { backgroundColor: f.color }]} />
              <Text style={styles.facetText}>{f.label}</Text>
            </View>
          ))}
        </View>
        <Text style={styles.analysis}>{analysis}</Text>
      </View>

      {suggestions.length > 0 && (
        <View style={styles.section}>
          <SectionTitle sub="Touchez pour l'ajouter à vos favorites">Notes à explorer</SectionTitle>
          <View style={styles.bubbles}>
            {suggestions.map((nid) => {
              const n = db.notes[nid];
              const fav = favNotes.includes(n.name);
              return (
                <Pressable key={nid} onPress={() => useStore.getState().toggleNote('favNotes', n.name)}>
                  <NoteBubble note={n} size={74} ring={fav ? 1 : undefined} />
                  {fav && (
                    <View style={styles.check}>
                      <Icon name="check" size={14} color={colors.white} strokeWidth={2} />
                    </View>
                  )}
                </Pressable>
              );
            })}
          </View>
        </View>
      )}

      <View style={[styles.section, { paddingHorizontal: 0 }]}>
        <MenuRow icon="gear" label="Mes préférences" onPress={() => router.push('/preferences')} />
        <MenuRow icon="library" label="Ma bibliothèque" onPress={() => router.navigate('/bibliotheque')} />
        <MenuRow icon="wardrobe" label="Mon dressing olfactif" onPress={() => router.push('/dressing')} />
        <MenuRow icon="chat" label="Demander au sommelier" onPress={() => router.push('/sommelier')} />
        <MenuRow
          icon="refresh"
          label="Refaire le questionnaire"
          onPress={() =>
            confirmAction('Refaire le questionnaire ?', 'Vos réponses seront remises à zéro. Votre bibliothèque et vos avis sont conservés.', 'Recommencer', () => {
              useStore.getState().resetProfile();
              router.replace('/onboarding');
            })
          }
        />
        <MenuRow
          icon="warning"
          label="Effacer toutes mes données"
          danger
          onPress={() =>
            confirmAction('Tout effacer ?', 'Profil, bibliothèque et avis seront définitivement supprimés de cet appareil.', 'Tout effacer', () => {
              useStore.getState().resetAll();
              router.replace('/onboarding');
            })
          }
        />
      </View>

      <Text style={styles.credits}>
        Base : {db.perfumes.length.toLocaleString('fr-FR')} parfums. Sources : jeu de données ouvert « doevent/perfume » (Hugging Face, licence
        MIT) et « Fragrantica.com Fragrance Dataset » (Kaggle, licence CC BY-NC-SA 4.0) pour les pyramides, accords, nez et avis. Sillage, tenue,
        saisons et prix sont estimés. Photos de flacons issues de « doevent/perfume » ; les marques en restent propriétaires. Sans photo, le flacon est illustré.
      </Text>
    </ScrollView>
  );
}

function Stat({ n, label }: { n: number; label: string }) {
  return (
    <View style={{ alignItems: 'center', flex: 1 }}>
      <Text style={styles.statN}>{n}</Text>
      <Text style={styles.statLabel}>{label.toUpperCase()}</Text>
    </View>
  );
}

function MenuRow({ icon, label, onPress, danger }: { icon: IconName; label: string; onPress: () => void; danger?: boolean }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.menu, pressed && { backgroundColor: colors.surface }]}>
      <Icon name={icon} size={22} color={danger ? colors.nopeStrong : colors.ink} />
      <Text style={[styles.menuText, danger && { color: colors.nopeStrong }]}>{label}</Text>
      <Icon name="chevron" size={18} color={colors.faint} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  dark: { backgroundColor: colors.dark, paddingBottom: 10 },
  title: { fontFamily: fonts.displayLight, fontSize: 28, color: colors.white, textAlign: 'center' },
  subtitle: { fontFamily: fonts.sansLight, fontSize: 12, letterSpacing: 2.6, color: '#A9A9A9', textAlign: 'center', marginTop: 4 },
  stats: { flexDirection: 'row', paddingHorizontal: 16, marginTop: 4 },
  statN: { fontFamily: fonts.displayLight, fontSize: 25, color: colors.white },
  statLabel: { fontFamily: fonts.sans, fontSize: 10.5, letterSpacing: 1.6, color: '#A9A9A9', marginTop: 2 },
  section: { paddingHorizontal: 24, paddingTop: 24 },
  facets: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 10 },
  facet: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.surface, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8 },
  facetDot: { width: 12, height: 12, borderRadius: 6, marginRight: 8 },
  facetText: { fontFamily: fonts.sans, fontSize: 14, color: colors.ink },
  analysis: { fontFamily: fonts.display, fontSize: 17, lineHeight: 23, color: colors.inkSoft, textAlign: 'center', marginTop: 18 },
  bubbles: { flexDirection: 'row', justifyContent: 'center', gap: 6 },
  check: { position: 'absolute', top: 2, right: 14, width: 22, height: 22, borderRadius: 11, backgroundColor: colors.ink, alignItems: 'center', justifyContent: 'center' },
  menu: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 24, paddingVertical: 17, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line, gap: 16 },
  menuText: { flex: 1, fontFamily: fonts.sans, fontSize: 16, color: colors.ink },
  credits: { fontFamily: fonts.sans, fontSize: 12, lineHeight: 18, color: colors.muted, paddingHorizontal: 24, marginTop: 24, textAlign: 'center' },
});
