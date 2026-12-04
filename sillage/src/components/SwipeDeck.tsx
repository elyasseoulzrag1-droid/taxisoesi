import React, { forwardRef, useImperativeHandle, useLayoutEffect, useRef, useState } from 'react';
import { Animated, Easing, PanResponder, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { colors, fonts } from '../lib/theme';
import { Icon } from './Icon';

export type SwipeDir = 'left' | 'right' | 'up';

export interface SwipeDeckHandle {
  swipe: (dir: SwipeDir) => void;
}

interface Props<T> {
  items: T[];
  keyOf: (item: T) => string;
  renderCard: (item: T, isTop: boolean) => React.ReactNode;
  onSwipe: (item: T, dir: SwipeDir) => void;
  allowUp?: boolean;
  height: number;
  labels?: { left: string; right: string; up?: string };
}

// Le geste est suivi en JS : on garde le meme pilote pour toutes les animations de la carte.
const NATIVE = false;
const THRESHOLD = 110;

function SwipeDeckInner<T>(
  { items, keyOf, renderCard, onSwipe, allowUp, height, labels }: Props<T>,
  ref: React.Ref<SwipeDeckHandle>,
) {
  const { width } = useWindowDimensions();
  const [pos] = useState(() => new Animated.ValueXY());
  const busy = useRef(false);
  // Derniers props, lus uniquement dans les gestionnaires d'evenements
  const latest = useRef({ items, onSwipe, allowUp, width, height });
  useLayoutEffect(() => {
    latest.current = { items, onSwipe, allowUp, width, height };
  });

  const topKey = items.length ? keyOf(items[0]) : '';
  useLayoutEffect(() => {
    pos.setValue({ x: 0, y: 0 });
    busy.current = false;
  }, [topKey, pos]);

  const [fling] = useState(() => (dir: SwipeDir) => {
    const { items: list, width: w, height: h } = latest.current;
    const item = list[0];
    if (!item || busy.current) return;
    busy.current = true;
    const to =
      dir === 'left' ? { x: -w * 1.4, y: 40 } : dir === 'right' ? { x: w * 1.4, y: 40 } : { x: 0, y: -h * 1.5 };
    Animated.timing(pos, {
      toValue: to,
      duration: 280,
      easing: Easing.out(Easing.quad),
      useNativeDriver: NATIVE,
    }).start(() => {
      latest.current.onSwipe(item, dir);
    });
  });

  useImperativeHandle(ref, () => ({ swipe: fling }), [fling]);

  // Les gestionnaires ne lisent les refs que pendant le geste, jamais au rendu.
  // eslint-disable-next-line react-hooks/refs
  const [responder] = useState(() =>
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 6 || Math.abs(g.dy) > 6,
      onPanResponderMove: Animated.event([null, { dx: pos.x, dy: pos.y }], {
        useNativeDriver: false,
      }),
      onPanResponderRelease: (_, g) => {
        if (g.dx > THRESHOLD || g.vx > 0.8) fling('right');
        else if (g.dx < -THRESHOLD || g.vx < -0.8) fling('left');
        else if (latest.current.allowUp && (g.dy < -THRESHOLD || g.vy < -0.8)) fling('up');
        else
          Animated.spring(pos, {
            toValue: { x: 0, y: 0 },
            friction: 7,
            tension: 60,
            useNativeDriver: NATIVE,
          }).start();
      },
      onPanResponderTerminate: () => {
        Animated.spring(pos, {
          toValue: { x: 0, y: 0 },
          friction: 6,
          useNativeDriver: NATIVE,
        }).start();
      },
    }),
  );

  const rotate = pos.x.interpolate({
    inputRange: [-240, 0, 240],
    outputRange: ['-10deg', '0deg', '10deg'],
  });
  const likeOp = pos.x.interpolate({
    inputRange: [10, 100],
    outputRange: [0, 1],
    extrapolate: 'clamp',
  });
  const nopeOp = pos.x.interpolate({
    inputRange: [-100, -10],
    outputRange: [1, 0],
    extrapolate: 'clamp',
  });
  const upOp = pos.y.interpolate({
    inputRange: [-100, -20],
    outputRange: [1, 0],
    extrapolate: 'clamp',
  });
  const likeScale = pos.x.interpolate({
    inputRange: [10, 100],
    outputRange: [0.6, 1],
    extrapolate: 'clamp',
  });
  const nopeScale = pos.x.interpolate({
    inputRange: [-100, -10],
    outputRange: [1, 0.6],
    extrapolate: 'clamp',
  });
  const upScale = pos.y.interpolate({
    inputRange: [-100, -20],
    outputRange: [1, 0.6],
    extrapolate: 'clamp',
  });

  // Avancement du geste (0 au repos, 1 quand la carte du dessus est partie) :
  // les cartes suivantes montent d'un cran en continu, sans saut a la fin.
  const progress = Animated.add(
    pos.x.interpolate({
      inputRange: [-width * 0.9, 0, width * 0.9],
      outputRange: [1, 0, 1],
      extrapolate: 'clamp',
    }),
    pos.y.interpolate({
      inputRange: [-height, 0],
      outputRange: [1, 0],
      extrapolate: 'clamp',
    }),
  ).interpolate({
    inputRange: [0, 1],
    outputRange: [0, 1],
    extrapolate: 'clamp',
  });

  const visible = items.slice(0, 4);

  const stamp = (
    side: 'right' | 'left' | 'up',
    label: string,
    op: Animated.AnimatedInterpolation<number>,
    sc: Animated.AnimatedInterpolation<number>,
  ) => {
    const conf = {
      right: {
        icon: 'heartFill' as const,
        bg: colors.likeStrong,
        pos: styles.stampRight,
      },
      left: {
        icon: 'frown' as const,
        bg: colors.nopeStrong,
        pos: styles.stampLeft,
      },
      up: {
        icon: 'bookmarkFill' as const,
        bg: colors.testStrong,
        pos: styles.stampUp,
      },
    }[side];
    return (
      <Animated.View pointerEvents="none" style={[styles.stamp, conf.pos, { opacity: op, transform: [{ scale: sc }] }]}>
        <View style={[styles.stampCircle, { backgroundColor: conf.bg }]}>
          <Icon name={conf.icon} size={28} color={colors.white} strokeWidth={1.8} />
        </View>
        <Text style={styles.stampText}>{label}</Text>
      </Animated.View>
    );
  };

  return (
    <View style={{ height, width: '100%' }}>
      {visible
        .map((item, i) => {
          const key = keyOf(item);
          if (i === 0) {
            return (
              <Animated.View
                key={key}
                {...responder.panHandlers}
                style={[
                  styles.card,
                  {
                    zIndex: 4,
                    transform: [{ translateX: pos.x }, { translateY: pos.y }, { rotate }],
                  },
                ]}
              >
                {renderCard(item, true)}
                {labels && (
                  <>
                    {stamp('right', labels.right, likeOp, likeScale)}
                    {stamp('left', labels.left, nopeOp, nopeScale)}
                    {allowUp && labels.up ? stamp('up', labels.up, upOp, upScale) : null}
                  </>
                )}
              </Animated.View>
            );
          }
          // Rang visuel de la carte : i au repos, i - 1 quand la carte du dessus est partie.
          const level = progress.interpolate({
            inputRange: [0, 1],
            outputRange: [i, i - 1],
          });
          return (
            <Animated.View
              key={key}
              pointerEvents="none"
              style={[
                styles.card,
                {
                  zIndex: 4 - i,
                  opacity: level.interpolate({
                    inputRange: [0, 1.5, 2, 3],
                    outputRange: [1, 1, 0.55, 0],
                    extrapolate: 'clamp',
                  }),
                  transform: [
                    {
                      translateY: level.interpolate({
                        inputRange: [0, 3],
                        outputRange: [0, 36],
                      }),
                    },
                    {
                      scale: level.interpolate({
                        inputRange: [0, 3],
                        outputRange: [1, 0.85],
                      }),
                    },
                  ],
                },
              ]}
            >
              {renderCard(item, false)}
            </Animated.View>
          );
        })
        .reverse()}
    </View>
  );
}

export const SwipeDeck = forwardRef(SwipeDeckInner) as <T>(
  p: Props<T> & { ref?: React.Ref<SwipeDeckHandle> },
) => React.ReactElement;

const styles = StyleSheet.create({
  card: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  stamp: { position: 'absolute', alignItems: 'center' },
  stampRight: { top: 36, left: 24 },
  stampLeft: { top: 36, right: 24 },
  stampUp: { bottom: 230, alignSelf: 'center', left: 0, right: 0 },
  stampCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    borderColor: colors.white,
  },
  stampText: {
    fontFamily: fonts.sansMedium,
    letterSpacing: 0.4,
    fontSize: 13,
    marginTop: 8,
    color: colors.ink,
    backgroundColor: 'rgba(255,255,255,0.92)',
    borderRadius: 999,
    overflow: 'hidden',
    paddingHorizontal: 12,
    paddingVertical: 4,
  },
});
