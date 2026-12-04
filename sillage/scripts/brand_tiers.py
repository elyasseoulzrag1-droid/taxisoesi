"""Classement des maisons : niche, grandes maisons, grand public, inspirations (dupes) ou inconnues.

Sillage est une application de parfumerie de niche : seules les maisons de niche referencees sur
Fragrantica (et les collections privees des grandes maisons) sont proposees dans « Pour moi »,
« Decouvrir », le layering et le sommelier. Les autres restent consultables par la recherche.
"""
import re
import unicodedata

NICHE, PRIVE, DESIGNER, MASS, CLONE, UNKNOWN = range(6)
TIER_NAMES = ["niche", "prive", "designer", "mass", "clone", "unknown"]

# Grandes maisons de mode, de joaillerie et de cosmetique (parfumerie selective).
DESIGNER_BRANDS = """LoveShackFancy|Etro|Jean Patou|Patou|Vivienne Westwood|Charlotte Tilbury|Derek Lam 10 Crosby|Louis Feraud|
Slava Zaïtsev|Dior|Christian Dior|Guerlain|Tom Ford|Yves Saint Laurent|Giorgio Armani|Armani|Emporio Armani|Chanel|
Dolce&Gabbana|Dolce & Gabbana|Versace|Jean Paul Gaultier|Givenchy|Hermès|Rabanne|Paco Rabanne|Mugler|Thierry Mugler|Lancôme|
Gucci|Prada|Carolina Herrera|Burberry|Bvlgari|Bulgari|Calvin Klein|Maison Martin Margiela|Maison Margiela|Narciso Rodriguez|
Hugo Boss|Boss|Hugo|Valentino|Lalique|Kenzo|Chloé|Viktor&Rolf|Viktor & Rolf|Montblanc|Mont Blanc|Louis Vuitton|Marc Jacobs|
Moschino|Ralph Lauren|Polo Ralph Lauren|Nina Ricci|Estée Lauder|Acqua di Parma|Issey Miyake|Cartier|Lanvin|Donna Karan|DKNY|
Escada|Salvatore Ferragamo|Ferragamo|Lacoste|Lacoste Fragrances|Van Cleef & Arpels|Azzaro|Cacharel|Juicy Couture|Jimmy Choo|
Trussardi|Lolita Lempicka|Elizabeth Arden|Loewe|Elie Saab|Roberto Cavalli|Zadig & Voltaire|Coach|Davidoff|Diesel|
John Varvatos|Agent Provocateur|DSQUARED²|Dsquared2|Guess|Michael Kors|Rochas|Bentley|Bottega Veneta|Chopard|Boucheron|
Alfred Dunhill|Dunhill|Banana Republic|Sisley|Vera Wang|Mercedes-Benz|Balenciaga|Abercrombie & Fitch|Salvador Dali|Shiseido|
Karl Lagerfeld|Lagerfeld|Masaki Matsushima|Jil Sander|Aerin|Benetton|United Colors of Benetton|Oscar de la Renta|Fendi|Tous|
Armand Basi|Tommy Hilfiger|Clinique|Mauboussin|Stella McCartney|CoSTUME NATIONAL|Anna Sui|Ferrari|Dries Van Noten|S.T. Dupont|
Perry Ellis|Balmain|Balmain Beauty|Pierre Balmain|Ermenegildo Zegna|Zegna|Joop!|Grès|Miu Miu|Yohji Yamamoto|Kenneth Cole|Police|
Celine|La Perla|Tiffany|Tiffany & Co.|Mexx|Elizabeth and James|Christian Audigier|Ed Hardy|Missoni|Baldessarini|Jaguar|
Liz Claiborne|Gianfranco Ferre|Ted Lapidus|Bruno Banani|Laura Biagiotti|Vince Camuto|Emanuel Ungaro|Ungaro|John Galliano|
Angel Schlesser|Carven|Tommy Bahama|Adolfo Dominguez|Jacques Fath|Pepe Jeans London|Paul Smith|Cerruti|Blumarine|Ghost|
Hollister|Halston|Bill Blass|Alexander McQueen|Swarovski|Aigner|Etienne Aigner|Esprit|Iceberg|Krizia|Byblos|Genny|Furla|
Ermanno Scervino|Max Mara|Marni|Emilio Pucci|Roberto Verino|Purificacion Garcia|Custo Barcelona|Desigual|Tory Burch|
Kate Spade|Badgley Mischka|Diane von Furstenberg|Kanebo|Chaumet|Porsche Design|Aston Martin|Maserati|Lamborghini|Bugatti|
Alfa Romeo|BMW|Hugo Boss|Calvin Klein|Jesus del Pozo|Halloween|Lancaster|Thierry Mugler|Kenzo|Sonia Rykiel|Ralph Lauren|
Givenchy|Comme des Garcons Play|Philipp Plein|Off-White|Jacquemus|Rabanne|Ermenegildo Zegna|Brioni|Canali|Ermenegildo|
Valentino Garavani|Montale Paris Designer|Carolina Herrera New York|Oscar|Elie Saab|Nina Ricci|Moncler|Hermes|Lalique Parfums|
Kayali|Kayali Fragrances|Huda Beauty|Aramis|Eisenberg|Paloma Picasso|Hanae Mori|Christian Lacroix|Courrèges|Clarins|
La Prairie|Alaia|Alaia Paris|Korloff|Annayake|Christian Louboutin|Reminiscence|Rochas|Chopard|Lanvin|Weil|Jean Louis Scherrer|
Pierre Cardin|Guy Laroche|Ted Baker|Kenzo Paris|Leonard|Revillon|Worth|Lapidus|Moschino|Bijan|Escada|Marina de Bourbon|
Princesse Marina De Bourbon|Mauboussin|Van Cleef|Montana|Claude Montana|Loris Azzaro|Charriol|Ungaro|Daniel Hechter|Jo Malone|Jo Malone London|Narciso|Dolce|Escada|Ferragamo|Laura Mercier|Bobbi Brown|
Givenchy Beauty|Guerlain Paris|Victoria Beckham|Tom Ford Beauty|Mugler Beauty|YSL|Saint Laurent|Prada Beauty|Armani Beauty"""

