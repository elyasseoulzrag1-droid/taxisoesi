import React, { useLayoutEffect, useRef, useState } from 'react';
import { PanResponder, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Line, Polygon } from 'react-native-svg';
import { AXES } from '../lib/db';
import { alpha, colors, fonts } from '../lib/theme';
import { AXIS_ICONS, Icon } from './Icon';

const angle = (i: number) => ((-90 + i * 45) * Math.PI) / 180;

/** Couleur de chaque axe (agrumes, animales, boisees, epicees, florales, fruitees, sucrees, vertes). */
export const AXIS_COLORS = ['#E5CF62', '#A88E72', '#7E7454', '#C9705F', '#E3A3AE', '#E7A86B', '#C48E8E', '#8DBE84'];

interface Props {
  values: number[];
  size?: number;
  variant?: 'dark' | 'light';
  onChange?: (values: number[]) => void;
  /** Second profil en pointilles (ex. gouts declares face aux gouts appris). */
  compare?: number[];
  /** Affiche les libelles des axes (par defaut oui). */
  labels?: boolean;
}

export function Radar({ values, size = 300, variant = 'dark', onChange, compare, labels = true }: Props) {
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
  const comparePoly = compare ? compare.map((v, i) => pt(i, Math.max(0.03, v)).join(',')).join(' ') : null;
  const ring = dark ? 'rgba(255,255,255,0.22)' : colors.line;
  const stroke = dark ? colors.onDark : colors.champagne;
  const fill = dark ? 'rgba(246,241,234,0.22)' : alpha(colors.champagne, 0.22);
  const labelColor = dark ? colors.onDark : colors.inkSoft;

  return (
    <View style={{ width: size, height: size }}>
      <Svg width={size} height={size}>
        {!dark && <Circle cx={c} cy={c} r={R} fill={colors.bg} />}
        <Circle cx={c} cy={c} r={R} stroke={ring} strokeWidth={1} fill="none" />
        {[0.75, 0.5, 0.25].map((k) => (
          <Circle key={k} cx={c} cy={c} r={R * k} stroke={ring} strokeWidth={0.8} strokeDasharray="3,4" fill="none" />
        ))}
        {AXES.map((_, i) => {
          const [x, y] = pt(i, 1);
          return <Line key={i} x1={c} y1={c} x2={x} y2={y} stroke={ring} strokeWidth={0.8} />;
        })}
        {AXES.map((_, i) => {
          const [x, y] = pt(i, 1);
          return <Circle key={`e${i}`} cx={x} cy={y} r={3.2} fill={AXIS_COLORS[i]} />;
        })}
        {comparePoly ? (
          <Polygon
            points={comparePoly}
            fill="none"
            stroke={dark ? 'rgba(246,241,234,0.55)' : colors.faint}
            strokeWidth={1.2}
            strokeDasharray="4,4"
          />
        ) : null}
        <Polygon points={poly} fill={fill} stroke={stroke} strokeWidth={1.6} strokeLinejoin="round" />
        {values.map((v, i) => {
          const [x, y] = pt(i, Math.max(0.03, v));
          return (
            <Circle
              key={`p${i}`}
              cx={x}
              cy={y}
              r={onChange ? 9 : 3.6}
              fill={onChange ? colors.white : stroke}
              stroke={stroke}
              strokeWidth={onChange ? 1.4 : 0}
            />
          );
        })}
      </Svg>

      {labels &&
        AXES.map((name, i) => {
          const lx = c + Math.cos(angle(i)) * (R + size * 0.12);
          const ly = c + Math.sin(angle(i)) * (R + size * 0.12);
          return (
            <View key={name} pointerEvents="none" style={[styles.label, { left: lx - 50, top: ly - (dark ? 22 : 18) }]}>
              <Icon
                name={AXIS_ICONS[i]}
                size={dark ? 20 : 18}
                color={dark ? labelColor : AXIS_COLORS[i]}
                strokeWidth={1.3}
              />
              <Text style={[styles.text, { color: labelColor }]}>{name}</Text>
            </View>
          );
        })}

      {onChange && <View style={StyleSheet.absoluteFill} {...responder.panHandlers} />}
    </View>
  );
}

const styles = StyleSheet.create({
  label: { position: 'absolute', width: 100, alignItems: 'center' },
  text: {
    fontFamily: fonts.sans,
    fontSize: 12.5,
    marginTop: 2,
    letterSpacing: 0.2,
  },
});
