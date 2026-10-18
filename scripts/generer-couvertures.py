# Images PROVISOIRES des couvertures (public/couvertures/<thème>-1|2|3.webp) :
# formes simples aux couleurs de chaque matière (lib/couvertures.ts), en
# attendant les vraies photos. Lancé à la main : python3 scripts/generer-couvertures.py
# Ne remplace pas une image déjà présente, sauf avec --forcer.
import random, re, sys
from pathlib import Path
from PIL import Image, ImageDraw

RACINE = Path(__file__).resolve().parent.parent
SOURCE = (RACINE / "lib" / "couvertures.ts").read_text(encoding="utf-8")
DOSSIER = RACINE / "public" / "couvertures"
LARGEUR, HAUTEUR = 1600, 560

# « theme": { couleur: "#xxxxxx" » ou « theme: { couleur: … » dans COUVERTURES.
THEMES = re.findall(r'^\s{2}"?([a-z-]+)"?: \{\n\s{4}couleur: "(#[0-9A-Fa-f]{6})"', SOURCE, re.M)

def teinte(rgb, f):
    """f > 0 éclaircit, f < 0 assombrit."""
    return tuple(round(c + (255 - c) * f) if f > 0 else round(c * (1 + f)) for c in rgb)

def dessiner(rgb, variante, graine):
    hasard = random.Random(graine)
    img = Image.new("RGB", (LARGEUR, HAUTEUR), teinte(rgb, -0.15))
    calque = Image.new("RGBA", (LARGEUR, HAUTEUR), (0, 0, 0, 0))
    d = ImageDraw.Draw(calque)
    for _ in range(14):
        c = teinte(rgb, hasard.uniform(-0.35, 0.45)) + (hasard.randint(70, 170),)
        x, y = hasard.randint(-200, LARGEUR), hasard.randint(-200, HAUTEUR)
        t = hasard.randint(120, 520)
        if variante == 1:
            d.ellipse((x, y, x + t, y + t), fill=c)
        elif variante == 2:
            e = t // 3
            d.polygon([(x, HAUTEUR + 50), (x + e, HAUTEUR + 50), (x + e + 420, -50), (x + 420, -50)], fill=c)
        else:
            d.polygon([(x, y + t), (x + t // 2, y), (x + t, y + t)], fill=c)
    img.paste(calque, (0, 0), calque)
    return img

if __name__ == "__main__":
    forcer = "--forcer" in sys.argv
    DOSSIER.mkdir(parents=True, exist_ok=True)
    for theme, hexa in THEMES:
        rgb = tuple(int(hexa[i : i + 2], 16) for i in (1, 3, 5))
        for v in (1, 2, 3):
            cible = DOSSIER / f"{theme}-{v}.webp"
            if cible.exists() and not forcer:
                continue
            dessiner(rgb, v, f"{theme}-{v}").save(cible, "WEBP", quality=80, method=6)
    print(f"[couvertures] {len(THEMES)} thèmes")
