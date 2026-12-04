import React, { useEffect, useState } from 'react';
import {
  Animated,
  Easing,
  Platform,
  Pressable,
  type GestureResponderEvent,
  type Insets,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

/** Le pilote natif n'existe pas sur le web : les animations y passent par JavaScript. */
export const NATIVE_DRIVER = Platform.OS !== 'web';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/**
 * Element touchable qui s'enfonce legerement sous le doigt puis revient avec un ressort.
 * Remplace Pressable partout ou l'on veut une reponse tactile douce.
 */
export function Tap({
  children,
  onPress,
  onLongPress,
  style,
  scaleTo = 0.97,
  disabled,
  hitSlop,
  accessibilityLabel,
  accessibilityRole = 'button',
}: {
  children: React.ReactNode;
  onPress?: (e: GestureResponderEvent) => void;
  onLongPress?: (e: GestureResponderEvent) => void;
  style?: StyleProp<ViewStyle>;
  scaleTo?: number;
  disabled?: boolean;
  hitSlop?: number | Insets;
  accessibilityLabel?: string;
  accessibilityRole?: 'button' | 'link' | 'tab' | 'none';
}) {
  const [scale] = useState(() => new Animated.Value(1));
  const to = (v: number, fast: boolean) =>
    (fast
      ? Animated.timing(scale, {
          toValue: v,
          duration: 90,
          easing: Easing.out(Easing.quad),
          useNativeDriver: NATIVE_DRIVER,
        })
      : Animated.spring(scale, {
          toValue: v,
          friction: 5,
          tension: 220,
          useNativeDriver: NATIVE_DRIVER,
        })
    ).start();
  return (
    <AnimatedPressable
      onPress={onPress}
      onLongPress={onLongPress}
      delayLongPress={380}
      disabled={disabled}
      hitSlop={hitSlop}
      accessibilityLabel={accessibilityLabel}
      accessibilityRole={accessibilityRole}
      onPressIn={() => to(scaleTo, true)}
      onPressOut={() => to(1, false)}
      style={[style, { transform: [{ scale }] }, disabled && { opacity: 0.4 }]}
    >
      {children}
    </AnimatedPressable>
  );
}

/** Apparition douce (fondu + legere montee) au premier affichage. */
export function FadeIn({
  children,
  delay = 0,
  distance = 10,
  duration = 320,
  style,
}: {
  children: React.ReactNode;
  delay?: number;
  distance?: number;
  duration?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const [progress] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const anim = Animated.timing(progress, {
      toValue: 1,
      duration,
      delay,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: NATIVE_DRIVER,
    });
    anim.start();
    return () => anim.stop();
  }, [progress, delay, duration]);
  const translateY = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [distance, 0],
  });
  return <Animated.View style={[style, { opacity: progress, transform: [{ translateY }] }]}>{children}</Animated.View>;
}

/**
 * Entree d'un ecran empile. Sur iPhone la pile native anime deja l'arrivee ;
 * sur le web (version installee, artefact) on ajoute un glissement court.
 */
export function ScreenEnter({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  const [progress] = useState(() => new Animated.Value(Platform.OS === 'web' ? 0 : 1));
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    Animated.timing(progress, {
      toValue: 1,
      duration: 260,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();
  }, [progress]);
  const translateX = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [28, 0],
  });
  return (
    <Animated.View style={[{ flex: 1 }, style, { opacity: progress, transform: [{ translateX }] }]}>
      {children}
    </Animated.View>
  );
}
