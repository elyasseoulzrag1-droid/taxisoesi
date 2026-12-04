import { LinearGradient } from 'expo-linear-gradient';
import React, { memo } from 'react';
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import type { Perfume } from '../lib/db';
import { colors, fonts, gutter, radius } from '../lib/theme';
import { Icon } from './Icon';
import { FadeIn, Tap } from './motion';
import { PerfumeArt } from './PerfumeArt';

export interface ShelfGroup {
  key: string;
  label?: string;
  items: Perfume[];
}

/**
 * Couleur du mur. Chaque emplacement est peint de la meme teinte : le blanc des photos
 * s'y fond (mode « multiply ») meme pendant les animations, qui isolent le rendu.
 */
const WALL = '#EEE5D8';
/** Chene clair : dessus, chant, ombre portee. */
const PLANK_TOP: [string, string] = ['#E6CFAB', '#D6B78E'];
const PLANK_FRONT: [string, string] = ['#C49C6C', '#A67C4F'];
const PLANK_SHADOW: [string, string] = ['rgba(92,64,36,0.20)', 'rgba(92,64,36,0)'];
const BRASS: [string, string] = ['#F0DDB2', '#C9A263'];

function chunk<T>(list: T[], n: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < list.length; i += n) out.push(list.slice(i, i + n));
  return out;
}

/** Planche en chene, avec une plaque de laiton quand l'etagere porte un nom. */
function Plank({ label }: { label?: string }) {
  return (
    <View style={styles.plank}>
      <LinearGradient colors={PLANK_TOP} style={styles.plankTop} />
      <LinearGradient colors={PLANK_FRONT} style={styles.plankFront}>
        {label ? (
          <LinearGradient colors={BRASS} style={styles.plate}>
            <Text style={styles.plateText} numberOfLines={1}>
              {label}
            </Text>
          </LinearGradient>
        ) : null}
      </LinearGradient>
      <LinearGradient colors={PLANK_SHADOW} style={styles.plankShadow} />
    </View>
  );
}

const Bottle = memo(function Bottle({
  p,
  width,
  height,
  delay,
  fetiche,
  signature,
  onPress,
  onLongPress,
}: {
  p: Perfume;
  width: number;
  height: number;
  delay: number;
  fetiche: boolean;
  signature: boolean;
  onPress: () => void;
  onLongPress?: () => void;
}) {
  return (
    <FadeIn delay={delay} distance={14} style={{ width }}>
      <Tap
        onPress={onPress}
        onLongPress={onLongPress}
        scaleTo={0.94}
        style={[styles.slot, { height }]}
        accessibilityLabel={`${p.name}, ${p.brand}`}
      >
        <View style={styles.slotWall} />
        <View style={[styles.contact, { width: width * 0.5, left: width * 0.25 }]} />
        <PerfumeArt perfume={p} size={height * 0.8} photoSize={height} />
        {fetiche || signature ? (
          <View style={[styles.badge, signature && { backgroundColor: colors.ink }]}>
            <Icon name={signature ? 'sparkle' : 'starFill'} size={11} color={colors.white} strokeWidth={1.6} />
          </View>
        ) : null}
      </Tap>
    </FadeIn>
  );
});

/**
 * Etagere virtuelle : les flacons poses sur des planches de chene, trois par planche sur telephone.
 * Les groupes (familles, maisons, saisons) ont chacun leurs planches et leur plaque.
 */
