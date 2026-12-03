#!/usr/bin/env python3
"""Associe une vraie photo de flacon a chaque parfum de la base.

Les photos viennent de l'archive `images.zip` du jeu de donnees doevent/perfume (Hugging Face,
~26 000 photos, 875 Mo). L'appli ne telecharge jamais l'archive entiere : pour chaque parfum
elle demande seulement les octets de sa photo (requete HTTP « Range »), les decompresse et
les garde en cache. Ce script calcule ou se trouve chaque photo dans l'archive.

A lancer apres build_db.py (qui ecrit scripts/cache/image_names.json) :
    python3 scripts/build_photos.py [--verifier N]

Sortie : src/data/photos.json
    url : adresse de l'archive
    o   : positions des fichiers de l'archive, triees, codees en ecarts (le dernier ecart
          mene a la fin des donnees), donc chaque photo occupe [o[i], o[i+1])
    p   : pour chaque parfum, 1 + numero de sa photo dans `o`, ou 0 s'il n'en a pas

Correspondances :
    1. photo du parfum lui-meme (parfums venant de doevent) ;
    2. sinon, photo d'un parfum de la meme maison et du meme genre dont le nom est identique a
       la concentration pres (ex. Fragrantica « Sauvage » et doevent « Sauvage Eau De Toilette »).
"""
import json
import os
import random
import re
import struct
import sys
import unicodedata
import urllib.request
import zlib
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA_DIR = os.path.join(ROOT, "src", "data")
CACHE_DIR = os.path.join(ROOT, "scripts", "cache")
ZIP_URL = "https://huggingface.co/datasets/doevent/perfume/resolve/main/images.zip"


def fetch_range(url, start, end):
    req = urllib.request.Request(url, headers={"Range": f"bytes={start}-{end}"})
    with urllib.request.urlopen(req, timeout=120) as r:
        if r.status != 206:
            raise RuntimeError(f"le serveur ignore la requete partielle (HTTP {r.status})")
        return r.read()


def zip_size(url):
    req = urllib.request.Request(url, headers={"Range": "bytes=0-0"})
    with urllib.request.urlopen(req, timeout=60) as r:
        return int(r.headers["Content-Range"].split("/")[1])


def read_zip_index(url):
    """Lit le repertoire central de l'archive distante : {nom: position}, fin des donnees."""
    size = zip_size(url)
    tail = fetch_range(url, max(0, size - 65557), size - 1)
    i = tail.rfind(b"PK\x05\x06")
    count, cd_size, cd_off = struct.unpack("<HII", tail[i + 10:i + 20])
    if cd_off == 0xFFFFFFFF or count == 0xFFFF:
        j = tail.rfind(b"PK\x06\x07")
        loc = struct.unpack("<Q", tail[j + 8:j + 16])[0]
        z = fetch_range(url, loc, loc + 55)
        count, cd_size, cd_off = struct.unpack("<QQQ", z[32:56])
    cd = fetch_range(url, cd_off, cd_off + cd_size - 1)
    entries, p = {}, 0
    while cd[p:p + 4] == b"PK\x01\x02":
        method = struct.unpack("<H", cd[p + 10:p + 12])[0]
        csize, usize = struct.unpack("<II", cd[p + 20:p + 28])
        fl, el, cl = struct.unpack("<HHH", cd[p + 28:p + 34])
        off = struct.unpack("<I", cd[p + 42:p + 46])[0]
        name = cd[p + 46:p + 46 + fl].decode("utf-8", "replace")
        if off == 0xFFFFFFFF:
            extra, q = cd[p + 46 + fl:p + 46 + fl + el], 0
            while q < len(extra):
                hid, hl = struct.unpack("<HH", extra[q:q + 4])
                if hid == 1:
                    vals, k = extra[q + 4:q + 4 + hl], 0
                    if usize == 0xFFFFFFFF:
                        k += 8
                    if csize == 0xFFFFFFFF:
                        k += 8
                    off = struct.unpack("<Q", vals[k:k + 8])[0]
                q += 4 + hl
        if method not in (0, 8):
            raise RuntimeError(f"compression non geree ({method}) pour {name}")
        if not name.endswith("/"):
            entries[os.path.basename(name)] = off
        p += 46 + fl + el + cl
    if len(entries) != count:
        print(f"attention : {count} fichiers annonces, {len(entries)} lus")
    return entries, cd_off