# Parfumerie de grande distribution, de vente directe, de corps et de celebrites.
MASS_BRANDS = """Benefit|Rare Beauty|Hilary Duff|Tumi|Biotherm|Allsaints|Orebella|Ellis Brooklyn|Pinrose|Lake & Skye|
By Rosie Jane|Zara|Avon|O Boticário|O Boticario|Boticário|Yves Rocher|Natura|Bath & Body Works|Victoria's Secret|Oriflame|
Britney Spears|Ariana Grande|Lush|L'Occitane en Provence|L'Occitane|L’Occitane Au Brésil|L'Occitane au Bresil|Sol de Janeiro|
Granado|The Body Shop|Clean|Clean Reserve|Jennifer Lopez|Nautica|Phlur|Brocard|Aquolina|Sarah Jessica Parker|Molinard|
Paris Hilton|Faberlic|Katy Perry|Glossier|Fragonard|Galimard|Billie Eilish|La Rive|L'Erbolario|Rihanna|Eudora|Jessica Simpson|
Phebo|Beyoncé|Angeline|We Pink|Jeanne Arthes|David Beckham|Sabrina Carpenter|Christina Aguilera|Tesori d'Oriente|Rituals|
Adidas|4711|Korres|Snif|Philosophy|Demeter Fragrance|Demeter|Lady Gaga|Shakira|Playboy|Skylar|Mariah Carey|Taylor Swift|
Naomi Campbell|Fine'ry.|Fine'ry|Pacifica|Kim Kardashian|KKW Fragrance|Madonna|Molton Brown|MAC|Nuancielo|Mary Kay|
Tokyo Milk Parfumerie Curiosite|Harajuku Lovers|Roger & Gallet|Superdry|H&M|Mango|Massimo Dutti|Primark|Deliplus|Lidl|
Suddenly|American Eagle|Aeropostale|Gap|Old Navy|Jequiti|Hinode|Sephora|Sephora Collection|Kylie Jenner|Kylie Cosmetics|
Fenty Beauty|Fenty|Selena Gomez|Justin Bieber|One Direction|Cristiano Ronaldo|Antonio Banderas|Shawn Mendes|Celine Dion|
Halle Berry|Gwen Stefani|Nicki Minaj|Usher|50 Cent|Pitbull|Michael Jordan|Tim McGraw|Blake Shelton|Kenny Chesney|
Bourjois|Rimmel|Max Factor|Revlon|Coty|Jovan|Stetson|Old Spice|Axe|Lynx|Brut|Puma|Nike|Reebok|Kappa|Umbro|Women'Secret|
Instituto Español|Nivea|Dove|Garnier|Amway|Artistry|Jafra|Ésika|Esika|L'Bel|Cyzone|Yanbal|Unique|Quem Disse Berenice|
Novaya Zarya|Dilis Parfum|Christine Lavoisier|Ciel Parfum|Positive Parfum|Farmasi|Lambre|Essens|Bi-es|Lazell|Tiverton|
Real Time|Next|Marks & Spencer|Boots|Superdrug|Body Fantasies|Parfums de Coeur|Dana|Lelas|Fiorucci|Oysho|Bershka|
Pull & Bear|Pull&Bear|Stradivarius|Springfield|Mercadona|Primor|Douglas|Douglas Collection|Kiehl's|Nuxe|OUAI|Sisley Paris Body|
Bath and Body Works|Victorias Secret|Victoria Secret|Pink|Abercrombie|Avril Lavigne|Carrie Underwood|Mariah|Jlo|
J.Lo|Kat Von D|KVD Beauty|Tom Tailor|s.Oliver|Bruno Banani|Mexx|Esprit|Benetton|Police|Jaguar|Playboy|Ellen Tracy|
Liz Claiborne|Perry Ellis|Tommy Bahama|Nautica|Kenneth Cole|Vince Camuto|Ralph Lauren Kids|Mustela|Disney|Air-Val|
Air-Val International|Corsair|Marvel|Mattel|Nickelodeon|Warner Bros|Hello Kitty|Barbie|Minions|Natura Brasil|Body Shop|
Bath & Body|Yardley|Yardley London|Coty Inc|Elizabeth Taylor|Jessica Parker|Charlie|Revlon Charlie|Impulse|So…?|So...?|
Mademoiselle Ruby|Bodycology|Simple Pleasures|Hollister California|Mahogany|Tocca|The 7 Virtues|Dedcool|DedCool|Boy Smells|Fresh|
Berdoues|La Maison de la Vanille|Yves Rocher|Comptoir Sud Pacifique|Jo Milano Paris|Jamharian Perfume|Old Navy|Ulta|Ulta Beauty|Sabon|Rituals Cosmetics"""

