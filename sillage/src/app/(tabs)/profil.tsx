import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AXIS_ICONS, Icon, type IconName } from '../../components/Icon';
import { Monogram } from '../../components/Monogram';
import { FadeIn, Tap } from '../../components/motion';
import { PerfumeArt } from '../../components/PerfumeArt';
import { AXIS_COLORS, Radar } from '../../components/Radar';
import { Shelf } from '../../components/Shelf';
import { Card, NoteBubble, PerfumeRow, RoundIcon, SectionTitle } from '../../components/ui';
import { getDb } from '../../lib/db';
import { useReco } from '../../lib/hooks';
import { photosAreCut } from '../../lib/photos';
import { favoriteHouses, levelOf, personaOf, rhythmOf, signatureNotes, signatureOf } from '../../lib/persona';
import { isCurated } from '../../lib/niche';
import { affinityPct, ranked, suggestedNotes } from '../../lib/reco';
import { useStore } from '../../lib/store';
import { initials } from '../../lib/text';
import { colors, fonts, gutter, radius, softShadow, tint } from '../../lib/theme';
import { confirmAction } from '../../lib/util';

const SEASONS: Record<string, { icon: IconName; label: string }> = {
  chaudes: { icon: 'sun', label: 'Beaux jours' },
  froides: { icon: 'snow', label: 'Saison froide' },
  toutes: { icon: 'seasons', label: "Toute l'année" },
};
const USAGES: Record<string, { icon: IconName; label: string }> = {
  bureau: { icon: 'briefcase', label: 'Journée' },
  sortir: { icon: 'glass', label: 'Soirée' },
  tous: { icon: 'allUsage', label: 'Partout' },
};

function intensityWord(v: number, words: [string, string, string]): string {
  return v < 0.42 ? words[0] : v < 0.58 ? words[1] : words[2];
}

