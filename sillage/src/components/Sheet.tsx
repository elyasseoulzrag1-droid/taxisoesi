import React, { useEffect, useState } from 'react';
import { Animated, Easing, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, fonts, radius } from '../lib/theme';
import { Icon, type IconName } from './Icon';
import { NATIVE_DRIVER, Tap } from './motion';

export interface SheetOption {
  label: string;
  icon?: IconName;
  danger?: boolean;
  onPress: () => void;
}

/**
 * Feuille d'actions qui monte du bas de l'ecran (fonctionne aussi sur le web,
 * ou les alertes a plusieurs boutons n'existent pas).
 */
export function ActionSheet({
  visible,
  title,
  subtitle,
  header,
  options,
  onClose,
}: {
  visible: boolean;
  title?: string;
  subtitle?: string;
  header?: React.ReactNode;
  options: SheetOption[];
  onClose: () => void;
}) {
  const insets = useSafeAreaInsets();
  const [progress] = useState(() => new Animated.Value(0));
  const [mounted, setMounted] = useState(visible);
  if (visible && !mounted) setMounted(true);

  useEffect(() => {
    if (!visible) return;
    progress.setValue(0);
    Animated.timing(progress, {
      toValue: 1,
      duration: 260,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: NATIVE_DRIVER,
    }).start();
  }, [visible, progress]);

  const close = (then?: () => void) => {
    Animated.timing(progress, {
      toValue: 0,
      duration: 180,
      easing: Easing.in(Easing.quad),
      useNativeDriver: NATIVE_DRIVER,
    }).start(() => {
      setMounted(false);
      onClose();
      then?.();
    });
  };

  if (!mounted) return null;
  const translateY = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [360, 0],
  });

  return (
    <Modal transparent visible animationType="none" onRequestClose={() => close()} statusBarTranslucent>
      <Animated.View style={[StyleSheet.absoluteFill, styles.backdrop, { opacity: progress }]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={() => close()} accessibilityLabel="Fermer" />
      </Animated.View>
      <Animated.View style={[styles.sheet, { paddingBottom: insets.bottom + 14, transform: [{ translateY }] }]}>
        <View style={styles.grabber} />
        {header}
        {title ? (
          <Text style={styles.title} numberOfLines={2}>
            {title}
          </Text>
        ) : null}
        {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
        <View style={{ marginTop: 10 }}>
          {options.map((o) => (
            <Tap key={o.label} scaleTo={0.98} style={styles.option} onPress={() => close(o.onPress)}>
              {o.icon ? (
                <View style={[styles.optionIcon, o.danger && { backgroundColor: colors.nope }]}>
                  <Icon name={o.icon} size={19} color={o.danger ? colors.nopeStrong : colors.ink} strokeWidth={1.6} />
                </View>
              ) : null}
              <Text style={[styles.optionText, o.danger && { color: colors.nopeStrong }]}>{o.label}</Text>
            </Tap>
          ))}
        </View>
        <Tap style={styles.cancel} onPress={() => close()} scaleTo={0.98}>
          <Text style={styles.cancelText}>Annuler</Text>
        </Tap>
      </Animated.View>
    </Modal>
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
    paddingHorizontal: 18,
    paddingTop: 10,
  },
  grabber: {
    alignSelf: 'center',
    width: 40,
    height: 5,
    borderRadius: 3,
    backgroundColor: colors.surfaceAlt,
    marginBottom: 12,
  },
  title: {
    fontFamily: fonts.display,
    fontSize: 20,
    color: colors.ink,
    textAlign: 'center',
    paddingHorizontal: 12,
  },
  subtitle: {
    fontFamily: fonts.sans,
    fontSize: 13.5,
    color: colors.muted,
    textAlign: 'center',
    marginTop: 3,
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: colors.card,
    borderRadius: radius.tile,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginTop: 8,
  },
  optionIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionText: {
    flex: 1,
    fontFamily: fonts.sans,
    fontSize: 16,
    color: colors.ink,
  },
  cancel: { alignItems: 'center', paddingVertical: 15, marginTop: 10 },
  cancelText: {
    fontFamily: fonts.sansMedium,
    fontSize: 15.5,
    color: colors.muted,
  },
});
