import { LinearGradient } from 'expo-linear-gradient';
import { router, useIsFocused } from 'expo-router';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { artGradient, PerfumeArt } from '../../components/PerfumeArt';
import { Icon, type IconName } from '../../components/Icon';
import { SwipeDeck, type SwipeDeckHandle, type SwipeDir } from '../../components/SwipeDeck';
import { EmptyState, GENDER_ICON, PrimaryButton } from '../../components/ui';
import { getDb, type Perfume } from '../../lib/db';
import { computeReco, currentInput } from '../../lib/hooks';
import { affinityPct, buildDeck } from '../../lib/reco';
import { type Status, useStore } from '../../lib/store';
import { colors, fonts, shadow } from '../../lib/theme';
import { haptic, pct } from '../../lib/util';

interface Card {
  id: number;
  pct: number;
}

const DIR_STATUS: Record<SwipeDir, Status> = { right: 'aime', left: 'bof', up: 'tester' };

function prefsSignature(): string {
  const s = useStore.getState();
  return JSON.stringify([s.radar, s.favNotes, s.avoidNotes, s.sex, s.season, s.usage, s.unique, s.allDay, s.explore, s.scentLikes, s.scentDislikes]);
}

function makeCards(exclude: Set<number>, count = 12): Card[] {
  const db = getDb();
  const { profile, scores } = computeReco(currentInput());
  return buildDeck(db, scores, profile, exclude, count).map((id) => ({ id, pct: affinityPct(scores[id]) }));
}

export default function Discover() {
  const db = getDb();
  const insets = useSafeAreaInsets();
  const focused = useIsFocused();
  const explore = useStore((s) => s.explore);
  const swipes = useStore((s) => s.swipes);
  const setStatus = useStore((s) => s.setStatus);
  const sig = useStore((s) => JSON.stringify([s.radar, s.favNotes, s.avoidNotes, s.sex, s.season, s.usage, s.unique, s.allDay, s.explore, s.scentLikes, s.scentDislikes]));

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
    const { scores } = computeReco(currentInput());
    haptic();
    setCards((prev) => [{ id, pct: affinityPct(scores[id]) }, ...prev.filter((c) => c.id !== id)]);
  };

  const canUndo = useStore((s) => s.lastAction !== null);

  return (
    <View style={[styles.screen, { paddingTop: insets.top + 6 }]}>
      <View style={styles.top}>
        <Pressable hitSlop={12} onPress={rebuild} accessibilityLabel="Nouveau paquet" style={styles.topSide}>
          <Icon name="refresh" size={22} color={colors.muted} />
        </Pressable>
        <Text style={styles.title}>Découvrir</Text>
        <Pressable hitSlop={12} onPress={() => router.push('/preferences')} accessibilityLabel="Préférences" style={[styles.topSide, { alignItems: 'flex-end' }]}>
          <Icon name="gear" size={22} color={colors.muted} />
        </Pressable>
      </View>

      <View style={styles.modes}>
        {[
          { k: false, label: 'Pour moi' },
          { k: true, label: 'Sortir de ma zone' },
        ].map((m) => (
          <Pressable key={m.label} onPress={() => useStore.getState().setPrefs({ explore: m.k })} style={[styles.mode, explore === m.k && styles.modeActive]}>
            <Text style={[styles.modeText, explore === m.k && { color: colors.white }]}>{m.label.toUpperCase()}</Text>
          </Pressable>
        ))}
      </View>

      <View style={styles.deckArea} onLayout={(e) => setDeckH(e.nativeEvent.layout.height)}>
        {deckH > 0 && cards.length > 0 ? (
          <SwipeDeck
            ref={deckRef}
            items={cards}
            keyOf={(c) => String(c.id)}
            height={deckH}
            allowUp
            labels={{ left: 'BOF', right: "J'AIME", up: 'À TESTER' }}
            onSwipe={onSwipe}
            renderCard={(c, isTop) => <DiscoverCard p={db.perfumes[c.id]} pct={c.pct} height={deckH} isTop={isTop} />}
          />
        ) : deckH > 0 ? (
          <EmptyState
            icon="fan"
            title="Plus rien à proposer"
            text="Élargissez vos préférences ou relancez un nouveau paquet."
            action={<PrimaryButton label="Nouveau paquet" onPress={rebuild} style={{ marginTop: 20 }} />}
          />
        ) : null}
      </View>

      {swipes < 3 && cards.length > 0 ? (
        <Text style={styles.hint}>À droite : j’aime · À gauche : bof · En haut : à tester</Text>
      ) : (
        <View style={{ height: 8 }} />
      )}

      <View style={styles.actions}>
        <RoundButton icon="undo" size={46} onPress={undo} disabled={!canUndo} label="Annuler" />
        <RoundButton icon="frown" size={64} onPress={() => act('bof')} tintColor={colors.nopeStrong} label="Bof" />
        <RoundButton icon="bookmark" size={54} onPress={() => act('tester')} tintColor="#9B7B36" label="À tester" />
        <RoundButton icon="heart" size={64} onPress={() => act('aime')} tintColor={colors.likeStrong} label="J'aime" />
        <RoundButton icon="star" size={46} onPress={() => act('fetiche')} tintColor={colors.champagne} label="Fétiche" />
      </View>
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
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityLabel={label}
      style={({ pressed }) => [
        styles.round,
        { width: size, height: size, borderRadius: size / 2 },
        pressed && { transform: [{ scale: 0.92 }] },
        disabled && { opacity: 0.35 },
      ]}
    >
      <Icon name={icon} size={size * 0.44} color={tintColor} strokeWidth={1.6} />
    </Pressable>
  );
}

