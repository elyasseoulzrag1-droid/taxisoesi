import { router, useIsFocused } from 'expo-router';
import React, { memo, useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FilterSheet } from '../../components/FilterSheet';
import { PerfumeArt } from '../../components/PerfumeArt';
import { Icon, type IconName } from '../../components/Icon';
import { useSommelierUi } from '../../components/SommelierBubble';
import { SwipeDeck, type SwipeDeckHandle, type SwipeDir } from '../../components/SwipeDeck';
import { Tap } from '../../components/motion';
import { EmptyState, PrimaryButton, RoundIcon, Segmented } from '../../components/ui';
import { getDb, type Perfume, traitsOf } from '../../lib/db';
import { activeFilterCount, matchesFilters } from '../../lib/filters';
import { computeReco, currentInput } from '../../lib/hooks';
import { tierBadge } from '../../lib/niche';
import { affinityPct, buildDeck, type PersonalWhy, whyForMe, whyText } from '../../lib/reco';
import { type Status, useStore } from '../../lib/store';
import { colors, fonts, gutter, lightness, radius, shadow, softShadow, tint } from '../../lib/theme';
import { haptic } from '../../lib/util';

/** Texte lisible sur la couleur d'une note. */
const noteInk = (c: string) => (lightness(c) > 0.62 ? colors.ink : colors.white);

interface Card {
  id: number;
  pct: number;
  /** Pourquoi ce parfum est fait pour moi */
  why: PersonalWhy | null;
}

const DIR_STATUS: Record<SwipeDir, Status> = {
  right: 'aime',
  left: 'bof',
  up: 'tester',
};

function prefsSignature(): string {
  const s = useStore.getState();
  return JSON.stringify([
    s.deckFilters,
    s.radar,
    s.favNotes,
    s.avoidNotes,
    s.sex,
    s.season,
    s.usage,
    s.unique,
    s.allDay,
    s.explore,
    s.scentLikes,
    s.scentDislikes,
  ]);
}

function makeCards(exclude: Set<number>, count = 12): Card[] {
  const db = getDb();
  const { profile, scores } = computeReco(currentInput());
  const f = useStore.getState().deckFilters;
  const filter = activeFilterCount(f) > 0 ? (p: Perfume) => matchesFilters(db, f, p) : undefined;
  return buildDeck(db, scores, profile, exclude, count, { niche: f.niche, filter }).map((id) => ({
    id,
    pct: affinityPct(scores[id]),
    why: whyForMe(db, profile, id),
  }));
}

