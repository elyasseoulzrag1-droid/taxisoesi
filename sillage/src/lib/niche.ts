import type { Db, Perfume } from './db';
import { normalize } from './text';

/**
 * Maisons de niche : parfumerie independante ou de creation (hors grandes maisons de mode,
 * marques grand public et celebrites). Liste etablie a la main sur les maisons presentes
 * dans la base ; elle sert a mettre ces parfums en avant dans « Decouvrir ».
 */
const NICHE = `19-69|Aaron Terence Hughes|Abel|Acqua Dell'Elba|Aedes de Venustas|Aesop|Akro|Alexandre.J|Amouage|Amouroud|
Andrea Maack|Antonio Alessandria|Antonio Visconti|Areej Le Doré|Arquiste|Arte Profumi|Atelier Cologne|
Atelier des Ors|Atelier Materi|Atelier Oblique|Atkinsons|Attar Collection|Bdk|Beaufort London|
Boadicea The Victorious|Bohoboco|Bois 1920|Bond No. 9|Bon Parfumeur|Borntostandout|Bortnikoff|Brecourt|Byredo|
Byron Parfums|Carner Barcelona|Caron|Casamorati|Clive Christian|Cloon Keen Atelier|Comme des Garçons|
Commodity|Creed|Czech Speake|Diptyque|D.S. & Durga|Eau d'Italie|Eight & Bob|Electimuss|Ella K|Ellis Brooklyn|
Ensar Oud|Escentric Molecules|Essential Parfums|Etat Libre d'Orange|Etro|Ex Nihilo|Filippo Sorcinelli|
Floraïku|Floral Street|Floris|Fort Manle|Fragrance Du Bois|Francesca Bianchi|Franck Boclet|Frassai|
Frédéric Malle|Fueguia 1833|Gallivant|Ghawali|Goldfield & Banks|Goutal|Gritti|Haute Fragrance Company|Heeley|
Henry Jacques|Henry Rose|Hermetica|Hiram Green|Histoires de Parfums|Hormone Paris|Houbigant|House of Sillage|
Il Profvmo|Initio Parfums Privé|Jardins d'Écrivains|Jean Patou|Jeroboam|Jovoy|Jul et Mad Paris|
Juliette Has A Gun|Jusbox|Kajal|Keiko Mecheri|Kerosene|Kilian|Laboratorio Olfattivo|L'Artisan Parfumeur|
Laurent Mazzone|Le Couvent|Le Galion|Le Labo|Lengling|Les Indemodables|Les Parfums de Rosine|
Liquides Imaginaires|L'Orchestre Parfum|Lorenzo Pazzaglia|Lorenzo Villoresi|Lubin|Maison Crivelli|
Maison Francis Kurkdjian|Maison Rebatchi|Maison Tahité|Maître Parfumeur et Gantier|Mancera|
Marc-Antoine Barrois|Maria Candida Gentile|Mark Buxton|Masque Milano|Matière Première|MDCI Parfums|Memo|
Mendittorosa|Meo Fusciuni|Miller et Bertaux|Miller Harris|Mind Games|Min New York|Mizensir|M. Micallef|
Mona di Orio|Montale|Moresque|Nabucco|Nasomatto|Navitus Parfums|Nejma|Nest|Nicolaï|Nishane|Nishane Istanbul|
Nobile 1942|Ojar|Olfactive Studio|Oriza l'Legrand|Ormaie|Ormonde Jayne|Orto Parisi|Parfum d'Empire|
Parfums de Marly|Parfums Vintage|Parle Moi de Parfum|Penhaligon's|Perfumer H|Perris Monte Carlo|
P.Frapin & Cie|Pierre Guillaume Paris|Profumi del Forte|Profumum Roma|Ramón Monegal|Rancé 1795|Robert Piguet|
Roja|Rook Perfumes|Rosendo Mateu|Rouge Bunny Rouge|Sana Jardin|Santa Maria Novella|Serge Lutens|Shay & Blue|
Simimi|Simone Andreoli|Sospiro|Stéphane Humbert Lucas|Sultan Pasha Attars|Sylvaine Delacourte|Tauer Perfumes|
Téo Cabanel|Terry de Gunzburg|Thameen|The Different Company|The Harmonist|The House of Oud|
The Merchant of Venice|The Spirit of Dubai|Thomas Kosmala|Tiziana Terenzi|Tom Daxon|Toskovat'|Trudon Parfums|
Une Nuit Nomade|V Canto|Vertus|Vilhelm|Widian|Xerjoff|Zaharoff|Zarkoperfume|Zoologist`;

/** Nom de maison compare sans accents, espaces ni ponctuation. */
function brandKey(name: string): string {
  return normalize(name).replace(/[^a-z0-9]/g, '');
}

let keys: Set<string> | null = null;
let byBrand: Uint8Array | null = null;

/** Vrai si la maison est une maison de niche. */
export function isNicheBrand(name: string): boolean {
  if (!keys) keys = new Set(NICHE.split('|').map((n) => brandKey(n.trim())));
  return keys.has(brandKey(name));
}

/** Vrai si le parfum vient d'une maison de niche (reponse gardee par maison). */
export function isNiche(db: Db, p: Perfume): boolean {
  if (!byBrand) byBrand = new Uint8Array(db.brands.length);
  let v = byBrand[p.brandId];
  if (v === 0) {
    v = isNicheBrand(p.brand) ? 2 : 1;
    byBrand[p.brandId] = v;
  }
  return v === 2;
}
