#!/usr/bin/env python3
"""Prepare la version « artefact claude.ai » de Sillage, a partir de la version web.

Un artefact claude.ai est une page privee qui s'ouvre dans l'app Claude (iPhone compris).
Elle n'a pas acces a Internet : tout ce que l'app affiche doit etre publie avec elle.

A lancer apres `npx expo export --platform web` :
    python3 scripts/build_artifact.py [--photos chemin/vers/images.zip] [--sortie artifact]

Ce que fait le script :
    1. copie le code de l'app (dist/_expo -> app/, le prefixe « _ » etant reserve) et ses fichiers
       (polices, icones : dist/assets) ;
    2. rend les adresses relatives (la page n'est pas servie a la racine du site) ;
    3. ecrit index.html : seulement le contenu de la page, l'artefact ajoute le reste ;
    4. avec --photos (archive images.zip de doevent/perfume, 875 Mo, telechargee une fois) :
       detoure chaque flacon (fond transparent, contour net : scripts/cutout.py), le pose en bas
       d'un cadre 3:4 (WebP), et regroupe les photos en paquets d'environ 800 Ko, les parfums les
       plus connus d'abord et en plus grand (src/lib/photos.ts les lit). Sans --photos, l'app
       affiche les flacons illustres.

Sortie (dossier `artifact/`, a publier tel quel) : index.html, app/, assets/, flacons/.
"""
import argparse
import io
import json
import os
import re
import shutil
import struct
import sys
import zlib
from concurrent.futures import ProcessPoolExecutor

SCRIPTS = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(SCRIPTS)
DATA_DIR = os.path.join(ROOT, "src", "data")

# Les photos les plus vues sont plus grandes ; le total reste sous la limite d'un artefact.
PHOTO_TIERS = ((6000, (330, 440), 76), (None, (252, 336), 70))
PACK_BYTES = 800_000
# Dossier des paquets (nouveau nom a chaque changement de format : pas de vieux paquets en cache).
PHOTO_DIR = "flacons"
# Adresse de base des morceaux de code dans le runtime de Metro (expo/src/async-require).
CHUNK_BASE = "url:location.origin+location.pathname"

STYLE = """html,
body {
  height: 100%;
  margin: 0;
  background-color: #ffffff;
}
body {
  overflow: hidden;
  overscroll-behavior: none;
  -webkit-tap-highlight-color: transparent;
  -webkit-text-size-adjust: 100%;
}
#root {
  display: flex;
  height: 100%;
  flex: 1;
}"""

# Lance avant le code de l'app :
# - <base> fige l'adresse des fichiers (sinon ils seraient cherches a la racine apres l'etape suivante) ;
# - l'adresse affichee devient « / » pour que le routeur ouvre l'accueil, et non une page introuvable ;
# - __SILLAGE_PHOTOS__ indique ou sont les paquets de photos (false : flacons illustres) ;
# - __SILLAGE_PHOTO_CUT__ : ces photos sont detourees (fond transparent).
BOOT = """(function () {
  try {
    var base = document.createElement('base');
    base.href = document.baseURI.split('#')[0];
    document.head.insertBefore(base, document.head.firstChild);
  } catch (e) {}
  window.__SILLAGE_PHOTOS__ = %s;
  window.__SILLAGE_PHOTO_CUT__ = %s;
  try {
    history.replaceState(history.state, '', '/' + location.hash);
  } catch (e) {}
})();"""


def safe_name(name):
    """Nom de fichier accepte par les artefacts (le prefixe « _ » est reserve, pas de crochets)."""
    return re.sub(r"[^A-Za-z0-9.@-]", "", name).lstrip("_.")


