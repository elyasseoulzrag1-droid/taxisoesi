#!/usr/bin/env python3
"""Construit la base de parfums compacte de l'appli a partir de deux jeux de donnees ouverts :

- `doevent/perfume` (Hugging Face, licence MIT, ~26 000 parfums) : base de depart ;
- "Fragrantica.com Fragrance Dataset" (Kaggle, CC BY-NC-SA 4.0, ~24 000 parfums), facultatif :
  pyramides tete/coeur/fond, accords principaux, parfumeurs, notes des membres, lien Fragrantica ;
- "dataset_Fragrantica_perfumes" (GitHub aStyxxx, ~33 000 parfums de 50 avis ou plus, jusqu'a 2026),
  facultatif : sorties recentes, poids des accords et des notes, tenue, sillage, rapport qualite/prix.

Usage :
    python3 scripts/build_db.py perfumes.jsonl [fra_cleaned.csv [perfumes_actual.csv]]

Sorties :
    src/data/perfumes.json      (marques, notes traduites, accords, parfums)
    src/data/descriptions.json  (textes des marques, charges a la demande)
    src/data/fragrantica.json   (adresse de chaque fiche Fragrantica, chargee a la demande)
    scripts/cache/image_names.json (photo de chaque parfum dans l'archive doevent, lue par build_photos.py)
"""
import csv
import json
import os
import re
import sys
import unicodedata
from collections import Counter, defaultdict

from brand_tiers import NICHE, PRIVE, TIER_NAMES, brand_tier, is_prive, is_side
from frag_data import ACCORDS, BRAND_ALIASES, BRAND_NAMES, BRAND_RENAMES, FRAG_ALIASES, NEW_NOTES, ORIGIN_WORDS

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT_DIR = os.path.join(ROOT, "src", "data")
CACHE_DIR = os.path.join(ROOT, "scripts", "cache")

# ---------------------------------------------------------------------------
# Categories olfactives : axes du radar + etage de la pyramide + couleur
# Axes : A=Agrumes, An=Animales, B=Boisees, E=Epicees, Fl=Florales,
#        Fr=Fruitees, Su=Sucrees, V=Vertes
# Etage : 0=tete, 1=coeur, 2=fond
# ---------------------------------------------------------------------------
CATS = {
    "agrume":        ({"A": 1.0}, 0, "#EED555"),
    "fruit":         ({"Fr": 1.0}, 0, "#EE8F4E"),
    "fleur":         ({"Fl": 1.0}, 1, "#E6A3B4"),
    "fleur_blanche": ({"Fl": 1.0, "Su": 0.1}, 1, "#EFE5C8"),
    "poudre":        ({"Fl": 0.7, "Su": 0.3}, 1, "#B9A6D3"),
    "vert":          ({"V": 1.0}, 0, "#8EBF7B"),
    "aromatique":    ({"V": 0.7, "E": 0.2, "B": 0.1}, 0, "#9D93C8"),
    "the":           ({"V": 0.8, "B": 0.2}, 1, "#A9AC6E"),
    "epice_fraiche": ({"E": 1.0}, 0, "#D0573F"),
    "epice_chaude":  ({"E": 1.0, "Su": 0.25}, 1, "#A6402A"),
    "bois":          ({"B": 1.0}, 2, "#9A7656"),
    "mousse":        ({"B": 0.6, "V": 0.4}, 2, "#6F7A4E"),
    "oud":           ({"B": 0.8, "An": 0.5}, 2, "#5A4E48"),
    "ambre":         ({"Su": 0.55, "E": 0.25, "B": 0.2}, 2, "#C88A3F"),
    "encens":        ({"B": 0.5, "E": 0.5}, 2, "#8F8F99"),
    "ambre_gris":    ({"An": 0.5, "B": 0.3, "V": 0.1, "A": 0.1}, 2, "#CDBFA5"),
    "musc":          ({"An": 0.55, "Fl": 0.25, "Su": 0.2}, 2, "#DAD3CB"),
    "animal":        ({"An": 1.0}, 2, "#6D4B3B"),
    "cuir":          ({"An": 0.6, "B": 0.3, "E": 0.1}, 2, "#7C4A2B"),
    "gourmand":      ({"Su": 1.0}, 2, "#F1E2AE"),
    "tabac":         ({"B": 0.4, "Su": 0.35, "E": 0.25}, 2, "#8D5B2C"),
    "marin":         ({"V": 0.5, "A": 0.5}, 0, "#82B6D8"),
    "aldehyde":      ({"A": 0.4, "Fl": 0.4, "V": 0.2}, 0, "#E6EBF0"),
}
CAT_KEYS = list(CATS.keys())

