import { router } from 'expo-router';
import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import type { Gender, NoteInfo, Perfume } from '../lib/db';
import { colors, fonts, lightness } from '../lib/theme';
import { PerfumeArt, PHOTO_BG } from './PerfumeArt';
import { Icon, type IconName } from './Icon';

export const GENDER_ICON: Record<Gender, IconName> = { F: 'female', M: 'male', U: 'unisex' };
export const GENDER_LABEL: Record<Gender, string> = { F: 'Féminin', M: 'Masculin', U: 'Unisexe' };

/** En-tete : titre serif centre, retour et action optionnels. */
export function Header({
  title,
  back,
  onClose,
  right,
  large = true,
}: {
  title: string;
  back?: boolean;
  onClose?: () => void;
  right?: React.ReactNode;
  large?: boolean;
}) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.header, { paddingTop: insets.top + 10 }]}>
      <View style={styles.headerSide}>
        {back && (
          <Pressable hitSlop={12} onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} accessibilityLabel="Retour">
            <Icon name="back" size={26} />
          </Pressable>
        )}
      </View>
      <Text style={[styles.headerTitle, !large && { fontSize: 21 }]} numberOfLines={1}>
        {title}
      </Text>
      <View style={[styles.headerSide, { alignItems: 'flex-end' }]}>
        {onClose ? (
          <Pressable hitSlop={12} onPress={onClose} accessibilityLabel="Fermer">
            <Icon name="close" size={24} />
          </Pressable>
        ) : (
          right
        )}
      </View>
    </View>
  );
}

/** Arrondi blanc sur fond gris, sous les en-tetes. */
export function Curve({ color = colors.bg, bg = colors.surface, height = 34, flip = false }: { color?: string; bg?: string; height?: number; flip?: boolean }) {
  return (
    <View style={{ height, backgroundColor: bg }}>
      <Svg width="100%" height={height} viewBox="0 0 100 10" preserveAspectRatio="none">
        <Path d={flip ? 'M0 10 Q 50 -6 100 10 Z' : 'M0 0 H100 V3 Q 50 14 0 3 Z'} fill={color} />
      </Svg>
    </View>
  );
}

export function Caps({ children, style, muted }: { children: React.ReactNode; style?: StyleProp<TextStyle>; muted?: boolean }) {
  return <Text style={[styles.caps, muted && { color: colors.muted }, style]}>{children}</Text>;
}

export function SectionTitle({ children, sub, dark, style }: { children: string; sub?: string; dark?: boolean; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[{ alignItems: 'center', marginBottom: 18 }, style]}>
      <Text style={[styles.sectionTitle, dark && { color: colors.white }]}>{children.toUpperCase()}</Text>
      {sub ? <Text style={styles.sectionSub}>{sub.toUpperCase()}</Text> : null}
    </View>
  );
}

export function Badge({ label, icon }: { label?: string; icon?: IconName }) {
  return (
    <View style={styles.badge}>
      {icon ? <Icon name={icon} size={16} color="#9A9A9A" strokeWidth={1.2} /> : <Text style={styles.badgeText}>{label}</Text>}
    </View>
  );
}

export function PerfumeBadges({ p }: { p: Perfume }) {
  return (
    <View style={styles.badges}>
      {p.conc ? <Badge label={p.conc} /> : null}
      <Badge icon={GENDER_ICON[p.gender]} />
    </View>
  );
}

export function PrimaryButton({ label, onPress, style, disabled, light }: { label: string; onPress: () => void; style?: StyleProp<ViewStyle>; disabled?: boolean; light?: boolean }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [styles.primary, light && styles.primaryLight, (pressed || disabled) && { opacity: 0.6 }, style]}
    >
      <Text style={[styles.primaryText, light && { color: colors.ink }]}>{label.toUpperCase()}</Text>
    </Pressable>
  );
}

export function Pill({
  label,
  icon,
  onPress,
  active,
  style,
}: {
  label?: string;
  icon?: IconName;
  onPress?: () => void;
  active?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.pill, active && styles.pillActive, pressed && { opacity: 0.7 }, style]}>
      {icon ? <Icon name={icon} size={20} color={active ? colors.white : colors.ink} /> : null}
      {label ? <Text style={[styles.pillText, active && { color: colors.white }, icon && { marginLeft: 8 }]}>{label}</Text> : null}
    </Pressable>
  );
}