def copy_app(dist, out):
    """Copie le code (dist/_expo/static/js/web -> app/) et les fichiers (assets/), adresses relatives."""
    js_dir = os.path.join(dist, "_expo", "static", "js", "web")
    assets = os.path.join(dist, "assets")
    if not os.path.isdir(js_dir) or not os.path.isdir(assets):
        sys.exit(f"{dist} incomplet : lancez d'abord `npx expo export --platform web`")
    other = [f for d, _, fs in os.walk(os.path.join(dist, "_expo")) for f in fs if not d.startswith(js_dir)]
    if other:
        sys.exit(f"fichiers inattendus dans dist/_expo : {other[:3]}")
    names = {f: safe_name(f) for f in os.listdir(js_dir)}
    if len(set(names.values())) != len(names):
        sys.exit("deux fichiers de code auraient le meme nom")
    shutil.copytree(assets, os.path.join(out, "assets"))
    os.makedirs(os.path.join(out, "app"))
    patched = 0
    for old, new in names.items():
        with open(os.path.join(js_dir, old), encoding="utf-8") as fh:
            code = fh.read()
        for o, n in names.items():
            code = code.replace(f'"/_expo/static/js/web/{o}"', f'"app/{n}"')
        code = code.replace('"/assets/', '"assets/')
        # Les morceaux de code charges a la demande sont cherches a cote de la page (adresse figee
        # par <base>), et non a la racine du site.
        patched += code.count(CHUNK_BASE)
        code = code.replace(CHUNK_BASE, "url:document.baseURI")
        with open(os.path.join(out, "app", new), "w", encoding="utf-8") as fh:
            fh.write(code)
    if patched != 1:
        sys.exit(f"chargement des morceaux de code introuvable ({patched}) : version d'Expo non prevue")
    return names


def write_index(dist, out, names, photos):
    with open(os.path.join(dist, "index.html"), encoding="utf-8") as fh:
        html = fh.read()
    scripts = re.findall(r'<script src="/_expo/static/js/web/([^"]+\.js)"', html)
    if not scripts:
        sys.exit("aucun script trouve dans dist/index.html")
    tags = "\n".join(f'<script src="app/{names[s]}" defer></script>' for s in scripts)
    page = (
        "<title>Sillage parfums</title>\n"
        '<meta name="claude:viewport-fit-sides" content="cover">\n'
        f"<style>\n{STYLE}\n</style>\n"
        '<noscript>Activez JavaScript pour utiliser Sillage.</noscript>\n'
        '<div id="root"></div>\n'
        f"<script>\n{BOOT % (json.dumps(photos) if photos else 'false', 'true' if photos else 'false')}\n</script>\n"
        f"{tags}\n"
    )
    with open(os.path.join(out, "index.html"), "w", encoding="utf-8") as fh:
        fh.write(page)


# ---------------------------------------------------------------------------
# Photos

def photo_starts():
    with open(os.path.join(DATA_DIR, "photos.json"), encoding="utf-8") as fh:
        data = json.load(fh)
    starts, acc = [], 0
    for x in data["o"]:
        acc += x
        starts.append(acc)
    return data, starts


def popularity(data):
    """Pour chaque photo utilisee : nombre d'avis Fragrantica du parfum le plus connu qui l'affiche."""
    with open(os.path.join(DATA_DIR, "perfumes.json"), encoding="utf-8") as fh:
        perfumes = json.load(fh)["p"]
    pop = {}
    for pid, x in enumerate(data["p"]):
        if not x:
            continue
        p = perfumes[pid]
        votes = p[10][6] if len(p) > 10 and p[10] else 0
        pop[x - 1] = max(pop.get(x - 1, 0), votes)
    return pop


_zip = None


