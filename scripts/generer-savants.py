# Médaillons PROVISOIRES des « figures du jour » (public/savants/<id>.webp) :
# les initiales sur la couleur de la matière, en attendant les vraies photos
# (voir public/savants/LISEZ-MOI.md). Lancé à la main : python3 scripts/generer-savants.py
# Ne remplace pas un fichier déjà présent (une vraie photo), sauf avec --forcer.
import re, sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

RACINE = Path(__file__).resolve().parent.parent
COULEURS = dict(re.findall(r'^\s{2}"?([a-z-]+)"?: \{\n\s{4}couleur: "(#[0-9A-Fa-f]{6})"', (RACINE / "lib" / "couvertures.ts").read_text(encoding="utf-8"), re.M))
SOURCE = (RACINE / "lib" / "savants.ts").read_text(encoding="utf-8")
DOSSIER = RACINE / "public" / "savants"
POLICE = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 120)
TAILLE = 320

def medaillon(couleur, initiales):
    rgb = tuple(int(couleur[i : i + 2], 16) for i in (1, 3, 5))
    clair = tuple(round(c + (255 - c) * 0.25) for c in rgb)
    img = Image.new("RGB", (TAILLE, TAILLE), rgb)
    d = ImageDraw.Draw(img)
    d.ellipse((-60, -60, 200, 200), fill=clair)
    boite = d.textbbox((0, 0), initiales, font=POLICE)
    l, h = boite[2] - boite[0], boite[3] - boite[1]
    d.text(((TAILLE - l) / 2 - boite[0], (TAILLE - h) / 2 - boite[1]), initiales, font=POLICE, fill=(255, 253, 248))
    return img

if __name__ == "__main__":
    forcer = "--forcer" in sys.argv
    DOSSIER.mkdir(parents=True, exist_ok=True)
    n = 0
    # Chaque thème, puis ses figures : s("id", "sorte", "nom", "nomAr", "dates", "initiales", …).
    for bloc in re.finditer(r'^\s{2}"?([a-z-]+)"?: \[\n(.*?)^\s{2}\],', SOURCE, re.M | re.S):
        theme, corps = bloc.group(1), bloc.group(2)
        for ident, initiales in re.findall(r's\("([a-z0-9-]+)", "[a-z]+", "[^"]*", "[^"]*", "[^"]*", "([^"]+)"', corps):
            cible = DOSSIER / f"{ident}.webp"
            if cible.exists() and not forcer:
                continue
            medaillon(COULEURS[theme], initiales).save(cible, "WEBP", quality=82)
            n += 1
    print(f"[savants] {n} médaillons")