def load_zip_index():
    path = os.path.join(CACHE_DIR, "zip_index.json")
    if os.path.exists(path):
        with open(path, encoding="utf-8") as f:
            d = json.load(f)
        return d["entries"], d["end"]
    entries, end = read_zip_index(ZIP_URL)
    os.makedirs(CACHE_DIR, exist_ok=True)
    with open(path, "w", encoding="utf-8") as f:
        json.dump({"entries": entries, "end": end}, f)
    return entries, end


# ---------------------------------------------------------------------------
# Rapprochement des noms

CONC = re.compile(
    r"\b(eau de parfum|eau de toilette|eau de cologne|extrait de parfum|extrait|parfum|edp|edt|edc)\b"
)
YEAR = re.compile(r"\b(19|20)\d\d\b")


def fold(s):
    s = unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z0-9]+", " ", s).strip()


STOP = {"and", "et", "the", "of", "l", "d"}
GENDER = {"pour", "homme", "femme", "for", "men", "women", "man", "woman", "him", "her"}


def name_keys(name, brand, with_parts=False):
    """Cles de rapprochement d'un nom, de la plus sure a la plus large.

    o: mots dans l'ordre, sans concentration ni annee ;
    s: mots tries, sans le nom de la maison ni les petits mots ;
    g: comme s, sans les mentions homme / femme (« Eros Flame » et « Eros Flame Pour Homme »).
    Avec with_parts, ajoute aussi chaque cote d'un nom en deux parties
    (« Replica : By The Fireplace » repond a « By The Fireplace »).
    """
    full = fold(name)
    conc = " ".join(CONC.findall(full))
    base = YEAR.sub(" ", CONC.sub(" ", full)).split()
    brand_words = set(fold(brand).split())
    keys = []
    if base:
        keys.append("o:" + "".join(base))
        words = sorted(w for w in base if w not in brand_words and w not in STOP)
        if words:
            keys.append("s:" + " ".join(words))
            loose = [w for w in words if w not in GENDER]
            if loose and len(loose) < len(words):
                keys.append("g:" + " ".join(loose))
    if with_parts and ":" in name:
        for part in name.split(":"):
            words = YEAR.sub(" ", CONC.sub(" ", fold(part))).split()
            if len(words) >= 2:
                keys.append("o:" + "".join(words))
    return conc, keys


# A defaut de concentration identique, ordre de preference du flacon a montrer
# (sur Fragrantica, un nom sans precision designe en general l'eau de parfum pour les
# parfums feminins et l'eau de toilette pour les masculins).
CONC_RANK = ["", "eau de parfum", "eau de toilette", "parfum", "extrait de parfum", "extrait"]
CONC_RANK_MEN = ["", "eau de toilette", "eau de parfum", "parfum", "extrait de parfum", "extrait"]


