import type { Perfume } from './db';
import { normalize } from './text';

/**
 * Gammes de prix ESTIMEES par maison (flacon de 100 ml, prix public constate en France).
 * Aucune base de prix ouverte n'existe : ces gammes sont indicatives et servent seulement
 * a reperer des alternatives moins cheres. Une maison absente de la liste a un prix inconnu.
 */
export type Tier = 1 | 2 | 3 | 4;

export const TIER_LABEL: Record<Tier, string> = { 1: '€', 2: '€€', 3: '€€€', 4: '€€€€' };
export const TIER_RANGE: Record<Tier, string> = {
  1: 'moins de 45 €',
  2: '45 à 90 €',
  3: '90 à 180 €',
  4: 'plus de 180 €',
};
/** Prix indicatif retenu pour le calcul d'economie */
export const TIER_PRICE: Record<Tier, number> = { 1: 30, 2: 70, 3: 130, 4: 260 };

const TIERS: Record<Tier, string> = {
  1: `Zara|Lattafa|Armaf|Al Haramain|Afnan|Rasasi|Maison Alhambra|Fragrance World|French Avenue|Paris Corner|
Ard Al Zaafaran|Al Rehab|Khadlaj|Nabeel|Orientica|Dua Fragrances|Alexandria Fragrances|Ariana Grande|
Bath & Body Works|Victoria's Secret|Avon|Oriflame|Natura|O Boticário|H&M|Massimo Dutti|Mango|Stradivarius|
Pull & Bear|Bershka|Primark|Adopt|Yves Rocher|Faberlic|Brocard|La Rive|Dzintars|Banderas|Britney Spears|
Paris Hilton|Jennifer Lopez|Shakira|Katy Perry|Mexx|Playboy|Adidas|Jaguar|Police|Bruno Banani|Benetton|
United Colors of Benetton|Lomani|Emper|Swiss Arabian|Rave|Asdaaf|Sapil|Junaid Perfumes|Disney|Hollister|
Jequiti|Eudora|Mahogany|Paris Elysees|Phebo|Granado|Thera Cosmeticos|Dilis Parfum|Lr|Mercadona|
Sergio Tacchini|Beckham|David Beckham|Antonio Puig|Puig|Real Time|Fine Fragrances|Gosh|Instituto Español|
Ted Lapidus|Sarantis|Nuancielo|Paris Bleu|Cuba|Tous|Carrera|Chris Adams|Ajyad|Zimaya|Riiffs|Fragrance One|
Le Chameau|Arabiyat|My Perfumes|Otoori|Hamidi|Ahmed Al Maghribi|Anfas|Fa|Rexona|Axe|Old Spice|Brut|
Mandarina Duck|Iceberg|Pacha Ibiza|Ulric de Varens|Coty|Revlon|Kim Kardashian|KKW Fragrance`,
  2: `Hugo Boss|Calvin Klein|Lacoste|Davidoff|Azzaro|Montblanc|Versace|Diesel|Kenzo|Cacharel|Nina Ricci|
Lolita Lempicka|Coach|Michael Kors|Ralph Lauren|Tommy Hilfiger|Guess|Donna Karan|Dkny|Elizabeth Arden|
Clinique|Escada|Moschino|Kenneth Cole|Joop!|Jil Sander|Karl Lagerfeld|Laura Biagiotti|Salvatore Ferragamo|
Trussardi|Roberto Cavalli|Jimmy Choo|Abercrombie & Fitch|Rochas|Lanvin|Emporio Armani|Lalique|Chopard|Ajmal|
Essential Parfums|Banana Republic|Mercedes-Benz|Porsche Design|Bentley|Ferrari|Lamborghini|Dunhill|
Alfred Dunhill|Cerruti|Nautica|Gap|Oscar de la Renta|Vera Wang|Tommy Bahama|Bvlgari|Ungaro|Emanuel Ungaro|
Kayali|Sisley Paris|Zadig & Voltaire|Issey Miyake|Marc Jacobs|Paco Rabanne|Rabanne|Burberry|Dolce & Gabbana|
Jean Paul Gaultier|Benefit|Estée Lauder|Clean|Philosophy|Demeter Fragrance Library|L'Occitane|Fendi|
Swarovski|Desigual|Liu Jo|Blumarine|Furla|Bottega Veneta|Obvious|Juliette Has A Gun|Replica|Molton Brown|
Atelier Rebul|Nishane Istanbul|Pierre Balmain|Balmain|Comptoir Sud Pacifique|L'Erbolario|Arabian Oud|
Ard Al Khaleej|Les Senteurs Gourmandes`,
  3: `Dior|Chanel|Yves Saint Laurent|Giorgio Armani|Lancôme|Givenchy|Valentino|Prada|Gucci|Mugler|Carolina Herrera|
Viktor & Rolf|Narciso Rodriguez|Bulgari|Cartier|Hermès|Guerlain|Boucheron|Van Cleef & Arpels|Chloé|Elie Saab|
Loewe|Miu Miu|Balenciaga|Azzedine Alaïa|Jo Malone London|Acqua di Parma|Montale|Mancera|Atelier Cologne|
Diptyque|L'Artisan Parfumeur|Etat Libre D'Orange|Comme des Garçons|Miller Harris|Goutal|Annick Goutal|
Histoires de Parfums|Maison Margiela|Serge Lutens|Goldfield & Banks|Parle Moi De Parfum|Escentric Molecules|
19-69|Ramón Monegal|P.Frapin & Cie|Arquiste|Zoologist|Imaginary Authors|Les Indémodables|Carner Barcelona|
Hermetica|Celine|Dsquared²|Ermenegildo Zegna|Zegna|Bdk|BDK Parfums|Nicolai Parfumeur Createur|Le Couvent|
Le Couvent Maison de Parfum|Commodity|Aesop|Atelier Materi|The Different Company|Floris|Czech & Speake|
Heeley|Vilhelm Parfumerie|Bon Parfumeur|Jusbox|Liquides Imaginaires|Mendittorosa|Room 1015|Nobile 1942|
Laboratorio Olfattivo|Simone Andreoli|Il Profvmo|Gisada|Antonio Alessandria`,
  4: `Creed|Maison Francis Kurkdjian|Roja|Xerjoff|Parfums De Marly|Initio Parfums Privé|Kilian|Amouage|Nishane|
Memo|Clive Christian|Louis Vuitton|Penhaligon's|Ormonde Jayne|Tiziana Terenzi|Sospiro|Vilhelm|
Matière Première|Maison Crivelli|Marc-Antoine Barrois|Orto Parisi|Nasomatto|Mizensir|Profumum Roma|
Bond No. 9|Armani Privé|Tom Ford|Le Labo|Byredo|Frédéric Malle|Ex Nihilo|Jovoy|D.S. & Durga|Atelier des Ors|
Fueguia 1833|Areej Le Doré|Stéphane Humbert Lucas|Electimuss|Floraïku|Boadicea the Victorious|
Lorenzo Pazzaglia|Bortnikoff|Sultan Pasha Attars|Ensar Oud|Mona di Orio|Thameen|House of Sillage|
Zoologist Perfumes|MDCI Parfums|Parfums MDCI|Henry Jacques|Widian|Spirit of Kings|The Spirit of Dubai|
Rosendo Mateu|Unique'e Luxury|Kajal|Kajal Perfumes Paris|Lengling|Lengling Munich|Frederic Malle|
Maison Mataha|Essenza|Casamorati|Puredistance|Perris Monte Carlo|Hiram Green|Alexandre.J|Ard Al Oud|
Fragrance Du Bois`,
};

