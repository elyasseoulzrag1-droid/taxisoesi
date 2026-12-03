import { Platform } from 'react-native';

export const colors = {
  bg: '#FFFFFF',
  surface: '#F4F4F2',
  surfaceAlt: '#ECEBE8',
  ink: '#121212',
  inkSoft: '#3A3A3A',
  muted: '#8C8C8C',
  faint: '#BDBDBD',
  line: '#E4E3E0',
  dark: '#1D1D1D',
  darkLine: '#5A5A5A',
  champagne: '#B89B72',
  like: '#BFE8D6',
  likeStrong: '#2E8A62',
  nope: '#E9A9A9',
  nopeStrong: '#B54141',
  test: '#E9DDBF',
  white: '#FFFFFF',
};

export const fonts = {
  /** Titres, noms de parfums et chiffres mis en avant. */
  display: 'Jost_400Regular',
  /** Grands titres et grands chiffres. */
  displayLight: 'Jost_300Light',
  sans: 'Jost_400Regular',
  sansLight: 'Jost_300Light',
  sansMedium: 'Jost_500Medium',
};

export const radius = { card: 2, pill: 999 };

export const shadow = Platform.select({
  web: { boxShadow: '0 8px 28px rgba(0,0,0,0.10)' } as object,
  default: {
    shadowColor: '#000',
    shadowOpacity: 0.12,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 6,
  },
});

/** Melange une couleur hex avec du blanc (t=0 couleur pure, t=1 blanc). */
export function tint(hex: string, t: number): string {
  const n = parseInt(hex.slice(1), 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  const m = (c: number) => Math.round(c + (255 - c) * t);
  return `rgb(${m(r)},${m(g)},${m(b)})`;
}

/** Assombrit une couleur hex (t=0 couleur pure, t=1 noir). */
export function shade(hex: string, t: number): string {
  const n = parseInt(hex.slice(1), 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  const m = (c: number) => Math.round(c * (1 - t));
  return `rgb(${m(r)},${m(g)},${m(b)})`;
}

/** Luminance relative approximative (0 sombre, 1 clair). */
export function lightness(hex: string): number {
  const n = parseInt(hex.slice(1), 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
}