export function Chips<T extends string>({ options, value, onChange }: { options: { key: T; label: string }[]; value: T; onChange: (v: T) => void }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 20, gap: 8 }}>
      {options.map((o) => (
        <Pill key={o.key} label={o.label} active={o.key === value} onPress={() => onChange(o.key)} style={{ paddingVertical: 9 }} />
      ))}
    </ScrollView>
  );
}

/** Carte de liste : flacon a gauche, nom, maison, badges. */
export function PerfumeRow({ p, right, onPress, compact }: { p: Perfume; right?: React.ReactNode; onPress?: () => void; compact?: boolean }) {
  return (
    <Pressable
      onPress={onPress ?? (() => router.push(`/parfum/${p.id}`))}
      style={({ pressed }) => [styles.row, compact && styles.rowCompact, pressed && { opacity: 0.85 }]}
    >
      <View style={[styles.rowArt, compact && { width: 86, height: 104 }]}>
        <PerfumeArt perfume={p} size={compact ? 88 : 118} photoSize={compact ? 100 : 124} />
      </View>
      <View style={styles.rowBody}>
        <Text style={[styles.rowName, compact && { fontSize: 20, lineHeight: 24 }]} numberOfLines={2}>
          {p.name}
        </Text>
        <Text style={styles.rowBrand} numberOfLines={2}>
          {p.brand.toUpperCase()}
        </Text>
        <PerfumeBadges p={p} />
      </View>
      {right}
    </Pressable>
  );
}

export function NoteBubble({ note, size = 86, label = true, ring }: { note: NoteInfo; size?: number; label?: boolean; ring?: number }) {
  const lightBg = lightness(note.color) > 0.72;
  return (
    <View style={{ alignItems: 'center', width: size + 24 }}>
      <View style={{ width: size + 10, height: size + 10, alignItems: 'center', justifyContent: 'center' }}>
        {ring !== undefined && (
          <Svg width={size + 10} height={size + 10} style={StyleSheet.absoluteFill}>
            <Path
              d={arcPath((size + 10) / 2, (size + 10) / 2, (size + 6) / 2, -90, -90 + 360 * ring)}
              stroke="#BDBDBD"
              strokeWidth={1.2}
              fill="none"
            />
          </Svg>
        )}
        <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: note.color, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ fontFamily: fonts.sansMedium, fontSize: size * 0.3, color: '#FFFFFF', opacity: lightBg ? 0.92 : 1 }}>
            {note.name.slice(0, 1).toUpperCase()}
          </Text>
        </View>
      </View>
      {label && (
        <Text style={styles.noteLabel} numberOfLines={2}>
          {note.name}
        </Text>
      )}
    </View>
  );
}

export function arcPath(cx: number, cy: number, r: number, startDeg: number, endDeg: number): string {
  const rad = (d: number) => (d * Math.PI) / 180;
  const sx = cx + r * Math.cos(rad(startDeg));
  const sy = cy + r * Math.sin(rad(startDeg));
  const ex = cx + r * Math.cos(rad(endDeg));
  const ey = cy + r * Math.sin(rad(endDeg));
  const large = endDeg - startDeg > 180 ? 1 : 0;
  return `M ${sx} ${sy} A ${r} ${r} 0 ${large} 1 ${ex} ${ey}`;
}

/** Jauge demi-cercle (sillage, tenue). */
export function Gauge({ label, value, left, right }: { label: string; value: number; left: string; right: string }) {
  const w = 136;
  const r = 58;
  return (
    <View style={{ alignItems: 'center', width: w + 16 }}>
      <Svg width={w} height={r + 8}>
        <Path d={arcPath(w / 2, r + 4, r, 180, 360)} stroke="#E2E2E0" strokeWidth={4} fill="none" />
        <Path d={arcPath(w / 2, r + 4, r, 180, 180 + 180 * value)} stroke={colors.ink} strokeWidth={4} fill="none" strokeLinecap="round" />
      </Svg>
      <View style={{ position: 'absolute', top: 24, alignItems: 'center' }}>
        <Text style={styles.gaugeLabel}>{label}</Text>
        <Text style={styles.gaugeHint}>estimé</Text>
      </View>
      <View style={[styles.gaugeEnds, { width: w + 16 }]}>
        <Text style={styles.gaugeEnd}>{left.toUpperCase()}</Text>
        <Text style={styles.gaugeEnd}>{right.toUpperCase()}</Text>
      </View>
    </View>
  );
}