# Note canonique -> (nom francais, categorie, couleur specifique ou None, etage force ou None)
NOTES = {
    # Agrumes
    "bergamot": ("Bergamote", "agrume", "#DCD86A", None),
    "mandarin": ("Mandarine", "agrume", "#F2A23A", None),
    "green mandarin": ("Mandarine verte", "agrume", "#B5C95A", None),
    "lemon": ("Citron", "agrume", "#F3E15A", None),
    "grapefruit": ("Pamplemousse", "agrume", "#F2A08A", None),
    "citruses": ("Agrumes", "agrume", None, None),
    "tangerine": ("Tangerine", "agrume", "#F4A647", None),
    "lime": ("Citron vert", "agrume", "#A7CF4E", None),
    "petitgrain": ("Petit-grain", "agrume", "#B9C46A", None),
    "bitter orange": ("Orange amère", "agrume", "#E8892B", None),
    "orange": ("Orange", "agrume", "#F29A2E", None),
    "yuzu": ("Yuzu", "agrume", "#F0D84E", None),
    "lemon zest": ("Zeste de citron", "agrume", "#F3E15A", None),
    "clementine": ("Clémentine", "agrume", "#F39A3A", None),
    "neroli": ("Néroli", "agrume", "#F4E7C3", None),
    "caviar lime": ("Citron caviar", "agrume", "#A7CF4E", None),
    "limequat": ("Limequat", "agrume", "#B8D45A", None),
    "cologne accord": ("Accord cologne", "agrume", None, None),
    # Fruits
    "peach": ("Pêche", "fruit", "#F3A27A", None),
    "pear": ("Poire", "fruit", "#D7D08A", None),
    "blackcurrant": ("Cassis", "fruit", "#4B2142", None),
    "apple": ("Pomme", "fruit", "#C7D36B", None),
    "green apple": ("Pomme verte", "fruit", "#9CC75A", None),
    "red apple": ("Pomme rouge", "fruit", "#C8343C", None),
    "raspberry": ("Framboise", "fruit", "#D1213F", None),
    "plum": ("Prune", "fruit", "#5D2A4A", 1),
    "pineapple": ("Ananas", "fruit", "#F2C04B", None),
    "lychee": ("Litchi", "fruit", "#F2C6C9", None),
    "rhubarb": ("Rhubarbe", "fruit", "#D9667A", None),
    "apricot": ("Abricot", "fruit", "#F2A65A", None),
    "fig": ("Figue", "fruit", "#7E5A7A", 1),
    "fruity notes": ("Notes fruitées", "fruit", None, None),
    "strawberry": ("Fraise", "fruit", "#E0425A", None),
    "passion fruit": ("Fruit de la passion", "fruit", "#E8B33A", None),
    "melon": ("Melon", "fruit", "#E9C27E", None),
    "blackberry": ("Mûre", "fruit", "#3E1F3A", None),
    "mango": ("Mangue", "fruit", "#F2A93B", None),
    "cherry": ("Cerise", "fruit", "#A3172E", 1),
    "cranberry": ("Canneberge", "fruit", "#B3263E", None),
    "mirabelle": ("Mirabelle", "fruit", "#EBC24B", None),
    "champagne rose": ("Champagne rosé", "fruit", "#F1D3C2", None),
    "guarana": ("Guarana", "fruit", "#B5412F", None),
    # Fleurs
    "rose": ("Rose", "fleur", "#8F0A12", None),
    "rose water": ("Eau de rose", "fleur", "#E8A3AE", None),
    "violet": ("Violette", "poudre", "#6E4C9A", None),
    "geranium": ("Géranium", "fleur", "#E07A8E", None),
    "lily of the valley": ("Muguet", "fleur", "#EDF2DD", None),
    "peony": ("Pivoine", "fleur", "#EAA0B6", None),
    "freesia": ("Freesia", "fleur", "#F1C7D6", None),
    "magnolia": ("Magnolia", "fleur", "#F1DCE0", None),
    "heliotrope": ("Héliotrope", "poudre", "#C8B5DD", None),
    "floral notes": ("Notes florales", "fleur", None, None),
    "lily": ("Lys", "fleur_blanche", "#F4EEDC", None),
    "orchid": ("Orchidée", "fleur", "#C98BC0", None),
    "lotus": ("Lotus", "fleur", "#F0C9D3", None),
    "carnation": ("Œillet", "fleur", "#D2475A", None),
    "mimosa": ("Mimosa", "fleur", "#F2D650", None),
    "honeysuckle": ("Chèvrefeuille", "fleur_blanche", "#F3E6B5", None),
    "hyacinth": ("Jacinthe", "fleur", "#8E8BD0", None),
    "narcissus": ("Narcisse", "fleur", "#F0D96A", None),
    "everlasting flower": ("Immortelle", "fleur", "#E8C35A", None),
    "sweet pea": ("Pois de senteur", "fleur", "#E9B4D0", None),
    "osmanthus": ("Osmanthus", "fleur", "#F0B25A", None),
    "oleander": ("Laurier-rose", "fleur", "#E89AB0", None),
    "arum lily": ("Arum", "fleur_blanche", None, None),
    "hellebore": ("Hellébore", "fleur", None, None),
    "hedione": ("Hédione", "fleur_blanche", "#F4EFE1", None),
    "iris": ("Iris", "poudre", "#A799CD", None),
    "jasmine": ("Jasmin", "fleur_blanche", "#F4EFE1", None),
    "jasmine sambac": ("Jasmin sambac", "fleur_blanche", "#F4EFE1", None),
    "night blooming jasmine": ("Jasmin de nuit", "fleur_blanche", "#EDE6D2", None),
    "orange blossom": ("Fleur d'oranger", "fleur_blanche", "#F7EBD1", None),
    "mandarin orange blossom": ("Fleur de mandarinier", "fleur_blanche", "#F7E6C8", None),
    "tuberose": ("Tubéreuse", "fleur_blanche", "#F1EAD8", None),
    "ylang-ylang": ("Ylang-ylang", "fleur_blanche", "#F1DD8A", None),
    "gardenia": ("Gardénia", "fleur_blanche", "#F3EEDF", None),
    "tiare": ("Tiaré", "fleur_blanche", "#F5EDD5", None),
    "aldehyde": ("Aldéhydes", "aldehyde", None, None),
    "ambrette": ("Graine d'ambrette", "musc", "#E2D6C2", None),
    "mahonial": ("Mahonial", "fleur", None, None),
    # Vert et aromatique
    "violet leaves": ("Feuille de violette", "vert", "#5E8C5A", None),
    "galbanum": ("Galbanum", "vert", "#7FAF5B", None),
    "green notes": ("Notes vertes", "vert", None, None),
    "ivy": ("Lierre", "vert", "#4F7D4A", None),
    "fresh cut grass": ("Herbe coupée", "vert", "#8CC66A", None),
    "bamboo": ("Bambou", "vert", "#A9C77A", None),
    "gardenia leaves": ("Feuilles de gardénia", "vert", None, None),
    "mate": ("Maté", "vert", "#8A9A55", None),
    "hay": ("Foin", "vert", "#C9B56E", 2),
    "dew drop": ("Rosée", "vert", "#BFD9D6", None),
    "lentisk": ("Lentisque", "vert", "#6E8C55", None),
    "pimento leaves": ("Feuilles de piment", "vert", None, None),
    "lavender": ("Lavande", "aromatique", "#9C8BC9", None),
    "clary sage": ("Sauge sclarée", "aromatique", "#8FA38A", None),
    "mint": ("Menthe", "aromatique", "#69B38A", None),
    "rosemary": ("Romarin", "aromatique", "#7C9A72", None),
    "thyme": ("Thym", "aromatique", "#8C9A6A", None),
    "artemisia": ("Armoise", "aromatique", "#8FA087", None),
    "tarragon": ("Estragon", "aromatique", "#7FA36A", None),
    "aromatic notes": ("Notes aromatiques", "aromatique", None, None),
    "bay": ("Laurier", "aromatique", "#6F8F5A", None),
    "marjoram": ("Marjolaine", "aromatique", "#8AA070", None),
    "angelica": ("Angélique", "aromatique", "#9DB07E", None),
    "juniper": ("Baies de genièvre", "aromatique", "#4F5F7E", None),
    "fougere accord": ("Accord fougère", "aromatique", None, None),
    "tea": ("Thé", "the", "#A9AC6E", None),
    "green tea": ("Thé vert", "the", "#A6B46A", None),
    "oolong tea": ("Thé oolong", "the", "#9C8A55", None),
    "genmaicha": ("Thé genmaicha", "the", None, None),
    # Epices
    "pink pepper": ("Baies roses", "epice_fraiche", "#E58C9E", None),
    "cardamom": ("Cardamome", "epice_fraiche", "#8AA66C", None),
    "ginger": ("Gingembre", "epice_fraiche", "#D9B45A", None),
    "black pepper": ("Poivre noir", "epice_fraiche", "#3B3B3B", None),
    "pepper": ("Poivre", "epice_fraiche", "#4A4A4A", None),
    "coriander": ("Coriandre", "epice_fraiche", "#A3A36A", None),
    "spicy notes": ("Notes épicées", "epice_fraiche", None, None),
    "fresh spices": ("Épices fraîches", "epice_fraiche", None, None),
    "star anise": ("Anis étoilé", "epice_chaude", "#7A4A2E", None),
    "anise": ("Anis", "epice_fraiche", "#C7C08A", None),
    "curcuma": ("Curcuma", "epice_chaude", "#E0A12A", None),
    "elemi": ("Élémi", "epice_fraiche", "#C9C9A0", None),
    "cinnamon": ("Cannelle", "epice_chaude", "#9C4A26", None),
    "nutmeg": ("Muscade", "epice_chaude", "#8A5A3A", None),
    "saffron": ("Safran", "epice_chaude", "#B22B1E", None),
    "clove": ("Clou de girofle", "epice_chaude", "#5E2F1F", None),
    "hot spices": ("Épices chaudes", "epice_chaude", None, None),
    "chili pepper": ("Piment", "epice_chaude", "#C0281E", None),
    "ink": ("Encre", "encens", "#2E3440", None),
    "gunpowder": ("Poudre à canon", "encens", "#55565C", None),
    # Bois
    "sandalwood": ("Santal", "bois", "#A3866B", None),
    "cedarwood": ("Cèdre", "bois", "#8E6A4C", None),
    "vetiver": ("Vétiver", "bois", "#7B7A4E", None),
    "woody notes": ("Notes boisées", "bois", None, None),
    "guaiac wood": ("Bois de gaïac", "bois", "#7A5A44", None),
    "cashmeran": ("Cashmeran", "bois", "#C2AE98", None),
    "cypriol": ("Cypriol", "bois", "#5C4A3A", None),
    "rosewood": ("Palissandre", "bois", "#9A5A48", None),
    "birch": ("Bouleau", "bois", "#B8A88A", None),
    "iso e super": ("Iso E Super", "bois", "#C9B9A0", None),
    "cashmere wood": ("Bois de cachemire", "bois", "#C2AE98", None),
    "palo santo": ("Palo santo", "bois", "#A08A6A", None),
    "kingwood": ("Bois de roi", "bois", None, None),
    "patchouli": ("Patchouli", "bois", "#5E4636", None),
    "oakmoss": ("Mousse de chêne", "mousse", "#6F7A4E", None),
    "chypre accord": ("Accord chypré", "mousse", None, None),
    "oud": ("Oud", "oud", "#5A4E48", None),
    "white truffle": ("Truffe blanche", "mousse", "#B8A890", None),
    # Ambre, resines, encens
    "amber": ("Ambre", "ambre", "#C68A3E", None),
    "salty amber": ("Ambre salé", "ambre", "#C9A06A", None),
    "dry amber": ("Ambre sec", "ambre", "#B07A3A", None),
    "benzoin": ("Benjoin", "ambre", "#B5713A", None),
    "labdanum": ("Labdanum", "ambre", "#8A5A2E", None),
    "myrrh": ("Myrrhe", "encens", "#9A6A3A", None),
    "opoponax": ("Opoponax", "ambre", "#A8743E", None),
    "peru balsam": ("Baume du Pérou", "ambre", "#8E4F2A", None),
    "incense": ("Encens", "encens", "#9A9AA3", None),
    "kyphi accord": ("Accord kyphi", "encens", None, None),
    "ambergris": ("Ambre gris", "ambre_gris", "#CDBFA5", None),
    "ambroxan": ("Ambroxan", "ambre_gris", "#D6C9AF", None),
    # Muscs, animal, cuir
    "musk": ("Musc", "musc", "#DCD5CC", None),
    "musk ambrette": ("Musc ambrette", "musc", "#E2D6C2", None),
    "tonkin musk": ("Musc tonkin", "animal", "#7A5A48", None),
    "animalic notes": ("Notes animales", "animal", None, None),
    "castoreum": ("Castoréum", "animal", "#5C3A28", None),
    "civet": ("Civette", "animal", "#4E3A30", None),
    "beeswax": ("Cire d'abeille", "gourmand", "#E3B54A", None),
    "leather": ("Cuir", "cuir", "#6E3F22", None),
    "suede": ("Daim", "cuir", "#A07A5A", None),
    "birch tar": ("Goudron de bouleau", "cuir", "#2F2620", None),
    # Gourmand, tabac
    "vanilla": ("Vanille", "gourmand", "#F2E3AB", None),
    "vanillin": ("Vanilline", "gourmand", "#F2E3AB", None),
    "tonka bean": ("Fève tonka", "gourmand", "#6A3810", None),
    "coumarin": ("Coumarine", "gourmand", "#8A5A2A", None),
    "caramel": ("Caramel", "gourmand", "#C57E37", None),
    "salted caramel": ("Caramel salé", "gourmand", "#C98A4A", None),
    "toffee": ("Toffee", "gourmand", "#B5743A", None),
    "praline": ("Praliné", "gourmand", "#B98552", None),
    "coffee": ("Café", "gourmand", "#4A2E21", None),
    "cocoa": ("Cacao", "gourmand", "#5B3A27", None),
    "rum": ("Rhum", "gourmand", "#8E4A1E", None),
    "cotton candy": ("Barbe à papa", "gourmand", "#F3C6D6", None),
    "gourmand accord": ("Accord gourmand", "gourmand", None, None),
    "candy": ("Bonbon", "gourmand", "#F0A0B8", None),
    "sugared almond": ("Dragée", "gourmand", "#F3E7DE", None),
    "massoia": ("Massoia", "gourmand", "#EADBB5", None),
    "tobacco": ("Tabac", "tabac", "#8D5B2C", None),
    "tobacco accord": ("Accord tabac", "tabac", "#8D5B2C", None),
    # Marin
    "marine": ("Notes marines", "marin", "#82B6D8", None),
    "sea water": ("Eau de mer", "marin", "#6FA6CC", None),
    "ozonic notes": ("Notes ozoniques", "marin", "#A9CDE3", None),
    "sea breeze": ("Brise marine", "marin", "#9CC4DE", None),
}

