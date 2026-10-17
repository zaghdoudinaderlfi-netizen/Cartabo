# Studio de création de cours — Phase 0 : audit

*Audit en lecture seule du dépôt Cartabo, 17 octobre 2026. Rien n'a été modifié en dehors de `docs/`.*

## 1. Versions

| Outil | Déclaré (`package.json`) | Installé |
| --- | --- | --- |
| Next.js (App Router) | ^15.5.19 | 15.5.25 |
| React / React DOM | ^19.2.7 | 19.2.7 |
| Prisma (client et CLI, adaptateur `@prisma/adapter-pg`) | ^7.8.0 | 7.10.0 |
| NextAuth (Auth.js) | ^5.0.0-beta.31 | 5.0.0-beta.32 |
| next-intl | ^4.14.9 | — |
| Tailwind CSS | ^3.4.19 | — |
| Supabase JS (stockage seulement) | ^2.108.1 | — |
| Vitest | ^5.0.3 | — |

**Absents** : **Zod** (la règle 10 du cahier des charges l'exige : il faudra l'ajouter, licence MIT, environ 60 Ko), BlockNote, CodeMirror, Skulpt.

**Déjà installés mais inutilisés par le code actif** : `@tiptap/*` (MIT), `mammoth`, `cheerio` — ils ne servent qu'au code mis de côté dans `_reserve/`.

**Tests** : 64 fichiers, environ 450 cas. Les tests « en base » sont sautés sans `DATABASE_URL`. **Attention : la seule base est celle de la production**, donc ils ne sont jamais lancés depuis Claude Code.

## 2. Modèles Prisma existants

Une seule base, plusieurs établissements : **chaque table porte `etablissementId`** et chaque fonction de `lib/` reçoit l'établissement de l'appelant.

| Notion | Modèle | Remarques |
| --- | --- | --- |
| École | `Etablissement` | `formule` : `GESTION` ou `GESTION_AVANCEE`. Les outils d'enseignement sont réservés à `GESTION_AVANCEE` (`outilsAvancesOuverts`, `lib/tableau-de-bord.ts`). |
| Année, trimestres | `AnneeScolaire`, `Periode` | une seule année « courante ». Calendrier : `JourSansCours`. |
| Niveaux, sections, classes | `Niveau`, `Section`, `Classe` | référentiel tunisien (`lib/referentiel-tunisie.ts`). |
| Matières | `Matiere`, `Programme` | |
| Personnes | **`User` unique** avec `role` (`SUPER_ADMIN`, `DIRECTION`, `VIE_SCOLAIRE`, `ENSEIGNANT`, `ELEVE`, `PARENT`) | l'élève a `classeId` ; le lien parent-élève est `LienParentEleve`. |
| Qui enseigne quoi à qui | `Enseignement` (classe × matière × enseignant) | **c'est la preuve de droit** pour tout outil d'enseignant. |
| **Cours (existant)** | `Chapitre` → `Lecon` (+ `ChapitreClasse`, `FichierLecon`, `LectureLecon`) | texte, lien, vidéo, fichiers joints, publication, lecture suivie. |
| Quiz | `Quiz`, `QuizClasse`, `QuestionQuiz`, `TentativeQuiz`, `ReponseTentative` | QCM à **une** bonne réponse, cartes de révision, résultats. |
| Documents interactifs | `Fiche`, `FicheClasse`, `ReponseFiche` | PDF, Word, HTML ou photos, avec **des zones posées sur les pages** ; l'élève remplit puis rend ; « juste/faux » après le rendu. |
| Dépôt de travaux | `Casier`, `CasierClasse`, `DepotCasier`, `FichierDepot` | date limite, retard, commentaire de l'enseignant. |
| Oral | `GrilleOral`, `EvaluationOrale` | |
| Cours en direct | `CoursEnDirect`, `PresenceCours` | présence, mains levées, document montré au tableau. |
| Cahier de textes | `Seance`, `TravailAFaire` | un travail peut déjà renvoyer à une leçon, un quiz ou un document (`leconId`, `quizId`, `ficheId`). |
| Aménagements | `AmenagementEleve` (`type` parmi `CALCULATRICE`, `TEMPS_MAJORE`, `ORDINATEUR`, `SUJET_AGRANDI`, `CONSIGNES_LUES`), validé par un enseignant | et sur `User` : `confortPoliceAdaptee`, `confortInterlignage`, `confortFondTeinte`, `confortAnimationsReduites`. |

**Conséquence pour la phase 1** : les modèles proposés (`Course`, `CourseAssignment`, `Submission`, `AccommodationProfile`, `SchoolToolSettings`) **recoupent des modèles qui existent déjà**. Voir les questions de la section 10.

## 3. Rôles et protection des routes

- `middleware.ts` : NextAuth v5 sur toutes les pages, hors `api`, `_next` et fichiers.
- `lib/acces.ts` :
  - `exigerRole(...rôles)` est la garde de page ; elle redirige.
  - `autoriserEcriture(...rôles)` est la garde des Server Actions ; elle refuse aussi les comptes de démonstration.
  - `etablissementDe(acces)` donne l'établissement de l'appelant.
