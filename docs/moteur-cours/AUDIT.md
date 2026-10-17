# Moteur de cours HTML Nadtech → Cartabo — audit (phase 0)

Audit en lecture seule de l'archive `_import/nadtech-moteur-cours/` (26 fichiers). Aucun code de Cartabo n'a été modifié pour cette phase. La seule exception : `_import/` est exclu de `tsconfig.json` et d'ESLint, comme `_reserve/`.

Ce qu'il faut retenir :

- **Le moteur lui-même est pur.** `lib/cours-interactif.ts` fait 3025 lignes de fonctions « HTML en entrée → HTML en sortie ». Il dépend seulement de `cheerio`, `fs` et `path`, de trois petits fichiers de constantes, et d'aucun modèle Prisma. Il se copie presque tel quel (phase 1). Une version quasi identique se trouve déjà dans `_reserve/espace-cours/lib/cours-interactif.ts`. Celle de l'archive est plus récente : elle retire aussi `data-why` des quiz.
- **Ce qui ne se copie pas, ce sont les routes.**
  - Elles supposent une seule école, des niveaux figés (`Cours.niveau` est un enum) et un champ `Cours.pageInteractive`.
  - Elles servent la page **sur la même origine que la session de l'élève**.
  - Nadtech a deux buckets **publics**.
  - Il y a cinq tables propres à Nadtech : `ProgressionExercice`, `CoursFeedback`, `CompteRendu`, `MembreCompteRendu` et `TempsEcran`.
- **Les pages de cours elles-mêmes ne sont pas dans l'archive.** Nadtech les lit dans `contenu/cours/*.html`. Voir la question 1.

---

## 1. Dépendances, fonction par fonction

Notation des dépendances :

- « HTML » = la fonction ne fait que transformer la chaîne ;
- « API » = le script injecté appelle une route ;
- « Données » = la route doit fournir une valeur venant de la base.

### 1.1 Fonctions de `lib/cours-interactif.ts`

| Fonction | Ce qu'elle fait | Dépendances |
|---|---|---|
| `estNomPageValide`, `lirePageInteractive`, `obtenirPageTraitee` | Lisent `contenu/cours/<fichier>.html` sur le disque et gardent un cache par instance | `fs`, dossier `contenu/cours/` |
| `retirerCorrections`, `activerCorrections`, `contientBlocsCorrection` | Vident `.correction-body`, `.correction` et `[data-quiz][data-answer]` (et `data-why`) | HTML (cheerio) |
| `injecterContexteEleve` | Ajoute le nom de l'élève et ses camarades de classe (pour le dépôt de groupe) | Données : `User.nom/prenom`, élèves de la même classe |
| `injecterWidgetDepot` | Formulaire de dépôt de compte rendu (noms, coéquipiers, fichier, travail) | API `POST /api/comptes-rendus/envoi-fichier`, puis `POST /api/comptes-rendus`. Utilise `MAX_COEQUIPIERS` et `EXTENSIONS_DOCUMENTS` |
| `injecterMessageDelaiDepasse` | Remplace le widget de dépôt par « délai dépassé » | HTML. Données : `Cours.dateLimiteDepot` |
| `injecterScriptProgression` | Restaure et sauvegarde automatiquement (anti-rebond de 20 s) les cellules de code et les `[data-reponse]` | API `POST /api/progression`. Données : sauvegardes `{exerciceId: code}` |
| `injecterWidgetFeedback` | « 😊 J'ai aimé / 😕 Pas compris », un seul avis possible | API `POST /api/cours-feedback`. Données : avis existant |
| `injecterWidgetTuteurIA` | Panneau « Demander un indice » (hibou) | API `GET` et `POST /api/tuteur-ia`. Variable `GEMINI_API_KEY` côté serveur |
| `injecterBattementPresence` | Ping toutes les N secondes pour le temps d'écran | API `POST /api/presence/heartbeat` |
| `injecterSignalActiviteSession` | Déconnexion après inactivité sur un PC partagé | API `/api/auth/csrf` et `/api/auth/session` (NextAuth), `localStorage`, cookie `lfi-appareil-partage` |
| `injecterBlocageCollage`, `collageAutorise` | Bloque le copier-coller | HTML. Données : `Cours.collageAutorise`, `correctionVisible` |
| `injecterMentionDroits` | Pied de page « droits réservés » | HTML |
| `injecterWidgetAccessibilite` | Taille du texte, police, contraste | HTML, `localStorage` |
| `injecterBasculeThemeCours` | Thème clair ou sombre | HTML, `localStorage`, CSS de `cours-mode-jour.ts` |
| `injecterBoutonAccueil` | Bouton retour | HTML (paramètre `href`) |
| `injecterBoutonPdf`, `injecterStylesImpression` | Impression / PDF par le navigateur, avec ou sans corrigé | HTML |
| `injecterWidgetLectureVoixHaute` | Lecture à voix haute (`speechSynthesis`) | HTML (API du navigateur) |
| `injecterDictee` | Dictée vocale (`SpeechRecognition`) | HTML (API du navigateur) |
| `injecterCalculatrice` | Calculatrice flottante déplaçable | HTML, `localStorage` |
| `injecterConfortLecture` | Applique les préférences de confort de l'élève | Données : `confortPoliceAdaptee`, `confortInterlignage`, `confortFondTeinte`, `confortAnimationsReduites` |
| `injecterConsignesDecoupees` | Découpe les consignes (aménagement PAP) | Données : `User.consignesDecoupees` (donnée sensible) |
| `finaliserHtmlCours` | Enchaîne les injections pour le téléchargement hors ligne | Tout ce qui précède |