# Ingredient brut (minuscule) -> note canonique, pour les cas speciaux
RAW_ALIASES = {
    "iris / orris": "iris",
    "incense / olibanum": "incense",
    "oud / agarwood": "oud",
    "ciste labdanum": "labdanum",
    "cypriol / nagarmota": "cypriol",
    "cashmeran (woody musky)": "cashmeran",
    "blackcurrant bud": "blackcurrant",
    "jasmine (sambac)": "jasmine sambac",
    "mandarin (green)": "green mandarin",
    "green of tangerine": "tangerine",
    "ambroxan (ambergris)": "ambroxan",
    "ambrox (ambergris)": "ambroxan",
    "coumarin (tonka bean note)": "coumarin",
    "hedione (light jasmine)": "hedione",
    "paradisone (light jasmine)": "hedione",
    "kharismal (light jasmine)": "hedione",
    "iso e super (cedarwood note)": "iso e super",
    "calone (marine)": "marine",
    "cascalone (marine)": "marine",
    "aquozone (marine)": "marine",
    "calypsone (marine)": "marine",
    "transluzone (marine)": "marine",
    "oceanol (marine)": "marine",
    "palisander rosewood": "rosewood",
    "balsam (peru)": "peru balsam",
    "chilipepper": "chili pepper",
    "hot pepper": "chili pepper",
    "red chili": "chili pepper",
    "pepper (jalapeno)": "chili pepper",
    "white sugared almond": "sugared almond",
    "salty caramel": "salted caramel",
    "maltol (praline)": "praline",
    "vanillin (vanilla note)": "vanillin",
    "heliotropine (heliotrope)": "heliotrope",
    "lisylang (ylang-ylang)": "ylang-ylang",
    "safraleine (saffron)": "saffron",
    "melozone (melon note)": "melon",
    "prunol (plum)": "plum",
    "prunella (plum)": "plum",
    "mirabelle (plum)": "mirabelle",
    "nerium oleander": "oleander",
    "crinum lily": "lily",
    "hellabore flower": "hellebore",
    "genmai-cha tea accord": "genmaicha",
    "tobacco leaf": "tobacco",
    "red ginger": "ginger",
    "juniper berries": "juniper",
    "citrata mint": "mint",
    "peppermint": "mint",
    "spearmint": "mint",
    "lavandin": "lavender",
    "cherry (black)": "cherry",
    "cherry (morello)": "cherry",
    "mandarin (red)": "mandarin",
    "lime (persian)": "lime",
    "caviar lime (finger)": "caviar lime",
    "musk ambrette": "musk ambrette",
    "tonkin musk": "tonkin musk",
    "civetone (animal note)": "civet",
    "suederal ( suede note)": "suede",
    "presantone h (aldehyde)": "aldehyde",
    "ambre 83 de laire": "amber",
    "buaya laos": "oud",
    "rose centifolia": "rose",
    "rose damascena": "rose",
    "ambrette seed": "ambrette",
    "triplal (green note)": "green notes",
    "dreamwood (sandalwood)": "sandalwood",
    "javanol (sandalwood)": "sandalwood",
    "ebanol (sandalwood)": "sandalwood",
    "santamanol (sandalwood)": "sandalwood",
    "bacdanol (sandalwood)": "sandalwood",
    "sandalore (sandalwood)": "sandalwood",
    "georgywood (cedarwood note)": "cedarwood",
    "timbersilk (cedarwood note)": "cedarwood",
    "timberol (cedarwood note)": "cedarwood",
    "cedramber (cedarwood note)": "cedarwood",
    "vertofix coeur (cedarwood note)": "cedarwood",
    "kephalis (woody note)": "woody notes",
    "timberwood (woody note)": "woody notes",
    "queenwood": "woody notes",
    "kingwood": "kingwood",
    "fougère accord": "fougere accord",
    "champagne rosé": "champagne rose",
    "sclarene": "clary sage",
}

