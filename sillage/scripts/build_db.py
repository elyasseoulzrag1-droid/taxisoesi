#!/usr/bin/env python3
"""Construit la base de parfums compacte de l'appli a partir du jeu de donnees ouvert
`doevent/perfume` (Hugging Face, licence MIT, ~26 000 parfums).

Usage :
    python3 scripts/build_db.py chemin/vers/perfumes.jsonl

Sorties :
    src/data/perfumes.json  (marques, notes traduites, parfums)
    src/data/descriptions.json  (textes des marques, charges a la demande)
"""
import json
import os
import re
import sys
from collections import Counter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT_DIR = os.path.join(ROOT, "src", "data")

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


def main(src: str):
    rows = [json.loads(l) for l in open(src, encoding="utf-8") if l.strip()]

    note_keys = list(NOTES.keys())
    note_index = {k: i for i, k in enumerate(note_keys)}
    unmapped = Counter()

    brands, brand_index = [], {}
    fam_keys = list(FAMILIES.keys())
    sub_keys = list(SUBFAMILIES.keys())
    origins, origin_index = [], {}

    perfumes, descs = [], []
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

    notes_out = []
    for k in note_keys:
        fr, cat, color, layer = NOTES[k]
        _, cat_layer, cat_color = CATS[cat]
        notes_out.append([fr, CAT_KEYS.index(cat), color or cat_color, cat_layer if layer is None else layer])

    data = {
        "v": 1,
        "source": "doevent/perfume (Hugging Face, MIT)",
        "axes": ["Agrumes", "Animales", "Boisées", "Épicées", "Florales", "Fruitées", "Sucrées", "Vertes"],
        "cats": [{"k": k, "w": CATS[k][0]} for k in CAT_KEYS],
        "notes": notes_out,
        "fams": [{"n": FAMILIES[k][0], "w": FAMILIES[k][1]} for k in fam_keys],
        "subs": [{"n": SUBFAMILIES[k][0], "w": SUBFAMILIES[k][1]} for k in sub_keys],
        "concs": CONCS,
        "origins": origins,
        "brands": brands,
        "notable": sorted(brand_index[b] for b in brands if b.lower() in NOTABLE),
        "p": perfumes,
    }

    os.makedirs(OUT_DIR, exist_ok=True)
    with open(os.path.join(OUT_DIR, "perfumes.json"), "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, separators=(",", ":"))
    with open(os.path.join(OUT_DIR, "descriptions.json"), "w", encoding="utf-8") as f:
        json.dump(descs, f, ensure_ascii=False, separators=(",", ":"))

    missing_notable = sorted(NOTABLE - set(b.lower() for b in brands))
    print(f"parfums: {len(perfumes)}  marques: {len(brands)}  notes: {len(notes_out)}")
    print(f"maisons notables trouvees: {len(data['notable'])}  absentes: {missing_notable}")
    print(f"ingredients non reconnus: {sum(unmapped.values())} occurrences, {len(unmapped)} distincts")
    print(unmapped.most_common(40))
    unused = [note_keys[i] for i in range(len(note_keys)) if note_usage[i] == 0]
    print("notes jamais utilisees:", unused)
    print("sans notes:", sum(1 for p in perfumes if not p[6]))


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    main(sys.argv[1])
