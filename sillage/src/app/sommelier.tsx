import { useLocalSearchParams, router } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { FlatList, StyleSheet, Text, TextInput, View } from 'react-native';
import { Icon } from '../components/Icon';
import { FadeIn, Tap } from '../components/motion';
import { PerfumeArt } from '../components/PerfumeArt';
import { Header } from '../components/ui';
import { getDb } from '../lib/db';
import { useReco } from '../lib/hooks';
import { tierBadge } from '../lib/niche';
import {
  answer,
  EXAMPLES,
  isEmptyQuery,
  parseRequest,
  type SommelierQuery,
  type SommelierResult,
} from '../lib/sommelier';
import { colors, fonts, gutter, radius } from '../lib/theme';

/** Une note demandee, bien presente dans le parfum */
const NOTE_HIT = /en vedette|en tête|au cœur|en fond/;

type Item = { kind: 'result'; r: SommelierResult; rank: number } | { kind: 'divider'; label: string };

export default function SommelierScreen() {
  const db = getDb();
  const { scores } = useReco();
  const params = useLocalSearchParams<{ q?: string }>();
  const initial = typeof params.q === 'string' ? params.q : '';
  const [text, setText] = useState(initial);
  const [asked, setAsked] = useState<string | null>(initial.trim() ? initial : null);

  const res = useMemo<{ q: SommelierQuery; items: Item[]; count: number; widened: boolean } | null>(() => {
    if (!asked) return null;
    const q = parseRequest(db, asked);
    const a = isEmptyQuery(q) ? null : answer(db, q, scores, 30);
    const items: Item[] = [];
    let partialShown = false;
    (a?.results ?? []).forEach((r, i) => {
      if (r.partial && !partialShown) {
        partialShown = true;
        items.push({
          kind: 'divider',
          label: i === 0 ? 'Au plus près de votre demande' : 'Presque : il manque une des notes demandées',
        });
      }
      items.push({ kind: 'result', r, rank: i + 1 });
    });
    return { q, items, count: a?.results.length ?? 0, widened: a?.widened ?? false };
  }, [db, asked, scores]);

  const ask = (t: string) => {
    const v = t.trim();
    if (!v) return;
    setText(v);
    setAsked(v);
  };

  const header = (
    <View>
      <View style={styles.intro}>
        <Text style={styles.kicker}>Le sommelier</Text>
        <Text style={styles.title}>Décrivez une envie,{'\n'}je trouve le flacon.</Text>
        <Text style={styles.lead}>
          Une note, une matière, une saison, un parfum à retrouver. Je cherche d’abord dans la parfumerie de niche, et
          chaque note citée doit vraiment s’y sentir.
        </Text>
      </View>

      <View style={styles.field}>
        <TextInput
          value={text}
          onChangeText={setText}
          placeholder="Un oud framboise, sans vanille…"
          placeholderTextColor={colors.faint}
          multiline
          style={styles.input}
          onSubmitEditing={() => ask(text)}
          blurOnSubmit
          returnKeyType="search"
          accessibilityLabel="Votre demande au sommelier"
        />
        <Tap
          onPress={() => ask(text)}
          disabled={!text.trim()}
          scaleTo={0.92}
          style={[styles.send, !text.trim() && { opacity: 0.25 }]}
          accessibilityRole="button"
          accessibilityLabel="Demander"
        >
          <Icon name="arrow" size={20} color={colors.white} strokeWidth={1.5} />
        </Tap>
      </View>

      {!res ? (
        <View style={styles.block}>
          <Text style={styles.caps}>Inspirations</Text>
          {EXAMPLES.map((e, i) => (
            <FadeIn key={e} delay={i * 40}>
              <Tap style={styles.example} onPress={() => ask(e)} scaleTo={0.985}>
                <Text style={styles.exampleNum}>{String(i + 1).padStart(2, '0')}</Text>
                <Text style={styles.exampleText}>{e}</Text>
                <Icon name="arrow" size={16} color={colors.ink} strokeWidth={1.3} />
              </Tap>
            </FadeIn>
          ))}
          <Text style={styles.note}>
            Le sommelier travaille sur votre téléphone, sans connexion. Il connaît plus de 290 notes, les familles, la
            saison, le moment, le sillage, la tenue, le budget, les nouveautés et les demandes « comme tel parfum ». Vos
            goûts affinent le classement.
          </Text>
        </View>
      ) : (
        <View style={styles.block}>
          {res.q.chips.length > 0 ? (
            <>
              <Text style={styles.caps}>J’ai compris</Text>
              <View style={styles.chips}>
                {res.q.chips.map((c) => (
                  <View key={c} style={styles.chip}>
                    <Text style={styles.chipText}>{c}</Text>
                  </View>
                ))}
              </View>
              <View style={styles.countRow}>
                <Text style={styles.caps}>{res.count ? 'Mes propositions' : 'Aucun parfum ne correspond'}</Text>
                {res.count ? <Text style={styles.count}>{res.count}</Text> : null}
              </View>
              {res.widened ? (
                <Text style={styles.notice}>
                  Peu de créations de niche réunissent tout cela : j’ai ouvert la recherche aux grandes maisons.
                </Text>
              ) : null}
              {res.count === 0 ? (
                <Text style={styles.note}>Essayez d’assouplir un critère (budget, genre, note à éviter).</Text>
              ) : null}
            </>
          ) : (
            <Text style={styles.note}>
              Je n’ai reconnu aucun critère. Parlez-moi d’une note (oud, iris, framboise…), d’une famille (boisé,
              floral, frais…), d’une saison, d’un moment ou d’un parfum que vous aimez (« comme Santal 33 »).
            </Text>
          )}
        </View>
      )}
    </View>
  );

  return (
    <View style={styles.screen}>
      <Header title="Sommelier" back />
      <FlatList
        data={res?.items ?? []}
        keyExtractor={(it) => (it.kind === 'result' ? String(it.r.id) : `d-${it.label}`)}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={{ paddingBottom: 48 }}
        initialNumToRender={6}
        ListHeaderComponent={header}
        renderItem={({ item, index }) => {
          if (item.kind === 'divider') return <Text style={styles.divider}>{item.label}</Text>;
          const row = <ResultRow r={item.r} rank={item.rank} />;
          return index < 6 ? <FadeIn delay={index * 45}>{row}</FadeIn> : row;
        }}
      />
    </View>
  );
}

