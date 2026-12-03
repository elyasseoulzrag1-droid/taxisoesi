import React, { forwardRef, useImperativeHandle, useLayoutEffect, useRef, useState } from 'react';
import { Animated, PanResponder, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { fonts } from '../lib/theme';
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

function SwipeDeckInner<T>({ items, keyOf, renderCard, onSwipe, allowUp, height, labels }: Props<T>, ref: React.Ref<SwipeDeckHandle>) {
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
    const to = dir === 'left' ? { x: -w * 1.4, y: 40 } : dir === 'right' ? { x: w * 1.4, y: 40 } : { x: 0, y: -h * 1.5 };
    Animated.timing(pos, { toValue: to, duration: 260, useNativeDriver: NATIVE }).start(() => {
      latest.current.onSwipe(item, dir);
    });
  });

  useImperativeHandle(ref, () => ({ swipe: fling }), [fling]);

  // Les gestionnaires ne lisent les refs que pendant le geste, jamais au rendu.
  // eslint-disable-next-line react-hooks/refs
  const [responder] = useState(() =>
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 6 || Math.abs(g.dy) > 6,
      onPanResponderMove: Animated.event([null, { dx: pos.x, dy: pos.y }], { useNativeDriver: false }),
      onPanResponderRelease: (_, g) => {
        if (g.dx > THRESHOLD || g.vx > 0.8) fling('right');
        else if (g.dx < -THRESHOLD || g.vx < -0.8) fling('left');
        else if (latest.current.allowUp && (g.dy < -THRESHOLD || g.vy < -0.8)) fling('up');
        else Animated.spring(pos, { toValue: { x: 0, y: 0 }, friction: 6, useNativeDriver: NATIVE }).start();
      },
      onPanResponderTerminate: () => {
        Animated.spring(pos, { toValue: { x: 0, y: 0 }, friction: 6, useNativeDriver: NATIVE }).start();
      },
    }),
  );

  const rotate = pos.x.interpolate({ inputRange: [-220, 0, 220], outputRange: ['-11deg', '0deg', '11deg'] });
  const likeOp = pos.x.interpolate({ inputRange: [10, 110], outputRange: [0, 1], extrapolate: 'clamp' });
  const nopeOp = pos.x.interpolate({ inputRange: [-110, -10], outputRange: [1, 0], extrapolate: 'clamp' });
  const upOp = pos.y.interpolate({ inputRange: [-110, -20], outputRange: [1, 0], extrapolate: 'clamp' });
  const nextScale = pos.x.interpolate({ inputRange: [-200, 0, 200], outputRange: [1, 0.94, 1], extrapolate: 'clamp' });

  const visible = items.slice(0, 3);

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
                style={[styles.card, { zIndex: 3, transform: [{ translateX: pos.x }, { translateY: pos.y }, { rotate }] }]}
              >
                {renderCard(item, true)}
                {labels && (
                  <>
                    <Animated.View pointerEvents="none" style={[styles.stamp, styles.stampRight, { opacity: likeOp }]}>
                      <View style={[styles.stampCircle, { backgroundColor: '#CDEEDD' }]}>
                        <Icon name="heart" size={30} />
                      </View>
                      <Text style={styles.stampText}>{labels.right}</Text>
                    </Animated.View>
                    <Animated.View pointerEvents="none" style={[styles.stamp, styles.stampLeft, { opacity: nopeOp }]}>
                      <View style={[styles.stampCircle, { backgroundColor: '#EBB0AE' }]}>
                        <Icon name="frown" size={30} />
                      </View>
                      <Text style={styles.stampText}>{labels.left}</Text>
                    </Animated.View>
                    {allowUp && labels.up && (
                      <Animated.View pointerEvents="none" style={[styles.stamp, styles.stampUp, { opacity: upOp }]}>
                        <View style={[styles.stampCircle, { backgroundColor: '#EFE3C4' }]}>
                          <Icon name="bookmark" size={28} />
                        </View>
                        <Text style={styles.stampText}>{labels.up}</Text>
                      </Animated.View>
                    )}
                  </>
                )}
              </Animated.View>
            );
          }
          return (
            <Animated.View
              key={key}
              pointerEvents="none"
              style={[
                styles.card,
                {
                  zIndex: 3 - i,
                  transform: [{ scale: i === 1 ? nextScale : 0.9 }, { translateY: i === 1 ? 10 : 20 }],
                  opacity: i === 2 ? 0.5 : 1,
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
  stampRight: { top: 40, left: 26 },
  stampLeft: { top: 40, right: 26 },
  stampUp: { bottom: 120, alignSelf: 'center', left: 0, right: 0 },
  stampCircle: { width: 76, height: 76, borderRadius: 38, alignItems: 'center', justifyContent: 'center' },
  stampText: { fontFamily: fonts.sansMedium, letterSpacing: 2, fontSize: 13, marginTop: 6, color: '#121212', backgroundColor: 'rgba(255,255,255,0.85)', paddingHorizontal: 8, paddingVertical: 2 },
});