export default function Profil() {
  const db = getDb();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { profile, scores } = useReco();
  const statuses = useStore((s) => s.statuses);
  const owned = useStore((s) => s.owned);
  const swipes = useStore((s) => s.swipes);
  const favNotes = useStore((s) => s.favNotes);
  const avoidNotes = useStore((s) => s.avoidNotes);
  const firstName = useStore((s) => s.firstName);
  const radar = useStore((s) => s.radar);
  const chosenSignature = useStore((s) => s.signature);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(firstName);

  const persona = useMemo(() => personaOf(profile), [profile]);
  const rhythm = useMemo(() => rhythmOf(db, profile), [db, profile]);
  const notes = useMemo(() => signatureNotes(db, profile, 6), [db, profile]);
  const suggestions = useMemo(
    () =>
      suggestedNotes(db, profile, 10)
        .filter((n) => !notes.includes(n))
        .slice(0, 4),
    [db, profile, notes],
  );
  const houses = useMemo(() => favoriteHouses(db, profile, 4), [db, profile]);
  const signature = useMemo(
    () => signatureOf(db, chosenSignature, statuses, owned),
    [db, chosenSignature, statuses, owned],
  );
  const next = useMemo(() => ranked(db, scores, profile, 1, isCurated)[0], [db, scores, profile]);
  const counts = useMemo(() => {
    const c = { aime: 0, fetiche: 0, tester: 0, bof: 0 };
    for (const e of Object.values(statuses)) c[e.s]++;
    return c;
  }, [statuses]);
  const shelf = useMemo(
    () =>
      Object.entries(owned)
        .sort((a, b) => b[1] - a[1])
        .map(([k]) => db.byKey.get(k))
        .filter((x): x is number => x !== undefined)
        .map((id) => db.perfumes[id]),
    [db, owned],
  );
  const fetiches = useMemo(
    () =>
      new Set(
        Object.entries(statuses)
          .filter(([, e]) => e.s === 'fetiche')
          .map(([k]) => k),
      ),
    [statuses],
  );

  const ownedCount = shelf.length;
  const rated = counts.aime + counts.fetiche + counts.tester + counts.bof;
  const points = swipes + rated + ownedCount * 3;
  const level = levelOf(points);

  // Reponses declarees, normalisees comme le profil appris, pour les comparer sur le radar
  const declared = useMemo(() => {
    const m = Math.max(...radar, 0.0001);
    return radar.map((x) => Math.max(0.04, x / m));
  }, [radar]);

  const c1 = AXIS_COLORS[persona.primary];
  const c2 = AXIS_COLORS[persona.secondary];
  const radarSize = Math.min(width - gutter * 2 - 20, 340);

  const portrait = useMemo(() => {
    const parts = [persona.portrait];
    if (rhythm) {
      const season = [...rhythm.seasons].sort((a, b) => b.share - a.share)[0];
      const usage = [...rhythm.usages].sort((a, b) => b.share - a.share)[0];
      parts.push(
        `Vous préférez les sillages ${intensityWord(rhythm.sillage, ['discrets', 'modérés', 'affirmés'])}, avec une tenue ${intensityWord(rhythm.longevity, ['légère', 'honnête', 'longue'])}.`,
      );
      const seasonText = {
        chaudes: 'pour les beaux jours',
        froides: 'pour la saison froide',
        toutes: "pour toute l'année",
      }[season.key];
      const usageText = {
        bureau: 'plutôt de journée',
        sortir: 'plutôt de soirée',
        tous: 'pour toutes les occasions',
      }[usage.key];
      parts.push(`Vos coups de cœur sont surtout des parfums ${seasonText}, ${usageText}.`);
    }
    if (avoidNotes.length) parts.push(`Vous fuyez : ${avoidNotes.slice(0, 3).join(', ').toLowerCase()}.`);
    return parts.join(' ');
  }, [persona, rhythm, avoidNotes]);

  const saveName = () => {
    useStore.getState().setPrefs({ firstName: draft.trim().slice(0, 24) });
    setEditing(false);
  };

  return (
    <ScrollView style={styles.screen} contentContainerStyle={{ paddingBottom: 40 }}>
      <LinearGradient
        colors={[colors.bg, colors.bg]}
        style={[styles.hero, { paddingTop: insets.top + 14 }]}
      >
        <View style={styles.heroTop}>
          <LinearGradient colors={[colors.ink, colors.ink]} style={styles.avatar}>
            {firstName ? (
              <Text style={styles.avatarText}>{initials(firstName)}</Text>
            ) : (
              <Icon name="userFill" size={28} color={colors.white} />
            )}
          </LinearGradient>
          <View style={{ flex: 1, marginLeft: 14 }}>
            {editing ? (
              <View style={styles.nameEdit}>
                <TextInput
                  value={draft}
                  onChangeText={setDraft}
                  autoFocus
                  placeholder="Votre prénom"
                  placeholderTextColor={colors.muted}
                  onSubmitEditing={saveName}
                  onBlur={saveName}
                  returnKeyType="done"
                  maxLength={24}
                  style={styles.nameInput}
                />
              </View>
            ) : (
              <Tap
                onPress={() => {
                  setDraft(firstName);
                  setEditing(true);
                }}
                scaleTo={0.97}
                style={styles.nameRow}
                accessibilityLabel="Modifier mon prénom"
              >
                <Text style={styles.hello} numberOfLines={1}>
                  {firstName ? `Bonjour ${firstName}` : 'Ajouter mon prénom'}
                </Text>
                <Icon name="pencil" size={14} color={colors.inkSoft} strokeWidth={1.6} />
              </Tap>
            )}
            <View style={styles.levelChip}>
              <Text style={styles.levelText}>Niveau {level.name}</Text>
            </View>
          </View>
          <RoundIcon icon="gear" onPress={() => router.push('/preferences')} label="Préférences" />
        </View>

        <View style={styles.kickerRow}>
          <View style={[styles.kickerDot, { backgroundColor: c1 }]} />
          <View style={[styles.kickerDot, { backgroundColor: c2, marginLeft: -3 }]} />
          <Text style={[styles.kicker, { marginTop: 0, marginLeft: 8 }]}>Mon portrait olfactif</Text>
        </View>
        <Text style={styles.persona}>{persona.title}</Text>
        <Text style={styles.tagline}>{persona.tagline}</Text>

        <View style={styles.progressWrap}>
          <View style={styles.progressTrack}>
            <View style={[styles.progressFill, { width: `${Math.round(level.progress * 100)}%` }]} />
          </View>
          <Text style={styles.progressText}>
            {level.next ? `Prochain niveau : ${level.next}` : 'Niveau maximal atteint'}
          </Text>
        </View>
      </LinearGradient>

      <View style={styles.stats}>
        <Stat n={swipes} label="Avis donnés" />
        <Stat n={ownedCount} label="Flacons" />
        <Stat n={counts.aime + counts.fetiche} label="Coups de cœur" />
        <Stat n={counts.tester} label="À tester" />
      </View>

      <FadeIn delay={60} style={styles.block}>
        <SectionTitle sub="La part de chaque famille dans vos goûts">Mon ADN olfactif</SectionTitle>
        <Card style={styles.cardPad}>
          <View style={styles.dnaBar}>
            {persona.dna.map((d) => (
              <View key={d.axis} style={{ flex: d.share, backgroundColor: AXIS_COLORS[d.axis] }} />
            ))}
          </View>
          <View style={styles.dnaLegend}>
            {persona.dna.slice(0, 4).map((d) => (
              <View key={d.axis} style={styles.dnaItem}>
                <View style={[styles.dnaIcon, { backgroundColor: tint(AXIS_COLORS[d.axis], 0.8) }]}>
                  <Icon name={AXIS_ICONS[d.axis]} size={18} color={AXIS_COLORS[d.axis]} strokeWidth={1.5} />
                </View>
                <Text style={styles.dnaPct}>{Math.round(d.share * 100)} %</Text>
                <Text style={styles.dnaName}>{d.name}</Text>
              </View>
            ))}
          </View>
        </Card>
      </FadeIn>

      <FadeIn delay={120} style={styles.block}>
        <SectionTitle
          action={{
            label: 'Ajuster',
            onPress: () => router.push('/preferences'),
          }}
        >
          Ma carte des envies
        </SectionTitle>
        <Card style={[styles.cardPad, { alignItems: 'center' }]}>
          <Radar values={profile.vec} compare={declared} size={radarSize} variant="light" />
          <View style={styles.legend}>
            <View style={styles.legendItem}>
              <View style={[styles.legendLine, { backgroundColor: colors.champagne }]} />
              <Text style={styles.legendText}>Ce que vos avis révèlent</Text>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.legendLine, styles.legendDashed]} />
              <Text style={styles.legendText}>Vos réponses</Text>
            </View>
          </View>
        </Card>
      </FadeIn>

      <FadeIn delay={180} style={styles.block}>
        <Card style={[styles.cardPad, styles.portrait]}>
          <Text style={styles.quote}>“</Text>
          <Text style={styles.portraitText}>{portrait}</Text>
        </Card>
      </FadeIn>

      <View style={styles.block}>
        <SectionTitle
          action={{
            label: shelf.length ? 'Changer' : 'Choisir',
            onPress: () => router.navigate('/bibliotheque'),
          }}
        >
          Mon parfum signature
        </SectionTitle>
        {signature ? (
          <Tap onPress={() => router.push(`/parfum/${signature.id}`)} scaleTo={0.98}>
            <LinearGradient colors={[colors.dark, colors.dark]} style={styles.signature}>
              <View style={[styles.signatureArt, photosAreCut() && styles.signatureArtBare]}>
                <PerfumeArt perfume={signature} size={120} photoSize={150} />
              </View>
              <View style={{ flex: 1, paddingLeft: 16 }}>
                <Text style={styles.signatureKicker}>Celui qui me ressemble</Text>
                <Text style={styles.signatureName} numberOfLines={3}>
                  {signature.name}
                </Text>
                <Text style={styles.signatureBrand}>{signature.brand}</Text>
                <View style={styles.signatureTag}>
                  <Text style={styles.signatureTagText}>{`${affinityPct(scores[signature.id])} % d'affinité`}</Text>
                </View>
              </View>
            </LinearGradient>
          </Tap>
        ) : (
          <Card style={[styles.cardPad, { alignItems: 'center' }]}>
            <Text style={styles.emptyText}>
              Marquez un parfum comme fétiche, ou faites un appui long sur un flacon de votre étagère pour en faire
              votre signature.
            </Text>
          </Card>
        )}
      </View>

      {notes.length > 0 ? (
        <View style={styles.block}>
          <SectionTitle sub="Celles qui reviennent dans vos coups de cœur">Mes notes signature</SectionTitle>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 2, paddingRight: 8 }}
            style={{ marginHorizontal: -8 }}
          >
            {notes.map((nid) => (
              <NoteBubble key={nid} note={db.notes[nid]} size={60} />
            ))}
          </ScrollView>
        </View>
      ) : null}

      {suggestions.length > 0 ? (
        <View style={styles.block}>
          <SectionTitle sub="Touchez pour les ajouter à vos favorites">Notes à explorer</SectionTitle>
          <View style={styles.explore}>
            {suggestions.map((nid) => {
              const n = db.notes[nid];
              const fav = favNotes.includes(n.name);
              return (
                <Tap
                  key={nid}
                  onPress={() => useStore.getState().toggleNote('favNotes', n.name)}
                  scaleTo={0.94}
                  style={[styles.exploreChip, fav && styles.exploreChipOn]}
                >
                  <View style={[styles.exploreDot, { backgroundColor: n.color }]} />
                  <Text style={[styles.exploreText, fav && { color: colors.white }]}>{n.name}</Text>
                  <Icon
                    name={fav ? 'check' : 'plus'}
                    size={14}
                    color={fav ? colors.white : colors.muted}
                    strokeWidth={1.8}
                  />
                </Tap>
              );
            })}
          </View>
        </View>
      ) : null}

      {rhythm ? (
        <View style={styles.block}>
          <SectionTitle sub="D'après vos coups de cœur et vos flacons">Mon rythme</SectionTitle>
          <View style={styles.tiles}>
            {rhythm.seasons.map((s) => (
              <Tile key={s.key} icon={SEASONS[s.key].icon} label={SEASONS[s.key].label} share={s.share} />
            ))}
          </View>
          <View style={[styles.tiles, { marginTop: 10 }]}>
            {rhythm.usages.map((s) => (
              <Tile key={s.key} icon={USAGES[s.key].icon} label={USAGES[s.key].label} share={s.share} />
            ))}
          </View>
          <Card style={[styles.cardPad, { marginTop: 10, gap: 14 }]}>
            <Meter label="Sillage" value={rhythm.sillage} left="Discret" right="Affirmé" />
            <Meter label="Tenue" value={rhythm.longevity} left="Légère" right="Longue" />
          </Card>
        </View>
      ) : null}

      {houses.length > 0 ? (
        <View style={styles.block}>
          <SectionTitle>Mes maisons</SectionTitle>
          <View style={styles.houses}>
            {houses.map((h) => (
              <Tap
                key={h.brandId}
                onPress={() => router.push(`/marque/${h.brandId}`)}
                style={styles.house}
                scaleTo={0.94}
              >
                <Monogram name={db.brands[h.brandId].name} size={58} />
                <Text style={styles.houseName} numberOfLines={2}>
                  {db.brands[h.brandId].name}
                </Text>
              </Tap>
            ))}
          </View>
        </View>
      ) : null}

      <View style={styles.block}>
        <SectionTitle
          action={{
            label: shelf.length ? 'Tout voir' : 'Ajouter',
            onPress: () => router.navigate('/bibliotheque'),
          }}
        >
          Mon étagère
        </SectionTitle>
        <Shelf
          groups={[{ key: 'apercu', items: shelf }]}
          compact
          maxItems={4}
          width={width - gutter * 2}
          fetiches={fetiches}
          signatureKey={signature?.key}
          onOpen={(p) => router.push(`/parfum/${p.id}`)}
          onAdd={shelf.length < 4 ? () => router.push('/ajouter?mode=owned') : undefined}
        />
      </View>

      {next !== undefined ? (
        <View style={styles.block}>
          <SectionTitle sub="Le parfum que vous n'avez pas encore croisé et qui vous ressemble le plus">
            Mon prochain coup de cœur
          </SectionTitle>
          <PerfumeRow p={db.perfumes[next]} affinity={affinityPct(scores[next])} />
        </View>
      ) : null}

      <View style={styles.block}>
        <SectionTitle>Réglages</SectionTitle>
        <Card style={{ overflow: 'hidden' }}>
          <MenuRow icon="gear" label="Mes préférences" onPress={() => router.push('/preferences')} />
          <MenuRow icon="wardrobe" label="Analyse de mon dressing" onPress={() => router.push('/dressing')} />
          <MenuRow icon="chat" label="Demander au sommelier" onPress={() => router.push('/sommelier')} />
          <MenuRow
            icon="refresh"
            label="Refaire le questionnaire"
            onPress={() =>
              confirmAction(
                'Refaire le questionnaire ?',
                'Vos réponses seront remises à zéro. Votre étagère et vos avis sont conservés.',
                'Recommencer',
                () => {
                  useStore.getState().resetProfile();
                  router.replace('/onboarding');
                },
              )
            }
          />
          <MenuRow
            icon="warning"
            label="Effacer toutes mes données"
            danger
            last
            onPress={() =>
              confirmAction(
                'Tout effacer ?',
                'Profil, étagère et avis seront définitivement supprimés de cet appareil.',
                'Tout effacer',
                () => {
                  useStore.getState().resetAll();
                  router.replace('/onboarding');
                },
              )
            }
          />
        </Card>
      </View>

      <Text style={styles.credits}>
        Base : {db.stats.perfumes.toLocaleString('fr-FR')} parfums. Sources : jeux de données ouverts « doevent/perfume »
        (Hugging Face, licence MIT), « Fragrantica.com Fragrance Dataset » (Kaggle, licence CC BY-NC-SA 4.0) et «
        dataset_Fragrantica_perfumes » (GitHub aStyxxx, sorties jusqu’en 2026) pour les pyramides, accords, nez, avis,
        sillage et tenue votés par les membres. Prix estimés. Photos de flacons issues de « doevent/perfume » ; les marques
        en restent propriétaires. Sans photo, le flacon est illustré.
      </Text>
    </ScrollView>
  );
}

