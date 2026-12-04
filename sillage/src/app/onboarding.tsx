import { router } from 'expo-router';
import React, { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Bottle } from '../components/Bottle';
import { Icon } from '../components/Icon';
import { FadeIn, Tap } from '../components/motion';
import { NoteChip } from '../components/NoteChip';
import { OptionRow, OptionTiles, ToggleRow } from '../components/Option';
import { Radar } from '../components/Radar';
import { SceneArt } from '../components/SceneArt';
import { SearchField } from '../components/SearchField';
import { SwipeDeck, type SwipeDeckHandle, type SwipeDir } from '../components/SwipeDeck';
import { PerfumeRow, PrimaryButton, RoundIcon } from '../components/ui';
import { findNote, getDb, type Season, search, type Usage } from '../lib/db';
import { radarFromAnswers } from '../lib/reco';
import { type Scent, SCENTS } from '../lib/scents';
import { type Prefs, useStore } from '../lib/store';
import { colors, fonts, radius, shadow, softShadow } from '../lib/theme';
import { haptic } from '../lib/util';

type Step = 'intro' | 'about' | 'fetiches' | 'pourquoi' | 'odeurs' | 'profil' | 'criteres';

const AGES = [
  { v: 20, label: 'Moins de 25 ans' },
  { v: 30, label: '25 à 34 ans' },
  { v: 40, label: '35 à 44 ans' },
  { v: 50, label: '45 à 54 ans' },
  { v: 60, label: '55 ans et plus' },
];

const POPULAR_NOTES = [
  'Vanille',
  'Rose',
  'Jasmin',
  'Bergamote',
  'Patchouli',
  'Musc',
  'Oud',
  'Ambre',
  'Iris',
  'Fève tonka',
  'Cuir',
  'Vétiver',
  'Santal',
  'Encens',
  'Tubéreuse',
  'Lavande',
  'Poivre rose',
  'Café',
];

