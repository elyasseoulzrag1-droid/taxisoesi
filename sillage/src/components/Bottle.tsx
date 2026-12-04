import React, { useId } from 'react';
import Svg, { Circle, Defs, Ellipse, G, Line, LinearGradient, Path, Rect, Stop, Text as SvgText } from 'react-native-svg';
import type { Perfume } from '../lib/db';
import { initials } from '../lib/text';

/**
 * Flacon dessine pour les parfums sans photo : verre clair, jus teinte par les notes du parfum,
 * bouchon et etiquette choisis d'apres la maison (toujours le meme dessin pour une meme maison).
 */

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
  return `#${((1 << 24) | (m(16) << 16) | (m(8) << 8) | m(0)).toString(16).slice(1)}`;
}

/** Bouchons : laque noire (le plus frequent), or, argent, bois, ceramique blanche. */
const CAPS: { base: string; light: string; dark: string }[] = [
  { base: '#151515', light: '#4A4A4A', dark: '#000000' },
  { base: '#151515', light: '#4A4A4A', dark: '#000000' },
  { base: '#151515', light: '#4A4A4A', dark: '#000000' },
  { base: '#C2A36B', light: '#EEDDB4', dark: '#8A6E3C' },
  { base: '#B7BBC0', light: '#F1F2F4', dark: '#7C8086' },
  { base: '#6B4A33', light: '#9A7458', dark: '#3F2A1C' },
  { base: '#ECEAE6', light: '#FFFFFF', dark: '#BDBAB4' },
];

interface Props {
  perfume: Pick<Perfume, 'brand' | 'name' | 'color'>;
  size?: number;
}

