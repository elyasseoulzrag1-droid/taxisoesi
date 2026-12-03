import React, { useLayoutEffect, useRef, useState } from 'react';
import { PanResponder, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Line, Polygon } from 'react-native-svg';
import { AXES } from '../lib/db';
import { colors, fonts } from '../lib/theme';
import { AXIS_ICONS, Icon } from './Icon';

const angle = (i: number) => ((-90 + i * 45) * Math.PI) / 180;

const AXIS_COLORS = ['#EFE7A8', '#C8B8A0', '#8A8160', '#C97268', '#EFC4C4', '#E9D3B0', '#C9A1A4', '#C4E5C0'];

interface Props {
  values: number[];
  size?: number;
  variant?: 'dark' | 'light';
  onChange?: (values: number[]) => void;
}

export function Radar({ values, size = 300, variant = 'dark', onChange }: Props) {
  const dark = variant === 'dark';
  const c = size / 2;
  const R = size * 0.3;
  const pt = (i: number, v: number) => [c + Math.cos(angle(i)) * R * v, c + Math.sin(angle(i)) * R * v];

  // Derniers props, lus uniquement pendant le geste
  const latest = useRef({ values, onChange, size });
  useLayoutEffect(() => {
    latest.current = { values, onChange, size };
  });
  const axisRef = useRef(0);

  // Les gestionnaires ne lisent les refs que pendant le geste, jamais au rendu.
  // eslint-disable-next-line react-hooks/refs
  const [responder] = useState(() => {
    const geo = () => {
      const s = latest.current.size;
      return { c: s / 2, R: s * 0.3 };
    };
    const update = (x: number, y: number) => {
      const { onChange: cb, values: vals } = latest.current;
      if (!cb) return;
      const { c: cc, R: rr } = geo();
      const i = axisRef.current;
      // projection sur l'axe
      const proj = (x - cc) * Math.cos(angle(i)) + (y - cc) * Math.sin(angle(i));
      const v = Math.max(0.05, Math.min(1, proj / rr));
      const next = [...vals];
      next[i] = Math.round(v * 100) / 100;
      cb(next);
    };
    return PanResponder.create({
      onStartShouldSetPanResponder: () => !!latest.current.onChange,
      onMoveShouldSetPanResponder: () => !!latest.current.onChange,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (e) => {
        const { locationX, locationY } = e.nativeEvent;
        const { c: cc } = geo();
        const a = Math.atan2(locationY - cc, locationX - cc);
        let best = 0;
        let bestD = Infinity;
        for (let i = 0; i < 8; i++) {
          let d = Math.abs(a - angle(i));
          if (d > Math.PI) d = 2 * Math.PI - d;
          if (d < bestD) {
            bestD = d;
            best = i;
          }
        }
        axisRef.current = best;
        update(locationX, locationY);
      },
      onPanResponderMove: (e) => update(e.nativeEvent.locationX, e.nativeEvent.locationY),
    });
  });

  const poly = values.map((v, i) => pt(i, Math.max(0.03, v)).join(',')).join(' ');
  const ring = dark ? 'rgba(255,255,255,0.45)' : '#E2E2E2';
  const fill = dark ? 'rgba(255,255,255,0.28)' : 'rgba(110,110,110,0.75)';
  const labelColor = dark ? colors.white : colors.ink;

  return (
    <View style={{ width: size, height: size }}>
      <Svg width={size} height={size}>
        {!dark && <Circle cx={c} cy={c} r={R} fill="#FFFFFF" />}
        <Circle cx={c} cy={c} r={R} stroke={ring} strokeWidth={1} fill="none" />
        {[0.75, 0.5, 0.25].map((k) => (
          <Circle key={k} cx={c} cy={c} r={R * k} stroke={ring} strokeWidth={0.8} strokeDasharray={dark ? '5,5' : undefined} fill="none" />
        ))}
        {AXES.map((_, i) => {
          const [x, y] = pt(i, 1);
          return <Line key={i} x1={c} y1={c} x2={x} y2={y} stroke={ring} strokeWidth={0.8} />;
        })}
        {dark &&
          AXES.map((_, i) => {
            const [x, y] = pt(i, 1);
            return <Circle key={`e${i}`} cx={x} cy={y} r={4.5} stroke={ring} strokeWidth={1} fill={colors.dark} />;
          })}
        <Polygon points={poly} fill={fill} stroke={dark ? '#FFFFFF' : '#5A5A5A'} strokeWidth={1.4} />
        {values.map((v, i) => {
          const [x, y] = pt(i, Math.max(0.03, v));
          return (
            <Circle
              key={`p${i}`}
              cx={x}
              cy={y}
              r={onChange ? 9 : 5}
              fill="#FFFFFF"
              stroke={dark ? '#FFFFFF' : '#6A6A6A'}
              strokeWidth={onChange ? 1.2 : 0}
            />
          );
        })}
      </Svg>

      {AXES.map((name, i) => {
        const lx = c + Math.cos(angle(i)) * (R + size * 0.12);
        const ly = c + Math.sin(angle(i)) * (R + size * 0.12);
        return (
          <View key={name} pointerEvents="none" style={[styles.label, { left: lx - 50, top: ly - (dark ? 26 : 20) }]}>
            {dark ? (
              <Icon name={AXIS_ICONS[i]} size={22} color={labelColor} strokeWidth={1.1} />
            ) : (
              <View style={[styles.swatch, { backgroundColor: AXIS_COLORS[i] }]} />
            )}
            <Text style={[dark ? styles.textDark : styles.textLight, { color: labelColor }]}>{dark ? name : name.toUpperCase()}</Text>
          </View>
        );
      })}

      {onChange && <View style={StyleSheet.absoluteFill} {...responder.panHandlers} />}
    </View>
  );
}

const styles = StyleSheet.create({
  label: { position: 'absolute', width: 100, alignItems: 'center' },
  swatch: { width: 12, height: 12, marginBottom: 6 },
  textDark: { fontFamily: fonts.sansMedium, fontSize: 13, marginTop: 2, letterSpacing: 0.3 },
  textLight: { fontFamily: fonts.sans, fontSize: 12, letterSpacing: 0.6 },
});
