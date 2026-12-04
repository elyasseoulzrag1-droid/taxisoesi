import { router, usePathname } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
  Animated,
  Easing,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { create } from 'zustand';
import { EXAMPLES } from '../lib/sommelier';
import { colors, fonts, radius, shadow } from '../lib/theme';
import { Icon } from './Icon';
import { FadeIn, NATIVE_DRIVER, Tap } from './motion';

/** Ouverture de la fenetre du sommelier, depuis n'importe quel onglet. */
export const useSommelierUi = create<{ open: boolean; show: () => void; hide: () => void }>((set) => ({
  open: false,
  show: () => set({ open: true }),
  hide: () => set({ open: false }),
}));

/** Onglets ou la bulle flotte (Decouvrir a deja ses boutons en bas, le sommelier y est dans l'en-tete). */
const BUBBLE_TABS = new Set(['/bibliotheque', '/recherche', '/selection', '/profil']);
/** Hauteur de la barre d'onglets, hors zone de securite. */
const TAB_BAR = 62;
/** Le petit message d'accueil ne s'affiche qu'une fois par ouverture de l'app. */
let teased = false;

/** Bouton noir flottant au-dessus des onglets, avec un message qui s'annonce une fois. */
export function SommelierBubble() {
  const pathname = usePathname();
  const insets = useSafeAreaInsets();
  const show = useSommelierUi((s) => s.show);
  const visible = BUBBLE_TABS.has(pathname);
  const [tease, setTease] = useState(false);

  useEffect(() => {
    if (!visible || teased) return;
    const t = setTimeout(() => {
      teased = true;
      setTease(true);
    }, 1400);
    return () => clearTimeout(t);
  }, [visible]);

  useEffect(() => {
    if (!tease) return;
    const t = setTimeout(() => setTease(false), 9000);
    return () => clearTimeout(t);
  }, [tease]);

  if (!visible) return null;
  const bottom = TAB_BAR + Math.max(insets.bottom, 8) + 14;
  const open = () => {
    setTease(false);
    show();
  };

  return (
    <View pointerEvents="box-none" style={[styles.anchor, { bottom }]}>
      {tease ? (
        <FadeIn>
          <View style={styles.teaser}>
            <Tap onPress={open} scaleTo={0.98} style={{ flex: 1 }} accessibilityLabel="Demander au sommelier">
              <Text style={styles.teaserKicker}>Le sommelier</Text>
              <Text style={styles.teaserText}>Une envie précise ? Une note, une saison, un parfum à retrouver.</Text>
              <View style={styles.teaserCta}>
                <Text style={styles.teaserCtaText}>Demander</Text>
                <Icon name="arrow" size={14} color={colors.onDark} strokeWidth={1.4} />
              </View>
            </Tap>
            <Tap onPress={() => setTease(false)} hitSlop={10} scaleTo={0.9} accessibilityLabel="Fermer">
              <Icon name="close" size={14} color={colors.onDarkMuted} strokeWidth={1.5} />
            </Tap>
            <View style={styles.caret} />
          </View>
        </FadeIn>
      ) : null}
      <Tap onPress={open} scaleTo={0.9} style={styles.fab} accessibilityLabel="Demander au sommelier">
        <Icon name="chat" size={22} color={colors.white} strokeWidth={1.3} />
      </Tap>
    </View>
  );
}

