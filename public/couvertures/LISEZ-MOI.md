# Couvertures des tableaux de bord

Trois images par matière : `<thème>-1.webp`, `<thème>-2.webp`, `<thème>-3.webp`. Chaque jour, la couverture affiche l'une des trois.

Thèmes : `maths`, `physique-chimie`, `svt`, `technologie`, `informatique` (NSI, SNT), `francais`, `arabe`, `anglais`, `histoire-geo`, `eps`, `arts`, `musique`, `general`.

**Les images actuelles sont provisoires** : des formes simples aux couleurs de chaque matière, faites par `scripts/generer-couvertures.py`.

Pour mettre les vraies images :

1. Prépare des images en paysage, d'environ **1600 × 560 px**, au format **WebP**, de moins de **200 Ko** chacune.
2. Remplace les fichiers du même nom dans ce dossier.
3. Dans `lib/couvertures.ts`, change leur texte alternatif (`alt`, en français et en arabe) pour qu'il décrive la nouvelle image.
4. Ajoute le crédit de chaque photo sur la page des mentions légales.

Le bas de l'image est assombri par un dégradé pour que le texte reste lisible. Mets donc le sujet de la photo plutôt en haut ou au centre.

Une direction peut aussi remplacer l'image d'une matière par sa propre photo, dans Établissement → Couvertures. Ces photos-là sont rangées dans le stockage privé, pas dans ce dossier.