# Maisons connues pour leurs inspirations (dupes) et la parfumerie orientale a petit prix.
CLONE_BRANDS = """Lattafa|Lattafa Perfumes|Armaf|Afnan|Maison Alhambra|French Avenue|Paris Corner|PARIS CORNER|Fragrance World|
Rasasi|Al Haramain|Al Haramain Perfumes|Khadlaj|Khadlaj Perfumes|Rayhaan|Zimaya|Swiss Arabian|Ajmal|Arabian Oud|Orientica|
Ard Al Zaafaran|Arabiyat|Arabiyat Prestige|Emper|Riiffs|Riiffs Perfumes|Dumont|Dumont Paris|Alexandria Fragrances|Dua|
Dua Fragrances|Le Monde Gourmand|Maison Asrar|MAISON ASRAR|Ahmed Al Maghribi|Gulf Orchid|Al Wataniah|ALREHAB PERFUMES|
Al-Rehab|Alrehab|Dossier|Kyse Perfumes|Aromatix X French Avenue|Fragrance One|Gissah|Nabeel|Asdaaf|Ard Al Khaleej|Milestone|
Lattafa Pride|Pride|Ard Al Oud|Anfar|Oudh Al Anfar|Nusuk|Fragrance Deluxe|Camara|Lattafa Asdaaf|Maison Alhambra Paris|
Rave|Al Rehab|My Perfumes|ID Parfums|Sorce|Superz|Orientica Perfumes|Arabiyat My Perfumes|Paris Elysees|Solinotes|In The Box|Chatler|Vittorio Bellucci|
Mirada|Sterling Parfums|Sterling|Ahli|Ahlam|Ahmed Perfume|Surrati|Abdul Samad Al Qurashi|Hamidi|Hamidi Oud & Perfumes|
Ajmal Perfumes|Rasasi Perfumes|Al Rasasi|Fragrance World Paris|Emir|Paris Corner Emir|Pendora Scents|Zimaya Perfumes|
Khalis|Khalis Perfumes|Lattafa Perfume|Montagne Parfums|Montagne|Alhambra|Lattafa Khamrah|Who Is Elijah|
Parfums Vintage|Alt Fragrances|Alt. Fragrances|Oakcha|Luxodor|LuNiche|Scentsational|Le Chameau|Divage|Odoratika|
Pocket Parfum|Dua Brands|Dupe|Dupes|Inspired|Ensar Oud Dupe|Mamlakat Al Oud|Hekayat Attar|Assala Prime|Zorannah|
Verset Parfums|El Nabil|Sahari|Ava Luxe|Grandeur|Lattafa Pride|Fragrance Lab|Crafted Gents|Smell Lab|Le Labo Dupe|
Saint Parfum|Hawas|Bait Al Bakhoor|Nylaa|Ard Al Ghazal|Fragrance House|Kanøn|MIIM.MIIC|Scent Theory|Pendora|
Al Fares|Lattafa Ana Abiyedh|Sapil|Hamidi Oud|Junaid Perfumes|Otoori|Ajyad|Anfas|Al Rehab Perfumes"""