/** Fenetre de saisie rapide : la demande ouvre l'ecran du sommelier avec les resultats. */
export function SommelierComposer() {
  const isOpen = useSommelierUi((s) => s.open);
  const hide = useSommelierUi((s) => s.hide);
  const insets = useSafeAreaInsets();
  const [text, setText] = useState('');
  const [progress] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (!isOpen) return;
    progress.setValue(0);
    Animated.timing(progress, {
      toValue: 1,
      duration: 260,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: NATIVE_DRIVER,
    }).start();
  }, [isOpen, progress]);

  if (!isOpen) return null;
  const go = (q?: string) => {
    const v = (q ?? text).trim();
    hide();
    setText('');
    router.push(v ? { pathname: '/sommelier', params: { q: v } } : '/sommelier');
  };
  const translateY = progress.interpolate({ inputRange: [0, 1], outputRange: [320, 0] });

  return (
    <Modal transparent visible animationType="none" onRequestClose={hide} statusBarTranslucent>
      <Animated.View style={[StyleSheet.absoluteFill, styles.backdrop, { opacity: progress }]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={hide} accessibilityLabel="Fermer" />
      </Animated.View>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.kav}
        pointerEvents="box-none"
      >
        <Animated.View style={[styles.card, { paddingBottom: insets.bottom + 18, transform: [{ translateY }] }]}>
          <View style={styles.cardHead}>
            <Text style={styles.kicker}>Le sommelier</Text>
            <Tap onPress={hide} hitSlop={10} scaleTo={0.9} accessibilityLabel="Fermer">
              <Icon name="close" size={18} color={colors.ink} strokeWidth={1.4} />
            </Tap>
          </View>
          <Text style={styles.title}>Que souhaitez-vous porter ?</Text>
          <View style={styles.field}>
            <TextInput
              value={text}
              onChangeText={setText}
              placeholder="Un oud framboise, sans vanille…"
              placeholderTextColor={colors.faint}
              style={styles.input}
              autoFocus
              returnKeyType="search"
              onSubmitEditing={() => go()}
              accessibilityLabel="Votre demande au sommelier"
            />
            <Tap
              onPress={() => go()}
              disabled={!text.trim()}
              scaleTo={0.92}
              style={[styles.send, !text.trim() && { opacity: 0.25 }]}
              accessibilityLabel="Demander"
            >
              <Icon name="arrow" size={18} color={colors.white} strokeWidth={1.5} />
            </Tap>
          </View>
          {EXAMPLES.slice(0, 3).map((e) => (
            <Tap key={e} onPress={() => go(e)} scaleTo={0.985} style={styles.example}>
              <Text style={styles.exampleText}>{e}</Text>
              <Icon name="arrow" size={14} color={colors.muted} strokeWidth={1.3} />
            </Tap>
          ))}
          <Tap onPress={() => go('')} scaleTo={0.97} style={styles.more} accessibilityRole="link">
            <Text style={styles.moreText}>Ouvrir le sommelier</Text>
          </Tap>
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  anchor: { position: 'absolute', right: 16, left: 16, alignItems: 'flex-end' },
  fab: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: colors.ink,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
    ...shadow,
  },
  teaser: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    width: 262,
    backgroundColor: colors.dark,
    borderRadius: radius.tile,
    paddingVertical: 14,
    paddingHorizontal: 16,
    marginBottom: 12,
    ...shadow,
  },
  caret: {
    position: 'absolute',
    right: 20,
    bottom: -6,
    width: 12,
    height: 12,
    backgroundColor: colors.dark,
    transform: [{ rotate: '45deg' }],
  },
  teaserKicker: {
    fontFamily: fonts.sansMedium,
    fontSize: 10,
    letterSpacing: 2.2,
    textTransform: 'uppercase',
    color: colors.onDarkMuted,
  },
  teaserText: {
    fontFamily: fonts.display,
    fontSize: 15,
    lineHeight: 20,
    color: colors.onDark,
    marginTop: 6,
  },
  teaserCta: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 10 },
  teaserCtaText: {
    fontFamily: fonts.sansMedium,
    fontSize: 10.5,
    letterSpacing: 2,
    textTransform: 'uppercase',
    color: colors.onDark,
  },
  backdrop: { backgroundColor: 'rgba(0,0,0,0.42)' },
  kav: { flex: 1, justifyContent: 'flex-end' },
  card: {
    backgroundColor: colors.card,
    borderTopLeftRadius: radius.sheet,
    borderTopRightRadius: radius.sheet,
    paddingHorizontal: 22,
    paddingTop: 20,
  },
  cardHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  kicker: {
    fontFamily: fonts.sansMedium,
    fontSize: 11,
    letterSpacing: 2.6,
    textTransform: 'uppercase',
    color: colors.champagne,
  },
  title: {
    fontFamily: fonts.displayLight,
    fontSize: 26,
    lineHeight: 32,
    color: colors.ink,
    marginTop: 8,
  },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 18,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: colors.ink,
    borderRadius: radius.button,
  },
  input: {
    flex: 1,
    color: colors.ink,
    fontFamily: fonts.sans,
    fontSize: 16,
    paddingHorizontal: 14,
    paddingVertical: 14,
    outlineStyle: 'none',
  } as object,
  send: {
    width: 42,
    height: 42,
    margin: 5,
    backgroundColor: colors.ink,
    borderRadius: radius.button,
    alignItems: 'center',
    justifyContent: 'center',
  },
  example: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 13,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.line,
  },
  exampleText: { flex: 1, fontFamily: fonts.display, fontSize: 15, color: colors.ink },
  more: { alignSelf: 'center', paddingVertical: 14, marginTop: 4 },
  moreText: {
    fontFamily: fonts.sansMedium,
    fontSize: 11,
    letterSpacing: 2.2,
    textTransform: 'uppercase',
    color: colors.ink,
    textDecorationLine: 'underline',
  },
});
