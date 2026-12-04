import { Platform } from 'react-native';

/**
 * Identite visuelle de Sillage : noir et blanc de maison de parfum, la couleur reservee aux matieres
 * (notes, accords, familles, flacons). Blanc pur pour les ecrans, gris perle pour les bandeaux,
 * noir profond pour les sections fortes (profil d'odeurs, dressing).
 */
export const colors = {
  /** Fond des ecrans. */
  bg: '#FFFFFF',
  /** Cartes et feuilles. */
  card: '#FFFFFF',
  /** Bandeaux, puces, champs, pistes de jauge. */
  surface: '#F3F3F3',
  surfaceAlt: '#E9E9E9',
  ink: '#111111',
  inkSoft: '#3D3D3D',
  muted: '#8A8A8A',
  faint: '#C8C8C8',
  line: '#E6E6E6',
  /** Sections sombres (profil, dressing). */
  dark: '#141414',
  darkSoft: '#202020',
  darkLine: '#363636',
  onDark: '#FFFFFF',
  onDarkMuted: '#9C9C9C',
  /** Accent : l'encre elle-meme (les touches de couleur viennent des notes et des accords). */
  champagne: '#111111',
  accent: '#111111',
  accentSoft: '#F3F3F3',
  like: '#E4F1EA',
  likeStrong: '#2F7D57',
  nope: '#F5E3E1',
  nopeStrong: '#B23A32',
  test: '#F4ECD9',
  testStrong: '#9A7630',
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

/** Angles vifs : cartes, boutons et feuilles a angle droit, comme un etui de flacon. */
export const radius = { card: 0, tile: 0, button: 0, pill: 999, sheet: 0 };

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

/** Les cartes de liste restent a plat : un filet suffit. */
export const softShadow = {} as object;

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