Petits fichiers de l'archive :

- `confort-lecture.ts`, `cours-mode-jour.ts`, `groupes.ts`, `appareil.ts` et `fichiers.ts` ne contiennent que des constantes ou des fonctions pures.
- `sanitize-html.ts` utilise rehype, déjà présent dans Cartabo.

### 1.2 Routes

| Route | Modèles et champs | Stockage | Variables d'env. |
|---|---|---|---|
| `GET /cours/[fichier]` (page sur disque) | `Cours` par `pageInteractive` : `correctionVisible`, `collageAutorise`, `depotActive`, `dateLimiteDepot`, `publie`, `visibleEleves`, `estPublic`, `niveau`. `User` : confort, `consignesDecoupees`, classe. `ProgressionExercice`, `CoursFeedback` | — | — |
| `GET /api/cours/[id]/html` (HTML envoyé par le prof) | `Cours.typeSimple = HTML`, `fichierUrl`, mêmes champs que ci-dessus | `BUCKET_COURS_SIMPLE` (public), `download` | Supabase (service) |
| `POST /api/progression` | `ProgressionExercice` (upsert sur `eleveId + coursId + exerciceId`) | — | — |
| `POST /api/cours-feedback` | `CoursFeedback` (unique sur `eleveId + coursId`) | — | — |
| `POST /api/comptes-rendus` | `CompteRendu`, `MembreCompteRendu`, `ProgressionExercice` (instantané), notifications | — | — |
| `POST /api/comptes-rendus/envoi-fichier` | `Cours` | `BUCKET_COMPTES_RENDUS` (**public**) : `createSignedUploadUrl`, puis `getPublicUrl` | Supabase (service) |
| `GET /api/comptes-rendus/[id]/html` | `CompteRendu` (export du travail en HTML) | — | — |
| `GET` et `POST /api/tuteur-ia` | `User` (classe), `LimiteAcces` (8 questions par jour) | — | `GEMINI_API_KEY` |
| `POST /api/presence/heartbeat` | `User` (dernière activité), `TempsEcran` (upsert par jour) | — | — |

Toutes les routes `POST` passent par `limiterFrequence` et par `reponseDemoBloquee`, deux fonctions qui existent déjà dans Cartabo.

---

## 2. Équivalents dans Cartabo