- **Périmètre** : chaque fonction de `lib/` reçoit l'établissement et le compte de l'appelant, jamais ceux du formulaire. Hors périmètre, elle répond « introuvable ». C'est vérifié par un test `tests/<domaine>-acces.test.ts` par domaine (deux établissements jetables).
- `tests/gardes.test.ts` vérifie automatiquement :
  - que chaque page appelle une garde ;
  - que chaque Server Action passe par `autoriserEcriture` ou `exigerRole` ;
  - que chaque route API relit le compte en base.

  Le studio devra s'y conformer, et le test le signalera sinon.
- Les comptes de démonstration (`isDemo`) sont en lecture seule.

## 4. Langues et sens d'écriture

- **next-intl** ; messages dans `messages/fr.json` et `messages/ar.json`, environ 2 700 clés. `npm run i18n:verifier` exige les mêmes clés dans les deux langues.
- `i18n/config.ts` :
  - `sensEcriture()` pose `dir="rtl"` sur `<html>` ;
  - `nomLocalise()` choisit le nom arabe s'il existe ;
  - `isoler()` gère le texte bidirectionnel ;
  - `formaterDate()` écrit les dates avec des chiffres latins.
- Le code utilise déjà les propriétés logiques (`ms-`, `me-`, `ps-`, `start-`, `end-`) et `rtl:` de Tailwind.
- Polices :
  - Bricolage Grotesque pour les titres, Atkinson Hyperlegible pour le texte, Noto Kufi Arabic pour l'arabe, toutes par `next/font` ;
  - **OpenDyslexic est déjà hébergée** dans `public/fonts/opendyslexic/` ;
  - Luciole et Noto Naskh Arabic sont absentes.

## 5. Charte et icônes

- Charte : `docs/design-cartabo.md`, les jetons de couleur dans `app/globals.css` (`--vert`, `--cuir`, `--encre`, `--sauge`…) et les classes `card`, `btn-primary`, `btn-secondary`, `btn-ghost`, `btn-danger`, `input`, `field-label`, `badge-*`, `page-title` et `section-title`.
- **Jeu d'icônes Cartabo** : `components/ui/Icon.tsx`, 30 icônes SVG en deux tons (`ICON_NAMES`), et `components/ui/icone-module.tsx` avec ses pastilles colorées par module.
- **Écart avec la règle 5** : **lucide-react est déjà utilisé dans 55 fichiers**, pour tout ce que le jeu Cartabo ne couvre pas (Inbox, Mic, Dices, Video, CalendarDays…). Le studio aura besoin d'une vingtaine d'icônes de blocs qui n'existent pas dans le jeu Cartabo. Voir la question 4.

## 6. Supabase Storage

- `lib/supabase.ts` donne un client « service » côté serveur seulement (`SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`), avec `assurerBucketPrive` et `assurerBucketPublic`, qui créent le bucket au premier usage.
- Buckets : `cours-fichiers` (privé : leçons, cahier, documents interactifs, casier), `logos-etablissements` (public) et `avatars-photos`.
- **Le schéma de la règle 9 existe déjà et a été essayé en ligne** (`lib/cours-stockage.ts`, `lib/cours-fichiers.ts`, `components/cours/envoi-fichier.tsx`) :
  1. le serveur vérifie et délivre une URL d'envoi signée ;
  2. le navigateur dépose le fichier directement dans Supabase ;
  3. le serveur relit le fichier dans le stockage et l'enregistre ;
  4. la lecture se fait par une URL signée de courte durée.

  Les fichiers ne passent jamais par Vercel. À réutiliser tel quel.

## 7. Ce qui existe déjà et peut être réutilisé

| Besoin du studio | Existant | Réutilisable ? |
| --- | --- | --- |
| Cours par chapitres et leçons | `/enseignant/cours`, `/enseignant/matieres/[id]/cours`, `/eleve/cours/[leconId]` | **Conflit d'adresse** : `/enseignant/cours` et `/eleve/cours/[…]` sont déjà pris. Voir la question 1. |
| QCM | Quiz : une bonne réponse, explication, cartes, résultats | sa correction et ses écrans peuvent inspirer le bloc QCM. |
| Zones posées sur un PDF ou une image | Documents interactifs (`Fiche`, `lib/fiches-regles.ts`, rendu PDF par pdf.js) | **couvre déjà l'item « cours à partir d'un PDF »** de la liste d'attente, et donne une base pour l'« image légendée » de la phase 5. |
| Dépôt de fichier avec photo | Casier : envoi signé, retard, commentaire | à réutiliser pour le bloc « Dépôt de fichier » et `SubmissionFile`. |
| Rendus et correction | `ReponseFiche` (rendue, commentaire), `DepotCasier`, `TentativeQuiz` | même logique pour `Submission`. |
| Suivi | Suivi de la classe (`lib/suivi-classe.ts`) | le tableau de bord de la phase 7 peut s'y greffer. |
| Aménagements | `AmenagementEleve`, réglages de confort sur `User`, outils d'aide (`components/espace/outils-accessibilite.tsx` : affichage, lecture à voix haute par Web Speech, calculatrice), `CalculatriceDeLaMatiere` | la barre d'aménagements de la phase 4 peut partir de là. |
| Lier un exercice au cahier de textes | `TravailAFaire.leconId`, `quizId`, `ficheId` | ajouter un lien vers un cours du studio. |
| Glisser-déposer | `@dnd-kit/core` (MIT), déjà installé | utile pour la palette, l'ordre et l'association. |
| Éditeur | `@tiptap/*` (MIT), installé mais inutilisé | BlockNote est construit sur TipTap et ProseMirror : l'ajouter ne double pas le moteur. |

