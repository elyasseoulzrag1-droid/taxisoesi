import { Platform } from 'react-native';

/**
 * Identite visuelle de Sillage : ivoire, encre chaude, touche champagne.
 * Une seule famille de fonds (ivoire pour les ecrans, blanc pour les cartes) pour un rendu calme et coherent.
 * Le layering garde sa propre charte noir et blanc (src/app/layering.tsx).
 */
export const colors = {
  /** Fond des ecrans. */
  bg: '#FAF8F5',
  /** Cartes et feuilles. */
  card: '#FFFFFF',
  /** Puces, champs, pistes de jauge. */
  surface: '#F2EEE8',
  surfaceAlt: '#E9E3DA',
  ink: '#1C1915',
  inkSoft: '#4B453E',
  muted: '#8F877D',
  faint: '#C5BDB2',
  line: '#ECE6DD',
  /** Sections sombres (profil, dressing). */
  dark: '#221D19',
  darkSoft: '#2E2823',
  darkLine: '#4A423B',
  onDark: '#F6F1EA',
  onDarkMuted: '#ADA398',
  /** Accent : champagne. */
  champagne: '#B08A5A',
  accent: '#B08A5A',
  accentSoft: '#F3EADD',
  like: '#DCEFE5',
  likeStrong: '#3E8C68',
  nope: '#F3DEDB',
  nopeStrong: '#B5544B',
  test: '#F1E6CC',
  testStrong: '#A07D3B',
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

/** Angles nets : cartes a peine arrondies, boutons rectangulaires. */
export const radius = { card: 4, tile: 3, button: 2, pill: 999, sheet: 14 };

/** Marges horizontales des ecrans. */
export const gutter = 20;

/** Petites capitales espacees des titres de section (« NOTES DE TETE »). */
export const caps = {
  fontFamily: 'Jost_500Medium',
  fontSize: 11.5,
  letterSpacing: 2.2,
  textTransform: 'uppercase' as const,
  color: '#1C1915',
};

export const shadow = Platform.select({
  web: { boxShadow: '0 10px 30px rgba(44,32,20,0.10)' } as object,
  default: {
    shadowColor: '#2C2014',
    shadowOpacity: 0.1,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 5,
  },
}) as object;

/** Ombre legere des cartes de liste. */
export const softShadow = Platform.select({
  web: { boxShadow: '0 2px 12px rgba(44,32,20,0.06)' } as object,
  default: {
    shadowColor: '#2C2014',
    shadowOpacity: 0.06,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
}) as object;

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

/** Couleur hex avec transparence (alpha 0..1). */
export function alpha(hex: string, a: number): string {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}
