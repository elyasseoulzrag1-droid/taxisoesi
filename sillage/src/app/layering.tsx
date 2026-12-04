import { router, useLocalSearchParams } from 'expo-router';
import React, { useMemo, useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { FadeIn, Tap } from '../components/motion';
import { PerfumeArt } from '../components/PerfumeArt';
import { PerfumePicker } from '../components/PerfumePicker';
import { Curve, Header } from '../components/ui';
import { getDb, type Perfume } from '../lib/db';
import { bestPairs, curatedIds, type LayerPair, layerPair, signatureDuos } from '../lib/layering';
import { useStore } from '../lib/store';
import { fonts, gutter } from '../lib/theme';

/** Le layering garde une charte noir et blanc, a la maniere d'une maison de parfum. */
const bw = {
  bg: '#FFFFFF',
  card: '#FFFFFF',
  surface: '#EFEFEF',
  ink: '#111111',
  inkSoft: '#3D3D3D',
  muted: '#8C8C8C',
  faint: '#C6C6C6',
  line: '#E6E6E6',
  dark: '#0D0D0D',
  darkLine: '#343434',
  onDark: '#FFFFFF',
  onDarkMuted: '#9B9B9B',
};

type Slot = 'a' | 'b';

/**
 * Layering : un compositeur a deux flacons, a la maniere d'une maison de parfum.
 * On choisit deux parfums (ou un duo propose) ; l'ordre de pose est calcule (le plus riche d'abord).
 */
export default function LayeringScreen() {
  const params = useLocalSearchParams<{ id?: string }>();
  const db = getDb();
  const start = params.id !== undefined && db.perfumes[Number(params.id)] ? Number(params.id) : null;
  const [a, setA] = useState<number | null>(start);
  const [b, setB] = useState<number | null>(null);
  const [picking, setPicking] = useState<Slot | null>(null);
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const owned = useStore((s) => s.owned);
  const statuses = useStore((s) => s.statuses);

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

  const pair = useMemo(
    () => (a !== null && b !== null && a !== b ? layerPair(db, db.perfumes[a], db.perfumes[b]) : null),
    [db, a, b],
  );
  const anchor = a ?? b;
  const fromNiche = useMemo(() => {
    if (anchor === null) return [];
    const p = db.perfumes[anchor];
    return bestPairs(
      db,
      curatedIds(db).filter((id) => db.perfumes[id].brandId !== p.brandId),
      anchor,
      10,
    );
  }, [db, anchor]);
  const fromMine = useMemo(() => {
    if (anchor === null) return mine.length >= 2 ? bestPairs(db, mine, null, 10) : [];
    const others = mine.filter((id) => id !== anchor);
    return others.length ? bestPairs(db, others, anchor, 10) : [];
  }, [db, mine, anchor]);
  const signature = useMemo(() => (anchor === null ? signatureDuos(db, 8) : []), [db, anchor]);

  const base = pair ? db.perfumes[pair.base] : a !== null ? db.perfumes[a] : null;
  const top = pair ? db.perfumes[pair.top] : b !== null ? db.perfumes[b] : null;

  const load = (x: LayerPair) => {
    setA(x.base);
    setB(x.top);
    scroll.current?.scrollTo({ y: 0, animated: true });
  };

  return (
    <View style={styles.screen}>
      <Header title="Layering" back />
      <ScrollView ref={scroll} contentContainerStyle={{ paddingBottom: 48 }} showsVerticalScrollIndicator={false}>
        <View style={styles.intro}>
          <Text style={styles.kicker}>L’art de la superposition</Text>
          <Text style={styles.introText}>
            Deux parfums, une signature. Choisissez un fond et un voile, ou laissez-vous guider par nos duos de niche.
          </Text>
        </View>

        {/* Compositeur */}
        <Curve color={bw.dark} bg={bw.card} height={40} flip />
        <View style={styles.composer}>
          <Text style={styles.darkKicker}>Composer un duo</Text>
          <View style={styles.slots}>
            <SlotView n={1} label="Fond" p={base} onPress={() => setPicking('a')} />
            <Text style={styles.plus}>+</Text>
            <SlotView n={2} label="Voile" p={top} onPress={() => setPicking('b')} />
          </View>

          {pair ? (
            <FadeIn key={`${pair.base}-${pair.top}`}>
              <View style={styles.scoreBlock}>
                <Text style={styles.score}>
                  {Math.round(pair.score * 100)}
                  <Text style={styles.scoreUnit}> %</Text>
                </Text>
                <Text style={styles.darkKicker}>Harmonie</Text>
                <View style={styles.hr} />
                <Text style={styles.darkKicker}>Accord résultant</Text>
                <Text style={styles.result}>{cap(pair.result)}</Text>
              </View>
            </FadeIn>
          ) : (
            <Text style={styles.hint}>
              {base || top
                ? 'Choisissez le second parfum, ou piochez dans les accords proposés plus bas.'
                : 'Touchez un flacon pour choisir un parfum.'}
            </Text>
          )}
        </View>
        <Curve color={bw.dark} bg={bw.card} height={28} />

        {pair && base && top ? (
          <FadeIn key={`d-${pair.base}-${pair.top}`}>
            <Section title="La composition" sub="Pourquoi ce duo fonctionne">
              <Bar label="Notes en commun" value={pair.parts.harmony} />
              <Bar label="Contraste" value={pair.parts.contrast} />
              <Bar label="Équilibre fond et voile" value={pair.parts.balance} />
              <Bar label="Accord classique" value={pair.parts.accord} />
              <Text style={styles.why}>{pair.why}</Text>
            </Section>

            <Section title="Le rituel" sub="Dans cet ordre">
              <Step
                n={1}
                title={`Le fond · ${base.name}`}
                text={`${sprays(pair.spray[0])} sur la peau : cou et poignets. Laissez sécher une minute.`}
              />
              <Step
                n={2}
                title={`Le voile · ${top.name}`}
                text={`${sprays(pair.spray[1])} par-dessus, à vingt centimètres, pour l’envelopper sans le couvrir.`}
              />
            </Section>

            {pair.shared.length > 0 || pair.brings.length > 0 ? (
              <Section title="Les notes" sub="Ce qui les relie, ce que le voile apporte">
                {pair.shared.length > 0 ? (
                  <NoteLine label="Le lien" notes={pair.shared.map((n) => db.notes[n].name)} />
                ) : null}
                {pair.brings.length > 0 ? (
                  <NoteLine label="Le voile apporte" notes={pair.brings.map((n) => db.notes[n].name)} />
                ) : null}
              </Section>
            ) : null}

            <View style={styles.links}>
              <Tap onPress={() => router.push(`/parfum/${base.id}`)} style={styles.link} scaleTo={0.97}>
                <Text style={styles.linkText}>Fiche du fond</Text>
              </Tap>
              <Tap onPress={() => router.push(`/parfum/${top.id}`)} style={styles.link} scaleTo={0.97}>
                <Text style={styles.linkText}>Fiche du voile</Text>
              </Tap>
            </View>
          </FadeIn>
        ) : null}

        {anchor !== null && fromNiche.length > 0 ? (
          <DuoRail
            title="Accords de niche"
            sub={`Autour de ${db.perfumes[anchor].name}`}
            pairs={fromNiche}
            onPick={load}
          />
        ) : null}
        {signature.length > 0 ? (
          <DuoRail title="Duos signature" sub="Les grands noms de la niche" pairs={signature} onPick={load} />
        ) : null}
        {fromMine.length > 0 ? (
          <DuoRail
            title="Avec ma collection"
            sub={anchor === null ? 'Mes meilleurs duos' : 'Mes parfums qui s’y marient'}
            pairs={fromMine}
            onPick={load}
          />
        ) : (
          <View style={styles.empty}>
            <Text style={styles.emptyText}>
              Ajoutez vos parfums à votre collection pour découvrir les duos que vous pouvez composer chez vous.
            </Text>
            <Tap onPress={() => router.push('/ajouter?mode=owned')} style={styles.outline} scaleTo={0.97}>
              <Text style={styles.outlineText}>Ajouter à ma collection</Text>
            </Tap>
          </View>
        )}

        <Text style={styles.note}>
          Associations calculées à partir des notes, des accords et de la richesse de chaque parfum. Testez toujours sur
          la peau.
        </Text>
      </ScrollView>
      <PerfumePicker
        visible={picking !== null}
        title={picking === 'b' ? 'Le voile' : 'Le fond'}
        onClose={() => setPicking(null)}
        onPick={(id) => {
          if (picking === 'b') setB(id);
          else {
            // Le fond affiche peut venir de b (ordre calcule) : on remplace le parfum affiche a gauche
            if (pair && pair.base === b) setB(a);
            setA(id);
          }
          setPicking(null);
        }}
      />
    </View>
  );
}

function cap(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function sprays(n: number): string {
  return n === 1 ? 'Une vaporisation' : `${n === 2 ? 'Deux' : n} vaporisations`;
}

function SlotView({ n, label, p, onPress }: { n: number; label: string; p: Perfume | null; onPress: () => void }) {
  return (
    <View style={styles.slotWrap}>
      <Tap onPress={onPress} style={styles.slot} scaleTo={0.96}>
        {p ? (
          <FadeIn key={p.id}>
            <PerfumeArt perfume={p} size={92} photoSize={118} />
          </FadeIn>
        ) : (
          <Text style={styles.slotPlus}>+</Text>
        )}
        <Text style={styles.slotN}>{n}</Text>
      </Tap>
      <Text style={styles.slotLabel}>{label}</Text>
      <Text style={styles.slotName} numberOfLines={2}>
        {p ? p.name : 'Choisir'}
      </Text>
      {p ? (
        <Text style={styles.slotBrand} numberOfLines={1}>
          {p.brand}
        </Text>
      ) : null}
    </View>
  );
}

function Section({ title, sub, children }: { title: string; sub?: string; children: React.ReactNode }) {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {sub ? <Text style={styles.sectionSub}>{sub}</Text> : null}
      <View style={{ marginTop: 18 }}>{children}</View>
    </View>
  );
}

function Bar({ label, value }: { label: string; value: number }) {
  const pct = Math.round(Math.max(0, Math.min(1, value)) * 100);
  return (
    <View style={styles.bar}>
      <View style={styles.barHead}>
        <Text style={styles.barLabel}>{label}</Text>
        <Text style={styles.barValue}>{pct} %</Text>
      </View>
      <View style={styles.track}>
        <View style={[styles.fill, { width: `${pct}%` }]} />
      </View>
    </View>
  );
}

function Step({ n, title, text }: { n: number; title: string; text: string }) {
  return (
    <View style={styles.step}>
      <View style={styles.stepN}>
        <Text style={styles.stepNText}>{n}</Text>
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.stepTitle}>{title}</Text>
        <Text style={styles.stepText}>{text}</Text>
      </View>
    </View>
  );
}