| Besoin Nadtech | Dans Cartabo | Verdict |
|---|---|---|
| Fonctions pures du moteur | `_reserve/espace-cours/lib/cours-interactif.ts` (ancienne version) | **À copier** dans `lib/cours-html/` (phase 1), depuis l'archive, qui est plus récente |
| `confort-lecture.ts`, `appareil.ts`, `fichiers.ts`, `sanitize-html.ts` | Existent déjà dans `lib/` (mêmes noms, mêmes exports) | **Existe**. Réutiliser, ne pas dupliquer |
| `groupes.ts`, `cours-mode-jour.ts` | Absents | **À copier** (constantes et CSS) |
| Accès « prof, ou public, ou publié + même niveau » | `lib/acces.ts` : `exigerRole`, `etablissementDe`, `utilisateurCourant`. Niveaux propres à chaque établissement (`Niveau`) | **À adapter** : contrôle par établissement et par classe |
| Pages de la bibliothèque officielle (`contenu/cours/`) | Rien. Les cours du studio sont du JSON par blocs (`Cours.contenu`) | **À créer** : une bibliothèque Nadtech gérée par le `SUPER_ADMIN` (`/plateforme`) |
| `Cours.pageInteractive`, `correctionVisible`, `collageAutorise`, `depotActive`, `dateLimiteDepot` | `DevoirCours` + `reglages` JSON (`correction`, `mode`, `dureeMinutes`), `dateLimite` | **À adapter** : un « devoir » qui pointe vers une page HTML au lieu d'une version de cours. Les réglages vont dans `reglages` (pas de nouvelle colonne pour eux) |
| `ProgressionExercice` (code et réponses sauvegardés) | `CopieEleve.reponses` (JSON), sauvegarde automatique déjà en place | **À adapter** : `reponses[exerciceId] = code` dans la copie de l'élève. Pas de table supplémentaire si la page est donnée en devoir |
| `CompteRendu` + `MembreCompteRendu` (dépôt de groupe, étoiles) | `CopieEleve` (rendu, note, commentaire) + `FichierCopie` (fichiers, bucket privé) | **À adapter** pour le dépôt individuel. Le **dépôt de groupe** n'existe pas : voir la question 4 |
| `CoursFeedback` | Rien | **À créer** (petite table) ou à ranger dans `CopieEleve.reponses`. Voir la question 5 |
| Envoi de fichier du compte rendu | `preparerDepot` / `confirmerDepot` (studio), chemin `copies/<etab>/<devoir>/<eleve>/`, bucket `cours-fichiers` **privé** | **Existe**. À réutiliser |
| Tuteur IA (Gemini) | Conversion par IA avec `@anthropic-ai/sdk` et `ANTHROPIC_API_KEY`, quota quotidien | **À adapter** (phase 5, facultative) : Claude au lieu de Gemini, même clé, quota avec `limiterFrequence` |
| `TempsEcran` + battement de présence | `PresenceCours` existe, mais seulement pour le cours en direct | **À créer** si l'on veut le temps d'écran (phase 5, facultative) |
| Signal d'inactivité sur PC partagé | `lib/appareil.ts` existe | **Existe**. Même mécanisme |
| Confort de lecture, consignes découpées, calculatrice, lecture à voix haute | Champs `User.confort*`, `preferencesLecture`, `AmenagementEleve` (`CALCULATRICE`, `TEMPS_MAJORE`, `CONSIGNES_LUES`, `SUJET_AGRANDI`…), barre d'aménagements du lecteur élève | **Existe** côté données. À relier : on injecte la calculatrice seulement si l'élève a l'aménagement `CALCULATRICE`, et les consignes découpées depuis `AmenagementEleve` (Cartabo n'a pas de champ `consignesDecoupees`) |
| `limiterFrequence`, `reponseDemoBloquee` | `lib/limite-acces.ts`, `lib/demo-guard.ts` | **Existe** |
| Notifications au prof après un dépôt | `lib/notifications.ts` | **Existe** |
| Bloc HTML d'un enseignant | Outil `html` du studio : iframe `srcdoc`, `sandbox="allow-scripts allow-modals allow-forms"`, `postMessage` contrôlé par `event.source` | **Existe**. C'est déjà le niveau B (voir 3) |

Textes des widgets :

