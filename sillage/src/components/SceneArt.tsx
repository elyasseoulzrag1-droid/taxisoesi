import React, { useId } from 'react';
import Svg, { Circle, Defs, Ellipse, G, Line, LinearGradient, Path, Polygon, RadialGradient, Rect, Stop } from 'react-native-svg';
import type { SceneKind } from '../lib/scents';

/** Illustrations des cartes d'odeurs (vectorielles, originales). */

function rand(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export function SceneArt({ kind, width, height }: { kind: SceneKind; width: number; height: number }) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const g = (n: string) => `${n}${uid}`;
  const r = rand(kind.length * 7919 + kind.charCodeAt(0));
  let art: React.ReactNode = null;

  switch (kind) {
    case 'mer':
      art = (
        <G>
          <Defs>
            <LinearGradient id={g('sky')} x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor="#E5E5E5" />
              <Stop offset="1" stopColor="#C5C5C5" />
            </LinearGradient>
            <LinearGradient id={g('sea')} x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor="#8E8E8E" />
              <Stop offset="1" stopColor="#4D4D4D" />
            </LinearGradient>
          </Defs>
          <Rect width="100" height="100" fill={`url(#${g('sky')})`} />
          <Circle cx="24" cy="24" r="9" fill="#FFFFFF" opacity={0.7} />
          <Rect y="44" width="100" height="56" fill={`url(#${g('sea')})`} />
          <Path d="M58 44 L66 30 L74 33 L82 22 L92 26 L100 20 V100 H70 L76 70 L64 58 Z" fill="#4E4E4E" />
          <Path d="M64 58 L76 70 L70 100 H58 L62 80 Z" fill="#656565" />
          {[52, 60, 69, 79, 90].map((y, i) => (
            <Path
              key={y}
              d={`M0 ${y} Q 12 ${y - 2.5} 24 ${y} T 48 ${y} T 72 ${y} T 96 ${y}`}
              stroke="#FFFFFF"
              strokeOpacity={0.25 + i * 0.08}
              strokeWidth={0.8 + i * 0.15}
              fill="none"
            />
          ))}
        </G>
      );
      break;
    case 'foret':
      art = (
        <G>
          <Defs>
            <LinearGradient id={g('mist')} x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor="#E3E3E3" />
              <Stop offset="0.6" stopColor="#8F8F8F" />
              <Stop offset="1" stopColor="#333333" />
            </LinearGradient>
          </Defs>
          <Rect width="100" height="100" fill={`url(#${g('mist')})`} />
          <Polygon points="78,0 100,0 60,100 30,100" fill="#FFFFFF" opacity={0.18} />
          {Array.from({ length: 11 }).map((_, i) => {
            const x = 4 + i * 9 + r() * 4;
            const w = 0.8 + r() * 1.6;
            const op = 0.45 + r() * 0.5;
            return (
              <G key={i} opacity={op}>
                <Rect x={x} y={0} width={w} height={82} fill="#262626" />
                <Line x1={x} y1={20 + r() * 20} x2={x - 6 - r() * 6} y2={10 + r() * 10} stroke="#262626" strokeWidth={0.6} />
                <Line x1={x + w} y1={28 + r() * 20} x2={x + 7 + r() * 6} y2={16 + r() * 10} stroke="#262626" strokeWidth={0.6} />
              </G>
            );
          })}
          {Array.from({ length: 40 }).map((_, i) => {
            const x = r() * 100;
            const y = 78 + r() * 22;
            return <Path key={`f${i}`} d={`M${x} ${y} q ${2 + r() * 3} ${-4 - r() * 4} ${5 + r() * 4} ${-2}`} stroke={r() > 0.5 ? '#757575' : '#4C4C4C'} strokeWidth={0.9} fill="none" />;
          })}
        </G>
      );
      break;
    case 'jasmin':
      art = (
        <G>
          <Rect width="100" height="100" fill="#0E0E0E" />
          {[
            [34, 44, 22, 0],
            [76, 30, 15, 20],
            [80, 82, 17, -15],
            [14, 86, 12, 30],
          ].map(([cx, cy, s, rot], k) => (
            <G key={k} transform={`translate(${cx} ${cy}) rotate(${rot})`}>
              {Array.from({ length: 5 }).map((_, i) => (
                <Ellipse key={i} cx={0} cy={-s * 0.55} rx={s * 0.36} ry={s * 0.6} fill="#F5F5F5" stroke="#D6D6D6" strokeWidth={0.3} transform={`rotate(${i * 72})`} />
              ))}
              <Circle r={s * 0.16} fill="#AAAAAA" />
              {Array.from({ length: 9 }).map((_, i) => (
                <Circle key={`s${i}`} cx={Math.cos(i * 0.7) * s * 0.22} cy={Math.sin(i * 0.7) * s * 0.22} r={s * 0.05} fill="#BEBEBE" />
              ))}
            </G>
          ))}
        </G>
      );
      break;
    case 'rose':
      art = (
        <G>
          <Rect width="100" height="100" fill="#0D0D0D" />
          {[
            [40, 52, 26],
            [80, 34, 16],
            [12, 24, 13],
            [84, 86, 14],
          ].map(([cx, cy, s], k) => (
            <G key={k}>
              <Circle cx={cx} cy={cy} r={s} fill="#2C2C2C" />
              {Array.from({ length: 6 }).map((_, i) => {
                const rr = s * (1 - i * 0.15);
                const a = i * 55;
                return (
                  <Path
                    key={i}
                    d={`M ${cx - rr} ${cy} A ${rr} ${rr} 0 0 1 ${cx + rr * 0.6} ${cy - rr * 0.8}`}
                    stroke={i % 2 ? '#525252' : '#6D6D6D'}
                    strokeWidth={s * 0.09}
                    fill="none"
                    transform={`rotate(${a} ${cx} ${cy})`}
                    opacity={0.9}
                  />
                );
              })}
              <Circle cx={cx} cy={cy} r={s * 0.14} fill="#212121" />
            </G>
          ))}
        </G>
      );
      break;
    case 'encens':
      art = (
        <G>
          <Rect width="100" height="100" fill="#070707" />
          {Array.from({ length: 9 }).map((_, i) => {
            const x0 = 30 + r() * 40;
            return (
              <Path
                key={i}
                d={`M ${x0} 110 C ${x0 - 30 + r() * 20} 70, ${x0 + 30 - r() * 20} 50, ${x0 - 10 + r() * 20} 20 S ${x0 + 30} -10, ${x0 + 10} -20`}
                stroke="#EBEBEB"
                strokeOpacity={0.15 + r() * 0.35}
                strokeWidth={1 + r() * 5}
                fill="none"
              />
            );
          })}
        </G>
      );
      break;
    case 'cuir':
      art = (
        <G>
          <Rect width="100" height="100" fill="#E6E6E6" />
          <Path d="M28 0 C 26 30 30 40 32 44 M72 0 C 74 30 70 40 68 44" stroke="#4D4D4D" strokeWidth={3} fill="none" />
          <Path d="M18 44 H82 V70 C 82 86 70 94 50 94 C 30 94 18 86 18 70 Z" fill="#686868" />
          <Path d="M18 44 H82 V58 C 82 66 70 70 50 70 C 30 70 18 66 18 58 Z" fill="#575757" />
          <Path d="M22 48 H78 V58 C 78 64 68 66 50 66 C 32 66 22 64 22 58 Z" fill="none" stroke="#CDCDCD" strokeWidth={0.5} strokeDasharray="1.5,1.5" />
          <Rect x={46} y={63} width={8} height={4} rx={1.5} fill="#B0B0B0" />
          <Path d="M24 74 C 30 86 70 86 76 74" stroke="#CDCDCD" strokeWidth={0.5} strokeDasharray="1.5,1.5" fill="none" />
        </G>
      );
      break;
    case 'orange':
      art = (
        <G>
          <Rect width="100" height="100" fill="#F5F5F5" />
          {[
            [30, 40, 22],
            [70, 30, 16],
            [62, 74, 20],
          ].map(([cx, cy, s], k) => (
            <G key={k}>
              <Circle cx={cx} cy={cy} r={s} fill="#9C9C9C" />
              <Circle cx={cx} cy={cy} r={s * 0.88} fill="#DCDCDC" />
              <Circle cx={cx} cy={cy} r={s * 0.8} fill="#A8A8A8" />
              {Array.from({ length: 10 }).map((_, i) => {
                const a = (i * 36 * Math.PI) / 180;
                return <Line key={i} x1={cx} y1={cy} x2={cx + Math.cos(a) * s * 0.8} y2={cy + Math.sin(a) * s * 0.8} stroke="#DCDCDC" strokeWidth={0.8} />;
              })}
              <Circle cx={cx} cy={cy} r={s * 0.1} fill="#DCDCDC" />
            </G>
          ))}
        </G>
      );
      break;
    case 'vanille':
      art = (
        <G>
          <Rect width="100" height="100" fill="#C6C6C6" />
          {Array.from({ length: 26 }).map((_, i) => (
            <Line key={i} x1={-20} y1={i * 6} x2={120} y2={i * 6 - 40} stroke="#9E9E9E" strokeWidth={1.4} />
          ))}
          {[0, 1, 2].map((i) => (
            <Path
              key={i}
              d={`M 6 ${60 + i * 8} C 30 ${50 + i * 8}, 60 ${44 + i * 6}, 96 ${34 + i * 6}`}
              stroke={i === 1 ? '#1E1E1E' : '#292929'}
              strokeWidth={6 - i}
              strokeLinecap="round"
              fill="none"
            />
          ))}
          <Path d="M 48 40 L 52 62 M 50 40 L 46 60" stroke="#D8D8D8" strokeWidth={1.6} />
        </G>
      );
      break;
    case 'peche':
      art = (
        <G>
          <Defs>
            <RadialGradient id={g('pch')} cx="0.4" cy="0.35" r="0.7">
              <Stop offset="0" stopColor="#D1D1D1" />
              <Stop offset="0.55" stopColor="#A5A5A5" />
              <Stop offset="1" stopColor="#6A6A6A" />
            </RadialGradient>
          </Defs>
          <Rect width="100" height="100" fill="#979797" />
          {[
            [24, 26, 20],
            [62, 22, 18],
            [86, 54, 16],
            [40, 64, 22],
            [12, 76, 14],
            [74, 90, 18],
          ].map(([cx, cy, s], k) => (
            <G key={k}>
              <Circle cx={cx} cy={cy} r={s} fill={`url(#${g('pch')})`} />
              <Path d={`M ${cx} ${cy - s} C ${cx + s * 0.2} ${cy - s * 0.3}, ${cx + s * 0.1} ${cy + s * 0.3}, ${cx - s * 0.1} ${cy + s * 0.8}`} stroke="#646464" strokeOpacity={0.35} strokeWidth={0.8} fill="none" />
            </G>
          ))}
        </G>
      );
      break;
    case 'baies':
      art = (
        <G>
          <Rect width="100" height="100" fill="#E8E8E8" />
          {[
            [30, 36],
            [64, 30],
            [46, 66],
            [80, 70],
            [16, 76],
          ].map(([cx, cy], k) => (
            <G key={k}>
              {Array.from({ length: 14 }).map((_, i) => {
                const a = i * 2.4;
                const rr = 2 + (i % 5) * 1.6;
                return <Circle key={i} cx={cx + Math.cos(a) * rr} cy={cy + Math.sin(a) * rr} r={3} fill={i % 2 ? '#4F4F4F' : '#3F3F3F'} />;
              })}
              <Path d={`M ${cx} ${cy - 9} l -3 -4 M ${cx} ${cy - 9} l 3 -4`} stroke="#666666" strokeWidth={1.2} />
            </G>
          ))}
        </G>
      );
      break;
    case 'herbe':
      art = (
        <G>
          <Defs>
            <LinearGradient id={g('gr')} x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor="#ECECEC" />
              <Stop offset="1" stopColor="#ADADAD" />
            </LinearGradient>
          </Defs>
          <Rect width="100" height="100" fill={`url(#${g('gr')})`} />
          {Array.from({ length: 70 }).map((_, i) => {
            const x = r() * 104 - 2;
            const h = 30 + r() * 60;
            const bend = (r() - 0.5) * 20;
            const col = ['#606060', '#808080', '#9B9B9B', '#4A4A4A'][i % 4];
            return <Path key={i} d={`M ${x} 102 Q ${x + bend * 0.3} ${102 - h * 0.6} ${x + bend} ${102 - h}`} stroke={col} strokeWidth={0.8 + r() * 1.2} fill="none" />;
          })}
          {Array.from({ length: 10 }).map((_, i) => (
            <Circle key={`d${i}`} cx={r() * 100} cy={40 + r() * 50} r={0.8 + r() * 1.4} fill="#FFFFFF" opacity={0.85} />
          ))}
        </G>
      );
      break;
    case 'lavande':
      art = (
        <G>
          <Defs>
            <LinearGradient id={g('lv')} x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor="#EFEFEF" />
              <Stop offset="1" stopColor="#C6C6C6" />
            </LinearGradient>
          </Defs>
          <Rect width="100" height="100" fill={`url(#${g('lv')})`} />
          {Array.from({ length: 9 }).map((_, i) => {
            const x = 8 + i * 10.5 + r() * 3;
            const top = 14 + r() * 20;
            return (
              <G key={i}>
                <Line x1={x} y1={top + 18} x2={x + (r() - 0.5) * 6} y2={104} stroke="#8B8B8B" strokeWidth={0.9} />
                {Array.from({ length: 7 }).map((_, k) => (
                  <Ellipse key={k} cx={x + (k % 2 ? 1.6 : -1.6)} cy={top + k * 3} rx={1.6} ry={2.4} fill={k % 3 ? '#6C6C6C' : '#8A8A8A'} />
                ))}
              </G>
            );
          })}
        </G>
      );
      break;
    case 'cafe':
      art = (
        <G>
          <Rect width="100" height="100" fill="#2B2B2B" />
          {Array.from({ length: 22 }).map((_, i) => {
            const cx = r() * 100;
            const cy = r() * 100;
            const rot = r() * 180;
            return (
              <G key={i} transform={`rotate(${rot} ${cx} ${cy})`}>
                <Ellipse cx={cx} cy={cy} rx={7} ry={5} fill={i % 2 ? '#4A4A4A' : '#3D3D3D'} />
                <Path d={`M ${cx - 6} ${cy} C ${cx - 2} ${cy - 2}, ${cx + 2} ${cy + 2}, ${cx + 6} ${cy}`} stroke="#1C1C1C" strokeWidth={0.9} fill="none" />
              </G>
            );
          })}
        </G>
      );
      break;
    case 'epices':
      art = (
        <G>
          <Rect width="100" height="100" fill="#E0E0E0" />
          {[
            [30, 34, 14],
            [72, 66, 12],
          ].map(([cx, cy, s], k) => (
            <G key={k}>
              {Array.from({ length: 8 }).map((_, i) => (
                <Ellipse key={i} cx={cx} cy={cy - s * 0.55} rx={s * 0.2} ry={s * 0.55} fill="#4A4A4A" transform={`rotate(${i * 45} ${cx} ${cy})`} />
              ))}
              <Circle cx={cx} cy={cy} r={s * 0.18} fill="#343434" />
            </G>
          ))}
          <Rect x={50} y={14} width={42} height={7} rx={3.5} fill="#656565" transform="rotate(20 70 18)" />
          <Rect x={46} y={26} width={42} height={7} rx={3.5} fill="#545454" transform="rotate(20 66 30)" />
          {Array.from({ length: 16 }).map((_, i) => {
            const x = 8 + r() * 40;
            const y = 62 + r() * 30;
            return <Path key={`s${i}`} d={`M ${x} ${y} q 3 -2 6 ${-4 + r() * 2}`} stroke="#5D5D5D" strokeWidth={1} fill="none" />;
          })}
        </G>
      );
      break;
    case 'linge':
      art = (
        <G>
          <Rect width="100" height="100" fill="#F4F4F4" />
          {Array.from({ length: 7 }).map((_, i) => (
            <Path
              key={i}
              d={`M -5 ${20 + i * 12} C 20 ${10 + i * 12}, 40 ${32 + i * 12}, 60 ${20 + i * 12} S 90 ${10 + i * 12}, 110 ${22 + i * 12}`}
              stroke={i % 2 ? '#DDDDDD' : '#FFFFFF'}
              strokeWidth={9}
              fill="none"
            />
          ))}
          <Circle cx={74} cy={24} r={12} fill="#FFFFFF" opacity={0.8} />
          <Circle cx={84} cy={28} r={9} fill="#FFFFFF" opacity={0.8} />
        </G>
      );
      break;
    case 'bois':
      art = (
        <G>
          <Rect width="100" height="100" fill="#545454" />
          {Array.from({ length: 14 }).map((_, i) => (
            <Ellipse key={i} cx={38} cy={60} rx={6 + i * 6} ry={4 + i * 5} stroke={i % 2 ? '#717171' : '#3D3D3D'} strokeWidth={1.6} fill="none" />
          ))}
          <Circle cx={38} cy={60} r={3} fill="#2D2D2D" />
        </G>
      );
      break;
  }

  return (
    <Svg width={width} height={height} viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice">
      {art}
    </Svg>
  );
}