export function EmptyState({ icon, title, text, action }: { icon: IconName; title: string; text: string; action?: React.ReactNode }) {
  return (
    <View style={styles.empty}>
      <Icon name={icon} size={40} color={colors.faint} strokeWidth={1.1} />
      <Text style={styles.emptyTitle}>{title}</Text>
      <Text style={styles.emptyText}>{text}</Text>
      {action}
    </View>
  );
}

export const styles = StyleSheet.create({
  header: {
    backgroundColor: colors.bg,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingBottom: 8,
  },
  headerSide: { width: 56 },
  headerTitle: { flex: 1, textAlign: 'center', fontFamily: fonts.displayLight, fontSize: 26, color: colors.ink },
  caps: { fontFamily: fonts.sans, fontSize: 13, letterSpacing: 1.6, color: colors.ink },
  sectionTitle: { fontFamily: fonts.sansMedium, fontSize: 15, letterSpacing: 3, color: colors.ink },
  sectionSub: { fontFamily: fonts.sansLight, fontSize: 13, letterSpacing: 2.5, color: colors.faint, marginTop: 4 },
  badge: { backgroundColor: '#EFEFEF', paddingHorizontal: 8, height: 28, minWidth: 34, alignItems: 'center', justifyContent: 'center', marginRight: 6, marginTop: 6 },
  badgeText: { fontFamily: fonts.sans, fontSize: 11, letterSpacing: 0.6, color: '#9A9A9A' },
  badges: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 6 },
  primary: { backgroundColor: colors.ink, paddingVertical: 17, paddingHorizontal: 34, alignItems: 'center', justifyContent: 'center' },
  primaryLight: { backgroundColor: colors.white },
  primaryText: { color: colors.white, fontFamily: fonts.sansMedium, letterSpacing: 2, fontSize: 14 },
  pill: {
    backgroundColor: colors.white,
    borderRadius: 999,
    paddingHorizontal: 18,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pillActive: { backgroundColor: colors.ink },
  pillText: { fontFamily: fonts.sans, fontSize: 14, letterSpacing: 0.6, color: colors.ink },
  row: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.white, padding: 14, marginBottom: 14 },
  rowCompact: { marginBottom: 0, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.line },
  rowArt: { width: 112, height: 128, alignItems: 'center', justifyContent: 'center', backgroundColor: PHOTO_BG },
  rowBody: { flex: 1, paddingLeft: 14 },
  rowName: { fontFamily: fonts.display, fontSize: 23, lineHeight: 27, color: colors.ink },
  rowBrand: { fontFamily: fonts.sans, fontSize: 12.5, letterSpacing: 0.8, color: '#7A7A7A', marginTop: 4 },
  noteLabel: { fontFamily: fonts.sans, fontSize: 14, color: colors.ink, marginTop: 6, textAlign: 'center' },
  gaugeLabel: { fontFamily: fonts.display, fontSize: 16, color: colors.ink },
  gaugeHint: { fontFamily: fonts.sansLight, fontSize: 11, color: colors.faint, letterSpacing: 1 },
  gaugeEnds: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 4 },
  gaugeEnd: { fontFamily: fonts.sans, fontSize: 10.5, letterSpacing: 1.2, color: colors.muted },
  empty: { alignItems: 'center', paddingHorizontal: 36, paddingVertical: 48 },
  emptyTitle: { fontFamily: fonts.display, fontSize: 21, color: colors.ink, marginTop: 14, textAlign: 'center' },
  emptyText: { fontFamily: fonts.sans, fontSize: 14, color: colors.muted, marginTop: 8, textAlign: 'center', lineHeight: 20 },
});