function NoteLine({ label, notes }: { label: string; notes: string[] }) {
  return (
    <View style={{ marginBottom: 14 }}>
      <Text style={styles.noteLabel}>{label}</Text>
      <View style={styles.noteRow}>
        {notes.map((n) => (
          <View key={n} style={styles.noteChip}>
            <Text style={styles.noteChipText}>{n}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

function DuoRail({
  title,
  sub,
  pairs,
  onPick,
}: {
  title: string;
  sub: string;
  pairs: LayerPair[];
  onPick: (x: LayerPair) => void;
}) {
  return (
    <View style={styles.rail}>
      <Text style={[styles.sectionTitle, { paddingHorizontal: gutter }]}>{title}</Text>
      <Text style={[styles.sectionSub, { paddingHorizontal: gutter }]}>{sub}</Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: gutter, gap: 12, paddingTop: 16 }}
      >
        {pairs.map((x, i) => (
          <FadeIn key={`${x.base}-${x.top}`} delay={Math.min(i, 5) * 40}>
            <DuoCard pair={x} onPress={() => onPick(x)} />
          </FadeIn>
        ))}
      </ScrollView>
    </View>
  );
}

function DuoCard({ pair, onPress }: { pair: LayerPair; onPress: () => void }) {
  const db = getDb();
  const base = db.perfumes[pair.base];
  const top = db.perfumes[pair.top];
  return (
    <Tap onPress={onPress} style={styles.duo} scaleTo={0.97}>
      <View style={styles.duoArt}>
        <PerfumeArt perfume={base} size={62} photoSize={80} />
        <Text style={styles.duoPlus}>+</Text>
        <PerfumeArt perfume={top} size={62} photoSize={80} />
      </View>
      <Text style={styles.duoScore}>{Math.round(pair.score * 100)} %</Text>
      <Text style={styles.duoKicker}>Harmonie</Text>
      <Text style={styles.duoName} numberOfLines={1}>
        {base.name}
      </Text>
      <Text style={styles.duoBrand} numberOfLines={1}>
        {base.brand}
      </Text>
      <Text style={[styles.duoName, { marginTop: 8 }]} numberOfLines={1}>
        {top.name}
      </Text>
      <Text style={styles.duoBrand} numberOfLines={1}>
        {top.brand}
      </Text>
    </Tap>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: bw.card },
  intro: { paddingHorizontal: 34, paddingTop: 6, paddingBottom: 18, alignItems: 'center' },
  kicker: {
    fontFamily: fonts.sansMedium,
    fontSize: 11.5,
    letterSpacing: 2.6,
    textTransform: 'uppercase',
    color: bw.ink,
  },
  introText: {
    fontFamily: fonts.sansLight,
    fontSize: 15,
    lineHeight: 23,
    color: bw.inkSoft,
    textAlign: 'center',
    marginTop: 10,
  },
  composer: { backgroundColor: bw.dark, paddingHorizontal: gutter, paddingBottom: 10, alignItems: 'center' },
  darkKicker: {
    fontFamily: fonts.sansMedium,
    fontSize: 11,
    letterSpacing: 2.6,
    textTransform: 'uppercase',
    color: bw.onDark,
    textAlign: 'center',
  },
  slots: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'center', marginTop: 22 },
  slotWrap: { width: 140, alignItems: 'center' },
  slot: {
    width: 124,
    height: 158,
    backgroundColor: bw.card,
    borderTopLeftRadius: 62,
    borderTopRightRadius: 62,
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingBottom: 12,
    overflow: 'hidden',
  },
  slotPlus: { fontFamily: fonts.displayLight, fontSize: 40, color: bw.faint, marginBottom: 46 },
  slotN: {
    position: 'absolute',
    top: 14,
    fontFamily: fonts.sansMedium,
    fontSize: 11,
    letterSpacing: 1.5,
    color: bw.muted,
  },
  slotLabel: {
    fontFamily: fonts.sansMedium,
    fontSize: 10.5,
    letterSpacing: 2.4,
    textTransform: 'uppercase',
    color: bw.onDarkMuted,
    marginTop: 12,
  },
  slotName: {
    fontFamily: fonts.sansLight,
    fontSize: 16,
    lineHeight: 20,
    color: bw.onDark,
    textAlign: 'center',
    marginTop: 4,
  },
  slotBrand: {
    fontFamily: fonts.sans,
    fontSize: 10,
    letterSpacing: 1.6,
    textTransform: 'uppercase',
    color: bw.onDarkMuted,
    marginTop: 3,
  },
  plus: { fontFamily: fonts.displayLight, fontSize: 28, color: bw.onDarkMuted, marginTop: 62, marginHorizontal: 4 },
  scoreBlock: { alignItems: 'center', marginTop: 26, paddingBottom: 6 },
  score: { fontFamily: fonts.displayLight, fontSize: 64, lineHeight: 72, color: bw.onDark },
  scoreUnit: { fontSize: 30 },
  hr: { width: 40, height: StyleSheet.hairlineWidth, backgroundColor: bw.darkLine, marginVertical: 18 },
  result: {
    fontFamily: fonts.displayLight,
    fontSize: 30,
    lineHeight: 36,
    color: bw.onDark,
    textAlign: 'center',
    marginTop: 8,
    paddingHorizontal: 12,
  },
  hint: {
    fontFamily: fonts.sansLight,
    fontSize: 14,
    lineHeight: 21,
    color: bw.onDarkMuted,
    textAlign: 'center',
    marginTop: 22,
    paddingHorizontal: 24,
  },
  section: {
    paddingHorizontal: gutter + 4,
    paddingTop: 30,
    paddingBottom: 6,
  },
  sectionTitle: {
    fontFamily: fonts.sansMedium,
    fontSize: 12.5,
    letterSpacing: 2.4,
    textTransform: 'uppercase',
    color: bw.ink,
  },
  sectionSub: {
    fontFamily: fonts.sans,
    fontSize: 11,
    letterSpacing: 1.2,
    textTransform: 'uppercase',
    color: bw.muted,
    marginTop: 5,
  },
  bar: { marginBottom: 16 },
  barHead: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 7 },
  barLabel: { fontFamily: fonts.sans, fontSize: 14, color: bw.ink },
  barValue: { fontFamily: fonts.sansLight, fontSize: 14, color: bw.ink },
  track: { height: 2, backgroundColor: bw.surface },
  fill: { height: 2, backgroundColor: bw.ink },
  why: {
    fontFamily: fonts.sansLight,
    fontSize: 15,
    lineHeight: 23,
    color: bw.inkSoft,
    marginTop: 6,
  },
  step: { flexDirection: 'row', gap: 16, marginBottom: 18 },
  stepN: {
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: bw.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepNText: { fontFamily: fonts.sans, fontSize: 13, color: bw.ink },
  stepTitle: { fontFamily: fonts.sansMedium, fontSize: 14.5, color: bw.ink, marginTop: 4 },
  stepText: { fontFamily: fonts.sansLight, fontSize: 14, lineHeight: 21, color: bw.inkSoft, marginTop: 3 },
  noteLabel: {
    fontFamily: fonts.sans,
    fontSize: 10.5,
    letterSpacing: 1.8,
    textTransform: 'uppercase',
    color: bw.muted,
    marginBottom: 8,
  },
  noteRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  noteChip: { borderWidth: 1, borderColor: bw.line, paddingHorizontal: 12, paddingVertical: 7 },
  noteChipText: { fontFamily: fonts.sans, fontSize: 13, color: bw.ink },
  links: { flexDirection: 'row', gap: 10, paddingHorizontal: gutter + 4, paddingTop: 8 },
  link: { flex: 1, borderWidth: 1, borderColor: bw.ink, paddingVertical: 13, alignItems: 'center' },
  linkText: {
    fontFamily: fonts.sansMedium,
    fontSize: 11.5,
    letterSpacing: 1.8,
    textTransform: 'uppercase',
    color: bw.ink,
  },
  rail: { paddingTop: 34, backgroundColor: bw.card },
  duo: {
    width: 196,
    backgroundColor: bw.bg,
    paddingHorizontal: 14,
    paddingTop: 16,
    paddingBottom: 16,
    alignItems: 'center',
  },
  duoArt: { flexDirection: 'row', alignItems: 'flex-end', height: 84 },
  duoPlus: { fontFamily: fonts.displayLight, fontSize: 18, color: bw.muted, marginHorizontal: 2, marginBottom: 26 },
  duoScore: { fontFamily: fonts.displayLight, fontSize: 30, color: bw.ink, marginTop: 12 },
  duoKicker: {
    fontFamily: fonts.sansMedium,
    fontSize: 9.5,
    letterSpacing: 2,
    textTransform: 'uppercase',
    color: bw.muted,
    marginBottom: 10,
  },
  duoName: { fontFamily: fonts.sans, fontSize: 13.5, color: bw.ink, textAlign: 'center' },
  duoBrand: {
    fontFamily: fonts.sans,
    fontSize: 9.5,
    letterSpacing: 1.4,
    textTransform: 'uppercase',
    color: bw.muted,
    textAlign: 'center',
    marginTop: 2,
  },
  empty: { paddingHorizontal: gutter + 4, paddingTop: 34, alignItems: 'center' },
  emptyText: {
    fontFamily: fonts.sansLight,
    fontSize: 14.5,
    lineHeight: 22,
    color: bw.inkSoft,
    textAlign: 'center',
  },
  outline: {
    borderWidth: 1,
    borderColor: bw.ink,
    paddingVertical: 13,
    paddingHorizontal: 22,
    marginTop: 14,
  },
  outlineText: {
    fontFamily: fonts.sansMedium,
    fontSize: 11.5,
    letterSpacing: 1.8,
    textTransform: 'uppercase',
    color: bw.ink,
  },
  note: {
    fontFamily: fonts.sans,
    fontSize: 11.5,
    lineHeight: 18,
    color: bw.muted,
    textAlign: 'center',
    paddingHorizontal: 34,
    marginTop: 30,
  },
});