export default function Onboarding() {
  const db = getDb();
  const insets = useSafeAreaInsets();
  const initial = useStore.getState();

  const [stepIdx, setStepIdx] = useState(0);
  const [firstName, setFirstName] = useState(initial.firstName);
  const [sex, setSex] = useState<Prefs['sex']>(initial.sex);
  const [age, setAge] = useState<number | null>(initial.age);
  const [fetiches, setFetiches] = useState<number[]>(() =>
    Object.entries(initial.statuses)
      .filter(([, e]) => e.s === 'fetiche')
      .map(([k]) => db.byKey.get(k))
      .filter((x): x is number => x !== undefined),
  );
  const [reason, setReason] = useState<Prefs['changeReason'] | 'elargir'>(initial.changeReason ?? 'elargir');
  const [likes, setLikes] = useState<string[]>([]);
  const [dislikes, setDislikes] = useState<string[]>([]);
  const [radar, setRadar] = useState<number[]>(initial.radar);
  const radarTouched = useRef(false);
  const [season, setSeason] = useState<Prefs['season']>(initial.season);
  const [usage, setUsage] = useState<Prefs['usage']>(initial.usage);
  const [unique, setUnique] = useState(initial.unique);
  const [allDay, setAllDay] = useState(initial.allDay);

  const steps: Step[] = useMemo(
    () => [
      'intro',
      'about',
      'fetiches',
      ...(fetiches.length ? (['pourquoi'] as Step[]) : []),
      'odeurs',
      'profil',
      'criteres',
    ],
    [fetiches.length],
  );
  const step = steps[Math.min(stepIdx, steps.length - 1)];
  const next = () => setStepIdx((i) => Math.min(i + 1, steps.length - 1));
  const prev = () => setStepIdx((i) => Math.max(i - 1, 0));

  // Profil propose a partir des reponses, tant qu'il n'a pas ete retouche
  useEffect(() => {
    if (step === 'profil' && !radarTouched.current) setRadar(radarFromAnswers(db, likes, dislikes, fetiches));
  }, [step, db, likes, dislikes, fetiches]);

  const finish = () => {
    const st = useStore.getState();
    const keep = new Set(fetiches.map((id) => db.perfumes[id].key));
    for (const [key, e] of Object.entries(st.statuses))
      if (e.s === 'fetiche' && !keep.has(key)) st.setStatus(key, null);
    for (const key of keep) if (useStore.getState().statuses[key]?.s !== 'fetiche') st.setStatus(key, 'fetiche');
    st.setPrefs({
      onboarded: true,
      firstName: firstName.trim().slice(0, 24),
      sex,
      age,
      radar,
      scentLikes: likes,
      scentDislikes: dislikes,
      changeReason: reason === 'elargir' ? null : reason,
      explore: reason === 'esprit',
      season,
      usage,
      unique,
      allDay,
    });
    useStore.setState({ lastAction: null });
    haptic('success');
    router.replace('/');
  };

  if (step === 'intro') return <Intro onStart={next} />;

  const isLast = stepIdx === steps.length - 1;
  const progress = stepIdx / (steps.length - 1);

  return (
    <View style={[styles.screen, { paddingTop: insets.top + 8 }]}>
      <View style={styles.topBar}>
        <RoundIcon icon="back" onPress={prev} label="Retour" size={38} />
        <View style={styles.progress}>
          <View style={[styles.progressFill, { width: `${progress * 100}%` }]} />
        </View>
        <Text style={styles.counter}>
          {stepIdx}/{steps.length - 1}
        </Text>
      </View>

      {step === 'odeurs' ? (
        <ScentStep likes={likes} dislikes={dislikes} setLikes={setLikes} setDislikes={setDislikes} onDone={next} />
      ) : (
        <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
          <FadeIn key={step} distance={18} duration={360}>
            {step === 'about' && (
              <>
                <Title title="Faisons connaissance" sub="Pour personnaliser votre profil et vos suggestions." />
                <Label>Votre prénom (facultatif)</Label>
                <TextInput
                  value={firstName}
                  onChangeText={setFirstName}
                  placeholder="Comment vous appeler ?"
                  placeholderTextColor={colors.faint}
                  maxLength={24}
                  autoCapitalize="words"
                  autoCorrect={false}
                  returnKeyType="done"
                  style={styles.nameInput}
                />
                <Label style={{ marginTop: 28 }}>Vous portez plutôt des parfums</Label>
                <OptionTiles
                  options={[
                    { key: 'F' as const, icon: 'female', label: 'Féminins' },
                    { key: 'M' as const, icon: 'male', label: 'Masculins' },
                    { key: null, icon: 'unisex', label: 'Peu importe' },
                  ]}
                  value={sex}
                  onChange={setSex}
                />
                <Label style={{ marginTop: 28 }}>Votre âge</Label>
                <View style={styles.wrap}>
                  {AGES.map((a) => (
                    <Tap
                      key={a.v}
                      onPress={() => setAge(a.v)}
                      scaleTo={0.94}
                      style={[styles.ageChip, age === a.v && styles.ageChipOn]}
                    >
                      <Text style={[styles.ageText, age === a.v && { color: colors.white }]}>{a.label}</Text>
                    </Tap>
                  ))}
                </View>
              </>
            )}

            {step === 'fetiches' && <FetichesStep fetiches={fetiches} setFetiches={setFetiches} />}

            {step === 'pourquoi' && (
              <>
                <Title
                  title="Pourquoi en changer ?"
                  sub="Vos fétiches guident nos suggestions. Dites-nous ce que vous cherchez."
                />
                <OptionRow
                  icon="refresh"
                  label="Retrouver quelque chose de proche"
                  sub="Il n'est plus fabriqué, ou je cherche une alternative."
                  active={reason === 'arrete'}
                  onPress={() => setReason('arrete')}
                />
                <OptionRow
                  icon="sparkle"
                  label="Changer d'esprit"
                  sub="J'ai envie de découvrir d'autres univers."
                  active={reason === 'esprit'}
                  onPress={() => setReason('esprit')}
                />
                <OptionRow
                  icon="library"
                  label="Élargir ma collection"
                  sub="Des parfums dans la même veine, et quelques surprises."
                  active={reason === 'elargir'}
                  onPress={() => setReason('elargir')}
                />
              </>
            )}

            {step === 'profil' && (
              <ProfileStep
                radar={radar}
                setRadar={(v) => {
                  radarTouched.current = true;
                  setRadar(v);
                }}
                likes={likes}
              />
            )}

            {step === 'criteres' && (
              <>
                <Title title="D'autres choses importantes ?" sub="Facultatif, vous pourrez tout modifier plus tard." />
                <Label>Saison</Label>
                <OptionTiles<Prefs['season']>
                  options={[
                    { key: 'any', icon: 'none', label: 'Peu importe' },
                    {
                      key: 'froides' as Season,
                      icon: 'snow',
                      label: 'Saisons froides',
                    },
                    {
                      key: 'chaudes' as Season,
                      icon: 'sun',
                      label: 'Saisons chaudes',
                    },
                  ]}
                  value={season}
                  onChange={setSeason}
                />
                <Label style={{ marginTop: 26 }}>Moment</Label>
                <OptionTiles<Prefs['usage']>
                  options={[
                    { key: 'any', icon: 'allUsage', label: 'Peu importe' },
                    {
                      key: 'bureau' as Usage,
                      icon: 'briefcase',
                      label: 'Journée, bureau',
                    },
                    {
                      key: 'sortir' as Usage,
                      icon: 'glass',
                      label: 'Soirées, sorties',
                    },
                  ]}
                  value={usage}
                  onChange={setUsage}
                />
                <Label style={{ marginTop: 26 }}>Critères spéciaux</Label>
                <ToggleRow
                  label="Ne sentir comme personne"
                  sub="Moins de best-sellers, plus de pépites."
                  value={unique}
                  onChange={setUnique}
                />
                <ToggleRow
                  label="Tenir toute la journée"
                  sub="Privilégier les parfums à bonne tenue."
                  value={allDay}
                  onChange={setAllDay}
                />
              </>
            )}
          </FadeIn>
        </ScrollView>
      )}

      {step !== 'odeurs' && (
        <View style={[styles.footer, { paddingBottom: insets.bottom + 14 }]}>
          <PrimaryButton
            label={isLast ? 'Valider' : step === 'fetiches' && fetiches.length === 0 ? "Je n'en ai pas" : 'Continuer'}
            onPress={isLast ? finish : next}
          />
        </View>
      )}
    </View>
  );
}

