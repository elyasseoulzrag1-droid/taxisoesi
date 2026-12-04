/** Cartes "Quelles odeurs vous transportent ?" de l'onboarding. */
export type SceneKind =
  | 'mer'
  | 'foret'
  | 'herbe'
  | 'jasmin'
  | 'rose'
  | 'encens'
  | 'cuir'
  | 'orange'
  | 'vanille'
  | 'peche'
  | 'baies'
  | 'lavande'
  | 'cafe'
  | 'epices'
  | 'linge'
  | 'bois';

export interface Scent {
  id: SceneKind;
  title: string;
  equivalents: { label: string; color: string }[];
  /** Noms de notes (francais) associees */
  notes: string[];
  /** Poids par axe : A, An, B, E, Fl, Fr, Su, V */
  axes: Partial<Record<'A' | 'An' | 'B' | 'E' | 'Fl' | 'Fr' | 'Su' | 'V', number>>;
  bg: [string, string];
}

export const SCENTS: Scent[] = [
  {
    id: 'mer',
    title: 'Bord de mer',
    equivalents: [
      { label: 'Notes aquatiques', color: '#6F9FD8' },
      { label: 'Notes iodées', color: '#8CC5A8' },
    ],
    notes: ['Notes marines', 'Eau de mer', 'Brise marine', 'Notes ozoniques'],
    axes: { V: 0.5, A: 0.5 },
    bg: ['#BFDCE8', '#3F7FA3'],
  },
  {
    id: 'foret',
    title: "Forêt d'automne",
    equivalents: [
      { label: 'Notes boisées', color: '#8A6A3A' },
      { label: 'Notes terreuses', color: '#4A3526' },
    ],
    notes: ['Notes boisées', 'Patchouli', 'Mousse de chêne', 'Vétiver', 'Cèdre'],
    axes: { B: 1 },
    bg: ['#D9CBB5', '#4A3B2E'],
  },
  {
    id: 'jasmin',
    title: 'Jasmin',
    equivalents: [{ label: 'Fleurs blanches', color: '#B9B08A' }],
    notes: ['Jasmin', 'Tubéreuse', "Fleur d'oranger", 'Gardénia', 'Ylang-ylang'],
    axes: { Fl: 1, Su: 0.1 },
    bg: ['#2A2A26', '#0F0F0E'],
  },
  {
    id: 'rose',
    title: 'Rose',
    equivalents: [{ label: 'Fleurs délicates', color: '#9E0E14' }],
    notes: ['Rose', 'Pivoine', 'Géranium', 'Muguet'],
    axes: { Fl: 1 },
    bg: ['#2B1416', '#0E0909'],
  },
  {
    id: 'encens',
    title: 'Encens',
    equivalents: [{ label: 'Épices froides', color: '#55565C' }],
    notes: ['Encens', 'Myrrhe', 'Élémi', 'Poivre'],
    axes: { B: 0.5, E: 0.5 },
    bg: ['#2C2D31', '#0B0B0C'],
  },
  {
    id: 'cuir',
    title: 'Cuir de sac à main',
    equivalents: [{ label: 'Notes cuirées', color: '#5A2E1A' }],
    notes: ['Cuir', 'Daim', 'Goudron de bouleau'],
    axes: { An: 0.7, B: 0.3 },
    bg: ['#E8D9C6', '#9A5A32'],
  },
  {
    id: 'orange',
    title: 'Orange',
    equivalents: [{ label: 'Notes hespéridées', color: '#E6C21E' }],
    notes: ['Orange', 'Bergamote', 'Citron', 'Mandarine', 'Pamplemousse'],
    axes: { A: 1 },
    bg: ['#FBF4EA', '#F3D9BC'],
  },
  {
    id: 'vanille',
    title: 'Vanille',
    equivalents: [{ label: 'Notes gourmandes', color: '#D27A2C' }],
    notes: ['Vanille', 'Fève tonka', 'Caramel', 'Praliné'],
    axes: { Su: 1 },
    bg: ['#EAD9B8', '#B8956A'],
  },
  {
    id: 'peche',
    title: 'Pêche',
    equivalents: [{ label: 'Fruits du verger', color: '#E8742C' }],
    notes: ['Pêche', 'Abricot', 'Poire', 'Pomme'],
    axes: { Fr: 1 },
    bg: ['#F8E3D2', '#E9A07E'],
  },
  {
    id: 'baies',
    title: 'Fruits rouges',
    equivalents: [{ label: 'Baies gourmandes', color: '#C2183A' }],
    notes: ['Framboise', 'Fraise', 'Cassis', 'Cerise', 'Mûre'],
    axes: { Fr: 1, Su: 0.2 },
    bg: ['#F4DDE0', '#B3263E'],
  },
  {
    id: 'herbe',
    title: 'Herbe coupée',
    equivalents: [{ label: 'Notes vertes', color: '#5E9C4A' }],
    notes: ['Herbe coupée', 'Galbanum', 'Feuille de violette', 'Notes vertes'],
    axes: { V: 1 },
    bg: ['#DDEBD0', '#4E7E3E'],
  },
  {
    id: 'lavande',
    title: 'Champ de lavande',
    equivalents: [{ label: 'Notes aromatiques', color: '#7D6BB8' }],
    notes: ['Lavande', 'Sauge sclarée', 'Romarin', 'Thym'],
    axes: { V: 0.7, E: 0.2, B: 0.1 },
    bg: ['#E7E1F2', '#6F5FA8'],
  },
  {
    id: 'cafe',
    title: 'Café torréfié',
    equivalents: [{ label: 'Notes torréfiées', color: '#5A3A28' }],
    notes: ['Café', 'Cacao', 'Caramel'],
    axes: { Su: 0.7, B: 0.3 },
    bg: ['#D8C4AE', '#3B261B'],
  },
  {
    id: 'epices',
    title: 'Marché aux épices',
    equivalents: [{ label: 'Épices chaudes', color: '#B0461E' }],
    notes: ['Cannelle', 'Safran', 'Clou de girofle', 'Muscade', 'Cardamome'],
    axes: { E: 1, Su: 0.2 },
    bg: ['#F2D9B8', '#A8452A'],
  },
  {
    id: 'linge',
    title: 'Linge propre',
    equivalents: [
      { label: 'Muscs blancs', color: '#9A9A9A' },
      { label: 'Notes poudrées', color: '#A799CD' },
    ],
    notes: ['Musc', 'Aldéhydes', 'Iris', 'Héliotrope'],
    axes: { An: 0.4, Fl: 0.4, Su: 0.2 },
    bg: ['#F7F7F5', '#DADCE3'],
  },
  {
    id: 'bois',
    title: 'Bois précieux',
    equivalents: [{ label: 'Oud et santal', color: '#5A4E48' }],
    notes: ['Oud', 'Santal', 'Bois de gaïac'],
    axes: { B: 0.7, An: 0.3 },
    bg: ['#C9B49A', '#3A2E26'],
  },
];
