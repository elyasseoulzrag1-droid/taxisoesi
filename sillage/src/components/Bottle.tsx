import React, { useId } from 'react';
import Svg, { Circle, Defs, Ellipse, G, Line, LinearGradient, Path, Rect, Stop, Text as SvgText } from 'react-native-svg';
import type { Perfume } from '../lib/db';
import { initials } from '../lib/text';

/** Flacon illustre, genere a partir de la maison (forme, bouchon) et des notes (couleur du jus). */

function hash(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function mix(a: string, b: string, t: number): string {
  const pa = parseInt(a.slice(1), 16);
  const pb = parseInt(b.slice(1), 16);
  const ch = (n: number, s: number) => (n >> s) & 255;
  const m = (s: number) => Math.round(ch(pa, s) * (1 - t) + ch(pb, s) * t);
  return `#${((1 << 24) | (m(16) << 8 * 2) | (m(8) << 8) | m(0)).toString(16).slice(1)}`;
}

const CAPS = ['#1B1B1B', '#1B1B1B', '#ABABAB', '#BCBCBC', '#555555', '#E8E8E8', '#1B1B1B'];

interface Props {
  perfume: Pick<Perfume, 'brand' | 'name' | 'color'>;
  size?: number;
}

export function Bottle({ perfume, size = 120 }: Props) {
  const rawId = useId();
  const id = rawId.replace(/[^a-zA-Z0-9]/g, '');
  const h = hash(perfume.brand);
  const shape = h % 5;
  const cap = CAPS[(h >>> 4) % CAPS.length];
  const capDark = cap === '#1B1B1B' || cap === '#555555';
  const juice = mix(perfume.color, '#D1D1D1', 0.42);
  const juiceDeep = mix(perfume.color, '#404040', 0.2);
  const label = initials(perfume.brand);
  const w = size * (100 / 140);

  const glass = (
    <Defs>
      <LinearGradient id={`j${id}`} x1="0" y1="0" x2="1" y2="0">
        <Stop offset="0" stopColor={juiceDeep} stopOpacity={0.95} />
        <Stop offset="0.35" stopColor={juice} stopOpacity={0.85} />
        <Stop offset="0.7" stopColor={juice} stopOpacity={0.75} />
        <Stop offset="1" stopColor={juiceDeep} stopOpacity={0.95} />
      </LinearGradient>
      <LinearGradient id={`c${id}`} x1="0" y1="0" x2="1" y2="0">
        <Stop offset="0" stopColor={mix(cap, '#000000', 0.25)} />
        <Stop offset="0.45" stopColor={mix(cap, '#FFFFFF', capDark ? 0.18 : 0.35)} />
        <Stop offset="1" stopColor={mix(cap, '#000000', 0.3)} />
      </LinearGradient>
    </Defs>
  );

  const labelBlock = (x: number, y: number, lw: number, lh: number, dark: boolean) => (
    <G>
      <Rect x={x} y={y} width={lw} height={lh} fill={dark ? '#141414' : '#FAFAFA'} />
      <Rect x={x + 2} y={y + 2} width={lw - 4} height={lh - 4} fill="none" stroke={dark ? '#ABABAB' : '#9A9A9A'} strokeWidth={0.5} />
      <SvgText
        x={x + lw / 2}
        y={y + lh / 2 + 2.5}
        fontSize={lh > 22 ? 8 : 6.5}
        fill={dark ? '#E6E6E6' : '#2A2A2A'}
        textAnchor="middle"
        fontFamily="Jost_500Medium"
        letterSpacing={1}
      >
        {label}
      </SvgText>
      <Line x1={x + lw / 2 - 7} y1={y + lh - 6} x2={x + lw / 2 + 7} y2={y + lh - 6} stroke={dark ? '#8C8C8C' : '#B5B5B5'} strokeWidth={0.5} />
    </G>
  );

  const highlight = (x: number, y: number, hh: number) => (
    <Rect x={x} y={y} width={3.2} height={hh} rx={1.6} fill="#FFFFFF" opacity={0.45} />
  );

  let body: React.ReactNode;
  switch (shape) {
    case 0: // facettes carrees
      body = (
        <G>
          <Path d="M30 12 L36 6 H64 L70 12 V30 H30 Z" fill={`url(#c${id})`} />
          <Rect x={33} y={30} width={34} height={8} fill={mix(cap, '#000000', 0.15)} />
          <Path d="M24 44 L30 38 H70 L76 44 V128 L70 134 H30 L24 128 Z" fill={`url(#j${id})`} />
          <Path d="M24 44 L30 38 H70 L76 44 V128 L70 134 H30 L24 128 Z" fill="none" stroke="#FFFFFF" strokeOpacity={0.55} strokeWidth={1} />
          <Path d="M29 47 L33 43 H67 L71 47 V125 L67 129 H33 L29 125 Z" fill="none" stroke="#FFFFFF" strokeOpacity={0.3} strokeWidth={0.8} />
          {labelBlock(36, 66, 28, 40, true)}
          {highlight(27, 50, 70)}
        </G>
      );
      break;
    case 1: // colonne
      body = (
        <G>
          <Rect x={38} y={6} width={24} height={30} rx={2} fill={`url(#c${id})`} />
          {[12, 18, 24, 30].map((y) => (
            <Line key={y} x1={38} y1={y} x2={62} y2={y} stroke="#000000" strokeOpacity={0.35} strokeWidth={0.6} />
          ))}
          <Rect x={34} y={36} width={32} height={98} rx={5} fill={`url(#j${id})`} />
          <Rect x={34} y={36} width={32} height={98} rx={5} fill="none" stroke="#FFFFFF" strokeOpacity={0.5} />
          {labelBlock(36, 72, 28, 26, false)}
          {highlight(37, 42, 84)}
        </G>
      );
      break;
    case 2: // flacon classique
      body = (
        <G>
          <Rect x={33} y={8} width={34} height={30} rx={1.5} fill={`url(#c${id})`} />
          <Rect x={42} y={38} width={16} height={6} fill={mix(juice, '#FFFFFF', 0.4)} />
          <Rect x={22} y={44} width={56} height={90} rx={3} fill={`url(#j${id})`} />
          <Rect x={22} y={44} width={56} height={90} rx={3} fill="none" stroke="#FFFFFF" strokeOpacity={0.55} />
          <Rect x={22} y={50} width={56} height={1} fill="#FFFFFF" opacity={0.35} />
          {labelBlock(31, 72, 38, 34, false)}
          {highlight(25, 54, 72)}
        </G>
      );
      break;
    case 3: // rond
      body = (
        <G>
          <Rect x={41} y={12} width={18} height={26} rx={3} fill={`url(#c${id})`} />
          <Rect x={44} y={38} width={12} height={10} fill={mix(juice, '#FFFFFF', 0.35)} />
          <Circle cx={50} cy={92} r={40} fill={`url(#j${id})`} />
          <Circle cx={50} cy={92} r={40} fill="none" stroke="#FFFFFF" strokeOpacity={0.55} />
          <Circle cx={50} cy={92} r={33} fill="none" stroke="#FFFFFF" strokeOpacity={0.25} />
          {labelBlock(34, 80, 32, 22, cap === '#1B1B1B')}
          <Ellipse cx={30} cy={82} rx={3} ry={14} fill="#FFFFFF" opacity={0.4} />
        </G>
      );
      break;
    default: // dome
      body = (
        <G>
          <Path d="M36 30 C 36 14 42 6 50 6 C 58 6 64 14 64 30 Z" fill={`url(#c${id})`} />
          {[38, 44, 50, 56, 62].map((x) => (
            <Line key={x} x1={x} y1={12} x2={x} y2={30} stroke="#000000" strokeOpacity={0.2} strokeWidth={0.6} />
          ))}
          <Rect x={34} y={30} width={32} height={8} rx={1} fill={mix(cap, '#000000', 0.2)} />
          <Rect x={18} y={40} width={64} height={94} rx={14} fill={`url(#j${id})`} />
          <Rect x={18} y={40} width={64} height={94} rx={14} fill="none" stroke="#FFFFFF" strokeOpacity={0.55} />
          {labelBlock(32, 70, 36, 30, cap === '#1B1B1B')}
          {highlight(23, 52, 68)}
        </G>
      );
  }

  return (
    <Svg width={w} height={size} viewBox="0 0 100 140">
      {glass}
      <Ellipse cx={50} cy={136} rx={30} ry={2.5} fill="#000000" opacity={0.08} />
      {body}
    </Svg>
  );
}