function Stat({ n, label }: { n: number; label: string }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statN}>{n}</Text>
      <Text style={styles.statLabel} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

function Tile({ icon, label, share }: { icon: IconName; label: string; share: number }) {
  const pctValue = Math.round(share * 100);
  return (
    <View style={[styles.tile, pctValue === 0 && { opacity: 0.5 }]}>
      <Icon name={icon} size={20} color={colors.champagne} strokeWidth={1.4} />
      <Text style={styles.tileN}>{pctValue} %</Text>
      <Text style={styles.tileLabel}>{label}</Text>
    </View>
  );
}

function Meter({ label, value, left, right }: { label: string; value: number; left: string; right: string }) {
  return (
    <View>
      <View style={styles.meterHead}>
        <Text style={styles.meterLabel}>{label}</Text>
        <Text style={styles.meterHint}>
          {left} · {right}
        </Text>
      </View>
      <View style={styles.meterTrack}>
        <View style={[styles.meterFill, { width: `${Math.round(value * 100)}%` }]} />
        <View style={[styles.meterKnob, { left: `${Math.round(value * 100)}%` }]} />
      </View>
    </View>
  );
}

function MenuRow({
  icon,
  label,
  onPress,
  danger,
  last,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
  danger?: boolean;
  last?: boolean;
}) {
  return (
    <Tap onPress={onPress} scaleTo={0.99} style={[styles.menu, !last && styles.menuBorder]}>
      <View style={[styles.menuIcon, danger && { backgroundColor: colors.nope }]}>
        <Icon name={icon} size={18} color={danger ? colors.nopeStrong : colors.ink} strokeWidth={1.5} />
      </View>
      <Text style={[styles.menuText, danger && { color: colors.nopeStrong }]}>{label}</Text>
      <Icon name="chevron" size={15} color={colors.faint} strokeWidth={1.8} />
    </Tap>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  hero: { paddingHorizontal: gutter, paddingBottom: 26 },
  heroTop: { flexDirection: 'row', alignItems: 'center' },
  avatar: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontFamily: fonts.sansMedium,
    fontSize: 22,
    color: colors.white,
    letterSpacing: 1,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    alignSelf: 'flex-start',
  },
  hello: {
    fontFamily: fonts.display,
    fontSize: 20,
    color: colors.ink,
    flexShrink: 1,
  },
  nameEdit: {
    backgroundColor: 'rgba(255,255,255,0.75)',
    borderRadius: 12,
    paddingHorizontal: 10,
  },
  nameInput: {
    fontFamily: fonts.display,
    fontSize: 19,
    color: colors.ink,
    height: 38,
    outlineStyle: 'none',
  } as object,
  levelChip: {
    alignSelf: 'flex-start',
    marginTop: 6,
  },
  levelText: {
    fontFamily: fonts.sansMedium,
    fontSize: 10.5,
    letterSpacing: 1.8,
    textTransform: 'uppercase',
    color: colors.muted,
  },
  kicker: {
    fontFamily: fonts.sansMedium,
    fontSize: 11,
    letterSpacing: 2.4,
    color: colors.muted,
    textTransform: 'uppercase',
    marginTop: 34,
  },
  kickerRow: { flexDirection: 'row', alignItems: 'center', marginTop: 34 },
  kickerDot: { width: 9, height: 9, borderRadius: 5, borderWidth: 1.5, borderColor: colors.bg },
  persona: {
    fontFamily: fonts.displayLight,
    fontSize: 38,
    lineHeight: 44,
    color: colors.ink,
    marginTop: 4,
    letterSpacing: -0.4,
  },
  tagline: {
    fontFamily: fonts.sans,
    fontSize: 16,
    color: colors.inkSoft,
    marginTop: 4,
  },
  progressWrap: { marginTop: 18 },
  progressTrack: {
    height: 1.5,
    backgroundColor: colors.line,
    overflow: 'hidden',
  },
  progressFill: { height: 1.5, backgroundColor: colors.ink },
  progressText: {
    fontFamily: fonts.sans,
    fontSize: 12.5,
    color: colors.inkSoft,
    marginTop: 6,
  },
  stats: {
    flexDirection: 'row',
    marginHorizontal: gutter,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: colors.line,
  },
  stat: {
    flex: 1,
    paddingVertical: 16,
    alignItems: 'center',
  },
  statN: { fontFamily: fonts.displayLight, fontSize: 24, color: colors.ink },
  statLabel: {
    fontFamily: fonts.sansMedium,
    fontSize: 9,
    letterSpacing: 1.3,
    textTransform: 'uppercase',
    color: colors.muted,
    marginTop: 4,
  },
  block: { paddingHorizontal: gutter, marginTop: 30 },
  cardPad: { padding: 18 },
  dnaBar: {
    flexDirection: 'row',
    height: 14,
    borderRadius: 7,
    overflow: 'hidden',
    gap: 2,
  },
  dnaLegend: { flexDirection: 'row', marginTop: 18 },
  dnaItem: { flex: 1, alignItems: 'center' },
  dnaIcon: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dnaPct: {
    fontFamily: fonts.display,
    fontSize: 18,
    color: colors.ink,
    marginTop: 6,
  },
  dnaName: { fontFamily: fonts.sans, fontSize: 12, color: colors.muted },
  legend: { flexDirection: 'row', gap: 18, marginTop: 4 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  legendLine: { width: 18, height: 2, borderRadius: 1 },
  legendDashed: {
    backgroundColor: 'transparent',
    borderTopWidth: 2,
    borderStyle: 'dashed',
    borderColor: colors.faint,
    height: 0,
  },
  legendText: { fontFamily: fonts.sans, fontSize: 12.5, color: colors.muted },
  portrait: { backgroundColor: colors.accentSoft, shadowOpacity: 0 } as object,
  quote: {
    fontFamily: fonts.displayLight,
    fontSize: 54,
    lineHeight: 54,
    color: colors.champagne,
    height: 34,
    marginTop: -6,
  },
  portraitText: {
    fontFamily: fonts.sans,
    fontSize: 16.5,
    lineHeight: 25,
    color: colors.ink,
  },
  signature: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: radius.card,
    padding: 14,
  },
  signatureArt: {
    width: 116,
    height: 150,
    borderRadius: radius.tile,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  // Flacon detoure : il se pose directement sur la carte sombre.
  signatureArtBare: { backgroundColor: 'transparent', overflow: 'visible' },
  signatureKicker: {
    fontFamily: fonts.sansMedium,
    fontSize: 11,
    letterSpacing: 1.8,
    color: colors.onDarkMuted,
    textTransform: 'uppercase',
  },
  signatureName: {
    fontFamily: fonts.display,
    fontSize: 23,
    lineHeight: 28,
    color: colors.onDark,
    marginTop: 6,
  },
  signatureBrand: {
    fontFamily: fonts.sans,
    fontSize: 14,
    color: colors.onDarkMuted,
    marginTop: 4,
  },
  signatureTag: {
    alignSelf: 'flex-start',
    marginTop: 12,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(255,255,255,0.12)',
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  signatureTagText: {
    fontFamily: fonts.sansMedium,
    fontSize: 12,
    color: colors.onDark,
  },
  emptyText: {
    fontFamily: fonts.sans,
    fontSize: 14.5,
    lineHeight: 21,
    color: colors.muted,
    textAlign: 'center',
  },
  explore: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  exploreChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.card,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.line,
    paddingLeft: 12,
    paddingRight: 10,
    paddingVertical: 9,
  },
  exploreChipOn: { backgroundColor: colors.ink, borderColor: colors.ink },
  exploreDot: { width: 10, height: 10, borderRadius: 5 },
  exploreText: { fontFamily: fonts.sans, fontSize: 14, color: colors.ink },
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
    fontSize: 20,
    color: colors.ink,
    marginTop: 6,
  },
  tileLabel: {
    fontFamily: fonts.sans,
    fontSize: 12,
    color: colors.muted,
    marginTop: 1,
  },
  meterHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    marginBottom: 8,
  },
  meterLabel: { fontFamily: fonts.sansMedium, fontSize: 14, color: colors.ink },
  meterHint: { fontFamily: fonts.sans, fontSize: 12, color: colors.muted },
  meterTrack: { height: 6, borderRadius: 3, backgroundColor: colors.surface },
  meterFill: { height: 6, borderRadius: 3, backgroundColor: colors.champagne },
  meterKnob: {
    position: 'absolute',
    top: -5,
    width: 16,
    height: 16,
    marginLeft: -8,
    borderRadius: 8,
    backgroundColor: colors.white,
    borderWidth: 2,
    borderColor: colors.champagne,
  },
  houses: { flexDirection: 'row', gap: 8 },
  house: { flex: 1, alignItems: 'center' },
  houseName: {
    fontFamily: fonts.sans,
    fontSize: 12.5,
    color: colors.inkSoft,
    textAlign: 'center',
    marginTop: 8,
  },
  menu: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  menuBorder: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.line,
  },
  menuIcon: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuText: {
    flex: 1,
    fontFamily: fonts.sans,
    fontSize: 15.5,
    color: colors.ink,
  },
  credits: {
    fontFamily: fonts.sans,
    fontSize: 11.5,
    lineHeight: 17,
    color: colors.muted,
    paddingHorizontal: 28,
    marginTop: 28,
    textAlign: 'center',
  },
});
