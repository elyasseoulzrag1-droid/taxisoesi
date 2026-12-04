"""Detourage des photos de flacons pour la version artefact (scripts/build_artifact.py).

Les photos du jeu de donnees sont presque toutes prises sur un fond uni (blanc, parfois noir).
On retrouve ce fond depuis les bords de l'image, on le retire et on garde un contour net :

    1. couleur(s) de fond lue(s) sur le cadre de l'image (sa mediane, et le blanc) ;
    2. remplissage depuis les bords a travers les pixels proches du fond ;
    3. verre tres clair : si la silhouette refermee est nettement plus grande que ce qui reste,
       le fond est « entre » dans le flacon par un trou du contour, on garde la silhouette ;
    4. alpha progressif sur une bande d'un pixel au bord (anticrenelage), couleurs du bord
       debarrassees du fond (pas de liseré clair sur fond sombre) ;
    5. flacon recadre, mis a l'echelle et pose en bas au centre d'un cadre transparent 3:4.

Renvoie None quand le fond n'est pas uni : la photo est alors gardee telle quelle.
Necessite numpy, Pillow et opencv-python-headless.
"""
import cv2
import numpy as np
from PIL import Image

T_FLOOD = 16.0  # au-dela de cet ecart au fond, le pixel arrete le remplissage depuis les bords
T_LO, T_HI = 8.0, 34.0  # degrade de l'alpha sur la bande du contour


def _border(a, b=3):
    return np.concatenate(
        [a[:b].reshape(-1, 3), a[-b:].reshape(-1, 3), a[:, :b].reshape(-1, 3), a[:, -b:].reshape(-1, 3)]
    )


def _fill_holes(mask):
    """Bouche les trous : tout ce qui n'est pas relie au cadre (entoure d'une marge vide)."""
    h, w = mask.shape
    ff = np.zeros((h + 2, w + 2), np.uint8)
    ff[1:-1, 1:-1] = mask
    cv2.floodFill(ff, np.zeros((h + 4, w + 4), np.uint8), (0, 0), 2)
    return (ff[1:-1, 1:-1] != 2).astype(np.uint8)


def _main_parts(mask, ratio=0.02, min_area=60):
    """Garde les morceaux significatifs (le flacon), sans poussieres."""
    n, lab, stats, _ = cv2.connectedComponentsWithStats(mask, connectivity=8)
    if n <= 1:
        return None
    areas = stats[1:, cv2.CC_STAT_AREA]
    keep = np.zeros(n, bool)
    keep[1:] = areas >= max(min_area, areas.max() * ratio)
    return keep[lab].astype(np.uint8)


def cutout(im, out_w=300, out_h=400, margin=0.03):
    """Image RGBA out_w x out_h, flacon pose en bas et centre ; None si le fond n'est pas uni."""
    a = np.asarray(im.convert("RGB"), dtype=np.float32)
    h, w, _ = a.shape
    border = _border(a)
    bgs, covered = [], np.zeros(len(border), bool)
    for c in (np.median(border, axis=0), np.array([255.0, 255.0, 255.0])):
        near = np.abs(border - c).max(axis=1) < 24
        if near.mean() > 0.12 and not any(np.abs(c - b).max() < 24 for b in bgs):
            bgs.append(c)
            covered |= near
    if not bgs or covered.mean() < 0.6:
        return None
    dists = np.stack([np.abs(a - c).max(axis=2) for c in bgs])
    d = dists.min(axis=0)
    bgpix = np.stack(bgs)[dists.argmin(axis=0)]

    weak = (d >= T_FLOOD).astype(np.uint8)
    closed = cv2.morphologyEx(weak, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5)))
    free = (1 - closed).astype(np.uint8)
    _, lab = cv2.connectedComponents(free, connectivity=4)
    edge = np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))
    background = np.isin(lab, edge[edge != 0]) & (free == 1)
    obj = _main_parts((~background).astype(np.uint8))
    if obj is None or obj.sum() < h * w * 0.01:
        return None

    big = cv2.morphologyEx(weak, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (17, 17)))
    big = cv2.morphologyEx(big, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5)))
    sil = _main_parts(_fill_holes(big), min_area=1)
    if sil is not None and sil.sum() > obj.sum() * 1.1:
        obj = sil | obj

    inner = cv2.erode(obj, np.ones((3, 3), np.uint8))
    outer = cv2.dilate(obj, np.ones((3, 3), np.uint8))
    soft = np.clip((d - T_LO) / (T_HI - T_LO), 0, 1)
    alpha = np.where(inner == 1, 1.0, np.where(outer == 1, np.maximum(soft, obj * 0.5), 0.0)).astype(np.float32)
    al = alpha[..., None]
    fg = np.clip(np.where(al > 0.02, (a - (1 - al) * bgpix) / np.maximum(al, 0.02), a), 0, 255)
    rgba = np.dstack([fg, alpha * 255]).astype(np.uint8)

    ys, xs = np.nonzero(alpha > 0.02)
    crop = Image.fromarray(rgba[ys.min() : ys.max() + 1, xs.min() : xs.max() + 1], "RGBA")
    cw, ch = crop.size
    s = min(out_w * (1 - 2 * margin) / cw, out_h * (1 - margin) / ch)
    nw, nh = max(1, round(cw * s)), max(1, round(ch * s))
    # Reduction en alpha premultiplie : pas de franges sombres ou claires au bord.
    small = crop.convert("RGBa").resize((nw, nh), Image.LANCZOS).convert("RGBA")
    canvas = Image.new("RGBA", (out_w, out_h), (0, 0, 0, 0))
    canvas.paste(small, ((out_w - nw) // 2, out_h - nh))
    return canvas