const INFO_H = 196;

function DiscoverCard({ p, pct: affinity, height, isTop }: { p: Perfume; pct: number; height: number; isTop: boolean }) {
  const db = getDb();
  const artH = height - INFO_H;
  const notes = p.notes.slice(0, 8).map((n) => db.notes[n]);
  return (
    <View style={[styles.card, isTop && shadow]}>
      <LinearGradient colors={artGradient(p, 0.9, 0.68)} style={[styles.art, { height: artH }]}>
        <PerfumeArt perfume={p} size={Math.min(artH * 0.8, 250)} photoSize={Math.min(artH - 24, 360)} />
        <View style={styles.affinity}>
          <Text style={styles.affinityText}>AFFINITÉ {pct(affinity)}</Text>
        </View>
        <Pressable style={styles.more} hitSlop={10} onPress={() => router.push(`/parfum/${p.id}`)} accessibilityLabel="Voir la fiche">
          <Text style={styles.moreText}>FICHE</Text>
          <Icon name="chevron" size={14} />
        </Pressable>
      </LinearGradient>
      <View style={styles.info}>
        <Text style={styles.name} numberOfLines={2}>
          {p.name}
        </Text>
        <Text style={styles.brand} numberOfLines={1}>
          {p.brand.toUpperCase()}
        </Text>
        <View style={styles.meta}>
          <Icon name={GENDER_ICON[p.gender]} size={15} color={colors.muted} strokeWidth={1.2} />
          {[p.conc, p.family, p.year ? String(p.year) : null].filter(Boolean).map((t) => (
            <Text key={t} style={styles.metaText}>
              {t}
            </Text>
          ))}
        </View>
        <View style={styles.notes}>
          {notes.map((n) => (
            <View key={n.id} style={styles.note}>
              <View style={[styles.dot, { backgroundColor: n.color }]} />
              <Text style={styles.noteText}>{n.name}</Text>
            </View>
          ))}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.surface },
  top: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20 },
  topSide: { width: 44 },
  title: { flex: 1, textAlign: 'center', fontFamily: fonts.displayLight, fontSize: 26, color: colors.ink },
  modes: { flexDirection: 'row', alignSelf: 'center', marginTop: 8, backgroundColor: colors.white, borderRadius: 999, padding: 3 },
  mode: { paddingHorizontal: 16, paddingVertical: 7, borderRadius: 999 },
  modeActive: { backgroundColor: colors.ink },
  modeText: { fontFamily: fonts.sansMedium, fontSize: 11, letterSpacing: 1.4, color: colors.ink },
  deckArea: { flex: 1, marginHorizontal: 18, marginTop: 14 },
  hint: { textAlign: 'center', fontFamily: fonts.sans, fontSize: 12, color: colors.muted, marginTop: 10, letterSpacing: 0.3 },
  actions: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 14, paddingVertical: 12 },
  round: { backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center', ...shadow },
  card: { flex: 1, backgroundColor: colors.white },
  art: { alignItems: 'center', justifyContent: 'flex-end', paddingBottom: 14 },
  affinity: { position: 'absolute', top: 14, left: 14, backgroundColor: colors.ink, paddingHorizontal: 10, paddingVertical: 6 },
  affinityText: { color: colors.white, fontFamily: fonts.sansMedium, fontSize: 11.5, letterSpacing: 1.6 },
  more: { position: 'absolute', top: 12, right: 12, flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(255,255,255,0.85)', paddingLeft: 10, paddingRight: 6, paddingVertical: 5, gap: 2 },
  moreText: { fontFamily: fonts.sansMedium, fontSize: 11, letterSpacing: 1.4, color: colors.ink },
  info: { height: INFO_H, paddingHorizontal: 20, paddingTop: 14, overflow: 'hidden' },
  name: { fontFamily: fonts.display, fontSize: 24, lineHeight: 28, color: colors.ink, flexShrink: 0 },
  brand: { fontFamily: fonts.sans, fontSize: 12.5, lineHeight: 17, letterSpacing: 1.2, color: '#7A7A7A', marginTop: 4, flexShrink: 0 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 8, flexShrink: 0 },
  metaText: { fontFamily: fonts.sans, fontSize: 12, color: colors.muted, letterSpacing: 0.4 },
  // Une seule rangee visible : les notes en trop sont masquees
  notes: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 10, gap: 6, height: 26, overflow: 'hidden', flexShrink: 0 },
  note: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.surface, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 999 },
  dot: { width: 9, height: 9, borderRadius: 5, marginRight: 5 },
  noteText: { fontFamily: fonts.sans, fontSize: 12, color: colors.inkSoft },
});