function Title({ title, sub }: { title: string; sub?: string }) {
  return (
    <View style={{ alignItems: 'center', marginBottom: 26 }}>
      <Text style={styles.title}>{title}</Text>
      {sub ? <Text style={styles.sub}>{sub}</Text> : null}
    </View>
  );
}

function Label({ children, style }: { children: string; style?: object }) {
  return <Text style={[styles.label, style]}>{children}</Text>;
}

function Intro({ onStart }: { onStart: () => void }) {
  const db = getDb();
  const insets = useSafeAreaInsets();
  const samples = [
    { brand: 'Maison Ambre', name: 'Nuit', color: '#C88A3F' },
    { brand: 'Atelier Rose', name: 'Pétale', color: '#E6A3B4' },
    { brand: 'Jardin Vert', name: 'Figuier', color: '#6FA35A' },
  ];
  return (
    <View style={[styles.intro, { paddingTop: insets.top + 40, paddingBottom: insets.bottom + 24 }]}>
      <View style={styles.introBottles}>
        <View style={{ transform: [{ rotate: '-8deg' }, { translateX: 30 }] }}>
          <Bottle perfume={samples[1]} size={120} />
        </View>
        <View style={{ zIndex: 2 }}>
          <Bottle perfume={samples[0]} size={170} />
        </View>
        <View style={{ transform: [{ rotate: '8deg' }, { translateX: -30 }] }}>
          <Bottle perfume={samples[2]} size={120} />
        </View>
      </View>
      <Text style={styles.brandTitle}>Sillage</Text>
      <Text style={styles.tagline}>Votre profil olfactif, parfum après parfum.</Text>
      <Text style={styles.stats}>
        {db.perfumes.length.toLocaleString('fr-FR')} parfums · {db.brands.length.toLocaleString('fr-FR')} maisons
      </Text>
      <View style={{ flex: 1 }} />
      <PrimaryButton label="Commencer" onPress={onStart} style={{ alignSelf: 'stretch', marginHorizontal: 24 }} />
      <Text style={styles.privacy}>Vos données restent sur votre téléphone.</Text>
    </View>
  );
}

