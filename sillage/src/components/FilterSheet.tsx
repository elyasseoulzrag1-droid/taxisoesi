import React, { useEffect, useMemo, useState } from 'react';
import {
  Animated,
  Easing,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { type Gender, getDb } from '../lib/db';
import { countMatches, ERA_LABEL } from '../lib/filters';
import { TIER_LABEL, TIER_RANGE, type Tier } from '../lib/prices';
import { isKnown } from '../lib/niche';
import { DEFAULT_DECK_FILTERS, type DeckFilters, type Era, type NicheMode } from '../lib/store';
import { plural } from '../lib/text';
import { colors, fonts, radius } from '../lib/theme';
import { Icon, type IconName } from './Icon';
import { NATIVE_DRIVER, Tap } from './motion';
import { PrimaryButton, Segmented } from './ui';

const NICHE_OPTIONS: { key: NicheMode; label: string }[] = [
  { key: 'boost', label: 'Sélection' },
  { key: 'only', label: 'Niche seule' },
  { key: 'all', label: 'Tout' },
];

const NICHE_HELP: Record<NicheMode, string> = {
  boost: 'La sélection Sillage : maisons de niche et collections privées des grandes maisons.',
  only: 'Uniquement des maisons de niche indépendantes.',
  all: 'Toutes les maisons, grandes marques comprises, classées par affinité.',
};

const GENDERS: { key: Gender; label: string; icon: IconName }[] = [
  { key: 'F', label: 'Femme', icon: 'female' },
  { key: 'M', label: 'Homme', icon: 'male' },
  { key: 'U', label: 'Mixte', icon: 'unisex' },
];

const SEASONS: { key: DeckFilters['seasons'][number]; label: string; icon: IconName }[] = [
  { key: 'chaudes', label: 'Beaux jours', icon: 'sun' },
  { key: 'froides', label: 'Saison froide', icon: 'snow' },
];

const USAGES: { key: DeckFilters['usages'][number]; label: string; icon: IconName }[] = [
  { key: 'bureau', label: 'Journée', icon: 'briefcase' },
  { key: 'sortir', label: 'Soirée', icon: 'glass' },
];

function toggle<T>(list: T[], v: T): T[] {
  return list.includes(v) ? list.filter((x) => x !== v) : [...list, v];
}

/** Panneau des filtres du paquet « Decouvrir ». Les choix ne s'appliquent qu'au bouton final. */
export function FilterSheet({
  visible,
  value,
  onApply,
  onClose,
}: {
  visible: boolean;
  value: DeckFilters;
  onApply: (f: DeckFilters) => void;
  onClose: () => void;
}) {
  const db = getDb();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const [draft, setDraft] = useState(value);
  const [progress] = useState(() => new Animated.Value(0));
  const [mounted, setMounted] = useState(visible);
  if (visible && !mounted) {
    // Ouverture : on repart des filtres en vigueur.
    setMounted(true);
    setDraft(value);
  }

  useEffect(() => {
    if (!visible) return;
    progress.setValue(0);
    Animated.timing(progress, {
      toValue: 1,
      duration: 280,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: NATIVE_DRIVER,
    }).start();
  }, [visible, progress]);

  const total = useMemo(() => (mounted ? countMatches(db, draft, isKnown) : 0), [db, draft, mounted]);

  const close = (then?: () => void) => {
    Animated.timing(progress, {
      toValue: 0,
      duration: 200,
      easing: Easing.in(Easing.quad),
      useNativeDriver: NATIVE_DRIVER,
    }).start(() => {
      setMounted(false);
      onClose();
      then?.();
    });
  };

  if (!mounted) return null;
  const translateY = progress.interpolate({ inputRange: [0, 1], outputRange: [height * 0.9, 0] });
  const set = (patch: Partial<DeckFilters>) => setDraft((d) => ({ ...d, ...patch }));

  return (
    <Modal transparent visible animationType="none" onRequestClose={() => close()} statusBarTranslucent>
      <Animated.View style={[StyleSheet.absoluteFill, styles.backdrop, { opacity: progress }]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={() => close()} accessibilityLabel="Fermer" />
      </Animated.View>
      <Animated.View style={[styles.sheet, { maxHeight: height * 0.9, transform: [{ translateY }] }]}>
        <View style={styles.grabber} />
        <View style={styles.head}>
          <Text style={styles.title}>Filtres</Text>
          <Tap onPress={() => setDraft(DEFAULT_DECK_FILTERS)} hitSlop={10} scaleTo={0.94}>
            <Text style={styles.reset}>Tout effacer</Text>
          </Tap>
        </View>

        <ScrollView contentContainerStyle={{ paddingBottom: 12 }} showsVerticalScrollIndicator={false}>
          <Section title="Parfumerie de niche" sub="Maisons indépendantes et de création">
            <Segmented
              options={NICHE_OPTIONS}
              value={draft.niche}
              onChange={(niche) => set({ niche })}
              style={{ width: '100%' }}
            />
            <Text style={styles.help}>{NICHE_HELP[draft.niche]}</Text>
          </Section>

          <Section title="Pour">
            {GENDERS.map((g) => (
              <Choice
                key={g.key}
                label={g.label}
                icon={g.icon}
                active={draft.genders.includes(g.key)}
                onPress={() => set({ genders: toggle(draft.genders, g.key) })}
              />
            ))}
          </Section>

          <Section title="Familles">
            {db.families.map((f, i) => (
              <Choice
                key={f}
                label={f}
                active={draft.families.includes(i)}
                onPress={() => set({ families: toggle(draft.families, i) })}
              />
            ))}
          </Section>

          <Section title="Budget" sub="Prix estimé d'un flacon de 100 ml">
            {([1, 2, 3, 4] as Tier[]).map((t) => (
              <Choice
                key={t}
                label={TIER_LABEL[t]}
                sub={TIER_RANGE[t]}
                active={draft.tiers.includes(t)}
                onPress={() => set({ tiers: toggle(draft.tiers, t) })}
              />
            ))}
          </Section>

          <Section title="Saison">
            {SEASONS.map((s) => (
              <Choice
                key={s.key}
                label={s.label}
                icon={s.icon}
                active={draft.seasons.includes(s.key)}
                onPress={() => set({ seasons: toggle(draft.seasons, s.key) })}
              />
            ))}
          </Section>

          <Section title="Moment">
            {USAGES.map((u) => (
              <Choice
                key={u.key}
                label={u.label}
                icon={u.icon}
                active={draft.usages.includes(u.key)}
                onPress={() => set({ usages: toggle(draft.usages, u.key) })}
              />
            ))}
          </Section>

          <Section title="Époque">
            {(Object.keys(ERA_LABEL) as Era[]).map((e) => (
              <Choice
                key={e}
                label={ERA_LABEL[e]}
                active={draft.eras.includes(e)}
                onPress={() => set({ eras: toggle(draft.eras, e) })}
              />
            ))}
          </Section>
        </ScrollView>

        <View style={[styles.footer, { paddingBottom: insets.bottom + 14 }]}>
          <PrimaryButton
            label={total > 0 ? `Voir ${plural(total, 'parfum', 'parfums')}` : 'Aucun parfum ne correspond'}
            disabled={total === 0}
            onPress={() => close(() => onApply(draft))}
          />
        </View>
      </Animated.View>
    </Modal>
  );
}

function Section({ title, sub, children }: { title: string; sub?: string; children: React.ReactNode }) {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {sub ? <Text style={styles.sectionSub}>{sub}</Text> : null}
      <View style={styles.choices}>{children}</View>
    </View>
  );
}

function Choice({
  label,
  sub,
  icon,
  active,
  onPress,
}: {
  label: string;
  sub?: string;
  icon?: IconName;
  active: boolean;
  onPress: () => void;
}) {
  return (
    <Tap
      onPress={onPress}
      scaleTo={0.94}
      style={[styles.choice, active && styles.choiceOn]}
      accessibilityRole="button"
      accessibilityLabel={active ? `${label}, choisi` : label}
    >
      {icon ? <Icon name={icon} size={16} color={active ? colors.white : colors.inkSoft} strokeWidth={1.6} /> : null}
      <View>
        <Text style={[styles.choiceText, active && { color: colors.white }]}>{label}</Text>
        {sub ? <Text style={[styles.choiceSub, active && { color: 'rgba(255,255,255,0.75)' }]}>{sub}</Text> : null}
      </View>
    </Tap>
  );
}

const styles = StyleSheet.create({
  backdrop: { backgroundColor: 'rgba(25,25,25,0.38)' },
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: colors.bg,
    borderTopLeftRadius: radius.sheet,
    borderTopRightRadius: radius.sheet,
    paddingHorizontal: 20,
    paddingTop: 10,
  },
  grabber: {
    alignSelf: 'center',
    width: 40,
    height: 5,
    borderRadius: 3,
    backgroundColor: colors.surfaceAlt,
    marginBottom: 10,
  },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 },
  title: { fontFamily: fonts.display, fontSize: 24, color: colors.ink },
  reset: { fontFamily: fonts.sansMedium, fontSize: 14, color: colors.champagne },
  section: { marginTop: 18 },
  sectionTitle: { fontFamily: fonts.sansMedium, fontSize: 15, color: colors.ink },
  sectionSub: { fontFamily: fonts.sans, fontSize: 12.5, color: colors.muted, marginTop: 2 },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 },
  help: { fontFamily: fonts.sans, fontSize: 12.5, color: colors.muted, marginTop: 8, width: '100%' },
  choice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.card,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.line,
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  choiceOn: { backgroundColor: colors.ink, borderColor: colors.ink },
  choiceText: { fontFamily: fonts.sans, fontSize: 14, color: colors.ink },
  choiceSub: { fontFamily: fonts.sans, fontSize: 11, color: colors.muted, marginTop: 1 },
  footer: {
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.line,
    marginHorizontal: -20,
    paddingHorizontal: 20,
    backgroundColor: colors.bg,
  },
});