let index: Map<string, Tier> | null = null;

function getIndex(): Map<string, Tier> {
  if (index) return index;
  index = new Map();
  for (const t of [1, 2, 3, 4] as Tier[]) {
    for (const raw of TIERS[t].split('|')) {
      const name = raw.trim();
      if (name) index.set(normalize(name), t);
    }
  }
  return index;
}

/**
 * Gamme de prix estimee du parfum (null si inconnue). Maisons listees d'abord ; sinon deduite du rang
 * de la maison (niche, grande maison, grand public...) et du rapport qualite/prix vote sur Fragrantica.
 */
export function tierOf(p: Perfume): Tier | null {
  const known = getIndex().get(normalize(p.brand));
  if (known) return known;
  const pv = p.frag?.priceValue ?? 0;
  switch (p.tier) {
    case 3:
    case 4:
      return 1;
    case 2:
      return pv >= 3.4 ? 1 : 2;
    case 1:
      return 4;
    case 0:
      return pv >= 3.6 ? 2 : pv > 0 && pv <= 2.4 ? 4 : 3;
    default:
      return null;
  }
}

/** Economie estimee en euros (prix indicatif de 100 ml) en choisissant b plutot que a. */
export function savingOf(a: Perfume, b: Perfume): number | null {
  const ta = tierOf(a);
  const tb = tierOf(b);
  if (!ta || !tb || tb >= ta) return null;
  return TIER_PRICE[ta] - TIER_PRICE[tb];
}