function FetichesStep({ fetiches, setFetiches }: { fetiches: number[]; setFetiches: (f: number[]) => void }) {
  const db = getDb();
  const [q, setQ] = useState('');
  const dq = useDeferredValue(q);
  const results = useMemo(() => search(db, dq, 15).perfumes, [db, dq]);
  const toggle = (id: number) =>
    setFetiches(fetiches.includes(id) ? fetiches.filter((x) => x !== id) : [...fetiches, id]);
  return (
    <>
      <Title title="Vos parfums fétiches" sub="Ceux que vous aimez porter, ou que vous avez adorés." />
      {fetiches.length > 0 && (
        <View style={[styles.wrap, { marginBottom: 16 }]}>
          {fetiches.map((id) => (
            <Pressable key={id} onPress={() => toggle(id)} style={styles.fetiche}>
              <Text style={styles.feticheText} numberOfLines={1}>
                {db.perfumes[id].name}
              </Text>
              <Icon name="close" size={13} color={colors.white} />
            </Pressable>
          ))}
        </View>
      )}
      <SearchField
        value={q}
        onChange={setQ}
        placeholder="Rechercher un parfum, une maison…"
        style={{ borderWidth: 1, borderColor: colors.line }}
      />
      <View style={{ marginTop: 10 }}>
        {results.map((p) => {
          const on = fetiches.includes(p.id);
          return (
            <PerfumeRow
              key={p.id}
              p={p}
              compact
              onPress={() => toggle(p.id)}
              right={
                <View style={[styles.addBtn, on && { backgroundColor: colors.ink }]}>
                  <Icon
                    name={on ? 'check' : 'plus'}
                    size={18}
                    color={on ? colors.white : colors.ink}
                    strokeWidth={1.8}
                  />
                </View>
              }
            />
          );
        })}
        {dq.trim().length > 1 && results.length === 0 && <Text style={styles.sub}>Aucun résultat.</Text>}
      </View>
    </>
  );
}