# Indices de parentheses -> note canonique (molecules de synthese)
PAREN_HINTS = {
    "musk": "musk",
    "ambergris": "ambergris",
    "lily of the valley": "lily of the valley",
    "floral notes": "floral notes",
    "floral note": "floral notes",
    "fruity notes": "fruity notes",
    "fruity note": "fruity notes",
    "sandalwood": "sandalwood",
    "marine": "marine",
}

FAMILIES = {
    "FLORAL": ("Florale", {"Fl": 1.6}),
    "WOODY": ("Boisée", {"B": 1.6}),
    "AMBERY (ORIENTAL)": ("Ambrée", {"Su": 0.9, "E": 0.7}),
    "AROMATIC FOUGERE": ("Fougère", {"V": 1.0, "B": 0.4, "E": 0.2}),
    "CITRUS": ("Hespéridée", {"A": 1.6}),
    "CHYPRE": ("Chyprée", {"B": 0.8, "V": 0.5, "A": 0.3}),
    "LEATHER": ("Cuirée", {"An": 0.9, "B": 0.6}),
}
SUBFAMILIES = {
    "AMBERY (ORIENTAL)": ("Ambrée", {"Su": 0.6, "E": 0.4}),
    "CITRUS": ("Hespéridée", {"A": 1.0}),
    "FRUITY": ("Fruitée", {"Fr": 1.0}),
    "FLORAL": ("Florale", {"Fl": 1.0}),
    "WOODY": ("Boisée", {"B": 1.0}),
    "GREEN": ("Verte", {"V": 1.0}),
    "MUSK SKIN": ("Musquée", {"An": 0.6, "Fl": 0.2, "Su": 0.2}),
    "AROMATIC FOUGERE": ("Aromatique", {"V": 0.7, "B": 0.3}),
    "WATERY": ("Aquatique", {"V": 0.5, "A": 0.5}),
    "GOURMAND": ("Gourmande", {"Su": 1.0}),
    "SPICY": ("Épicée", {"E": 1.0}),
    "ALDEHYDIC": ("Aldéhydée", {"Fl": 0.5, "A": 0.5}),
    "CHYPRE": ("Chyprée", {"B": 0.6, "V": 0.4}),
    "LEATHER": ("Cuirée", {"An": 0.6, "B": 0.4}),
    "TOBACCO": ("Tabac", {"B": 0.5, "Su": 0.3, "E": 0.2}),
}

COUNTRIES = {
    "France": "France", "Italy": "Italie", "United States of America": "États-Unis",
    "United Kingdom": "Royaume-Uni", "Spain": "Espagne", "Brazil": "Brésil",
    "United Arab Emirates": "Émirats arabes unis", "Japan": "Japon", "Germany": "Allemagne",
    "Switzerland": "Suisse", "Turkey": "Turquie", "India": "Inde", "Netherlands": "Pays-Bas",
    "Russia": "Russie", "Sweden": "Suède", "Belgium": "Belgique", "Lebanon": "Liban",
    "Saudi Arabia": "Arabie saoudite", "Canada": "Canada", "Australia": "Australie",
    "Poland": "Pologne", "Denmark": "Danemark", "Portugal": "Portugal", "Austria": "Autriche",
    "Kuwait": "Koweït", "Oman": "Oman", "Qatar": "Qatar", "Mexico": "Mexique",
    "Argentina": "Argentine", "China": "Chine", "South Korea": "Corée du Sud",
    "Greece": "Grèce", "Czech Republic": "République tchèque", "Norway": "Norvège",
    "Finland": "Finlande", "Ireland": "Irlande", "Israel": "Israël", "Monaco": "Monaco",
    "Ukraine": "Ukraine", "Romania": "Roumanie", "Hungary": "Hongrie", "Bahrain": "Bahreïn",
    "Singapore": "Singapour", "Thailand": "Thaïlande", "Colombia": "Colombie",
    "South Africa": "Afrique du Sud", "Egypt": "Égypte", "Morocco": "Maroc",
    "Indonesia": "Indonésie", "Philippines": "Philippines", "Iran": "Iran",
    "Pakistan": "Pakistan", "New Zealand": "Nouvelle-Zélande", "Croatia": "Croatie",
    "Lithuania": "Lituanie", "Latvia": "Lettonie", "Estonia": "Estonie",
    "Luxembourg": "Luxembourg", "Bulgaria": "Bulgarie", "Serbia": "Serbie",
    "Slovenia": "Slovénie", "Slovakia": "Slovaquie", "Chile": "Chili", "Peru": "Pérou",
    "Venezuela": "Venezuela", "Taiwan": "Taïwan", "Hong Kong": "Hong Kong",
    "Malaysia": "Malaisie", "Vietnam": "Viêt Nam", "Jordan": "Jordanie",
}

# Maisons connues : mises en avant dans la decouverte
NOTABLE = """Chanel|Hermès|Tom Ford|Maison Francis Kurkdjian|Creed|Amouage|Le Labo|Byredo|Diptyque|
Frédéric Malle|Serge Lutens|Xerjoff|Roja|Parfums De Marly|Initio Parfums Privé|Kilian|Maison Margiela|
Jo Malone London|Montale|Mancera|Nishane|Memo|Atelier Cologne|L'Artisan Parfumeur|Penhaligon's|
Acqua Di Parma|Prada|Armani Privé|Giorgio Armani|Givenchy|Lancôme|Valentino|Mugler|Jean Paul Gaultier|
Kenzo|Chloé|Gucci|Burberry|Carolina Herrera|Rabanne|Viktor & Rolf|Narciso Rodriguez|Bulgari|Cartier|
Van Cleef & Arpels|Boucheron|Lattafa|Armaf|Al Haramain|Ajmal|Matière Première|Essential Parfums|
Ramón Monegal|19-69|Jovoy|Ex Nihilo|Bdk|Goldfield & Banks|Juliette Has A Gun|Kayali|Montblanc|
Hugo Boss|Calvin Klein|Versace|Dolce & Gabbana|Azzaro|Lalique|Etat Libre D'Orange|Comme Des Garçons|
Zadig & Voltaire|Lolita Lempicka|Maison Crivelli|Marc-Antoine Barrois|Louis Vuitton|Loewe|Miller Harris|
Orto Parisi|Nasomatto|Tiziana Terenzi|Sospiro|Vilhelm|Ormonde Jayne|Clive Christian|Arquiste|Goutal|
Guerlain|Dior|Yves Saint Laurent|Marc Jacobs|Issey Miyake|Jimmy Choo|Ralph Lauren|Estée Lauder|
Parle Moi De Parfum|Mizensir|P.Frapin & Cie|Profumum Roma|Histoires De Parfums|Obvious|Escentric Molecules|
D.S. & Durga|Miu Miu|Rochas|Nina Ricci|Cacharel|Balenciaga|Azzedine Alaïa|Elie Saab|Salvatore Ferragamo|
Chopard|Davidoff|Coach|Lacoste|Moschino|Emporio Armani|Nishane Istanbul|Bond No. 9 I Love Ny|Maison Lancôme""".replace("\n", "")
NOTABLE = set(n.strip().lower() for n in NOTABLE.split("|") if n.strip())

