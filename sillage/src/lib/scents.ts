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
      { label: 'Notes aquatiques', color: '#979797' },
      { label: 'Notes iodées', color: '#B1B1B1' },
    ],
    notes: ['Notes marines', 'Eau de mer', 'Brise marine', 'Notes ozoniques'],
    axes: { V: 0.5, A: 0.5 },
    bg: ['#D5D5D5', '#707070'],
  },
  {
    id: 'foret',
    title: "Forêt d'automne",
    equivalents: [
      { label: 'Notes boisées', color: '#6E6E6E' },
      { label: 'Notes terreuses', color: '#3A3A3A' },
    ],
    notes: ['Notes boisées', 'Patchouli', 'Mousse de chêne', 'Vétiver', 'Cèdre'],
    axes: { B: 1 },
    bg: ['#CDCDCD', '#3E3E3E'],
  },
  {
    id: 'jasmin',
    title: 'Jasmin',
    equivalents: [{ label: 'Fleurs blanches', color: '#AEAEAE' }],
    notes: ['Jasmin', 'Tubéreuse', "Fleur d'oranger", 'Gardénia', 'Ylang-ylang'],
    axes: { Fl: 1, Su: 0.1 },
    bg: ['#2A2A2A', '#0F0F0F'],
  },
  {
    id: 'rose',
    title: 'Rose',
    equivalents: [{ label: 'Fleurs délicates', color: '#3A3A3A' }],
    notes: ['Rose', 'Pivoine', 'Géranium', 'Muguet'],
    axes: { Fl: 1 },
    bg: ['#1B1B1B', '#0A0A0A'],
  },
  {
    id: 'encens',
    title: 'Encens',
    equivalents: [{ label: 'Épices froides', color: '#565656' }],
    notes: ['Encens', 'Myrrhe', 'Élémi', 'Poivre'],
    axes: { B: 0.5, E: 0.5 },
    bg: ['#2D2D2D', '#0B0B0B'],
  },
  {
    id: 'cuir',
    title: 'Cuir de sac à main',
    equivalents: [{ label: 'Notes cuirées', color: '#393939' }],
    notes: ['Cuir', 'Daim', 'Goudron de bouleau'],
    axes: { An: 0.7, B: 0.3 },
    bg: ['#DBDBDB', '#696969'],
  },
  {
    id: 'orange',
    title: 'Orange',
    equivalents: [{ label: 'Notes hespéridées', color: '#BABABA' }],
    notes: ['Orange', 'Bergamote', 'Citron', 'Mandarine', 'Pamplemousse'],
    axes: { A: 1 },
    bg: ['#F5F5F5', '#DDDDDD'],
  },
  {
    id: 'vanille',
    title: 'Vanille',
    equivalents: [{ label: 'Notes gourmandes', color: '#8B8B8B' }],
    notes: ['Vanille', 'Fève tonka', 'Caramel', 'Praliné'],
    axes: { Su: 1 },
    bg: ['#DADADA', '#9B9B9B'],
  },
  {
    id: 'peche',
    title: 'Pêche',
    equivalents: [{ label: 'Fruits du verger', color: '#8E8E8E' }],
    notes: ['Pêche', 'Abricot', 'Poire', 'Pomme'],
    axes: { Fr: 1 },
    bg: ['#E7E7E7', '#B2B2B2'],
  },
  {
    id: 'baies',
    title: 'Fruits rouges',
    equivalents: [{ label: 'Baies gourmandes', color: '#4F4F4F' }],
    notes: ['Framboise', 'Fraise', 'Cassis', 'Cerise', 'Mûre'],
    axes: { Fr: 1, Su: 0.2 },
    bg: ['#E4E4E4', '#535353'],
  },
  {
    id: 'herbe',
    title: 'Herbe coupée',
    equivalents: [{ label: 'Notes vertes', color: '#808080' }],
    notes: ['Herbe coupée', 'Galbanum', 'Feuille de violette', 'Notes vertes'],
    axes: { V: 1 },
    bg: ['#E4E4E4', '#686868'],
  },
  {
    id: 'lavande',
    title: 'Champ de lavande',
    equivalents: [{ label: 'Notes aromatiques', color: '#797979' }],
    notes: ['Lavande', 'Sauge sclarée', 'Romarin', 'Thym'],
    axes: { V: 0.7, E: 0.2, B: 0.1 },
    bg: ['#E5E5E5', '#6C6C6C'],
  },
  {
    id: 'cafe',
    title: 'Café torréfié',
    equivalents: [{ label: 'Notes torréfiées', color: '#424242' }],
    notes: ['Café', 'Cacao', 'Caramel'],
    axes: { Su: 0.7, B: 0.3 },
    bg: ['#C7C7C7', '#2B2B2B'],
  },
  {
    id: 'epices',
    title: 'Marché aux épices',
    equivalents: [{ label: 'Épices chaudes', color: '#616161' }],
    notes: ['Cannelle', 'Safran', 'Clou de girofle', 'Muscade', 'Cardamome'],
    axes: { E: 1, Su: 0.2 },
    bg: ['#DDDDDD', '#606060'],
  },
  {
    id: 'linge',
    title: 'Linge propre',
    equivalents: [
      { label: 'Muscs blancs', color: '#9A9A9A' },
      { label: 'Notes poudrées', color: '#A3A3A3' },
    ],
    notes: ['Musc', 'Aldéhydes', 'Iris', 'Héliotrope'],
    axes: { An: 0.4, Fl: 0.4, Su: 0.2 },
    bg: ['#F7F7F7', '#DCDCDC'],
  },
  {
    id: 'bois',
    title: 'Bois précieux',
    equivalents: [{ label: 'Oud et santal', color: '#515151' }],
    notes: ['Oud', 'Santal', 'Bois de gaïac'],
    axes: { B: 0.7, An: 0.3 },
    bg: ['#B7B7B7', '#313131'],
  },
];