function ScentStep({
  likes,
  dislikes,
  setLikes,
  setDislikes,
  onDone,
}: {
  likes: string[];
  dislikes: string[];
  setLikes: (v: string[]) => void;
  setDislikes: (v: string[]) => void;
  onDone: () => void;
}) {
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [queue, setQueue] = useState<Scent[]>(() => {
    const rest = SCENTS.filter((s) => !likes.includes(s.id) && !dislikes.includes(s.id));
    // Retour sur l'etape apres l'avoir terminee : on rejoue toutes les cartes
    return rest.length ? rest : SCENTS;
  });
  const [deckH, setDeckH] = useState(0);
  const deckRef = useRef<SwipeDeckHandle>(null);
  const done = SCENTS.length - queue.length;
  const cardW = width - 40;

  useEffect(() => {
    if (queue.length === 0) onDone();
  }, [queue.length, onDone]);

  const onSwipe = (s: Scent, dir: SwipeDir) => {
    haptic();
    if (dir === 'right') setLikes([...likes.filter((x) => x !== s.id), s.id]);
    else setDislikes([...dislikes.filter((x) => x !== s.id), s.id]);
    setQueue((q) => q.slice(1));
  };

  return (
    <View style={{ flex: 1 }}>
      <Title
        title="Quelles odeurs vous transportent ?"
        sub={`À droite si vous aimez, à gauche sinon · ${Math.min(done + 1, SCENTS.length)} / ${SCENTS.length}`}
      />
      <View style={{ flex: 1, marginHorizontal: 20 }} onLayout={(e) => setDeckH(e.nativeEvent.layout.height)}>
        {deckH > 0 && queue.length > 0 && (
          <SwipeDeck
            ref={deckRef}
            items={queue}
            keyOf={(s) => s.id}
            height={deckH}
            labels={{ left: 'Bof', right: "J'aime" }}
            onSwipe={onSwipe}
            renderCard={(s) => (
              <View style={styles.scentCard}>
                <View>
                  <SceneArt kind={s.id} width={cardW} height={deckH - 112} />
                  <Text style={styles.scentTitle}>{s.title}</Text>
                </View>
                <View style={styles.scentInfo}>
                  <Text style={styles.label}>Équivalent en parfumerie</Text>
                  <View style={[styles.wrap, { marginTop: 2 }]}>
                    {s.equivalents.map((e) => (
                      <View key={e.label} style={styles.equiv}>
                        <View style={[styles.equivDot, { backgroundColor: e.color }]} />
                        <Text style={styles.equivText}>{e.label}</Text>
                      </View>
                    ))}
                  </View>
                </View>
              </View>
            )}
          />
        )}
      </View>
      <View style={[styles.scentActions, { paddingBottom: insets.bottom + 12 }]}>
        <Tap
          style={styles.roundBtn}
          onPress={() => deckRef.current?.swipe('left')}
          accessibilityLabel="Je n'aime pas"
          scaleTo={0.88}
        >
          <Icon name="frown" size={28} color={colors.nopeStrong} strokeWidth={1.6} />
        </Tap>
        <Tap onPress={onDone} hitSlop={10} style={styles.skipBtn}>
          <Text style={styles.skip}>Passer</Text>
        </Tap>
        <Tap
          style={styles.roundBtn}
          onPress={() => deckRef.current?.swipe('right')}
          accessibilityLabel="J'aime"
          scaleTo={0.88}
        >
          <Icon name="heart" size={28} color={colors.likeStrong} strokeWidth={1.6} />
        </Tap>
      </View>
    </View>
  );
}