SMALL_WORDS = {"de", "du", "des", "d'", "l'", "la", "le", "les", "et", "à", "au", "aux", "en", "of", "and", "pour", "by", "di", "del", "della", "y", "el"}


def fix_case(text: str) -> str:
    """Corrige la casse "Title Case" du jeu de donnees (Eau De Parfum -> Eau de Parfum)."""
    if not text:
        return text
    text = re.sub(r"'S\b", "'s", text)
    text = re.sub(r"(\d)(St|Nd|Rd|Th)\b", lambda m: m.group(1) + m.group(2).lower(), text)
    words = text.split(" ")
    out = []
    for i, w in enumerate(words):
        lw = w.lower()
        if i > 0 and lw in SMALL_WORDS:
            out.append(lw)
        elif i > 0 and (lw.startswith("d'") or lw.startswith("l'")) and len(w) > 2:
            out.append(lw[:2] + w[2:])
        else:
            out.append(w)
    return " ".join(out)


def canon_note(raw: str):
    r = raw.strip()
    lr = r.lower()
    if lr in RAW_ALIASES:
        return RAW_ALIASES[lr]
    m = re.match(r"^(.*?)\s*\((.*)\)\s*$", r)
    if m:
        base, paren = m.group(1).strip().lower(), m.group(2).strip().lower()
        for hint, target in PAREN_HINTS.items():
            if paren == hint or paren.endswith(hint):
                if base not in NOTES:
                    return target
        lr = base
    if lr in NOTES:
        return lr
    return None


CONC_PATTERNS = [
    (r"\bextrait\b", "EXTRAIT"),
    (r"\beau de parfum\b|\bedp\b", "EAU DE PARFUM"),
    (r"\beau de toilette\b|\bedt\b", "EAU DE TOILETTE"),
    (r"\beau de cologne\b|\bcologne\b", "COLOGNE"),
    (r"\bbody mist\b|\bmist\b|\bbrume\b", "BRUME"),
    (r"\belixir\b|\belixir\b", "ÉLIXIR"),
    (r"\bparfum\b$|\ble parfum\b", "PARFUM"),
]
CONCS = ["EXTRAIT", "EAU DE PARFUM", "EAU DE TOILETTE", "COLOGNE", "BRUME", "ÉLIXIR", "PARFUM"]


def concentration(name: str):
    ln = name.lower()
    for pat, label in CONC_PATTERNS:
        if re.search(pat, ln):
            return CONCS.index(label)
    return -1


def texture(desc_words: str) -> int:
    words = set((desc_words or "").split())
    rich = len(words & {"Richer", "Rich", "Mossy", "Classical"})
    fresh = len(words & {"Fresher", "Crisp", "Water", "Fresh"})
    if rich > fresh:
        return 1
    if fresh > rich:
        return -1
    return 0


def short_desc(text: str, limit: int = 280) -> str:
    if not text:
        return ""
    t = re.sub(r"\s+", " ", text).strip().strip('"').strip()
    if len(t) <= limit:
        return t
    cut = t[:limit]
    dot = max(cut.rfind(". "), cut.rfind("! "), cut.rfind("? "))
    if dot > limit * 0.5:
        return cut[: dot + 1]
    return cut.rsplit(" ", 1)[0] + "…"


# ---------------------------------------------------------------------------
# Fusion Fragrantica
# ---------------------------------------------------------------------------
for _k, _v in NEW_NOTES.items():
    NOTES.setdefault(_k, _v)

ORIGIN_RE = re.compile(r"^(?:(?:%s)\s+)+" % "|".join(re.escape(w) for w in ORIGIN_WORDS))
SUFFIX_RE = re.compile(r"\s+(?:absolute|oil|essence|extract|co2|tincture|infusion)$")
ACCORD_KEYS = list(ACCORDS.keys())
RANK_W = [1.0, 0.8, 0.6, 0.45, 0.35]
RICH_ACC = {"amber", "balsamic", "leather", "animalic", "oud", "tobacco", "vanilla", "mossy", "smoky", "warm spicy", "honey", "rum", "whiskey"}
FRESH_ACC = {"citrus", "aquatic", "marine", "fresh", "ozonic", "green", "fresh spicy", "herbal", "mineral", "salty"}
SMALL_ELISION = {"l", "d", "j", "qu"}


def slug(text: str) -> str:
    t = unicodedata.normalize("NFKD", text).encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z0-9]+", "-", t.replace("&", " ")).strip("-")


def brand_key(s: str) -> str:
    s = re.sub(r"^(by|maison|parfums)-", "", s)
    for _ in range(2):
        s = re.sub(r"-(perfumes|parfums|parfum|perfume|fragrances|fragrance|london|paris|parfumeur-createur|cosmeticos|new-york|milano)$", "", s)
    return s.replace("-", "")


def name_key(s: str) -> str:
    return slug(s).replace("-", "")


def frag_note(raw: str):
    r = raw.strip().lower()
    if not r or r == "unknown":
        return None
    cands = [r, r.replace("-", " ")]
    for c in list(cands):
        stripped = SUFFIX_RE.sub("", ORIGIN_RE.sub("", c))
        if stripped and stripped != c:
            cands.append(stripped)
    m = re.match(r"^(.*?)\s*\((.*)\)$", r)
    if m:
        cands += [m.group(2), m.group(1)]
    for c in cands:
        c = c.strip()
        if c in FRAG_ALIASES:
            return FRAG_ALIASES[c]
        if c in NOTES:
            return c
        n = canon_note(c)
        if n:
            return n
        if c.endswith("s") and c[:-1] in NOTES:
            return c[:-1]
    return None


def title_from_slug(s: str, words: dict) -> str:
    """Reconstitue un nom lisible a partir d'un identifiant Fragrantica (l-eau-d-issey -> L'Eau d'Issey)."""
    toks = [t for t in s.split("-") if t]
    out = []
    i = 0
    while i < len(toks):
        t = toks[i]
        if t == "s" and out:
            out[-1] += "'s"
            i += 1
            continue
        nxt = toks[i + 1] if i + 1 < len(toks) else None
        if t in SMALL_ELISION and nxt and not nxt.isdigit():
            out.append(t.capitalize() + "'" + pretty_word(nxt, words))
            i += 2
            continue
        out.append(pretty_word(t, words))
        i += 1
    return fix_case(" ".join(out))