function ResultRow({ r, rank }: { r: SommelierResult; rank: number }) {
  const p = getDb().perfumes[r.id];
  const badge = tierBadge(p);
  return (
    <Tap onPress={() => router.push(`/parfum/${p.id}`)} scaleTo={0.985} style={styles.row}>
      <Text style={styles.rank}>{String(rank).padStart(2, '0')}</Text>
      <View style={styles.rowArt}>
        <PerfumeArt perfume={p} size={74} photoSize={92} />
      </View>
      <View style={{ flex: 1 }}>
        <View style={styles.brandLine}>
          <Text style={styles.brand} numberOfLines={1}>
            {p.brand}
          </Text>
          {badge ? <Text style={styles.badge}>{badge}</Text> : null}
        </View>
        <Text style={styles.name} numberOfLines={2}>
          {p.name}
        </Text>
        {r.why.length ? (
          <View style={styles.whyWrap}>
            {r.why.map((w) => (
              <Text key={w} style={[styles.why, NOTE_HIT.test(w) && styles.whyHit]}>
                {w}
              </Text>
            ))}
          </View>
        ) : null}
      </View>
    </Tap>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.card },
  intro: { paddingHorizontal: gutter, paddingTop: 10 },
  kicker: {
    fontFamily: fonts.sansMedium,
    fontSize: 11,
    letterSpacing: 2.6,
    textTransform: 'uppercase',
    color: colors.champagne,
  },
  title: {
    fontFamily: fonts.displayLight,
    fontSize: 31,
    lineHeight: 37,
    color: colors.ink,
    marginTop: 10,
  },
  lead: {
    fontFamily: fonts.sans,
    fontSize: 13.5,
    lineHeight: 20,
    color: colors.inkSoft,
    marginTop: 10,
  },
  field: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    marginHorizontal: gutter,
    marginTop: 22,
    borderWidth: 1,
    borderColor: colors.ink,
    borderRadius: radius.button,
    backgroundColor: colors.card,
  },
  input: {
    flex: 1,
    color: colors.ink,
    fontFamily: fonts.sans,
    fontSize: 16,
    lineHeight: 22,
    minHeight: 86,
    paddingHorizontal: 14,
    paddingTop: 13,
    paddingBottom: 13,
    textAlignVertical: 'top',
    outlineStyle: 'none',
  } as object,
  send: {
    width: 46,
    height: 46,
    margin: 6,
    backgroundColor: colors.ink,
    borderRadius: radius.button,
    alignItems: 'center',
    justifyContent: 'center',
  },
  block: { paddingHorizontal: gutter, paddingTop: 28 },
  caps: {
    fontFamily: fonts.sansMedium,
    fontSize: 11.5,
    letterSpacing: 2.4,
    textTransform: 'uppercase',
    color: colors.ink,
  },
  example: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingVertical: 15,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.line,
  },
  exampleNum: {
    fontFamily: fonts.displayLight,
    fontSize: 15,
    color: colors.muted,
    width: 22,
  },
  exampleText: {
    flex: 1,
    fontFamily: fonts.display,
    fontSize: 16,
    lineHeight: 21,
    color: colors.ink,
  },
  note: {
    fontFamily: fonts.sans,
    fontSize: 12.5,
    lineHeight: 19,
    color: colors.muted,
    marginTop: 16,
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 12 },
  chip: {
    borderWidth: 1,
    borderColor: colors.ink,
    borderRadius: radius.button,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  chipText: {
    fontFamily: fonts.sansMedium,
    fontSize: 11,
    letterSpacing: 1.2,
    textTransform: 'uppercase',
    color: colors.ink,
  },
  countRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    marginTop: 28,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.ink,
  },
  count: { fontFamily: fonts.displayLight, fontSize: 22, color: colors.ink },
  notice: {
    fontFamily: fonts.sans,
    fontSize: 12.5,
    lineHeight: 18,
    color: colors.inkSoft,
    marginTop: 12,
    paddingLeft: 10,
    borderLeftWidth: 1,
    borderLeftColor: colors.ink,
  },
  divider: {
    fontFamily: fonts.sansMedium,
    fontSize: 10.5,
    letterSpacing: 2,
    textTransform: 'uppercase',
    color: colors.muted,
    marginHorizontal: gutter,
    marginTop: 22,
    marginBottom: 2,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginHorizontal: gutter,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.line,
  },
  rank: {
    fontFamily: fonts.displayLight,
    fontSize: 15,
    color: colors.muted,
    width: 22,
    alignSelf: 'flex-start',
    marginTop: 6,
  },
  rowArt: {
    width: 74,
    height: 92,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandLine: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  brand: {
    flexShrink: 1,
    fontFamily: fonts.sansMedium,
    fontSize: 10.5,
    letterSpacing: 1.6,
    textTransform: 'uppercase',
    color: colors.inkSoft,
  },
  badge: {
    fontFamily: fonts.sansMedium,
    fontSize: 8.5,
    letterSpacing: 1.2,
    textTransform: 'uppercase',
    color: colors.champagne,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.champagne,
    paddingHorizontal: 5,
    paddingVertical: 1.5,
  },
  name: {
    fontFamily: fonts.displayLight,
    fontSize: 19,
    lineHeight: 23,
    color: colors.ink,
    marginTop: 3,
  },
  whyWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 5, marginTop: 8 },
  why: {
    fontFamily: fonts.sans,
    fontSize: 11,
    color: colors.inkSoft,
    backgroundColor: colors.accentSoft,
    paddingHorizontal: 7,
    paddingVertical: 3,
    overflow: 'hidden',
  },
  whyHit: { backgroundColor: colors.champagne, color: colors.white },
});