function ProfileStep({
  radar,
  setRadar,
  likes,
}: {
  radar: number[];
  setRadar: (v: number[]) => void;
  likes: string[];
}) {
  const db = getDb();
  const { width } = useWindowDimensions();
  const favNotes = useStore((s) => s.favNotes);
  const avoidNotes = useStore((s) => s.avoidNotes);

  const candidates = useMemo(() => {
    const names: string[] = [];
    for (const s of SCENTS) if (likes.includes(s.id)) names.push(...s.notes.slice(0, 2));
    names.push(...POPULAR_NOTES, ...favNotes, ...avoidNotes);
    const ids: number[] = [];
    for (const n of names) {
      const id = findNote(db, n);
      if (id >= 0 && !ids.includes(id)) ids.push(id);
    }
    return ids.slice(0, 26);
    // Liste figee a l'ouverture de l'etape
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [db, likes]);

  return (
    <>
      <Title title="Votre profil olfactif" sub="Déduit de vos réponses. Faites glisser les points pour l'ajuster." />
      <View style={{ alignItems: 'center', marginTop: -10 }}>
        <Radar values={radar} size={Math.min(width - 16, 380)} variant="light" onChange={setRadar} />
      </View>
      <Label style={{ marginTop: 8 }}>Notes favorites et notes à éviter</Label>
      <Text style={[styles.sub, { textAlign: 'left', marginTop: -4, marginBottom: 12 }]}>
        Touchez une fois pour aimer, deux fois pour éviter.
      </Text>
      <View style={styles.wrap}>
        {candidates.map((id) => (
          <NoteChip key={id} note={db.notes[id]} />
        ))}
        <Pressable onPress={() => router.push('/notes?list=favNotes')} style={styles.moreNotes}>
          <Icon name="search" size={14} />
          <Text style={styles.moreNotesText}>Autre note</Text>
        </Pressable>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    marginBottom: 18,
  },
  progress: {
    flex: 1,
    height: 5,
    borderRadius: 3,
    backgroundColor: colors.surfaceAlt,
    marginHorizontal: 14,
    overflow: 'hidden',
  },
  progressFill: {
    height: 5,
    borderRadius: 3,
    backgroundColor: colors.champagne,
  },
  counter: {
    width: 40,
    textAlign: 'right',
    fontFamily: fonts.sans,
    fontSize: 12,
    color: colors.muted,
  },
  body: { paddingHorizontal: 20, paddingBottom: 30 },
  title: {
    fontFamily: fonts.displayLight,
    fontSize: 28,
    lineHeight: 33,
    color: colors.ink,
    textAlign: 'center',
    paddingHorizontal: 10,
  },
  sub: {
    fontFamily: fonts.sans,
    fontSize: 14,
    lineHeight: 20,
    color: colors.muted,
    textAlign: 'center',
    marginTop: 8,
    paddingHorizontal: 12,
  },
  label: {
    fontFamily: fonts.sansMedium,
    fontSize: 14,
    color: colors.inkSoft,
    marginBottom: 12,
  },
  nameInput: {
    fontFamily: fonts.display,
    fontSize: 18,
    color: colors.ink,
    backgroundColor: colors.card,
    borderRadius: radius.tile,
    borderWidth: 1,
    borderColor: colors.line,
    paddingHorizontal: 16,
    height: 54,
    outlineStyle: 'none',
  } as object,
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  ageChip: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.line,
    paddingHorizontal: 16,
    paddingVertical: 11,
    borderRadius: 999,
  },
  ageChipOn: { backgroundColor: colors.ink, borderColor: colors.ink },
  ageText: { fontFamily: fonts.sans, fontSize: 14, color: colors.ink },
  footer: { paddingHorizontal: 20, paddingTop: 12, backgroundColor: colors.bg },
  intro: { flex: 1, backgroundColor: colors.bg, alignItems: 'center' },
  introBottles: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    height: 240,
    marginBottom: 26,
  },
  brandTitle: {
    fontFamily: fonts.displayLight,
    fontSize: 56,
    color: colors.ink,
    letterSpacing: 1,
  },
  tagline: {
    fontFamily: fonts.display,
    fontSize: 18,
    color: colors.inkSoft,
    marginTop: 4,
    textAlign: 'center',
    paddingHorizontal: 30,
  },
  stats: {
    fontFamily: fonts.sans,
    fontSize: 13.5,
    color: colors.champagne,
    marginTop: 18,
  },
  privacy: {
    fontFamily: fonts.sans,
    fontSize: 12,
    color: colors.muted,
    marginTop: 14,
  },
  fetiche: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.ink,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 8,
    maxWidth: '100%',
  },
  feticheText: {
    fontFamily: fonts.sans,
    fontSize: 14,
    color: colors.white,
    flexShrink: 1,
  },
  addBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scentCard: {
    flex: 1,
    backgroundColor: colors.card,
    borderRadius: 28,
    overflow: 'hidden',
    ...softShadow,
  },
  scentTitle: {
    position: 'absolute',
    left: 18,
    bottom: 14,
    right: 18,
    fontFamily: fonts.displayLight,
    fontSize: 30,
    color: colors.white,
    textShadowColor: 'rgba(0,0,0,0.45)',
    textShadowRadius: 10,
    textShadowOffset: { width: 0, height: 1 },
  },
  scentInfo: { padding: 16, height: 112 },
  equiv: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  equivDot: { width: 10, height: 10, borderRadius: 5, marginRight: 7 },
  equivText: { fontFamily: fonts.sans, fontSize: 13.5, color: colors.ink },
  scentActions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingTop: 16,
    paddingHorizontal: 30,
  },
  roundBtn: {
    width: 66,
    height: 66,
    borderRadius: 33,
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadow,
  },
  skipBtn: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
  },
  skip: { fontFamily: fonts.sansMedium, fontSize: 14, color: colors.inkSoft },
  moreNotes: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.faint,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  moreNotesText: { fontFamily: fonts.sans, fontSize: 14, color: colors.ink },
});