def pretty_word(t: str, words: dict) -> str:
    if len(t) >= 2 and re.fullmatch(r"(x{0,3})(ix|iv|v?i{0,3})", t):
        return t.upper()  # chiffres romains : ii -> II
    form = words.get(t)
    if form and (form.isupper() and len(form) > 1 or any(c.isupper() for c in form[1:])):
        return form
    base = form.lower() if form else t
    return base[:1].upper() + base[1:]


def accord_family(accs):
    fam, sub = Counter(), Counter()
    for rank, a in enumerate(accs):
        _, _, _, f, sb = ACCORDS[ACCORD_KEYS[a]]
        if f:
            fam[f] += RANK_W[rank]
        if sb:
            sub[sb] += RANK_W[rank]
    fk = fam.most_common(1)[0][0] if fam else None
    sk = next((k for k, _ in sub.most_common() if k != fk), None)
    return fk, sk


def accord_texture(accs):
    top = [ACCORD_KEYS[a] for a in accs[:3]]
    rich = sum(1 for a in top if a in RICH_ACC)
    fresh = sum(1 for a in top if a in FRESH_ACC)
    return 1 if rich > fresh else -1 if fresh > rich else 0


def merge_fragrantica(csv_path, perfumes, descs, brands, brand_index, origins, origin_index, note_index):
    """Enrichit les parfums existants et ajoute ceux qui manquent. Renvoie (urls, perfumers, stats)."""
    rows = list(csv.DictReader(open(csv_path, encoding="cp1252", errors="replace"), delimiter=";"))
    fam_keys = list(FAMILIES.keys())
    sub_keys = list(SUBFAMILIES.keys())

    words = {}
    forms = defaultdict(Counter)
    usable = re.compile(r"^[^\W\d_][\w.&-]*$")  # pas d'apostrophe ni de parenthese : "d'Une" ne doit pas donner "Dune"
    for b in brands:
        for w in b.split():
            if usable.match(w):
                forms[name_key(w)][w] += 1
    for p in perfumes:
        for w in p[1].split():
            if usable.match(w):
                forms[name_key(w)][w] += 1
    for k, c in forms.items():
        if k:
            words[k] = c.most_common(1)[0][0]

    bmap = {}
    for i, b in enumerate(brands):
        bmap.setdefault(brand_key(slug(b)), i)
    by_name = {}
    by_short = defaultdict(list)
    for i, p in enumerate(perfumes):
        k = name_key(p[1])
        by_name.setdefault((p[0], k), i)
        by_short[(p[0], re.sub(r"(19|20)\d\d$", "", k))].append(i)

    urls = [""] * len(perfumes)
    perfumers, perfumer_index = [], {}
    used, seen = set(), set()
    unmapped = Counter()
    stats = Counter()

    def note_ids(field):
        out = []
        for raw in field.split(","):
            if not raw.strip():
                continue
            c = frag_note(raw)
            if c is None:
                unmapped[raw.strip().lower()] += 1
                continue
            idx = note_index[c]
            if idx not in out:
                out.append(idx)
        return out

    for r in rows:
        url = r["url"].strip()
        bslug, nslug = r["Brand"].strip(), r["Perfume"].strip()
        if not bslug or not nslug or (bslug, nslug) in seen:
            continue
        seen.add((bslug, nslug))

        top, mid, base = note_ids(r["Top"]), note_ids(r["Middle"]), note_ids(r["Base"])
        mid = [n for n in mid if n not in top]
        base = [n for n in base if n not in top and n not in mid]
        all_notes = top + mid + base
        if not all_notes:
            stats["sans notes"] += 1
            continue
        accs = []
        for k in ("mainaccord1", "mainaccord2", "mainaccord3", "mainaccord4", "mainaccord5"):
            a = r[k].strip().lower()
            if a in ACCORDS and ACCORD_KEYS.index(a) not in accs:
                accs.append(ACCORD_KEYS.index(a))
        nez = []
        for k in ("Perfumer1", "Perfumer2"):
            n = r[k].strip()
            if n and n.lower() != "unknown":
                n = re.sub(r"(^|[\s-])(\w)", lambda m: m.group(1) + m.group(2).upper(), n)
                if n not in perfumer_index:
                    perfumer_index[n] = len(perfumers)
                    perfumers.append(n)
                nez.append(perfumer_index[n])
        try:
            rating = round(float(r["Rating Value"].replace(",", ".")) * 100)
        except ValueError:
            rating = 0
        try:
            votes = int(r["Rating Count"])
        except ValueError:
            votes = 0
        year = int(r["Year"]) if r["Year"].strip().isdigit() else 0
        frag = [top, mid, base, accs, nez, rating, votes]
        path = url.split("/perfume/", 1)[-1].removesuffix(".html")

        bk = brand_key(BRAND_ALIASES.get(bslug, bslug))
        bi = bmap.get(bk)
        target = None
        if bi is not None:
            nk = nslug.replace("-", "")
            target = by_name.get((bi, nk))
            if target is None:
                cands = [i for i in by_short.get((bi, re.sub(r"(19|20)\d\d$", "", nk)), []) if i not in used]
                if len(cands) == 1:
                    target = cands[0]
            if target in used:
                target = None

        if target is not None:
            used.add(target)
            p = perfumes[target]
            old = p[6]
            p[6] = all_notes if len(all_notes) >= 3 else all_notes + [n for n in old if n not in all_notes]
            if not p[2] and year:
                p[2] = year
            if p[4] < 0 and accs:
                fk, sk = accord_family(accs)
                p[4] = fam_keys.index(fk) if fk else -1
                if p[5] < 0:
                    p[5] = sub_keys.index(sk) if sk else -1
            p.append(frag)
            urls[target] = path
            stats["enrichis"] += 1
            continue

        if bi is None:
            name_b = BRAND_NAMES.get(bslug) or title_from_slug(bslug, words)
            bi = len(brands)
            brands.append(name_b)
            brand_index[name_b] = bi
            bmap[bk] = bi
            stats["nouvelles maisons"] += 1
        name = title_from_slug(nslug, words)
        fk, sk = accord_family(accs) if accs else (None, None)
        origin = -1
        country = r["Country"].strip()
        if country:
            o_fr = COUNTRIES.get(country, country)
            if o_fr not in origin_index:
                origin_index[o_fr] = len(origins)
                origins.append(o_fr)
            origin = origin_index[o_fr]
        gender = {"women": 0, "men": 1}.get(r["Gender"].strip(), 2)
        perfumes.append([
            bi, name, year, gender,
            fam_keys.index(fk) if fk else -1, sub_keys.index(sk) if sk else -1,
            all_notes, concentration(name), origin, accord_texture(accs) if accs else 0, frag,
        ])
        descs.append("")
        urls.append(path)
        by_name[(bi, nslug.replace("-", ""))] = len(perfumes) - 1
        stats["ajoutes"] += 1

    total = sum(unmapped.values())
    print(f"Fragrantica : {dict(stats)}  nez : {len(perfumers)}")
    print(f"notes Fragrantica non reconnues : {total} occurrences, {len(unmapped)} distinctes")
    print(unmapped.most_common(30))
    return urls, perfumers


def weighted(field: str):
    """"Vanilla:98|Cacao:19" -> [("vanilla", 98), ("cacao", 19)]"""
    out = []
    for part in field.split("|"):
        name, _, w = part.rpartition(":")
        if not name:
            continue
        try:
            out.append((name.strip(), float(w)))
        except ValueError:
            out.append((part.strip(), 0.0))
    return out