## 8. Skulpt et pages HTML de Nadtech

- **Skulpt n'est nulle part dans le dépôt**, ni dans `_reserve/`.
- `_reserve/espace-cours/lib/cours-interactif.ts` (environ 3 000 lignes) est l'ancien moteur qui servait les pages HTML de Nadtech :
  - il retirait ou activait les corrections avec cheerio ;
  - il injectait une calculatrice et un mode jour ;
  - il bloquait le collage dans les « zones de réponse Python » ;
  - il surveillait l'onglet.
- **Les pages HTML elles-mêmes (dossier `contenu/cours/`) ne sont pas dans le dépôt**, et le code qui exécutait le Python était dans ces pages.
- Pour la phase 6, il faudra donc **m'envoyer une ou deux pages Nadtech**, par exemple en les déposant sur la branche comme pour le logo, pour voir comment Skulpt y est chargé.

## 9. Risques

1. **Base unique = production.**
   - Chaque migration du studio s'applique directement chez les vrais utilisateurs.
   - Les tests en base ne tournent pas.
   - Aucun cours de démonstration ne peut être créé sans écrire en production.
2. **Doublons de modèles** avec Quiz, Documents interactifs, Casier et Aménagements. Deux systèmes de cours en parallèle seraient source de confusion pour les enseignants comme pour le code.
3. **Conflit d'adresses** `/enseignant/cours` et `/eleve/cours/[…]`.
4. **Poids** :
   - BlockNote fait plusieurs centaines de Ko (avec ProseMirror et ses styles), CodeMirror 6 environ 150 Ko, Skulpt environ 1 Mo ;
   - tous doivent être **chargés seulement sur les pages qui en ont besoin** (`next/dynamic`) ;
   - la mémoire est limitée pour compiler dans le Codespace (`ETAT.md`).
5. **Sécurité du bloc HTML** : `sandbox="allow-scripts"` sans `allow-same-origin` isole bien la page, mais un « sous-domaine dédié » demande un domaine à vous ; aujourd'hui seul `cartabo.vercel.app` existe.
6. **Formule** : faut-il réserver le studio à la formule « gestion + outils avancés », comme les autres outils ?
7. **Icônes** : règle 5 contre l'usage actuel de lucide-react.
8. **Zod** est à ajouter : nouvelle dépendance, MIT.
9. **Polices** : Luciole (licence CC BY 4.0) et Noto Naskh Arabic (OFL) sont à télécharger et à héberger, avec leurs licences.

## 10. Questions pour toi

1. **Adresses** : `/enseignant/cours` et `/eleve/cours/[leçon]` existent déjà (cours par chapitres). Je propose `/enseignant/studio` pour la bibliothèque, `/enseignant/studio/[id]` pour le studio et `/eleve/devoirs/[devoir]` pour l'élève. D'accord ?
2. **Remplacer ou ajouter ?** Le studio doit-il **remplacer à terme** les leçons, quiz et documents interactifs actuels (avec une conversion des contenus existants), ou **vivre à côté** ? Je recommande « à côté d'abord, puis bascule » : on garde l'existant tant que le studio n'est pas complet.
3. **Aménagements** : faut-il réutiliser `AmenagementEleve` (déjà validé par l'enseignant, avec « temps majoré » pour le tiers-temps) et les réglages de confort de `User`, plutôt que créer `AccommodationProfile` ? Je recommande de réutiliser, en ajoutant seulement ce qui manque (taille de texte, police, préférences de l'élève).
4. **Icônes** : puis-je continuer à utiliser lucide-react pour les icônes de blocs absentes du jeu Cartabo, comme le reste de l'application ? Sinon, je mets des pastilles provisoires et je te donne la liste des icônes à dessiner.
5. **Formule** : studio réservé à la formule « gestion + outils avancés » ?
6. **Pages Nadtech** : peux-tu déposer une ou deux pages HTML avec du Python, pour que je repère comment Skulpt y est intégré ?
7. **Noms des tables** : le schéma est en français (`Lecon`, `Casier`, `ReponseFiche`). Je propose de garder le français : `Cours`, `VersionCours`, `DevoirCours`, `CopieEleve`, `FichierCopie`, `ReglageOutils`, plutôt que `Course` ou `Submission`. D'accord ?
