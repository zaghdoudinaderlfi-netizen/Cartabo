# Créer un cours HTML pour la bibliothèque officielle

Les pages de la bibliothèque officielle (les cours Nadtech) vivent dans le code, dans `contenu/cours/`. Elles ne sont jamais servies telles quelles : une route de Cartabo les lit, retire les corrections si elles ne sont pas autorisées, ajoute les outils, puis les affiche dans un cadre isolé (voir `AUDIT.md`, niveau A).

## Du fichier à l'élève

1. Ajouter `nom.html` (et `nom-ar.html`) dans `contenu/cours/`, lancer `npm run cours:verifier`, fusionner dans `main`.
2. Après le déploiement, l'administrateur de la plateforme ouvre **Bibliothèque officielle** (`/plateforme/bibliotheque`) : aperçu de la page, puis cases à cocher des établissements qui la voient.
3. Dans le studio, l'enseignant ajoute le bloc **Page de la bibliothèque** (famille « Documents »), choisit la page, publie et donne le cours à une classe.
4. Sur la page **Rendus des élèves** du devoir : interrupteurs **Corrigé visible** et **Copier-coller autorisé**, modifiables à tout moment.

5. **Travail de l'élève** (devoir « Travail à faire ») : ses cellules de code et réponses `[data-reponse]` sont sauvegardées et restaurées ; sous chaque `<section>` titrée, un bouton « Je n'ai pas compris cette partie » ; en fin de page, l'avis et le dépôt du compte rendu (fichier joint facultatif, 20 Mo au plus ; coéquipiers si l'enseignant a activé « Travail de groupe »). **Déposer rend la copie.** L'enseignant voit le travail dans la correction de chaque copie, et les noms dans « Difficultés signalées ». En « Cours à consulter », rien n'est enregistré.

La page est servie par `app/bibliotheque/[page]/route.ts`, dans un cadre isolé (origine opaque : elle ne voit ni la session ni Cartabo). `localStorage` y est remplacé par une mémoire de page : les préférences d'un outil (thème, position de la calculatrice) ne durent que le temps de la page. La dictée vocale peut être refusée par le navigateur dans ce cadre.

## Nom du fichier et langue

- Minuscules, chiffres et tirets, extension `.html` : `nadtech-nsi-ch1-arithmetique-variables.html`.
- **Version arabe** : même nom, suivi de `-ar` : `nadtech-nsi-ch1-arithmetique-variables-ar.html`. L'élève reçoit la version de sa langue, ou l'autre si elle n'existe pas. L'enseignant peut imposer une langue au moment où il donne le cours.
- Une page arabe porte `<html lang="ar" dir="rtl">`.

## Ce qui est automatique

Quand un enseignant donne la page à sa classe, le serveur ajoute lui-même :

- le panneau **Outils d'aide** : zoom, contraste, police dys, espacement des lettres, lignes courtes, règle de lecture, mode concentration, minuteur ;
- la **lecture à voix haute** et la **calculatrice** (pour les élèves qui ont l'aménagement « calculatrice », ou si la matière l'autorise) ;
- la **dictée vocale** sous les zones de réponse rédigées ;
- les **réglages de confort** du profil de l'élève : police, interlignage, fond teinté, animations réduites ;
- les **consignes découpées**, pour les élèves qui ont cet aménagement ;
- la sauvegarde des exercices, le dépôt (individuel ou en groupe, si l'enseignant l'active), l'avis « pas compris » et le blocage du copier-coller (si l'enseignant le choisit).

Tu n'as rien à écrire pour ça dans ton HTML.

## Ce que ton HTML doit respecter

| Pour que… | Il faut… |
|---|---|
| les outils s'injectent | un `</head>` et un `</body>` dans le fichier |
| le **mode concentration** marche | des `<section>` **côte à côte** (jamais l'une dans l'autre), chacune avec un `<h2>` |
| la **dictée** apparaisse | une zone de réponse en `<textarea>` **sans** `class="code"` (les zones de code n'en ont pas) |
| la dictée **n'apparaisse pas** sous un brouillon | l'attribut `data-sans-dictee` sur le `<textarea>` |
| les **corrections** restent masquées | les mettre dans un bloc `class="correction"` : le serveur le vide tant que « Corrigé visible » est désactivé (jamais de mot de passe dans la page) |
| chaque **cellule de code** ait sa sauvegarde | un `id` unique sur la cellule ou sur son plus proche parent (deux cellules sous le même `id` s'écrasent) |
| le **mode jour** soit lisible | utiliser les variables du thème (`var(--ink)`, `var(--muted)`…) plutôt que des couleurs claires écrites en dur (`#e7f0ff`…) |
| la page marche dans le cadre isolé | pas d'accès à `localStorage`, aux cookies ou à la page parente sans `try/catch` : la page n'a pas d'origine propre |

Le plus simple : copie un cours existant du même type (NSI, techno, SNT) et change le contenu.

## Avant de pousser

```bash
npm run cours:verifier nadtech-mon-cours.html   # contrôle la structure (sans argument : tous les cours)
npm run cours:mode-jour                          # régénère le correctif du mode jour
```

- `cours:verifier` signale les erreurs (fichier mal formé, script d'outil qui ne se charge pas) et les avertissements (sections imbriquées, sections sans titre…). Il sort en erreur s'il y en a au moins une.
- `cours:mode-jour` relit les styles de tous les cours et met à jour `lib/cours-html/cours-mode-jour.ts`. À relancer si ton cours introduit de nouvelles classes avec du texte coloré. Sans cours dans `contenu/cours/`, il ne touche à rien.

Puis regarde le cours en **mode jour** et en **mode concentration** : ce sont les deux endroits où un cours neuf peut déranger.

## Pages HTML des enseignants (niveau B)

Un enseignant peut envoyer sa propre page dans le bloc **« HTML interactif »** du studio (fichier `.html`, ou code collé, 2 Mo au plus). Avec la case **« Outils de Cartabo »** cochée, sa page reçoit les mêmes outils qu'une page de la bibliothèque (mêmes règles d'écriture que ci-dessus : `<section>` avec `<h2>`, `class="correction"`, `data-reponse`…), sans la mention des droits de Nadtech. Elle est servie par `app/page-html/[bloc]/route.ts`, dans un cadre isolé **sans aucune connexion réseau** : elle peut charger des scripts (CDN), mais pas appeler un site (`fetch`, XHR). Case décochée : la page est affichée telle quelle, et peut toujours envoyer un score par `parent.postMessage({ type: "cartabo-score", score, total }, "*")`.