def merge_recent(csv_path, perfumes, descs, brands, brand_index, urls, perfumers, note_index):
    """Troisieme source : met a jour les avis et ajoute les sorties recentes (Kryptonite, Santal de Paris...).

    Les parfums deja presents gardent leur position (les photos sont rangees par position) ; les nouveaux
    sont ajoutes a la fin. Chaque fiche Fragrantica gagne : tenue, sillage, rapport qualite/prix,
    popularite recente, poids des accords et notes dominantes.
    """
    rows = list(csv.DictReader(open(csv_path, encoding="utf-8")))
    fam_keys = list(FAMILIES.keys())
    sub_keys = list(SUBFAMILIES.keys())
    perfumer_index = {n: i for i, n in enumerate(perfumers)}
    by_id = {}
    for i, path in enumerate(urls):
        m = re.search(r"-(\d+)$", path or "")
        if m:
            by_id[int(m.group(1))] = i
    bmap = {}
    for i, b in enumerate(brands):
        bmap.setdefault(brand_key(slug(b)), i)
    by_name = {}
    for i, p in enumerate(perfumes):
        by_name.setdefault((p[0], name_key(p[1])), i)
    stats = Counter()
    unmapped = Counter()

    def notes_of(field):
        out = []
        for raw, w in weighted(field):
            c = frag_note(raw)
            if c is None:
                unmapped[raw.lower()] += 1
                continue
            idx = note_index[c]
            if all(idx != n for n, _ in out):
                out.append((idx, w))
        out.sort(key=lambda x: -x[1])
        return out

    def num(x, scale=100):
        try:
            return round(float(x) * scale)
        except ValueError:
            return 0

    for r in rows:
        fid = int(r["id"])
        top, mid, base = notes_of(r["notes_top"]), notes_of(r["notes_middle"]), notes_of(r["notes_base"])
        flat = notes_of(r["notes_flat"]) if not (top or mid or base) else []
        seen_n = set(n for n, _ in top)
        mid = [x for x in mid if x[0] not in seen_n]
        seen_n |= set(n for n, _ in mid)
        base = [x for x in base if x[0] not in seen_n]
        if flat:
            mid = flat  # sans pyramide : toutes les notes au coeur
        weighted_notes = top + mid + base
        if not weighted_notes:
            stats["sans notes"] += 1
            continue
        accs, acc_w = [], []
        for a, w in weighted(r["accords"]):
            a = a.lower()
            if a in ACCORDS and ACCORD_KEYS.index(a) not in accs and len(accs) < 6:
                accs.append(ACCORD_KEYS.index(a))
                acc_w.append(round(w))
        nez = []
        for n in r["perfumers"].split("|"):
            n = n.strip()
            if n and n.lower() != "unknown":
                if n not in perfumer_index:
                    perfumer_index[n] = len(perfumers)
                    perfumers.append(n)
                nez.append(perfumer_index[n])
        # Notes dominantes : celles que les membres sentent le plus, quel que soit l'etage.
        dom = [n for n, w in sorted(weighted_notes, key=lambda x: -x[1]) if w >= 35][:5]
        frag = [
            [n for n, _ in top], [n for n, _ in mid], [n for n, _ in base], accs, nez,
            num(r["rating_avg"]), int(r["vote_count"] or 0),
            num(r["longevity_avg"]), num(r["sillage_avg"]), num(r["price_value_avg"]),
            int(float(r["recent_magnitude"] or 0)), acc_w, dom,
        ]
        all_notes = [n for n, _ in weighted_notes]
        year = int(float(r["year"])) if r["year"].strip() else 0
        path = r["url"].split("/perfume/", 1)[-1].removesuffix(".html")

        target = by_id.get(fid)
        bslug = slug(r["brand"])
        bk = brand_key(BRAND_ALIASES.get(bslug, bslug))
        bi = bmap.get(bk)
        if target is None and bi is not None:
            cand = by_name.get((bi, name_key(r["name"])))
            if cand is not None and (len(perfumes[cand]) <= 10 or not urls[cand]):
                target = cand
        if target is not None:
            p = perfumes[target]
            if len(p) > 10:
                old = p[10]
                frag[4] = frag[4] or old[4]
                p[10] = frag
            else:
                p.append(frag)
            p[6] = all_notes if len(all_notes) >= 3 else all_notes + [n for n in p[6] if n not in all_notes]
            if not p[2] and year:
                p[2] = year
            if accs:
                fk, sk = accord_family(accs[:5])
                if p[4] < 0 and fk:
                    p[4] = fam_keys.index(fk)
                if p[5] < 0 and sk:
                    p[5] = sub_keys.index(sk)
            urls[target] = path
            stats["mis a jour"] += 1
            continue

        if bi is None:
            bi = len(brands)
            brands.append(r["brand"].strip())
            brand_index[brands[-1]] = bi
            bmap[bk] = bi
            stats["nouvelles maisons"] += 1
        name = r["name"].strip()
        fk, sk = accord_family(accs[:5]) if accs else (None, None)
        gender = {"female": 0, "male": 1}.get(r["gender"].strip(), 2)
        perfumes.append([
            bi, name, year, gender,
            fam_keys.index(fk) if fk else -1, sub_keys.index(sk) if sk else -1,
            all_notes, concentration(name), -1, accord_texture(accs[:5]) if accs else 0, frag,
        ])
        descs.append("")
        urls.append(path)
        by_name[(bi, name_key(name))] = len(perfumes) - 1
        by_id[fid] = len(perfumes) - 1
        stats["ajoutes"] += 1

    print(f"Fragrantica recent : {dict(stats)}  nez : {len(perfumers)}")
    print(f"notes non reconnues : {sum(unmapped.values())} occurrences, {len(unmapped)} distinctes")
    print(unmapped.most_common(30))


def classify(perfumes, brands):
    """Rang de chaque maison et liste des parfums a ne jamais suggerer."""
    pv_sum, pv_n, votes, on_frag = Counter(), Counter(), Counter(), set()
    for p in perfumes:
        if len(p) > 10:
            on_frag.add(p[0])
            votes[p[0]] += p[10][6]
            if len(p[10]) > 9 and p[10][9]:
                pv_sum[p[0]] += p[10][9] / 100
                pv_n[p[0]] += 1
    tiers = []
    for i, b in enumerate(brands):
        pv = pv_sum[i] / pv_n[i] if pv_n[i] else 0
        tiers.append(brand_tier(BRAND_RENAMES.get(b, b), i in on_frag, pv, votes[i]))
    prive, hide = [], []
    for i, p in enumerate(perfumes):
        f = p[10] if len(p) > 10 else None
        if is_side(p[1]):
            hide.append(i)
        elif f and is_prive(tiers[p[0]], p[1], (f[9] / 100) if len(f) > 9 else 0, f[6]):
            prive.append(i)
    # Doublons d'une meme fiche (meme maison et meme nom, meme annee ou fiche sans donnees Fragrantica) :
    # on garde la plus documentee, les autres disparaissent de l'app.
    def dkey(x):
        x = unicodedata.normalize("NFD", x.lower())
        return "".join(c for c in x if unicodedata.category(c) != "Mn").strip()

    groups = defaultdict(list)
    for i, p in enumerate(perfumes):
        groups[(dkey(BRAND_RENAMES.get(brands[p[0]], brands[p[0]])), dkey(p[1]))].append(i)
    dupes = []
    for ids in groups.values():
        if len(ids) < 2:
            continue
        best = max(ids, key=lambda i: (len(perfumes[i]) > 10, perfumes[i][10][6] if len(perfumes[i]) > 10 else 0))
        for i in ids:
            if i == best:
                continue
            a, b = perfumes[i], perfumes[best]
            if len(a) <= 10 or not a[2] or not b[2] or a[2] == b[2]:
                dupes.append(i)
    dupes.sort()
    print(f"doublons ecartes : {len(dupes)}")
    counts = Counter(TIER_NAMES[t] for t in tiers)
    reco = sum(1 for p in perfumes if len(p) > 10 and tiers[p[0]] in (NICHE, PRIVE))
    print(f"maisons : {dict(counts)}  collections privees : {len(prive)}  ecartes : {len(hide)}")
    print(f"parfums de niche (ou prives) sur Fragrantica : {reco + len(prive)}")
    return tiers, prive, hide, dupes