export default function Discover() {
  const db = getDb();
  const insets = useSafeAreaInsets();
  const focused = useIsFocused();
  const explore = useStore((s) => s.explore);
  const swipes = useStore((s) => s.swipes);
  const setStatus = useStore((s) => s.setStatus);
  const deckFilters = useStore((s) => s.deckFilters);
  const nFilters = activeFilterCount(deckFilters);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const sig = useStore((s) =>
    JSON.stringify([
      s.deckFilters,
      s.radar,
      s.favNotes,
      s.avoidNotes,
      s.sex,
      s.season,
      s.usage,
      s.unique,
      s.allDay,
      s.explore,
      s.scentLikes,
      s.scentDislikes,
    ]),
  );

  const [cards, setCards] = useState<Card[]>([]);
  const [deckH, setDeckH] = useState(0);
  const builtSig = useRef<string | null>(null);
  const pending = useRef<Status | null>(null);
  const deckRef = useRef<SwipeDeckHandle>(null);

  const rebuild = useCallback(() => {
    builtSig.current = prefsSignature();
    setCards(makeCards(new Set()));
  }, []);

  // Reconstruit le paquet quand le profil change (au retour sur l'ecran)
  useEffect(() => {
    if (focused && builtSig.current !== sig) rebuild();
  }, [focused, sig, rebuild]);

  const onSwipe = useCallback(
    (card: Card, dir: SwipeDir) => {
      const status = pending.current ?? DIR_STATUS[dir];
      pending.current = null;
      const p = db.perfumes[card.id];
      if (useStore.getState().statuses[p.key]?.s !== status) setStatus(p.key, status, true);
      haptic(status === 'bof' ? 'light' : 'medium');
      setCards((prev) => {
        const rest = prev.slice(1);
        if (rest.length >= 5) return rest;
        const more = makeCards(new Set(rest.map((c) => c.id).concat(card.id)), 10);
        return rest.concat(more);
      });
    },
    [db, setStatus],
  );

  const act = (status: Status) => {
    if (!cards.length) return;
    pending.current = status;
    deckRef.current?.swipe(status === 'bof' ? 'left' : status === 'tester' ? 'up' : 'right');
  };

  const undo = () => {
    const key = useStore.getState().undo();
    if (!key) return;
    const id = db.byKey.get(key);
    if (id === undefined) return;
    const { scores, profile } = computeReco(currentInput());
    haptic();
    setCards((prev) => [
      { id, pct: affinityPct(scores[id]), why: whyForMe(db, profile, id) },
      ...prev.filter((c) => c.id !== id),
    ]);
  };

  const canUndo = useStore((s) => s.lastAction !== null);
  const openSommelier = useSommelierUi((s) => s.show);

  const firstName = useStore((s) => s.firstName);

  return (
    <View style={[styles.screen, { paddingTop: insets.top + 8 }]}>
      <View style={styles.top}>
        <View style={{ flex: 1 }}>
          <Text style={styles.kicker}>{firstName ? `Pour ${firstName}` : 'Votre sélection du moment'}</Text>
          <Text style={styles.title}>Découvrir</Text>
        </View>
        <RoundIcon icon="chat" onPress={openSommelier} label="Demander au sommelier" />
        <RoundIcon icon="refresh" onPress={rebuild} label="Nouveau paquet" />
        <Tap
          onPress={() => setFiltersOpen(true)}
          scaleTo={0.92}
          style={[styles.filterBtn, nFilters > 0 && styles.filterBtnOn]}
          accessibilityLabel={nFilters > 0 ? `Filtres (${nFilters})` : 'Filtres'}
        >
          <Icon name="filter" size={17} color={nFilters > 0 ? colors.white : colors.ink} strokeWidth={1.7} />
          <Text style={[styles.filterText, nFilters > 0 && { color: colors.white }]}>Filtres</Text>
          {nFilters > 0 ? (
            <View style={styles.filterCount}>
              <Text style={styles.filterCountText}>{nFilters}</Text>
            </View>
          ) : null}
        </Tap>
      </View>

      <Segmented
        style={styles.modes}
        options={[
          { key: false, label: 'Mon style' },
          { key: true, label: 'Hors de ma zone' },
        ]}
        value={explore}
        onChange={(v) => useStore.getState().setPrefs({ explore: v })}
      />

      <View style={styles.deckArea} onLayout={(e) => setDeckH(e.nativeEvent.layout.height)}>
        {deckH > 0 && cards.length > 0 ? (
          <SwipeDeck
            ref={deckRef}
            items={cards}
            keyOf={(c) => String(c.id)}
            height={deckH}
            allowUp
            labels={{ left: 'Bof', right: "J'aime", up: 'À tester' }}
            onSwipe={onSwipe}
            renderCard={(c, isTop) => <DiscoverCard p={db.perfumes[c.id]} pct={c.pct} why={c.why} height={deckH} isTop={isTop} />}
          />
        ) : deckH > 0 ? (
          nFilters > 0 ? (
            <EmptyState
              icon="filter"
              title="Rien avec ces filtres"
              text="Vous avez déjà vu tous les parfums qui correspondent. Élargissez un peu vos filtres."
              action={
                <PrimaryButton
                  label="Modifier les filtres"
                  onPress={() => setFiltersOpen(true)}
                  style={{ marginTop: 20 }}
                />
              }
            />
          ) : (
            <EmptyState
              icon="fan"
              title="Plus rien à proposer"
              text="Élargissez vos préférences ou relancez un nouveau paquet."
              action={<PrimaryButton label="Nouveau paquet" onPress={rebuild} style={{ marginTop: 20 }} />}
            />
          )
        ) : null}
      </View>

      {swipes < 3 && cards.length > 0 ? (
        <Text style={styles.hint}>Glissez à droite si vous aimez, à gauche sinon, vers le haut pour le tester</Text>
      ) : (
        <View style={{ height: 6 }} />
      )}

      <View style={styles.actions}>
        <RoundButton icon="undo" size={44} onPress={undo} disabled={!canUndo} label="Annuler" />
        <RoundButton icon="frown" size={62} onPress={() => act('bof')} tintColor={colors.nopeStrong} label="Bof" />
        <RoundButton
          icon="bookmark"
          size={52}
          onPress={() => act('tester')}
          tintColor={colors.testStrong}
          label="À tester"
        />
        <RoundButton icon="heart" size={62} onPress={() => act('aime')} tintColor={colors.likeStrong} label="J'aime" />
        <RoundButton
          icon="star"
          size={44}
          onPress={() => act('fetiche')}
          tintColor={colors.champagne}
          label="Fétiche"
        />
      </View>

      <FilterSheet
        visible={filtersOpen}
        value={deckFilters}
        onClose={() => setFiltersOpen(false)}
        onApply={(f) => useStore.getState().setDeckFilters(f)}
      />
    </View>
  );
}