def main(verify=0):
    with open(os.path.join(DATA_DIR, "perfumes.json"), encoding="utf-8") as f:
        db = json.load(f)
    with open(os.path.join(CACHE_DIR, "image_names.json"), encoding="utf-8") as f:
        names = json.load(f)
    perfumes, brands = db["p"], db["brands"]
    if len(names) != len(perfumes):
        sys.exit("image_names.json ne correspond pas a perfumes.json : relancez build_db.py")

    entries, end = load_zip_index()
    order = sorted(entries.items(), key=lambda kv: kv[1])
    entry_index = {name: i for i, (name, _) in enumerate(order)}

    photo = [entry_index.get(n, -1) if n else -1 for n in names]
    direct = sum(1 for x in photo if x >= 0)

    # Parfums avec photo, indexes par maison et par cle de nom.
    by_key = defaultdict(list)
    for i, p in enumerate(perfumes):
        if photo[i] < 0:
            continue
        conc, keys = name_keys(p[1], brands[p[0]], with_parts=True)
        for k in keys:
            by_key[(p[0], k)].append((conc, i, p[3]))

    borrowed = 0
    for i, p in enumerate(perfumes):
        if photo[i] >= 0:
            continue
        conc, keys = name_keys(p[1], brands[p[0]])
        prefs = CONC_RANK_MEN if p[3] == 1 else CONC_RANK
        for k in keys:
            # Jamais le flacon de la version homme pour la version femme, ni l'inverse.
            cands = [c for c in by_key.get((p[0], k), ()) if {c[2], p[3]} != {0, 1}]
            if not cands:
                continue

            def rank(c):
                if c[0] == conc:
                    return -1
                return prefs.index(c[0]) if c[0] in prefs else len(prefs)

            photo[i] = photo[min(cands, key=rank)[1]]
            borrowed += 1
            break

    offsets = [off for _, off in order] + [end]
    deltas = [offsets[0]] + [offsets[k] - offsets[k - 1] for k in range(1, len(offsets))]
    out = {"v": 1, "url": ZIP_URL, "o": deltas, "p": [x + 1 for x in photo]}
    with open(os.path.join(DATA_DIR, "photos.json"), "w", encoding="utf-8") as f:
        json.dump(out, f, separators=(",", ":"))

    total = len(perfumes)
    with_photo = sum(1 for x in photo if x >= 0)
    print(f"parfums : {total}  avec photo : {with_photo} ({100 * with_photo / total:.1f} %)")
    print(f"  photo propre : {direct}  photo d'une autre concentration : {borrowed}")
    frag = [i for i, p in enumerate(perfumes) if len(p) > 10]
    for threshold in (500, 1500, 5000):
        pop = [i for i in frag if perfumes[i][10][6] > threshold]
        ok = sum(1 for i in pop if photo[i] >= 0)
        print(f"  plus de {threshold} avis Fragrantica : {ok}/{len(pop)}")
    size = os.path.getsize(os.path.join(DATA_DIR, "photos.json"))
    print(f"photos.json : {size / 1024:.0f} Ko")

    if verify:
        check(perfumes, brands, photo, offsets, verify)


def extract(start, stop):
    rec = fetch_range(ZIP_URL, start, stop - 1)
    if rec[:4] != b"PK\x03\x04":
        raise RuntimeError("en-tete local introuvable")
    method = struct.unpack("<H", rec[8:10])[0]
    fl, el = struct.unpack("<HH", rec[26:30])
    data = rec[30 + fl + el:]
    if method == 8:
        data = zlib.decompressobj(-15).decompress(data)
    return data


def check(perfumes, brands, photo, offsets, n):
    """Telecharge n photos au hasard comme le fera l'appli et verifie qu'elles sont lisibles."""
    ids = [i for i, x in enumerate(photo) if x >= 0]
    random.seed(7)
    sample = random.sample(ids, min(n, len(ids)))

    def one(i):
        k = photo[i]
        try:
            data = extract(offsets[k], offsets[k + 1])
            ok = data[:3] == b"\xff\xd8\xff" or data[:8] == b"\x89PNG\r\n\x1a\n" or data[8:12] == b"WEBP"
            return ok, len(data)
        except Exception as e:  # noqa: BLE001
            return False, str(e)

    with ThreadPoolExecutor(16) as pool:
        res = list(pool.map(one, sample))
    bad = [(sample[k], r[1]) for k, r in enumerate(res) if not r[0]]
    sizes = [r[1] for r in res if r[0]]
    print(f"verification : {len(sample) - len(bad)}/{len(sample)} photos lisibles, "
          f"{sum(sizes) / max(1, len(sizes)) / 1024:.0f} Ko en moyenne")
    for i, err in bad[:10]:
        print("  echec", brands[perfumes[i][0]], perfumes[i][1], err)


if __name__ == "__main__":
    args = sys.argv[1:]
    n = 0
    if args[:1] == ["--verifier"]:
        n = int(args[1]) if len(args) > 1 else 200
    main(n)