export function Bottle({ perfume, size = 120 }: Props) {
  const rawId = useId();
  const id = rawId.replace(/[^a-zA-Z0-9]/g, '');
  const h = hash(perfume.brand);
  const shape = h % 5;
  const cap = CAPS[(h >>> 5) % CAPS.length];
  const darkLabel = ((h >>> 9) & 3) === 0;
  // Jus : la couleur du parfum, adoucie comme a travers le verre
  const juice = mix(perfume.color, '#FFFFFF', 0.28);
  const juiceDeep = mix(perfume.color, '#2A1A10', 0.12);
  const label = initials(perfume.brand);
  const w = size * (100 / 140);

  const defs = (
    <Defs>
      <LinearGradient id={`g${id}`} x1="0" y1="0" x2="1" y2="0">
        <Stop offset="0" stopColor="#CFCFCF" stopOpacity={0.9} />
        <Stop offset="0.18" stopColor="#FFFFFF" stopOpacity={0.55} />
        <Stop offset="0.8" stopColor="#FFFFFF" stopOpacity={0.35} />
        <Stop offset="1" stopColor="#C4C4C4" stopOpacity={0.9} />
      </LinearGradient>
      <LinearGradient id={`j${id}`} x1="0" y1="0" x2="1" y2="0">
        <Stop offset="0" stopColor={juiceDeep} stopOpacity={0.92} />
        <Stop offset="0.3" stopColor={juice} stopOpacity={0.82} />
        <Stop offset="0.72" stopColor={juice} stopOpacity={0.78} />
        <Stop offset="1" stopColor={juiceDeep} stopOpacity={0.95} />
      </LinearGradient>
      <LinearGradient id={`v${id}`} x1="0" y1="0" x2="0" y2="1">
        <Stop offset="0" stopColor="#FFFFFF" stopOpacity={0.35} />
        <Stop offset="0.25" stopColor="#FFFFFF" stopOpacity={0} />
        <Stop offset="1" stopColor="#000000" stopOpacity={0.12} />
      </LinearGradient>
      <LinearGradient id={`c${id}`} x1="0" y1="0" x2="1" y2="0">
        <Stop offset="0" stopColor={cap.dark} />
        <Stop offset="0.38" stopColor={cap.light} />
        <Stop offset="0.62" stopColor={cap.base} />
        <Stop offset="1" stopColor={cap.dark} />
      </LinearGradient>
    </Defs>
  );

  /** Etiquette de maison : cadre fin, initiales, deux filets. */
  const labelBlock = (cx: number, y: number, lw: number, lh: number) => {
    const x = cx - lw / 2;
    const ink = darkLabel ? '#F4F1EA' : '#151515';
    return (
      <G>
        <Rect x={x} y={y} width={lw} height={lh} fill={darkLabel ? '#141414' : '#FBFAF7'} />
        <Rect
          x={x + 1.6}
          y={y + 1.6}
          width={lw - 3.2}
          height={lh - 3.2}
          fill="none"
          stroke={darkLabel ? '#8C8C8C' : '#9C9C9C'}
          strokeWidth={0.4}
        />
        <SvgText
          x={cx}
          y={y + lh * 0.52}
          fontSize={lh > 24 ? 8.5 : 7}
          fill={ink}
          textAnchor="middle"
          fontFamily="Jost_400Regular"
          letterSpacing={1.4}
        >
          {label}
        </SvgText>
        <Line x1={cx - 8} y1={y + lh * 0.7} x2={cx + 8} y2={y + lh * 0.7} stroke={ink} strokeOpacity={0.5} strokeWidth={0.4} />
        <Line x1={cx - 5} y1={y + lh * 0.79} x2={cx + 5} y2={y + lh * 0.79} stroke={ink} strokeOpacity={0.35} strokeWidth={0.4} />
      </G>
    );
  };

  /** Verre clair (contour, reflets) autour du jus. */
  const glass = (d: string) => (
    <G>
      <Path d={d} fill={`url(#g${id})`} />
      <Path d={d} fill={`url(#v${id})`} />
      <Path d={d} fill="none" stroke="#9E9E9E" strokeOpacity={0.55} strokeWidth={0.7} />
    </G>
  );

  let body: React.ReactNode;
  switch (shape) {
    case 0: // pave a angles coupes
      body = (
        <G>
          <Rect x={36} y={6} width={28} height={26} fill={`url(#c${id})`} />
          <Rect x={41} y={32} width={18} height={7} fill={`url(#c${id})`} opacity={0.85} />
          {glass('M24 45 L30 39 H70 L76 45 V129 L70 135 H30 L24 129 Z')}
          <Path d="M28 58 H72 V127 L67.5 131 H32.5 L28 127 Z" fill={`url(#j${id})`} />
          <Rect x={28} y={58} width={44} height={1.2} fill="#FFFFFF" opacity={0.5} />
          {labelBlock(50, 74, 30, 34)}
          <Rect x={26.5} y={48} width={2.2} height={76} fill="#FFFFFF" opacity={0.75} />
        </G>
      );
      break;
    case 1: // colonne haute
      body = (
        <G>
          <Rect x={37} y={4} width={26} height={30} fill={`url(#c${id})`} />
          {glass('M33 38 H67 V132 Q67 136 63 136 H37 Q33 136 33 132 Z')}
          <Rect x={42} y={34} width={16} height={5} fill={`url(#c${id})`} opacity={0.8} />
          <Path d="M36 52 H64 V130 Q64 133 61 133 H39 Q36 133 36 130 Z" fill={`url(#j${id})`} />
          <Rect x={36} y={52} width={28} height={1.1} fill="#FFFFFF" opacity={0.5} />
          {labelBlock(50, 76, 24, 28)}
          <Rect x={35} y={42} width={2} height={86} fill="#FFFFFF" opacity={0.75} />
        </G>
      );
      break;
    case 2: // flacon carre classique
      body = (
        <G>
          <Rect x={34} y={8} width={32} height={30} fill={`url(#c${id})`} />
          <Line x1={34} y1={30} x2={66} y2={30} stroke="#000000" strokeOpacity={0.25} strokeWidth={0.5} />
          <Rect x={42} y={38} width={16} height={6} fill={`url(#c${id})`} opacity={0.8} />
          {glass('M20 44 H80 V134 H20 Z')}
          <Rect x={24} y={56} width={52} height={74} fill={`url(#j${id})`} />
          <Rect x={24} y={56} width={52} height={1.1} fill="#FFFFFF" opacity={0.5} />
          {labelBlock(50, 72, 34, 34)}
          <Rect x={22.5} y={48} width={2.2} height={80} fill="#FFFFFF" opacity={0.75} />
        </G>
      );
      break;
    case 3: // galet rond
      body = (
        <G>
          <Rect x={40} y={10} width={20} height={26} fill={`url(#c${id})`} />
          <Rect x={43} y={36} width={14} height={10} fill={`url(#c${id})`} opacity={0.8} />
          <Circle cx={50} cy={92} r={41} fill={`url(#g${id})`} />
          <Circle cx={50} cy={92} r={41} fill={`url(#v${id})`} />
          <Circle cx={50} cy={92} r={41} fill="none" stroke="#9E9E9E" strokeOpacity={0.55} strokeWidth={0.7} />
          <Path d="M14 84 H86 A36 36 0 0 1 14 84 Z" fill={`url(#j${id})`} />
          <Rect x={14} y={84} width={72} height={1.1} fill="#FFFFFF" opacity={0.5} />
          {labelBlock(50, 80, 30, 24)}
          <Ellipse cx={24} cy={84} rx={2} ry={18} fill="#FFFFFF" opacity={0.7} />
        </G>
      );
      break;
    default: // bouteille arrondie
      body = (
        <G>
          <Path d="M37 32 C 37 14 42 5 50 5 C 58 5 63 14 63 32 Z" fill={`url(#c${id})`} />
          <Rect x={40} y={32} width={20} height={8} fill={`url(#c${id})`} opacity={0.8} />
          {glass('M30 40 H70 Q84 40 84 56 V120 Q84 136 68 136 H32 Q16 136 16 120 V56 Q16 40 30 40 Z')}
          <Path d="M20 58 H80 V119 Q80 132 67 132 H33 Q20 132 20 119 Z" fill={`url(#j${id})`} />
          <Rect x={20} y={58} width={60} height={1.1} fill="#FFFFFF" opacity={0.5} />
          {labelBlock(50, 74, 32, 32)}
          <Rect x={19} y={52} width={2.2} height={70} rx={1.1} fill="#FFFFFF" opacity={0.75} />
        </G>
      );
  }

  return (
    <Svg width={w} height={size} viewBox="0 0 100 140">
      {defs}
      <Ellipse cx={50} cy={136.5} rx={32} ry={2.6} fill="#000000" opacity={0.1} />
      {body}
    </Svg>
  );
}
