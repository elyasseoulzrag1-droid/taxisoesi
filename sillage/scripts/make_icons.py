"""Genere l'icone, l'ecran de demarrage et le favicon de Sillage (monogramme S)."""
import os
import sys
from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FONT = os.path.join(ROOT, 'node_modules/@expo-google-fonts/jost/400Regular/Jost_400Regular.ttf')
# Le S de Jost est plus grand que celui d'une police a empattements a taille egale.
FONT_SCALE = 0.95
INK = (18, 18, 18)
CHAMPAGNE = (184, 155, 114)
WHITE = (255, 255, 255)


def monogram(size, bg, fg, ring, scale=0.62, transparent=False):
    img = Image.new('RGBA', (size, size), (0, 0, 0, 0) if transparent else bg + (255,))
    d = ImageDraw.Draw(img)
    font = ImageFont.truetype(FONT, int(size * scale * FONT_SCALE))
    text = 'S'
    box = d.textbbox((0, 0), text, font=font)
    w, h = box[2] - box[0], box[3] - box[1]
    d.text(((size - w) / 2 - box[0], (size - h) / 2 - box[1] - size * 0.01), text, font=font, fill=fg)
    if ring:
        m = size * 0.14
        d.ellipse([m, m, size - m, size - m], outline=ring, width=max(2, size // 160))
    return img


def main():
    out = os.path.join(ROOT, 'assets')
    monogram(1024, INK, WHITE, CHAMPAGNE).convert('RGB').save(os.path.join(out, 'icon.png'))
    monogram(1024, INK, INK, INK, scale=0.5, transparent=True).save(os.path.join(out, 'splash-icon.png'))
    monogram(48, INK, WHITE, None, scale=0.8).convert('RGB').save(os.path.join(out, 'favicon.png'))
    fg = monogram(1024, INK, WHITE, CHAMPAGNE, scale=0.42, transparent=True)
    fg.save(os.path.join(out, 'android-icon-foreground.png'))
    Image.new('RGB', (1024, 1024), INK).save(os.path.join(out, 'android-icon-background.png'))
    monogram(1024, INK, WHITE, WHITE, scale=0.42, transparent=True).save(os.path.join(out, 'android-icon-monochrome.png'))
    # Version web installee sur l'ecran d'accueil (iPhone : apple-touch-icon ; Android : manifeste).
    public = os.path.join(ROOT, 'public')
    os.makedirs(public, exist_ok=True)
    big = monogram(1024, INK, WHITE, CHAMPAGNE).convert('RGB')
    for name, px in (('apple-touch-icon.png', 180), ('icon-192.png', 192), ('icon-512.png', 512)):
        big.resize((px, px), Image.LANCZOS).save(os.path.join(public, name))
    print('ok', file=sys.stderr)


if __name__ == '__main__':
    main()
