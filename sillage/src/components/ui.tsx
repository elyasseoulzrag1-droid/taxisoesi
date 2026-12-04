import { router } from 'expo-router';
import React, { memo, useEffect, useState } from 'react';
import {
  Animated,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import type { Gender, NoteInfo, Perfume } from '../lib/db';
import { colors, fonts, gutter, lightness, radius, softShadow } from '../lib/theme';
import { Icon, type IconName } from './Icon';
import { NATIVE_DRIVER, Tap } from './motion';
import { PerfumeArt, PHOTO_BG } from './PerfumeArt';

export const GENDER_ICON: Record<Gender, IconName> = {
  F: 'female',
  M: 'male',
  U: 'unisex',
};
export const GENDER_LABEL: Record<Gender, string> = {
  F: 'Féminin',
  M: 'Masculin',
  U: 'Unisexe',
};

function goBack() {
  if (router.canGoBack()) router.back();
  else router.replace('/');
}

/** Bouton rond (retour, fermer, actions d'en-tete). */
export function RoundIcon({
  icon,
  onPress,
  label,
  size = 40,
  color = colors.ink,
  style,
}: {
  icon: IconName;
  onPress: () => void;
  label: string;
  size?: number;
  color?: string;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <Tap
      onPress={onPress}
      hitSlop={8}
      accessibilityLabel={label}
      scaleTo={0.9}
      style={[styles.roundIcon, { width: size, height: size, borderRadius: size / 2 }, style]}
    >
      <Icon name={icon} size={size * 0.5} color={color} strokeWidth={1.6} />
    </Tap>
  );
}

/**
 * En-tete. Ecrans principaux : grand titre a gauche et sous-titre.
 * Ecrans empiles (retour) et fenetres (fermer) : titre centre entre deux boutons ronds.
 */
export function Header({
  title,
  subtitle,
  back,
  onClose,
  right,
}: {
  title: string;
  subtitle?: string;
  back?: boolean;
  onClose?: () => void;
  right?: React.ReactNode;
  /** Conserve pour compatibilite. */
  large?: boolean;
}) {
  const insets = useSafeAreaInsets();
  if (back || onClose) {
    return (
      <View style={[styles.headerCompact, { paddingTop: insets.top + 8 }]}>
        <View style={styles.headerSide}>{back ? <RoundIcon icon="back" onPress={goBack} label="Retour" /> : null}</View>
        <Text style={styles.headerCompactTitle} numberOfLines={1}>
          {title}
        </Text>
        <View style={[styles.headerSide, { alignItems: 'flex-end' }]}>
          {onClose ? <RoundIcon icon="close" onPress={onClose} label="Fermer" /> : right}
        </View>
      </View>
    );
  }
  return (
    <View style={[styles.headerLarge, { paddingTop: insets.top + 10 }]}>
      <View style={{ flex: 1 }}>
        <Text style={styles.headerTitle} numberOfLines={1}>
          {title}
        </Text>
        {subtitle ? <Text style={styles.headerSub}>{subtitle}</Text> : null}
      </View>
      {right ? <View style={styles.headerRight}>{right}</View> : null}
    </View>
  );
}

/** Ancien arrondi sous les en-tetes sombres. */
export function Curve({
  color = colors.bg,
  bg = colors.surface,
  height = 34,
  flip = false,
}: {
  color?: string;
  bg?: string;
  height?: number;
  flip?: boolean;
}) {
  return (
    <View style={{ height, backgroundColor: bg }}>
      <Svg width="100%" height={height} viewBox="0 0 100 10" preserveAspectRatio="none">
        <Path d={flip ? 'M0 10 Q 50 -6 100 10 Z' : 'M0 0 H100 V3 Q 50 14 0 3 Z'} fill={color} />
      </Svg>
    </View>
  );
}

/** Petit libelle en capitales (a utiliser avec parcimonie). */
export function Caps({
  children,
  style,
  muted,
}: {
  children: React.ReactNode;
  style?: StyleProp<TextStyle>;
  muted?: boolean;
}) {
  return <Text style={[styles.caps, muted && { color: colors.muted }, style]}>{children}</Text>;
}

export function SectionTitle({
  children,
  sub,
  dark,
  style,
  center,
  action,
}: {
  children: string;
  sub?: string;
  dark?: boolean;
  style?: StyleProp<ViewStyle>;
  center?: boolean;
  action?: { label: string; onPress: () => void };
}) {
  return (
    <View style={[styles.section, center && { alignItems: 'center' }, style]}>
      <View style={{ flex: 1, alignItems: center ? 'center' : 'flex-start' }}>
        <Text style={[styles.sectionTitle, dark && { color: colors.onDark }, center && { textAlign: 'center' }]}>
          {children}
        </Text>
        {sub ? (
          <Text style={[styles.sectionSub, dark && { color: colors.onDarkMuted }, center && { textAlign: 'center' }]}>
            {sub}
          </Text>
        ) : null}
      </View>
      {action ? (
        <Tap onPress={action.onPress} hitSlop={8} style={styles.sectionAction}>
          <Text style={styles.sectionActionText}>{action.label}</Text>
          <Icon name="chevron" size={14} color={colors.champagne} strokeWidth={1.8} />
        </Tap>
      ) : null}
    </View>
  );
}

/** Carte blanche arrondie. */
export function Card({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function Badge({ label, icon }: { label?: string; icon?: IconName }) {
  return (
    <View style={styles.badge}>
      {icon ? (
        <Icon name={icon} size={14} color={colors.muted} strokeWidth={1.3} />
      ) : (
        <Text style={styles.badgeText}>{label}</Text>
      )}
    </View>
  );
}

export function PerfumeBadges({ p }: { p: Perfume }) {
  return (
    <View style={styles.badges}>
      {p.conc ? <Badge label={p.conc.charAt(0) + p.conc.slice(1).toLowerCase()} /> : null}
      <Badge icon={GENDER_ICON[p.gender]} />
    </View>
  );
}

/** Ligne discrete : genre, concentration, famille, annee. */
export function PerfumeMeta({ p, style }: { p: Perfume; style?: StyleProp<ViewStyle> }) {
  const parts = [
    p.conc ? p.conc.charAt(0) + p.conc.slice(1).toLowerCase() : null,
    p.family,
    p.year ? String(p.year) : null,
  ].filter(Boolean);
  return (
    <View style={[styles.meta, style]}>
      <Icon name={GENDER_ICON[p.gender]} size={13} color={colors.muted} strokeWidth={1.4} />
      <Text style={styles.metaText} numberOfLines={1}>
        {parts.join(' · ')}
      </Text>
    </View>
  );
}

/** Pourcentage d'affinite avec un petit anneau. */
/** Affinite : pourcentage fin et trait de mesure, facon maison de luxe. */
export function AffinityPill({
  value,
  onDark,
  style,
  label = 'Affinité',
}: {
  value: number;
  onDark?: boolean;
  style?: StyleProp<ViewStyle>;
  label?: string;
}) {
  const v = Math.max(0, Math.min(100, Math.round(value)));
  const ink = onDark ? colors.white : colors.ink;
  return (
    <View style={[styles.affinity, style]} accessibilityLabel={`${v} % ${label.toLowerCase()}`}>
      <Text style={[styles.affinityText, { color: ink }]}>{v} %</Text>
      <View style={[styles.affinityTrack, onDark && { backgroundColor: 'rgba(255,255,255,0.25)' }]}>
        <View style={[styles.affinityFill, { width: `${v}%`, backgroundColor: onDark ? colors.white : colors.champagne }]} />
      </View>
      <Text style={[styles.affinityLabel, onDark && { color: colors.onDarkMuted }]}>{label}</Text>
    </View>
  );
}

export function PrimaryButton({
  label,
  onPress,
  style,
  disabled,
  light,
  icon,
}: {
  label: string;
  onPress: () => void;
  style?: StyleProp<ViewStyle>;
  disabled?: boolean;
  light?: boolean;
  icon?: IconName;
}) {
  return (
    <Tap onPress={onPress} disabled={disabled} style={[styles.primary, light && styles.primaryLight, style]}>
      {icon ? <Icon name={icon} size={18} color={light ? colors.ink : colors.white} strokeWidth={1.7} /> : null}
      <Text style={[styles.primaryText, light && { color: colors.ink }]}>{label}</Text>
    </Tap>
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
    <Tap onPress={onPress} scaleTo={0.94} style={[styles.pill, active && styles.pillActive, style]}>
      {icon ? <Icon name={icon} size={18} color={active ? colors.white : colors.ink} /> : null}
      {label ? (
        <Text style={[styles.pillText, active && { color: colors.white }, icon && { marginLeft: 8 }]}>{label}</Text>
      ) : null}
    </Tap>
  );
}

export function Chips<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { key: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={{ paddingHorizontal: gutter, gap: 8 }}
    >
      {options.map((o) => (
        <Pill key={o.key} label={o.label} active={o.key === value} onPress={() => onChange(o.key)} />
      ))}
    </ScrollView>
  );
}

/** Selecteur segmente avec un curseur qui glisse. */
export function Segmented<T extends string | boolean>({
  options,
  value,
  onChange,
  style,
}: {
  options: { key: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
  style?: StyleProp<ViewStyle>;
}) {
  const [w, setW] = useState(0);
  const idx = Math.max(
    0,
    options.findIndex((o) => o.key === value),
  );
  const [x] = useState(() => new Animated.Value(idx));
  useEffect(() => {
    Animated.spring(x, {
      toValue: idx,
      friction: 9,
      tension: 110,
      useNativeDriver: NATIVE_DRIVER,
    }).start();
  }, [idx, x]);
  const segW = w / options.length;
  return (
    <View style={[styles.seg, style]} onLayout={(e) => setW(e.nativeEvent.layout.width - 8)}>
      {w > 0 ? (
        <Animated.View
          style={[
            styles.segThumb,
            {
              width: segW,
              transform: [
                {
                  translateX: x.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0, segW],
                  }),
                },
              ],
            },
          ]}
        />
      ) : null}
      {options.map((o) => (
        <Pressable
          key={String(o.key)}
          style={styles.segItem}
          onPress={() => onChange(o.key)}
          accessibilityRole="tab"
          accessibilityState={{ selected: o.key === value }}
        >
          <Text style={[styles.segText, o.key === value && styles.segTextActive]} numberOfLines={1}>
            {o.label}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

/** Carte de liste : photo a gauche, nom, maison, details, affinite. */
export const PerfumeRow = memo(function PerfumeRow({
  p,
  right,
  onPress,
  compact,
  affinity,
  note,
}: {
  p: Perfume;
  right?: React.ReactNode;
  onPress?: () => void;
  compact?: boolean;
  affinity?: number;
  /** Texte libre sous le nom (ex. raison d'une suggestion). */
  note?: string;
}) {
  return (
    <Tap
      onPress={onPress ?? (() => router.push(`/parfum/${p.id}`))}
      scaleTo={0.985}
      style={[styles.row, compact && styles.rowCompact]}
    >
      <View style={[styles.rowArt, compact && styles.rowArtCompact]}>
        <PerfumeArt perfume={p} size={compact ? 70 : 92} photoSize={compact ? 84 : 112} />
      </View>
      <View style={styles.rowBody}>
        <Text style={[styles.rowName, compact && { fontSize: 17, lineHeight: 21 }]} numberOfLines={2}>
          {p.name}
        </Text>
        <Text style={styles.rowBrand} numberOfLines={1}>
          {p.brand}
        </Text>
        <PerfumeMeta p={p} style={{ marginTop: 6 }} />
        {note ? (
          <Text style={styles.rowNote} numberOfLines={2}>
            {note}
          </Text>
        ) : null}
        {affinity !== undefined ? <AffinityPill value={affinity} style={{ marginTop: 8 }} /> : null}
      </View>
      {right}
    </Tap>
  );
});

export function NoteBubble({
  note,
  size = 86,
  label = true,
  ring,
}: {
  note: NoteInfo;
  size?: number;
  label?: boolean;
  ring?: number;
}) {
  const lightBg = lightness(note.color) > 0.72;
  return (
    <View style={{ alignItems: 'center', width: size + 24 }}>
      <View
        style={{
          width: size + 10,
          height: size + 10,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {ring !== undefined && (
          <Svg width={size + 10} height={size + 10} style={StyleSheet.absoluteFill}>
            <Path
              d={arcPath((size + 10) / 2, (size + 10) / 2, (size + 6) / 2, -90, -90 + 360 * ring)}
              stroke={colors.champagne}
              strokeWidth={1.6}
              fill="none"
            />
          </Svg>
        )}
        <View
          style={{
            width: size,
            height: size,
            borderRadius: size / 2,
            backgroundColor: note.color,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Text
            style={{
              fontFamily: fonts.sansMedium,
              fontSize: size * 0.3,
              color: lightBg ? 'rgba(28,25,21,0.5)' : '#FFFFFF',
            }}
          >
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
        <Path
          d={arcPath(w / 2, r + 4, r, 180, 360)}
          stroke={colors.surfaceAlt}
          strokeWidth={5}
          fill="none"
          strokeLinecap="round"
        />
        <Path
          d={arcPath(w / 2, r + 4, r, 180, 180 + 180 * value)}
          stroke={colors.champagne}
          strokeWidth={5}
          fill="none"
          strokeLinecap="round"
        />
      </Svg>
      <View style={{ position: 'absolute', top: 26, alignItems: 'center' }}>
        <Text style={styles.gaugeLabel}>{label}</Text>
        <Text style={styles.gaugeHint}>estimé</Text>
      </View>
      <View style={[styles.gaugeEnds, { width: w + 16 }]}>
        <Text style={styles.gaugeEnd}>{left}</Text>
        <Text style={styles.gaugeEnd}>{right}</Text>
      </View>
    </View>
  );
}

export function EmptyState({
  icon,
  title,
  text,
  action,
}: {
  icon: IconName;
  title: string;
  text: string;
  action?: React.ReactNode;
}) {
  return (
    <View style={styles.empty}>
      <View style={styles.emptyIcon}>
        <Icon name={icon} size={30} color={colors.champagne} strokeWidth={1.2} />
      </View>
      <Text style={styles.emptyTitle}>{title}</Text>
      <Text style={styles.emptyText}>{text}</Text>
      {action}
    </View>
  );
}

export const styles = StyleSheet.create({
  roundIcon: {
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
    ...softShadow,
  },
  headerLarge: {
    backgroundColor: colors.bg,
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingHorizontal: gutter,
    paddingBottom: 10,
  },
  headerTitle: {
    fontFamily: fonts.displayLight,
    fontSize: 33,
    lineHeight: 40,
    color: colors.ink,
    letterSpacing: -0.3,
  },
  headerSub: {
    fontFamily: fonts.sans,
    fontSize: 14,
    color: colors.muted,
    marginTop: 2,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingBottom: 4,
  },
  headerCompact: {
    backgroundColor: 'transparent',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingBottom: 10,
  },
  headerSide: { width: 60 },
  headerCompactTitle: {
    flex: 1,
    textAlign: 'center',
    fontFamily: fonts.display,
    fontSize: 18,
    color: colors.ink,
  },
  caps: {
    fontFamily: fonts.sansMedium,
    fontSize: 11,
    letterSpacing: 2,
    color: colors.ink,
    textTransform: 'uppercase',
  },
  section: { flexDirection: 'row', alignItems: 'flex-end', marginBottom: 14 },
  // Titres de section en petites capitales espacees, a la maniere des maisons de parfum
  sectionTitle: {
    fontFamily: fonts.sansMedium,
    fontSize: 12.5,
    lineHeight: 17,
    color: colors.ink,
    letterSpacing: 2.4,
    textTransform: 'uppercase',
  },
  sectionSub: {
    fontFamily: fonts.sans,
    fontSize: 11,
    letterSpacing: 1.2,
    color: colors.muted,
    marginTop: 4,
    textTransform: 'uppercase',
  },
  sectionAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    paddingBottom: 3,
  },
  sectionActionText: {
    fontFamily: fonts.sansMedium,
    fontSize: 11,
    letterSpacing: 1.6,
    textTransform: 'uppercase',
    color: colors.ink,
  },
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.card,
    ...softShadow,
  },
  badge: {
    backgroundColor: colors.surface,
    borderRadius: 0,
    paddingHorizontal: 10,
    height: 26,
    minWidth: 30,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 6,
    marginTop: 6,
  },
  badgeText: { fontFamily: fonts.sans, fontSize: 12, color: colors.inkSoft },
  badges: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 4 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  metaText: {
    flexShrink: 1,
    fontFamily: fonts.sans,
    fontSize: 12.5,
    color: colors.muted,
  },
  affinity: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    alignSelf: 'flex-start',
  },
  affinityText: {
    fontFamily: fonts.sansMedium,
    fontSize: 12.5,
    color: colors.ink,
  },
  affinityTrack: { width: 42, height: 1.5, backgroundColor: colors.line },
  affinityFill: { height: 1.5 },
  affinityLabel: {
    fontFamily: fonts.sansMedium,
    fontSize: 9.5,
    letterSpacing: 1.6,
    textTransform: 'uppercase',
    color: colors.muted,
  },
  primary: {
    flexDirection: 'row',
    gap: 10,
    backgroundColor: colors.ink,
    borderRadius: radius.button,
    paddingVertical: 16,
    paddingHorizontal: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryLight: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.line,
  },
  primaryText: {
    color: colors.white,
    fontFamily: fonts.sansMedium,
    letterSpacing: 1.8,
    fontSize: 13,
    textTransform: 'uppercase',
  },
  pill: {
    backgroundColor: colors.card,
    borderRadius: 0,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.faint,
    paddingHorizontal: 15,
    paddingVertical: 9,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pillActive: { backgroundColor: colors.ink, borderColor: colors.ink },
  pillText: {
    fontFamily: fonts.sansMedium,
    fontSize: 11,
    letterSpacing: 1.6,
    textTransform: 'uppercase',
    color: colors.ink,
  },
  seg: {
    flexDirection: 'row',
    paddingHorizontal: 4,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.faint,
  },
  segThumb: {
    position: 'absolute',
    height: 1.5,
    bottom: -1,
    left: 4,
    backgroundColor: colors.ink,
  },
  segItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    paddingHorizontal: 10,
  },
  segText: {
    fontFamily: fonts.sansMedium,
    fontSize: 11,
    letterSpacing: 1.8,
    textTransform: 'uppercase',
    color: colors.muted,
  },
  segTextActive: { color: colors.ink },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.card,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.line,
  },
  rowCompact: { paddingVertical: 10 },
  rowArt: {
    width: 96,
    height: 116,
    borderRadius: radius.tile,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: PHOTO_BG,
    overflow: 'hidden',
  },
  rowArtCompact: { width: 72, height: 88 },
  rowBody: { flex: 1, paddingLeft: 14, paddingRight: 4 },
  rowName: {
    fontFamily: fonts.displayLight,
    fontSize: 21,
    lineHeight: 25,
    color: colors.ink,
  },
  rowBrand: {
    fontFamily: fonts.sansMedium,
    fontSize: 10.5,
    letterSpacing: 1.6,
    color: colors.muted,
    marginTop: 3,
    textTransform: 'uppercase',
  },
  rowNote: {
    fontFamily: fonts.sans,
    fontSize: 12.5,
    lineHeight: 17,
    color: colors.inkSoft,
    marginTop: 6,
  },
  noteLabel: {
    fontFamily: fonts.sans,
    fontSize: 13.5,
    color: colors.ink,
    marginTop: 6,
    textAlign: 'center',
  },
  gaugeLabel: { fontFamily: fonts.display, fontSize: 16, color: colors.ink },
  gaugeHint: { fontFamily: fonts.sans, fontSize: 11, color: colors.faint },
  gaugeEnds: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  gaugeEnd: { fontFamily: fonts.sans, fontSize: 12, color: colors.muted },
  empty: { alignItems: 'center', paddingHorizontal: 36, paddingVertical: 48 },
  emptyIcon: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: {
    fontFamily: fonts.display,
    fontSize: 21,
    color: colors.ink,
    marginTop: 16,
    textAlign: 'center',
  },
  emptyText: {
    fontFamily: fonts.sans,
    fontSize: 14.5,
    color: colors.muted,
    marginTop: 8,
    textAlign: 'center',
    lineHeight: 21,
  },
});