def main(src: str, frag_csv=None, recent_csv=None):
    rows = [json.loads(l) for l in open(src, encoding="utf-8") if l.strip()]

    note_keys = list(NOTES.keys())
    note_index = {k: i for i, k in enumerate(note_keys)}
    unmapped = Counter()

    brands, brand_index = [], {}
    fam_keys = list(FAMILIES.keys())
    sub_keys = list(SUBFAMILIES.keys())
    origins, origin_index = [], {}

    perfumes, descs, images = [], [], []
    seen = set()
    note_usage = Counter()

    for r in rows:
        brand = fix_case((r.get("brand") or "").strip())
        name = fix_case((r.get("name_perfume") or "").strip())
        if not brand or not name:
            continue
        key = (brand.lower(), name.lower())
        if key in seen:
            continue
        seen.add(key)

        if brand not in brand_index:
            brand_index[brand] = len(brands)
            brands.append(brand)

        notes = []
        for ing in r.get("ingredients") or []:
            c = canon_note(ing)
            if c is None:
                unmapped[ing] += 1
                continue
            idx = note_index[c]
            if idx not in notes:
                notes.append(idx)
                note_usage[idx] += 1

        year = 0
        try:
            year = int(str(r.get("years") or "0")[:4])
        except ValueError:
            year = 0

        gender = {"Female": 0, "Male": 1}.get(r.get("gender"), 2)
        fam = fam_keys.index(r["family"]) if r.get("family") in FAMILIES else -1
        sub = sub_keys.index(r["subfamily"]) if r.get("subfamily") in SUBFAMILIES else -1

        origin = -1
        o = r.get("origin")
        if o:
            o_fr = COUNTRIES.get(o, o)
            if o_fr not in origin_index:
                origin_index[o_fr] = len(origins)
                origins.append(o_fr)
            origin = origin_index[o_fr]

        perfumes.append([
            brand_index[brand], name, year, gender, fam, sub, notes,
            concentration(name), origin, texture(r.get("fragrances")),
        ])
        descs.append(short_desc(r.get("description") or ""))
        images.append(r.get("image_name") or "")

    urls, perfumers = [], []
    if frag_csv:
        urls, perfumers = merge_fragrantica(csv_path=frag_csv, perfumes=perfumes, descs=descs, brands=brands,
                                            brand_index=brand_index, origins=origins, origin_index=origin_index,
                                            note_index=note_index)
        if recent_csv:
            merge_recent(recent_csv, perfumes, descs, brands, brand_index, urls, perfumers, note_index)
        note_usage = Counter()
        for p in perfumes:
            for n in p[6]:
                note_usage[n] += 1

    # Maisons renommees vers un nom deja present (« Frederic Malle Editions de Parfums ») : une seule maison
    first = {}
    for i, b in enumerate(brands):
        first.setdefault(BRAND_RENAMES.get(b, b), i)
    remap = {i: first[BRAND_RENAMES.get(b, b)] for i, b in enumerate(brands) if first[BRAND_RENAMES.get(b, b)] != i}
    for p in perfumes:
        if p[0] in remap:
            p[0] = remap[p[0]]
    if remap:
        print("maisons fusionnees :", {brands[i]: brands[j] for i, j in remap.items()})

    tiers, prive, hide, dupes = classify(perfumes, brands)

    notes_out = []
    for k in note_keys:
        fr, cat, color, layer = NOTES[k]
        _, cat_layer, cat_color = CATS[cat]
        notes_out.append([fr, CAT_KEYS.index(cat), color or cat_color, cat_layer if layer is None else layer])

    data = {
        "v": 2,
        "source": "doevent/perfume (Hugging Face, MIT)"
        + (" + Fragrantica.com Fragrance Dataset (Kaggle, CC BY-NC-SA 4.0)" if frag_csv else "")
        + (" + dataset_Fragrantica_perfumes (GitHub aStyxxx)" if recent_csv else ""),
        "accords": [{"n": ACCORDS[k][0], "c": ACCORDS[k][1], "w": ACCORDS[k][2]} for k in ACCORD_KEYS],
        "perfumers": perfumers,
        "axes": ["Agrumes", "Animales", "Boisées", "Épicées", "Florales", "Fruitées", "Sucrées", "Vertes"],
        "cats": [{"k": k, "w": CATS[k][0]} for k in CAT_KEYS],
        "notes": notes_out,
        "fams": [{"n": FAMILIES[k][0], "w": FAMILIES[k][1]} for k in fam_keys],
        "subs": [{"n": SUBFAMILIES[k][0], "w": SUBFAMILIES[k][1]} for k in sub_keys],
        "concs": CONCS,
        "origins": origins,
        "brands": [BRAND_RENAMES.get(b, b) for b in brands],
        "notable": sorted(brand_index[b] for b in brands if b.lower() in NOTABLE),
        "tiers": tiers,
        "prive": prive,
        "hide": hide,
        "dupes": dupes,
        "p": perfumes,
    }

    os.makedirs(OUT_DIR, exist_ok=True)
    with open(os.path.join(OUT_DIR, "perfumes.json"), "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, separators=(",", ":"))
    with open(os.path.join(OUT_DIR, "descriptions.json"), "w", encoding="utf-8") as f:
        json.dump(descs, f, ensure_ascii=False, separators=(",", ":"))
    if frag_csv:
        with open(os.path.join(OUT_DIR, "fragrantica.json"), "w", encoding="utf-8") as f:
            json.dump(urls, f, ensure_ascii=False, separators=(",", ":"))
    # Les parfums ajoutes depuis Fragrantica n'ont pas de photo dans l'archive doevent.
    images += [""] * (len(perfumes) - len(images))
    os.makedirs(CACHE_DIR, exist_ok=True)
    with open(os.path.join(CACHE_DIR, "image_names.json"), "w", encoding="utf-8") as f:
        json.dump(images, f, separators=(",", ":"))

    missing_notable = sorted(NOTABLE - set(b.lower() for b in brands))
    print(f"parfums: {len(perfumes)}  marques: {len(brands)}  notes: {len(notes_out)}")
    print(f"maisons notables trouvees: {len(data['notable'])}  absentes: {missing_notable}")
    print(f"ingredients non reconnus: {sum(unmapped.values())} occurrences, {len(unmapped)} distincts")
    print(unmapped.most_common(40))
    unused = [note_keys[i] for i in range(len(note_keys)) if note_usage[i] == 0]
    print("notes jamais utilisees:", unused)
    print("sans notes:", sum(1 for p in perfumes if not p[6]))


if __name__ == "__main__":
    if len(sys.argv) not in (2, 3, 4):
        sys.exit(__doc__)
    main(*sys.argv[1:])