def shrink(job):
    """Lit une photo de l'archive (en-tete local + donnees) et la renvoie detouree en WebP."""
    global _zip
    from PIL import Image

    if SCRIPTS not in sys.path:
        sys.path.insert(0, SCRIPTS)
    from cutout import cutout

    path, entry, start, end, (size, quality) = job
    if _zip is None:
        _zip = open(path, "rb")
    _zip.seek(start)
    rec = _zip.read(end - start)
    if rec[:4] != b"PK\x03\x04":
        return entry, None
    method = struct.unpack("<H", rec[8:10])[0]
    n, e = struct.unpack("<HH", rec[26:30])
    body = rec[30 + n + e:]
    try:
        raw = zlib.decompress(body, -15) if method == 8 else body
        im = Image.open(io.BytesIO(raw)).convert("RGB")
        cut = cutout(im, *size)
        if cut is None:
            # Fond complexe : photo gardee entiere, au meme format.
            cut = im.copy()
            cut.thumbnail(size, Image.LANCZOS)
        buf = io.BytesIO()
        cut.save(buf, "WEBP", quality=quality, method=6, alpha_quality=70)
        return entry, buf.getvalue()
    except Exception:
        return entry, None


def build_packs(zip_path, out):
    data, starts = photo_starts()
    pop = popularity(data)
    order = sorted(pop, key=lambda e: (-pop[e], e))
    def tier(rank):
        for limit, size, quality in PHOTO_TIERS:
            if limit is None or rank < limit:
                return size, quality

    jobs = [(zip_path, e, starts[e], starts[e + 1], tier(rank)) for rank, e in enumerate(order)]
    folder = os.path.join(out, PHOTO_DIR)
    os.makedirs(folder)
    packs, current, size, total, missing = [], [], 0, 0, 0
    fh = None

    def close():
        nonlocal fh, current, size
        if fh:
            fh.close()
            packs.append(current)
        fh, current, size = None, [], 0

    with ProcessPoolExecutor() as pool:
        for i, (entry, webp) in enumerate(pool.map(shrink, jobs, chunksize=64)):
            if webp is None:
                missing += 1
                continue
            if fh is None:
                # Extension .webp : seuls les types de fichiers du web sont publies, et un paquet commence
                # par une photo WebP. Le serveur sait alors renvoyer une seule photo (requete partielle).
                fh = open(os.path.join(folder, f"{len(packs)}.webp"), "wb")
            fh.write(webp)
            current += [entry, len(webp)]
            size += len(webp)
            total += len(webp)
            if size >= PACK_BYTES:
                close()
            if (i + 1) % 2000 == 0:
                print(f"  {i + 1} / {len(jobs)} photos", file=sys.stderr)
    close()
    # cut : flacons detoures (fond transparent), l'app n'a plus besoin de fondre le blanc.
    index = {"v": data["v"], "type": "image/webp", "cut": True, "packs": packs}
    with open(os.path.join(folder, "index.json"), "w", encoding="utf-8") as fh2:
        json.dump(index, fh2, separators=(",", ":"))
    return len(jobs) - missing, missing, len(packs), total


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--photos", help="archive images.zip de doevent/perfume (deja telechargee)")
    ap.add_argument("--sortie", default=os.path.join(ROOT, "artifact"))
    ap.add_argument("--dist", default=os.path.join(ROOT, "dist"))
    args = ap.parse_args()

    out = os.path.abspath(args.sortie)
    if os.path.exists(out):
        shutil.rmtree(out)
    os.makedirs(out)
    names = copy_app(args.dist, out)
    write_index(args.dist, out, names, f"{PHOTO_DIR}/" if args.photos else None)
    print(f"app copiee ({len(names)} fichiers de code)", file=sys.stderr)
    if args.photos:
        ok, missing, n, total = build_packs(args.photos, out)
        print(f"{ok} photos ({missing} illisibles) en {n} paquets, {total / 1e6:.0f} Mo", file=sys.stderr)
    files = sum(len(f) for _, _, f in os.walk(out))
    size = sum(os.path.getsize(os.path.join(d, f)) for d, _, fs in os.walk(out) for f in fs)
    print(f"{out} : {files} fichiers, {size / 1e6:.0f} Mo", file=sys.stderr)


if __name__ == "__main__":
    main()
