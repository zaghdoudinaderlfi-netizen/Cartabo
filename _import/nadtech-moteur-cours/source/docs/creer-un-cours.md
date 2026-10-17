# Créer un nouveau cours HTML

## Ce qui est automatique

Dès qu'un fichier de `contenu/cours/` est rattaché à un cours (champ « page
interactive » dans l'espace prof), le serveur ajoute lui-même, sur la page :

- le panneau **Outils d'aide** (zoom, contraste, police dys, espacement des lettres,
  lignes courtes, règle de lecture, mode concentration, minuteur) ;
- la **lecture à voix haute** et la **calculatrice** ;
- la **dictée vocale** sous les zones de réponse rédigées ;
- les **réglages de confort** du profil de l'élève (police, interlignage,
  fond teinté, animations réduites) ;
- les aménagements PAP activés pour l'élève (consignes découpées) ;
- le tuteur IA, le dépôt, l'avis, la sauvegarde des exercices.

Tu n'as rien à écrire pour ça dans ton HTML.

## Ce que ton HTML doit respecter

| Pour que… | Il faut… |
|---|---|
| les outils s'injectent | un `</head>` et un `</body>` dans le fichier |
| le **mode concentration** marche | des `<section>` **côte à côte** (jamais l'une dans l'autre), chacune avec un `<h2>` |
| la **dictée** apparaisse | une zone de réponse en `<textarea>` **sans** `class="code"` (les zones de code n'en ont pas) |
| la dictée **n'apparaisse pas** sous un brouillon | l'attribut `data-sans-dictee` sur le `<textarea>` (bloc-notes répété sous chaque question, par exemple) |
| les **corrections** restent masquées | les mettre dans un bloc `class="correction"` : le serveur le vide tant que « Corrigé visible » est désactivé (jamais de mot de passe dans la page) |
| chaque **cellule de code** ait sa sauvegarde | un `id` unique sur la cellule ou sur son plus proche parent (deux cellules sous le même `id` s'écrasent) |
| le **mode jour** soit lisible | utiliser les variables du thème (`var(--ink)`, `var(--muted)`…) plutôt que des couleurs claires écrites en dur (`#e7f0ff`…) |
| le nom soit accepté | minuscules, chiffres et tirets, extension `.html` |

Le plus simple : copie un cours existant du même type (NSI, techno, SNT) et
change le contenu.

## Avant de publier

```bash
npm run cours:verifier nadtech-mon-cours.html   # contrôle la structure
npm run cours:mode-jour                          # régénère le correctif du mode jour
```

- `cours:verifier` signale les erreurs (fichier mal formé, script d'outil qui
  ne se charge pas) et les avertissements (sections imbriquées, sections sans
  titre…). Sans argument, il contrôle tous les cours.
- `cours:mode-jour` relit les styles de tous les cours et met à jour
  `lib/cours-mode-jour.ts`. À relancer si ton cours introduit de nouvelles
  classes avec du texte coloré. Sans danger si rien n'a changé.

Puis regarde le cours en **mode jour** et en **mode concentration** dans le
navigateur : ce sont les deux endroits où un cours neuf peut déranger.