function RoundButton({
  icon,
  size,
  onPress,
  tintColor = colors.ink,
  disabled,
  label,
}: {
  icon: IconName;
  size: number;
  onPress: () => void;
  tintColor?: string;
  disabled?: boolean;
  label: string;
}) {
  return (
    <Tap
      onPress={onPress}
      disabled={disabled}
      accessibilityLabel={label}
      scaleTo={0.86}
      style={[styles.round, { width: size, height: size, borderRadius: size / 2 }]}
    >
      <Icon name={icon} size={size * 0.42} color={tintColor} strokeWidth={1.7} />
    </Tap>
  );
}

const INFO_H = 236;

/** Trois crans : discret, modere, marque (ou tenue courte, moyenne, longue). */
function level(x: number): number {
  return x < 0.4 ? 1 : x < 0.62 ? 2 : 3;
}

function Dots({ value }: { value: number }) {
  return (
    <View style={styles.dots}>
      {[1, 2, 3].map((k) => (
        <View key={k} style={[styles.levelDot, k <= value && styles.levelDotOn]} />
      ))}
    </View>
  );
}

const DiscoverCard = memo(function DiscoverCard({
  p,
  pct: affinity,
  why,
  height,
  isTop,
}: {
  p: Perfume;
  pct: number;
  why: PersonalWhy | null;
  height: number;
  isTop: boolean;
}) {
  const db = getDb();
  const artH = height - INFO_H;
  const liked = new Set(why?.liked ?? []);
  // Les notes aimees d'abord, en couleur pleine ; puis les autres
  const notes = [...(why?.liked ?? []), ...p.notes.filter((n) => !liked.has(n))].slice(0, 7).map((n) => db.notes[n]);
  const t = traitsOf(db, p);
  const accords = (p.frag?.accords ?? []).slice(0, 3).map((a) => db.accords[a].name);
  const badge = tierBadge(p);
  const reason = whyText(db, why);
  return (
    <View style={[styles.card, isTop ? shadow : softShadow]}>
      <View style={[styles.art, { height: artH }]}>
        <PerfumeArt perfume={p} size={Math.min(artH * 0.8, 240)} photoSize={Math.min(artH - 30, 340)} ground />
        <View style={styles.affinity}>
          <Text style={styles.affinityKicker}>Affinité</Text>
          <Text style={styles.affinityValue}>
            {affinity}
            <Text style={styles.affinityUnit}>%</Text>
          </Text>
        </View>
        <Tap
          style={styles.more}
          hitSlop={10}
          onPress={() => router.push(`/parfum/${p.id}`)}
          accessibilityLabel="Voir la fiche"
          scaleTo={0.9}
        >
          <Text style={styles.moreText}>Fiche</Text>
          <Icon name="chevron" size={12} strokeWidth={1.6} />
        </Tap>
      </View>
      <View style={styles.info}>
        <View style={styles.brandRow}>
          <Text style={styles.brand} numberOfLines={1}>
            {p.brand}
          </Text>
          {badge ? (
            <View style={styles.nicheTag}>
              <Text style={styles.nicheText}>{badge}</Text>
            </View>
          ) : null}
        </View>
        <Text style={styles.name} numberOfLines={1}>
          {p.name}
        </Text>
        {reason ? (
          <View style={styles.reason}>
            <Icon name={why?.ref ? 'heart' : 'sparkle'} size={13} color={colors.champagne} strokeWidth={1.6} />
            <Text style={styles.reasonText} numberOfLines={1}>
              {reason}
            </Text>
          </View>
        ) : null}
        <Text style={styles.character} numberOfLines={1}>
          {[accords.join(' · ') || p.family, p.year ? String(p.year) : null].filter(Boolean).join('   |   ')}
        </Text>
        <View style={styles.metrics}>
          <View style={styles.metric}>
            <Text style={styles.metricLabel}>Sillage</Text>
            <Dots value={level(t.sillage)} />
          </View>
          <View style={styles.metric}>
            <Text style={styles.metricLabel}>Tenue</Text>
            <Dots value={level(t.longevity)} />
          </View>
          {p.frag && p.frag.votes >= 20 ? (
            <View style={styles.metric}>
              <Text style={styles.metricLabel}>Avis</Text>
              <Text style={styles.metricValue}>{p.frag.rating.toFixed(1).replace('.', ',')} / 5</Text>
            </View>
          ) : null}
          {p.frag?.perfumers.length ? (
            <View style={[styles.metric, { flex: 1.4 }]}>
              <Text style={styles.metricLabel}>Nez</Text>
              <Text style={styles.metricValue} numberOfLines={1}>
                {p.frag.perfumers[0]}
              </Text>
            </View>
          ) : null}
        </View>
        <View style={styles.notes}>
          {notes.map((n) => (
            <View
              key={n.id}
              style={[styles.note, { backgroundColor: liked.has(n.id) ? n.color : tint(n.color, 0.78) }]}
            >
              {liked.has(n.id) ? (
                <Icon name="heartFill" size={10} color={noteInk(n.color)} strokeWidth={1.4} />
              ) : null}
              <Text style={[styles.noteText, liked.has(n.id) && { color: noteInk(n.color) }]}>{n.name}</Text>
            </View>
          ))}
        </View>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: gutter,
  },
  kicker: { fontFamily: fonts.sans, fontSize: 13.5, color: colors.muted },
  title: {
    fontFamily: fonts.displayLight,
    fontSize: 31,
    lineHeight: 37,
    color: colors.ink,
    letterSpacing: -0.3,
  },
  modes: { marginHorizontal: gutter, marginTop: 12 },
  deckArea: { flex: 1, marginHorizontal: 16, marginTop: 14 },
  hint: {
    textAlign: 'center',
    fontFamily: fonts.sans,
    fontSize: 12.5,
    color: colors.muted,
    marginTop: 10,
    paddingHorizontal: 30,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 14,
    paddingTop: 10,
    paddingBottom: 12,
  },
  round: {
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadow,
  },
  card: {
    flex: 1,
    backgroundColor: colors.card,
    borderRadius: radius.card,
    overflow: 'hidden',
  },
  art: { alignItems: 'center', justifyContent: 'flex-end', paddingBottom: 12 },
  // Affinite facon etiquette de maison : petit titre en capitales, grand chiffre fin
  affinity: {
    position: 'absolute',
    top: 16,
    left: 18,
  },
  affinityKicker: {
    fontFamily: fonts.sansMedium,
    fontSize: 9.5,
    letterSpacing: 2,
    textTransform: 'uppercase',
    color: colors.champagne,
  },
  affinityValue: { fontFamily: fonts.displayLight, fontSize: 40, lineHeight: 46, color: colors.ink },
  affinityUnit: { fontSize: 20 },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  nicheTag: {
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.champagne,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  nicheText: {
    fontFamily: fonts.sansMedium,
    fontSize: 9,
    color: colors.champagne,
    letterSpacing: 1.6,
    textTransform: 'uppercase',
  },
  filterBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 40,
    paddingHorizontal: 14,
    marginLeft: 10,
    borderRadius: radius.pill,
    backgroundColor: colors.card,
    ...softShadow,
  },
  filterBtnOn: { backgroundColor: colors.ink },
  filterText: { fontFamily: fonts.sansMedium, fontSize: 14, color: colors.ink },
  filterCount: {
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    paddingHorizontal: 5,
    backgroundColor: colors.champagne,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterCountText: { fontFamily: fonts.sansMedium, fontSize: 11, color: colors.white },
  more: {
    position: 'absolute',
    top: 18,
    right: 16,
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 4,
    gap: 2,
  },
  moreText: {
    fontFamily: fonts.sansMedium,
    fontSize: 10.5,
    letterSpacing: 1.8,
    textTransform: 'uppercase',
    color: colors.ink,
  },
  info: {
    height: INFO_H,
    paddingHorizontal: 20,
    paddingTop: 16,
    overflow: 'hidden',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.line,
  },
  brand: {
    fontFamily: fonts.sansMedium,
    fontSize: 11,
    letterSpacing: 2,
    color: colors.ink,
    textTransform: 'uppercase',
    flexShrink: 1,
  },
  name: {
    fontFamily: fonts.displayLight,
    fontSize: 27,
    lineHeight: 33,
    color: colors.ink,
    marginTop: 2,
    flexShrink: 0,
  },
  reason: { flexDirection: 'row', alignItems: 'center', gap: 7, marginTop: 6 },
  reasonText: { flex: 1, fontFamily: fonts.sans, fontSize: 13.5, color: colors.ink },
  character: { fontFamily: fonts.sansLight, fontSize: 13, color: colors.inkSoft, marginTop: 6 },
  metrics: {
    flexDirection: 'row',
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.line,
  },
  metric: { flex: 1 },
  metricLabel: {
    fontFamily: fonts.sansMedium,
    fontSize: 9,
    letterSpacing: 1.6,
    textTransform: 'uppercase',
    color: colors.muted,
    marginBottom: 5,
  },
  metricValue: { fontFamily: fonts.sans, fontSize: 12.5, color: colors.ink },
  dots: { flexDirection: 'row', gap: 4, paddingTop: 3 },
  levelDot: { width: 7, height: 7, borderRadius: 4, borderWidth: 1, borderColor: colors.ink },
  levelDotOn: { backgroundColor: colors.ink },
  // Une seule rangee visible : les notes en trop sont masquees
  notes: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginTop: 12,
    gap: 6,
    height: 28,
    overflow: 'hidden',
    flexShrink: 0,
  },
  note: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: radius.button,
    paddingHorizontal: 9,
    paddingVertical: 5,
  },
  noteText: { fontFamily: fonts.sans, fontSize: 12, color: colors.ink },
});
