#!/usr/bin/env python3
"""Régénère lib/cours-html/cours-mode-jour.ts depuis les <style> de contenu/cours/*.html.

À relancer après avoir ajouté un cours qui introduit de nouvelles classes CSS
avec du texte coloré (var(--cyan)...) ou pâle (#e7f0ff...) :
    npm run cours:mode-jour
Voir le commentaire de lib/cours-html/cours-mode-jour.ts pour le pourquoi.
"""
import re, glob, collections, pathlib

ACCENT = {'cyan': '#0e7490', 'ok': '#047857', 'violet': '#6d28d9', 'pink': '#be185d',
          'amber': '#b45309', 'warn': '#b45309', 'err': '#b91c1c'}
PALE = {'#e7f0ff': '#1a1724', '#cfe6ff': '#1a1724', '#dff5e9': '#14532d', '#bfe6c9': '#166534',
        '#7ee0a6': '#166534', '#ffe3b0': '#92400e', '#7c8aa6': '#4b4763', '#9aa7c2': '#4b4763',
        '#6b7a99': '#4b4763'}
ROOT = pathlib.Path(__file__).resolve().parent.parent
sortie = collections.defaultdict(set)

pages = sorted(glob.glob(str(ROOT / "contenu/cours/*.html")))
if not pages:
    # Sans cours, on garderait un correctif vide : on laisse le fichier tel quel.
    print("Aucun cours dans contenu/cours/ : lib/cours-html/cours-mode-jour.ts n'est pas modifié.")
    raise SystemExit(0)

for f in pages:
    t = open(f, encoding="utf8").read()
    t = re.sub(r"/\*.*?\*/", "", t, flags=re.S)
    st = "".join(re.findall(r"<style[^>]*>(.*?)</style>", t, flags=re.S))
    st = re.sub(r"@keyframes[^{]*\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}", "", st)
    for m in re.finditer(r"([^{}@;]+)\{([^{}]*)\}", st):
        sels = [s.strip() for s in m.group(1).strip().split(",") if s.strip()]
        body = m.group(2)
        if any(("body.light" in s or "data-theme" in s or ":root" in s or "turtle-modal" in s
                or s in ("html", "body", "*") or s.startswith(("from", "to", "0%", "100%"))) for s in sels):
            continue
        mm = re.search(r"(?<![-\w])color:\s*(var\(--(\w+)\)|#[0-9a-fA-F]{6})", body)
        if not mm:
            continue
        val = None
        if mm.group(2) in ACCENT:
            val = ACCENT[mm.group(2)]
        elif mm.group(1).lower() in PALE and not re.search(r"background(?:-color)?:\s*#(?:0|1)[0-9a-f]{5}", body, re.I):
            val = PALE[mm.group(1).lower()]
        if not val:
            continue
        # texte accent sur fond plein de la même couleur : ne pas toucher
        if re.search(r"background(?:-color)?:\s*var\(--(?:cyan|ok|violet|pink|amber|warn|err)\)", body):
            continue
        for s in sels:
            if len(s) < 100 and not re.search(r"[{}@]", s):
                sortie[val].add(s)

def sel(s):
    # `:not(.lfi-contraste-eleve)` : le contraste élevé (blanc sur noir) garde la priorité.
    return f'body.light:not(.lfi-contraste-eleve) {s},html[data-theme="light"] body:not(.lfi-contraste-eleve) {s}'

blocs = [",\n".join(sel(s) for s in sorted(ss)) + f" {{ color: {val} !important; }}"
         for val, ss in sorted(sortie.items())]
css = "\n".join(blocs).replace("`", "\\`").replace("${", "\\${")

ts = '''/**
 * Correctif de lisibilité du MODE JOUR des pages de cours (contenu/cours/*.html).
 *
 * Les cours sont écrits en thème sombre ; le mode jour n'y est pas homogène
 * (`body.light` ici, `[data-theme="light"]` là, aucune règle dans certains
 * fichiers) et laisse du texte très pâle (#e7f0ff, #cfe6ff, #34d399...) sur
 * fond clair, illisible. Ce CSS, injecté dans toutes les pages, assombrit
 * uniquement les couleurs de TEXTE en mode jour. Les variables d'accent
 * (--cyan, --ok...) ne sont volontairement pas modifiées : les boutons les
 * utilisent aussi comme fond, avec du texte sombre.
 *
 * FICHIER GÉNÉRÉ — ne pas modifier à la main : `npm run cours:mode-jour`
 * (scripts/generer-mode-jour.py) le régénère depuis les <style> des cours.
 */
export const CSS_LISIBILITE_MODE_JOUR = `
body.light, html[data-theme="light"] { --muted: #4b4763; }
/* Fond des zones de code en mode jour : sans ça il reste sombre (#0e1526) alors
   que le texte est assombri ci-dessous -> code illisible. :where() = spécificité
   nulle, donc un cours qui définit son propre --code clair (ch4, ch5) garde le sien. */
:where(body.light), html[data-theme="light"] :where(body) { --code: #f3f5fc; }
''' + css + '''
`;
'''
(ROOT / "lib/cours-html/cours-mode-jour.ts").write_text(ts, encoding="utf8")
print(f"lib/cours-html/cours-mode-jour.ts régénéré : {sum(len(v) for v in sortie.values())} sélecteurs")