export function Shelf({
  groups,
  onOpen,
  onLongPress,
  onAdd,
  fetiches,
  signatureKey,
  compact,
  width: forcedWidth,
  maxItems,
}: {
  groups: ShelfGroup[];
  onOpen: (p: Perfume) => void;
  onLongPress?: (p: Perfume) => void;
  onAdd?: () => void;
  fetiches?: Set<string>;
  signatureKey?: string | null;
  /** Une seule planche, sans legendes (apercu). */
  compact?: boolean;
  width?: number;
  maxItems?: number;
}) {
  const { width: screenW } = useWindowDimensions();
  const outer = forcedWidth ?? Math.min(screenW, 720) - gutter * 2;
  const inner = outer - 28;
  const perRow = compact ? 4 : inner >= 560 ? 5 : inner >= 430 ? 4 : 3;
  const slotW = inner / perRow;
  // Photo au plus aussi large que son emplacement (ratio 3/4), sinon ses bords blancs debordent sur le voisin.
  const bottleH = compact ? Math.min(118, slotW * 1.3) : Math.min(168, slotW * 1.3);

  let index = 0;
  const shelves: { key: string; label?: string; row: (Perfume | 'add')[] }[] = [];
  const visibleGroups = groups.filter((g) => g.items.length > 0);
  visibleGroups.forEach((g, gi) => {
    const items: (Perfume | 'add')[] = maxItems ? g.items.slice(0, maxItems) : [...g.items];
    if (onAdd && gi === visibleGroups.length - 1) items.push('add');
    chunk(items, perRow).forEach((row, ri) =>
      shelves.push({
        key: `${g.key}-${ri}`,
        label: ri === 0 ? g.label : undefined,
        row,
      }),
    );
  });
  if (shelves.length === 0 && onAdd) shelves.push({ key: 'empty', row: ['add'] });
  const rows = compact ? shelves.slice(0, 1) : shelves;

  return (
    <View style={[styles.wall, { width: outer }, compact && styles.wallCompact]}>
      <LinearGradient
        colors={['rgba(255,255,255,0.35)', 'rgba(255,255,255,0)']}
        style={styles.light}
        pointerEvents="none"
      />
      {rows.map((s) => (
        <View key={s.key} style={{ marginTop: compact ? 0 : 10 }}>
          <View style={styles.bottles}>
            {s.row.map((p) => {
              if (p === 'add') {
                return (
                  <View
                    key="add"
                    style={{
                      width: slotW,
                      height: bottleH,
                      alignItems: 'center',
                      justifyContent: 'flex-end',
                      paddingBottom: 12,
                    }}
                  >
                    <Tap onPress={onAdd} style={styles.add} accessibilityLabel="Ajouter un flacon" scaleTo={0.9}>
                      <Icon name="plus" size={22} color={colors.champagne} strokeWidth={1.6} />
                    </Tap>
                    <Text style={styles.addText}>Ajouter</Text>
                  </View>
                );
              }
              const delay = Math.min(index++, 12) * 45;
              return (
                <Bottle
                  key={p.id}
                  p={p}
                  width={slotW}
                  height={bottleH}
                  delay={delay}
                  fetiche={!!fetiches?.has(p.key)}
                  signature={signatureKey === p.key}
                  onPress={() => onOpen(p)}
                  onLongPress={onLongPress ? () => onLongPress(p) : undefined}
                />
              );
            })}
          </View>
          <Plank label={s.label} />
          {!compact ? (
            <View style={styles.captions}>
              {s.row.map((p) =>
                p === 'add' ? (
                  <View key="add" style={{ width: slotW }} />
                ) : (
                  <View key={p.id} style={{ width: slotW, paddingHorizontal: 5 }}>
                    <Text style={styles.capName} numberOfLines={1}>
                      {p.name}
                    </Text>
                    <Text style={styles.capBrand} numberOfLines={1}>
                      {p.brand}
                    </Text>
                  </View>
                ),
              )}
            </View>
          ) : null}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  wall: {
    alignSelf: 'center',
    backgroundColor: WALL,
    borderRadius: radius.card + 4,
    paddingHorizontal: 14,
    paddingTop: 8,
    paddingBottom: 16,
    overflow: 'hidden',
  },
  light: { position: 'absolute', top: 0, left: 0, right: 0, height: 10 },
  wallCompact: { paddingTop: 12, paddingBottom: 12 },
  bottles: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    zIndex: 2,
    marginBottom: -7,
  },
  slot: { alignItems: 'center', justifyContent: 'flex-end' },
  slotWall: {
    position: 'absolute',
    top: 0,
    left: -2,
    right: -2,
    bottom: 0,
    backgroundColor: WALL,
  },
  contact: {
    position: 'absolute',
    bottom: 2,
    height: 9,
    borderRadius: 999,
    backgroundColor: 'rgba(70,48,26,0.16)',
  },
  badge: {
    position: 'absolute',
    top: 10,
    right: 8,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: colors.champagne,
    alignItems: 'center',
    justifyContent: 'center',
  },
  plank: { marginHorizontal: -8 },
  plankTop: { height: 9, borderTopLeftRadius: 3, borderTopRightRadius: 3 },
  plankFront: {
    height: 15,
    borderBottomLeftRadius: 3,
    borderBottomRightRadius: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  plankShadow: { height: 14, marginHorizontal: 6 },
  plate: {
    paddingHorizontal: 10,
    height: 19,
    marginTop: -2,
    borderRadius: 3,
    justifyContent: 'center',
    maxWidth: '70%',
  },
  plateText: {
    fontFamily: fonts.sansMedium,
    fontSize: 9.5,
    letterSpacing: 1.4,
    color: '#4A3720',
    textTransform: 'uppercase',
  },
  captions: { flexDirection: 'row', marginTop: -6 },
  capName: {
    fontFamily: fonts.sansMedium,
    fontSize: 12,
    color: colors.ink,
    textAlign: 'center',
  },
  capBrand: {
    fontFamily: fonts.sans,
    fontSize: 10.5,
    color: colors.muted,
    textAlign: 'center',
    marginTop: 1,
  },
  add: {
    width: 54,
    height: 54,
    borderRadius: 27,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: colors.champagne,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.4)',
  },
  addText: {
    fontFamily: fonts.sans,
    fontSize: 12,
    color: colors.champagne,
    marginTop: 6,
  },
});