- Ils sont en français, écrits en dur dans les scripts (« Ce cours t'a aidé ? »).
- Cartabo est bilingue FR/AR. Il faudra passer la langue et les libellés aux fonctions `injecter…` (un objet de traductions), et `dir="rtl"` pour l'arabe.
- Les couleurs des widgets (`#121a31`, `#8b5cf6`…) sont celles de Nadtech. On les remplace par les couleurs de Cartabo, sans changer la logique.

---

## 3. Sécurité : deux niveaux de confiance

**Le problème.** Nadtech sert la page sous `/cours/...`, sur le même domaine que l'application. Ses scripts appellent `/api/...` avec le cookie de session de l'élève. C'est acceptable pour des pages écrites par Nader et relues avant le déploiement. Ce ne l'est pas pour du HTML envoyé par n'importe quel enseignant : un `<script>` lirait la session de l'élève, agirait en son nom, et irait jusqu'à `/api/auth/session`.

### Niveau A — « Bibliothèque Nadtech officielle »

Ce sont les pages déposées par le `SUPER_ADMIN`, et seulement par lui. Elles sont servies avec tous les outils (progression, dépôt, avis, tuteur, calculatrice…). Proposition :

- **Où sont les pages.** Elles sont stockées dans le bucket privé (`bibliotheque/<fichier>.html`) ou dans le dépôt Git (`contenu/cours/`), jamais dans un bucket public. Voir la question 1.
- **Comment on les sert.** Par une route Cartabo qui :
  1. vérifie la session, le rôle, l'établissement et la classe ;
  2. retire les corrections **côté serveur** si elles ne sont pas autorisées ;
  3. injecte les widgets ;
  4. renvoie `text/html`, avec `Cache-Control: private, no-store` et une CSP stricte (`frame-ancestors 'self'`, `form-action 'self'`, `base-uri 'none'`, `object-src 'none'`).
- **Comment on les affiche.** Dans le lecteur Cartabo, dans un iframe `sandbox="allow-scripts allow-forms allow-modals allow-popups allow-downloads"`, **sans `allow-same-origin`**. La page tourne alors dans une origine opaque, même si elle est servie depuis `cartabo.vercel.app` :
  - elle ne voit pas le cookie de session ;
  - elle ne peut pas lire le DOM de Cartabo ;
  - ses `fetch('/api/…')` partent sans cookie.
- **Comment elle parle au serveur.** Les scripts injectés n'appellent plus `fetch('/api/progression')`. Ils envoient un `postMessage` au parent (`cartabo-progression`, `cartabo-depot`, `cartabo-avis`, `cartabo-indice`…). Le lecteur Cartabo :
  1. vérifie que `event.source === iframe.contentWindow` ;
  2. valide le message avec Zod ;
  3. appelle une Server Action protégée (`utilisateurCourant`, `autoriserEcriture`, élève du bon établissement).
- **Ce que ça coûte.** C'est le seul vrai changement dans les scripts injectés : `fetch` est remplacé par `parent.postMessage`. La logique de chaque widget ne bouge pas.
- **Ce qu'on garde.** `localStorage` n'existe pas dans une origine opaque. Les préférences (thème, calculatrice) seront relayées au parent, ou les appels seront entourés de `try/catch`. Les scripts Nadtech le font déjà en partie. Le blocage du copier-coller et l'impression marchent dans l'iframe.
- **Ce qu'on retire.** `injecterSignalActiviteSession`, qui touche `/api/auth/*`. Cartabo garde ce rôle dans son propre cadre, autour de l'iframe.
- **Pourquoi pas une autre origine.** Un second domaine Vercel serait plus étanche. Mais il faudrait une variable d'environnement et un DNS, et on n'y touche pas. Le sandbox sans `allow-same-origin` donne le même résultat sans nouvelle infrastructure.

### Niveau B — « HTML des enseignants »

C'est exactement ce que fait déjà l'outil `html` du studio (phase 6) : `srcdoc` dans un iframe sandbox sans `allow-same-origin`, des messages `cartabo-score` et `cartabo-hauteur` acceptés seulement s'ils viennent de ce cadre, et un piège vérifié dans Chromium (cookie, `parent.document`, `localStorage` et navigation du haut sont bloqués).

Pour la phase 4 :

- On réutilise ce mécanisme pour un **fichier HTML complet** envoyé par l'enseignant, en plus du bloc. Il va dans le bucket privé, sous `studio/<etab>/<cours>/…html`, avec une limite de 2 Mo déjà fixée.
- On injecte **seulement** les outils sans risque : progression et score par `postMessage`, accessibilité, thème, impression, calculatrice. Ni tuteur IA, ni liste des camarades, ni données sensibles (les aménagements PAP restent côté Cartabo).
- **Aucune** route ne sert ce HTML sur l'origine de Cartabo. Le contenu est lu côté serveur et passé en `srcdoc`. Une seule exception : un fichier trop gros pour `srcdoc`. Il passe alors par une URL signée Supabase, et Supabase impose déjà sa propre CSP `sandbox`.
- On n'accepte que `allow-scripts allow-forms allow-modals`, comme aujourd'hui. Pas de `allow-popups-to-escape-sandbox`, pas de `allow-top-navigation`.

**Dans les deux niveaux, les corrections sont retirées côté serveur avant l'envoi.** Un attribut caché ou un `display:none` ne suffit pas.

---

## 4. Stockage

| Nadtech | Cartabo proposé |
|---|---|
| `BUCKET_COURS_SIMPLE` **public** (HTML des profs) | Bucket `cours-fichiers` **privé**, chemin `studio/<etab>/<cours>/<uuid>.html`, lu côté serveur |
| `BUCKET_COMPTES_RENDUS` **public**, `getPublicUrl` enregistré en base | Même bucket privé, chemin `copies/<etab>/<devoir>/<eleve>/…`. On enregistre en base **le chemin** (`FichierCopie.chemin`), jamais une URL |
| Envoi par URL signée (déjà direct vers Supabase) | Identique : `createSignedUploadUrl`, envoi direct depuis le navigateur, puis `confirmer…` qui vérifie la taille et le type avec `info()` |
| Lecture par URL publique permanente | URL signée courte (5 à 10 minutes) générée à l'affichage, après le contrôle d'accès |
| Pages officielles dans `contenu/cours/` du dépôt | Au choix : dans le dépôt (servies par une route) ou sous `bibliotheque/` du bucket privé (question 1) |

Aucun bucket public n'est créé. Aucune nouvelle variable d'environnement n'est nécessaire pour les phases 1 à 4. Le tuteur IA (phase 5) réutiliserait `ANTHROPIC_API_KEY`, déjà décrite dans `.env.example`.

---

## 5. Base de données : ce qui viendrait plus tard

Rien n'est créé en phase 0 ni en phase 1. Le SQL exact sera montré avant chaque migration. Prévision, uniquement des ajouts :

- **Phase 2** : une table `PageBibliotheque`, avec `id`, `fichier` (unique), `titre`, `titreAr`, `matiere` (texte libre ou slug), `niveau` (texte), `avecCorrections` (booléen, `false` par défaut), `createdAt`. Elle n'a pas d'établissement : la bibliothèque est commune.
- **Phase 3** : une colonne facultative `DevoirCours.pageId` (référence vers `PageBibliotheque`, nulle par défaut). Un devoir pointe alors soit vers une version de cours du studio, soit vers une page de la bibliothèque. Sur ce point, il faut voir si `versionId` doit devenir facultatif. Comme le passage en facultatif n'est ni un ajout de table ni un ajout de colonne, ce sera signalé à part. L'autre option est une table `DevoirPage` séparée, purement additive, que je recommande. Le travail de l'élève va dans `CopieEleve.reponses`, et une petite table `AvisCours` reçoit les avis (question 5).
- **Phase 5** : une table `TempsEcran`, si on la veut.

---

## 6. Questions pour Nader

1. **Les pages HTML de Nadtech.** L'archive contient le moteur, mais aucune page de cours (`contenu/cours/*.html`). Tu me les donnes en archive pour qu'on les mette dans le dépôt, ou tu préfères les déposer toi-même depuis `/plateforme` (stockage privé) ? Ma recommandation : dans le dépôt. Elles sont relues, versionnées, et le cache marche sans base.
2. **Qui voit la bibliothèque officielle ?** Tous les établissements, ou seulement ceux que tu actives ? Ma recommandation : tous, avec un interrupteur par établissement plus tard si besoin.
3. **Comment un élève y accède.** Seulement quand un enseignant **donne** la page à sa classe (comme un devoir du studio : date limite, corrigé visible ou non, copier-coller), ou aussi en libre consultation par niveau, comme dans Nadtech ? Ma recommandation : la donner comme un devoir, ce qui réutilise tout le tableau de bord de la phase 7.
4. **Dépôt de groupe.** Nadtech permet de déposer à plusieurs, jusqu'à 3 coéquipiers, avec une note en étoiles pour chacun. Cartabo n'a que la copie individuelle. Faut-il le reprendre (une table de plus) ou garder la copie individuelle ?
5. **Avis « J'ai aimé / Pas compris ».** On le garde ? Si oui, l'enseignant voit-il les avis nominativement ou seulement le total ?
6. **Copier-coller bloqué.** On garde l'option ? Elle se règle par devoir, désactivée par défaut.
7. **Tuteur IA (phase 5).** On le fait avec Claude, la clé `ANTHROPIC_API_KEY` déjà prévue, et 8 questions par élève et par jour comme Nadtech ? Ou on le laisse de côté pour l'instant ?
8. **Langue des pages officielles.** Elles sont toutes en français ? Les boutons ajoutés par Cartabo (calculatrice, avis, dépôt…) suivront la langue de l'élève, mais le contenu de la page restera dans sa langue d'origine.

---

## 7. Réponses de Nader (17 octobre 2026)

1. **Pages officielles** : dans le code (dépôt Git, dossier `contenu/cours/`).
2. **Visibilité de la bibliothèque** : option B. Seuls les établissements activés par Nader depuis l'espace plateforme la voient.
3. **Accès élève** : recommandation retenue. L'enseignant **donne** la page à sa classe, comme un devoir du studio (date limite, corrigé, copier-coller), et retrouve le tableau de bord de la phase 7.
4. **Travail de groupe** : oui. L'enseignant l'active devoir par devoir. Coéquipiers de la même classe, une note par membre.
5. **Avis** : oui. L'élève peut signaler « pas compris » **sur un exercice ou une partie**, pas seulement sur toute la page. L'enseignant voit les **noms** dans les statistiques, rubrique « Difficultés », par exercice.
6. **Blocage du copier-coller** : gardé, en option par devoir.
7. **Tuteur IA** : Gemini pour commencer (`GEMINI_API_KEY`, comme Nadtech), Claude plus tard. Le fournisseur sera choisi selon la clé présente.
8. **Langue** : pages officielles en français **et** en arabe. Convention retenue en phase 1 (le nom de fichier garde ses règles) : `nom.html` pour le français, `nom-ar.html` pour l'arabe. L'élève reçoit la version de sa langue, ou l'autre si elle n'existe pas. L'enseignant peut imposer une langue.

## 8. Phase 1 (faite)

- `lib/cours-html/` : copie de `cours-interactif.ts`, `cours-mode-jour.ts` et `groupes.ts`. `confort-lecture.ts`, `appareil.ts` et `fichiers.ts` étaient identiques dans Cartabo : on importe ceux de `lib/`.
- Tests `tests/cours-html.test.ts` (62).
- `scripts/verifier-cours.ts`, `scripts/generer-mode-jour.py` (`npm run cours:verifier`, `npm run cours:mode-jour`) et le guide `docs/moteur-cours/creer-un-cours.md`.
- Dossier des pages : `contenu/cours/` (vide pour l'instant).
- **Prévu en phase 2**, quand les widgets deviennent visibles : textes des widgets en français et en arabe, couleurs et icônes de Cartabo, `fetch('/api/…')` remplacé par `postMessage` vers le lecteur, et `injecterSignalActiviteSession` retiré.