# Mots qui signalent un parfum pour enfant, un produit derive ou un format a ecarter des suggestions.
KIDS_RE = re.compile(
    r"\b(minions?|disney|barbie|frozen|reine des neiges|princess(?:e|es)?\b|kids?|baby|b[eé]b[eé]|enfants?|junior|"
    r"pok[eé]mon|spider-?man|hello kitty|peppa|paw patrol|mickey|minnie|my little pony|lol surprise|avengers|batman|"
    r"superman|toy story|sponge ?bob|smurfs?|schtroumpfs?|stitch|cars 2|pj masks|harry potter|star wars|frozen ii|"
    r"teletubbies|little mermaid|petite sir[eè]ne|cinderella|cendrillon|rapunzel|raiponce|moana|vaiana|"
    r"ladybug|miraculous|tinkerbell|f[eé]e clochette|unicorn party|chupa chups)\b",
    re.I,
)
SIDE_RE = re.compile(
    r"\b(body mist|hair mist|hair perfume|parfum cheveux|brume (?:pour le )?(?:corps|cheveux)|body spray|body splash|"
    r"deodorant|d[eé]odorant|shower gel|gel douche|body lotion|body cream|soap|savon|candle|bougie|"
    r"home fragrance|room spray|diffuser|diffuseur|hand cream|hair oil|body oil|huile|aftershave balm|after shave balm|"
    r"discovery set|coffret|gift set|travel set|miniature|mini set|tester)\b",
    re.I,
)
PRIVE_RE = re.compile(
    r"(exclusif|priv[ée]e?\b|hermessence|vestiaire|l'art (?:&|et) la mati[eè]re|les heures|velvet|esprit de parfum|"
    r"collection priv[ée]e|la collection|private blend|les absolus|l'atelier|alchemist|le gemme|parco palladiano|"
    r"collection extraordinaire|essenze|maison lanc[oô]me|olfactories|les infusions|haute parfumerie|"
    r"les parisiennes|l'extrait priv|armani priv)",
    re.I,
)
# Grandes maisons dont toute la parfumerie est exclusive.
PRIVE_BRANDS = """Louis Vuitton|Celine|Dries Van Noten|Bottega Veneta|Chaumet"""


SUFFIX = re.compile(r"\s+(perfumes?|parfums?|parfumerie|fragrances?|paris|london|beauty|cosmetics|new york|milano|roma)$")


def key(s: str) -> str:
    """Nom de maison sans accents, ponctuation ni suffixe (« Orientica Perfumes » -> « orientica »)."""
    s = unicodedata.normalize("NFKD", s.lower())
    s = "".join(c for c in s if not unicodedata.combining(c))
    s = re.sub(r"[^a-z0-9& ]", "", s).strip()
    for _ in range(2):
        s = SUFFIX.sub("", s)
    return re.sub(r"[^a-z0-9]", "", s)


def _set(text: str) -> set:
    return {key(x) for x in text.replace("\n", "").split("|") if x.strip()}


DESIGNER_KEYS = _set(DESIGNER_BRANDS)
MASS_KEYS = _set(MASS_BRANDS)
CLONE_KEYS = _set(CLONE_BRANDS)
PRIVE_BRAND_KEYS = _set(PRIVE_BRANDS)


def brand_tier(name: str, on_fragrantica: bool, price_value: float, votes: int) -> int:
    """Classe une maison. price_value : moyenne Fragrantica du rapport qualite/prix (1 a 5), 0 si inconnue."""
    k = key(name)
    if k in PRIVE_BRAND_KEYS:
        return PRIVE
    if k in CLONE_KEYS:
        return CLONE
    if k in MASS_KEYS:
        return MASS
    if k in DESIGNER_KEYS:
        return DESIGNER
    if not on_fragrantica:
        return UNKNOWN
    # Un tres bon rapport qualite/prix moyen signale une parfumerie bon marche, pas une maison de niche.
    if price_value >= 3.6:
        return MASS
    # Maison presente sur Fragrantica mais presque sans avis : trop confidentielle pour etre recommandee.
    if votes < 100:
        return UNKNOWN
    return NICHE


def is_prive(tier: int, name: str, price_value: float, votes: int) -> bool:
    """Collection privee d'une grande maison (Hermessence, Exclusifs, Private Blend...)."""
    if tier != DESIGNER:
        return False
    if PRIVE_RE.search(name):
        return True
    # Les lignes exclusives sont jugees cheres par les membres de Fragrantica.
    return 0 < price_value <= 2.2 and votes >= 100


def is_side(name: str) -> bool:
    """Parfum pour enfant, produit derive (brume corps, bougie...) ou coffret."""
    return bool(KIDS_RE.search(name) or SIDE_RE.search(name))
