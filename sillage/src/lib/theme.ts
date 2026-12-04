import { Platform } from 'react-native';

/**
 * Identite visuelle de Sillage : noir et blanc, a la maniere d'une maison de parfum.
 * Fonds blancs et gris tres clairs, encre noire, aucun accent de couleur ; les seules couleurs
 * de l'appli sont celles des photos de flacons.
 */
export const colors = {
  /** Fond des ecrans. */
  bg: '#F6F6F6',
  /** Cartes et feuilles. */
  card: '#FFFFFF',
  /** Puces, champs, pistes de jauge. */
  surface: '#EFEFEF',
  surfaceAlt: '#E4E4E4',
  ink: '#111111',
  inkSoft: '#3D3D3D',
  muted: '#8C8C8C',
  faint: '#C6C6C6',
  line: '#E6E6E6',
  /** Sections sombres (profil, dressing, panneaux). */
  dark: '#0D0D0D',
  darkSoft: '#1B1B1B',
  darkLine: '#343434',
  onDark: '#FFFFFF',
  onDarkMuted: '#9B9B9B',
  /** Accent : le noir lui-meme. */
  champagne: '#111111',
  accent: '#111111',
  accentSoft: '#EFEFEF',
  like: '#EFEFEF',
  likeStrong: '#111111',
  nope: '#F4F4F4',
  nopeStrong: '#6E6E6E',
  test: '#EFEFEF',
  testStrong: '#3D3D3D',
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
  color: '#111111',
};

export const shadow = Platform.select({
  web: { boxShadow: '0 8px 28px rgba(0,0,0,0.08)' } as object,
  default: {
    shadowColor: '#000000',
    shadowOpacity: 0.08,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
    elevation: 4,
  },
}) as object;

/** Ombre legere des cartes de liste. */
export const softShadow = Platform.select({
  web: { boxShadow: '0 1px 6px rgba(0,0,0,0.04)' } as object,
  default: {
    shadowColor: '#000000',
    shadowOpacity: 0.04,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 1 },
    elevation: 1,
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
