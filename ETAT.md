# ÉTAT DES LIEUX — Cartabo (10 octobre 2026, fin d'après-midi)

> L'espace du super-admin s'appelle maintenant `/plateforme` : les sections anciennes qui citent `/admin` décrivent le même espace.

Projet séparé de Nadtech : dépôt local `/workspaces/cartabo`, **poussé sur GitHub le 9 octobre 2026** (dépôt privé `zaghdoudinaderlfi-netizen/Cartabo`), base de développement Supabase CARTABO configurée. Plan complet : `docs/cartabo-plan.md`.

---

## 1. Cadrage et plan

**Statut : ✅ FAIT**

- Cartabo vise les écoles privées tunisiennes (primaire, collège, lycée), en arabe et en français.
- Nadtech sert de modèle d'architecture ; le LFI n'a aucun lien avec Cartabo.
- L'espace cours (cours interactifs, quiz, tuteur IA) est reporté à la phase 2.
- Les notes et bulletins sont la dernière étape de la phase 1.

## 2. Étape 1 — Nettoyage et identité Cartabo

**Statut : ✅ FAIT** (commit `0136b83`)

- Contenus et pages propres au LFI retirés : cours, stage, certification, fiches, TP, liens Pronote et Padlet, scripts.
- Moteur de cours hérité déplacé dans `_reserve/espace-cours/` (147 fichiers, exclus de la compilation par `tsconfig.json`).
- Nom, slogan, métadonnées, icônes, page d'accueil Cartabo. Logo provisoire : `public/cartabo-logo.svg`.
- Tableaux de bord réduits au socle : annonce, pense-bête, classes, gestion des élèves, notifications, profil.
- `README.md` et `.env.example` écrits.

**Vérifié :** `npx tsc --noEmit` sans erreur ; `npx next build` réussi (24 pages) ; `/`, `/connexion`, `/mentions-legales` répondent ; `/prof` redirige vers la connexion.

**Non vérifié :** connexion et tableaux de bord, faute de base de données.

## 3. Étape 2 — Socle (schéma, rôles, contrôle d'accès)

**Statut : ✅ FAIT** (9 octobre 2026)

- **Base** : projet Supabase CARTABO (`vgftieoofktoimwpvlqq`). Nouveau schéma multi-établissement, 16 tables, en deux migrations (`prisma/migrations/`). L'ancien schéma Nadtech est dans `_reserve/gestion-nadtech/prisma/`.
- **Protection de la base** : sécurité au niveau des lignes activée sur toutes les tables, sans politique, pour que l'API publique de Supabase (clé « publishable ») ne puisse rien lire. `npm run base:verifier` le contrôle et affiche le projet visé.
- **Rôles** : `SUPER_ADMIN`, `DIRECTION`, `VIE_SCOLAIRE`, `ENSEIGNANT`, `ELEVE`, `PARENT`. Le rôle `PROF` administrateur global n'existe plus.
- **Contrôle d'accès** : `lib/roles.ts` (routage, pur, testé) et `lib/acces.ts` (gardes serveur : rôle, statut et établissement relus en base à chaque requête). Un compte suspendu ou supprimé perd sa session immédiatement (`auth.ts`).
- **Six espaces** sur le même `AppShell` : `/admin`, `/direction`, `/vie-scolaire`, `/enseignant`, `/eleve`, `/parent`, plus `/profil` et `/notifications` communs. Chaque page appelle elle-même sa garde.
- **Référentiel tunisien** : niveaux (préparatoire → 4ᵉ année secondaire) et sections, en français et en arabe (`lib/referentiel-tunisie.ts`). À valider par un établissement.
- **Données de développement** : `npm run seed:dev` crée « École Démo Cartabo », une classe et un compte par rôle (`<rôle>@cartabo-dev.invalid`, mot de passe `SEED_DEV_PASSWORD` du `.env`). Refuse de tourner en production.
- **Outillage** : `npm test` (vitest, 9 tests de routage par rôle), `npm run lint` (ESLint, enfin configuré), `npm run typecheck`.
- Écrans de gestion hérités (gestion des élèves, import, classes, annonces, inscription libre, mode démo) déplacés dans `_reserve/gestion-nadtech/` : ils servent de référence pour l'étape 5.
- Le stockage de fichiers est devenu optionnel au démarrage : sans clé secrète Supabase, seul l'envoi de photo de profil est indisponible.

**Vérifié :** `npm run build` complet (migrations + compilation), `npm test`, `npm run lint`, `npm run base:verifier`. Test dans un vrai navigateur, pour chacun des six rôles : connexion, arrivée dans son espace, refus des cinq autres espaces, accès au profil et aux notifications ; visiteur renvoyé à la connexion ; mauvais mot de passe refusé. Captures du tableau de bord en arabe (menu à droite) et sur téléphone.

**Non fait, reporté :**
- Deuxième barrière par établissement dans la base (politiques RLS par établissement) : à étudier quand les modules de données sensibles arrivent (étapes 6 à 8). Aujourd'hui l'isolement repose sur `lib/acces.ts`.
- Tests d'accès sur les données (un parent ne voit que ses enfants, etc.) : à écrire avec chaque module, il n'y a pas encore de donnée sensible à protéger.
- Langue enregistrée sur le compte (`User.langue` existe, mais le choix reste dans le cookie du navigateur).
- Inscription libre par code de classe : retirée. Les comptes seront créés ou importés par la direction (étape 5). À confirmer par Nader.
- Mode démo public : gardes conservées, mais plus de bouton ni de comptes de démonstration. À refaire à l'étape 5.

## 4. Étape 3 — Arabe et français

**Statut : ⚠️ PARTIEL — le socle est fait, la traduction de toutes les pages ne l'est pas** 

**Fait :**
- `next-intl` sans préfixe d'URL : la langue vient du cookie `cartabo-langue` (`i18n/config.ts`, `i18n/request.ts`).
- Sélecteur de langue (`components/ui/selecteur-langue.tsx`) sur l'accueil, la connexion et dans le menu des espaces. Il n'utilise pas de Server Action, donc il fonctionne aussi en mode démo.
- `<html lang dir>` : l'arabe passe en droite-à-gauche. Police Cairo en arabe (`app/layout.tsx`, fin de `app/globals.css`).
- Classes gauche/droite converties en classes logiques dans 19 fichiers de `app/` et `components/`.
- Traduits dans les deux langues (69 clés) : métadonnées, accueil, connexion et ses messages d'erreur, menu et en-tête des espaces, liste des notifications, tableau de bord prof (annonce, classes), salutation du tableau de bord élève.
- `npm run i18n:verifier` contrôle que `messages/fr.json` et `messages/ar.json` ont les mêmes clés.

**Vérifié :** `npx tsc --noEmit` sans erreur ; `npx next build` réussi ; captures d'écran de l'accueil et de la connexion, en français et en arabe, bureau et mobile : sens d'écriture, police et mise en page corrects, aucune erreur dans la console.

**Vérifié depuis** (étape 2) : tableau de bord connecté en arabe, menu latéral à droite.

**Reste à faire :**
- Pages encore en français seulement : `inscription`, `mot-de-passe-oublie`, `mentions-legales`, `politique-confidentialite`, `eleve/profil`, `prof/profil`, `prof/admin`, `prof/annonce`, `prof/classes`.
- Composants encore en français seulement : pense-bête, bulle d'annonce, popups (changement de mot de passe, date de naissance, rappel d'appel, installation, notifications push), outils d'accessibilité, validation des inscriptions, mots bloqués, bascule de thème.
- Plusieurs de ces pages seront réécrites aux étapes 2, 4 et 5 : elles seront traduites à ce moment-là plutôt que deux fois.
- **Relecture de l'arabe par un locuteur natif** : les textes sont en arabe standard avec le vocabulaire scolaire tunisien (قسم, عدد, بطاقة أعداد, ولي), à valider.
- Le nom « Cartabo » reste en lettres latines dans les textes arabes : graphie arabe de la marque à décider.
- Langue enregistrée sur le compte utilisateur (aujourd'hui seulement dans le cookie du navigateur) : à l'étape 2, avec le nouveau schéma.
- Décors animés de la connexion et bascule de thème : volontairement non inversés en arabe.

## 4 bis. Étape 4 — Structure de l'établissement

**Statut : ✅ FAIT** (9 octobre 2026)

- **Direction, menu « Établissement »** (`/direction/etablissement`) : identité (nom, nom arabe, ville) ; années scolaires, créées avec trois trimestres de même durée dont les dates se règlent ensuite ; année en cours (une seule) ; niveaux et sections ouverts, cochés depuis le référentiel tunisien.
- **Direction, menu « Classes »** (`/direction/classes`) : classes par année, création et suppression ; page d'une classe (`/direction/classes/[id]`) pour lui affecter ses enseignants, matière par matière.
- **Direction, menu « Matières »** (`/direction/matieres`) : matières de l'établissement (bouton « Ajouter les matières courantes » : 16 matières du référentiel), puis coefficient de chaque matière par niveau, et par section au lycée.
- **Super-admin, menu « Établissements »** (`/admin/etablissements`) : liste des établissements avec leur compte de direction et des décomptes (aucune donnée d'élève) ; création d'un établissement avec les niveaux de son type et son premier compte de direction. Le mot de passe provisoire s'affiche une seule fois, et la direction doit le changer à sa première connexion.
- **Code** : `lib/structure.ts` (toutes les lectures et écritures, filtrées par établissement), `lib/structure-regles.ts` (règles pures : dates, trimestres, coefficients), `lib/etablissements.ts` (super-admin), `app/(espace)/direction/structure-actions.ts`, `components/structure/formulaire-action.tsx` (formulaire commun avec notification).
- **Garde-fous** : une année ou un niveau qui a des classes, une classe qui a des élèves ne se suppriment pas ; les trimestres restent dans leur année et ne se chevauchent pas ; une section n'est acceptée que pour un niveau du lycée.
- **Aucun coefficient n'est prérempli** : la direction saisit ceux de son barème.
- Tous les nouveaux écrans sont en français et en arabe (195 clés).

**Vérifié :**
- `npm run typecheck`, `npm run lint`, `npm run i18n:verifier`, `npm run build`, `npm run base:verifier`.
- `npm test` : 26 tests. 9 sur les règles pures ; 8 d'isolement (`tests/structure-isolement.test.ts`) qui créent deux établissements jetables dans la base de développement et vérifient que chaque fonction appelée au nom de l'un ignore ou refuse les années, niveaux, sections, classes, matières, enseignants et coefficients de l'autre, puis les suppriment.
- Dans un vrai navigateur, 44 vérifications : parcours complet de la direction (trimestre qui chevauche refusé, année créée, en double refusée, supprimée ; matières courantes ; coefficients relus après rechargement et distincts par niveau et par section ; classe créée, en double refusée, section refusée hors lycée ; enseignant affecté, doublon refusé) ; les cinq autres rôles renvoyés vers leur espace ; super-admin (email déjà pris refusé, établissement créé, mot de passe provisoire affiché puis disparu) ; la nouvelle direction se connecte et reste bloquée sur son profil tant que le mot de passe est provisoire. Captures en arabe et sur téléphone, sans défilement horizontal ni erreur de console.
- Après les essais, la base de développement est revenue à son état de départ (École Démo, une année, la classe 7 B 1, six comptes).

**Non fait, reporté :**
- Renommer une classe ou une matière, changer le niveau d'une classe : aujourd'hui il faut supprimer et recréer (possible tant que la classe n'a pas d'élèves). À ajouter à l'étape 5.
- Trimestres : seules les dates se règlent ; pas d'ajout ni de retrait (semestres).
- Super-admin : pas de modification ni de suppression d'un établissement, pas de second compte de direction ni de réinitialisation de son mot de passe. À faire avec la gestion des comptes (étape 5).
- Supprimer une matière efface ses coefficients et ses affectations, après une confirmation. Il faudra l'interdire dès qu'une matière aura des notes (étape 8).
- En arabe, les matières restent triées sur leur nom français.
- Les 16 matières courantes et leurs noms arabes sont à valider par un établissement, comme les niveaux et les sections.
- Politiques RLS par établissement : choix fait à l'étape 6 (voir section 4 quater).

**À savoir :** `npm test` écrit dans la base de `DATABASE_URL` (deux établissements temporaires, supprimés à la fin). Sans `DATABASE_URL`, les tests d'isolement sont sautés. La page de connexion tire un décor au sort ; le décor « lampe » cache le formulaire tant que la lampe est éteinte, `/connexion?decor=foret` le force pour un test automatique.

## 4 ter. Étape 5 — Comptes et rôles

**Statut : ✅ FAIT** (9 octobre 2026), sauf l'import des parents en masse et la fin de la traduction (voir « Non fait »)

- **Direction, menu « Comptes »** (`/direction/comptes`) : un onglet par rôle (direction, vie scolaire, enseignants, élèves, parents) avec le nombre de comptes ; création d'un compte. Avec une adresse email, la personne se connecte avec elle ; sans adresse, un identifiant lui est attribué (première lettre du prénom + nom, numéroté en cas d'homonyme).
- **Fiche d'un compte** (`/direction/comptes/[id]`) : identité en français et en arabe, classe de l'élève ; nouveau mot de passe provisoire ; suspension et réactivation ; suppression d'un compte qui ne s'est jamais connecté. La direction ne peut faire aucune de ces actions sur son propre compte.
- **Parents ↔ élèves** : depuis la fiche d'un élève, lier un parent déjà inscrit ou créer son compte et le lier en une fois ; depuis la fiche d'un parent, lier un élève. Le parent et l'élève doivent être du même établissement.
- **Import d'une classe** (page de la classe) : fichier Excel ou CSV, ou liste collée, avec les colonnes « Nom » et « Prénom » (en-têtes arabes acceptés, colonnes arabes en option), 60 élèves au plus. Tout ou rien : une ligne incomplète refuse l'import et indique son numéro.
- **Accès à remettre** : identifiants et mots de passe provisoires s'affichent une seule fois, dans un tableau à télécharger (CSV) ou imprimer. Seul le hachage est enregistré. Élèves : code à 8 chiffres ; adultes : 12 lettres et chiffres. Tirage par le générateur du système (`lib/mot-de-passe.ts`).
- **Première connexion** : fenêtre de changement de mot de passe obligatoire, traduite en arabe. Réinitialiser ou suspendre un compte ferme ses sessions ouvertes.
- **Super-admin** (`/admin/etablissements/[id]`) : comptes de direction d'un établissement uniquement — en ajouter, réinitialiser le mot de passe, suspendre. Aucun autre compte n'y est visible.
- **Démonstration publique** (`/demo`, lien sur l'accueil) : établissement fictif « Les Jasmins », un compte par rôle (sauf super-admin), sans mot de passe, en lecture seule. `npm run seed:demo` le recrée (3 classes, 16 matières, 19 comptes, coefficients fictifs). Sortie par le bandeau ou par le menu.
- **Reports de l'étape 4 soldés** : renommer une classe, corriger les noms d'une matière.
- **Base** : migration `20261009000000_derniere_connexion` (colonne `User.derniereConnexionLe`), appliquée à la base de développement. « Jamais connecté » et le droit de supprimer un compte reposent sur elle.
- **Affichage en arabe** : les noms de classe (« 7 B 1 ») sont isolés du sens d'écriture de la page (`isoler`, `i18n/config.ts`) ; sans cela ils s'affichaient « B 1 7 ».
- **Code** : `lib/comptes.ts`, `lib/comptes-regles.ts`, `lib/mot-de-passe.ts`, `lib/demo.ts`, `app/(espace)/direction/comptes-actions.ts`, `app/demo/`, `app/api/demo/quitter/`, `prisma/seed-demo.ts`.

**Vérifié :**
- `npm run typecheck`, `npm run lint`, `npm run i18n:verifier` (320 clés), `npm run build`.
- `npm test` : 45 tests. 9 sur les règles pures des comptes (identifiants, lecture d'une liste) ; 10 sur la base de développement avec deux établissements jetables : aucun compte, aucune classe, aucun lien parent ↔ élève ne traverse deux établissements ; mot de passe haché ; suspension, réinitialisation, suppression.
- Dans un vrai navigateur, 60 vérifications : création, email en double refusé ; import collé, CSV et Excel, import incomplet refusé sans rien créer, fichier d'un autre type refusé ; téléchargement du CSV des accès ; première connexion d'un élève importé et changement de mot de passe ; parent lié, délié, créé ; réinitialisation (session ouverte fermée, ancien mot de passe refusé) ; suspension (connexion refusée) ; suppression d'un compte jamais utilisé ; les cinq autres rôles renvoyés vers leur espace ; super-admin ; démonstration (cinq rôles, écriture forcée refusée par le serveur avec un code 403, sortie). Captures en arabe et sur téléphone, sans défilement horizontal ni erreur de console.
- Après les essais, l'établissement de développement est revenu à son état de départ. L'établissement de démonstration est en place dans la base de développement.

**Non vérifié :** le scénario navigateur de l'étape 4 (44 vérifications) n'a pas été rejoué après ces changements ; ses fonctions restent couvertes par les tests sur la base.

**Non fait, reporté :**
- **Import des parents en masse** : les parents se créent un par un depuis la fiche de l'élève. À prévoir avant une vraie école (plusieurs centaines de comptes).
- **Fin de la traduction (étape 3)** : la page Profil et ses formulaires, « mot de passe oublié », les pages légales, le pense-bête et les fenêtres d'installation et de notifications sont encore en français seulement.
- Langue enregistrée sur le compte (`User.langue`) : le choix reste dans le cookie du navigateur.
- Changement de classe en fin d'année (passage en masse à l'année suivante).
- Super-admin : modifier ou supprimer un établissement.
- « Mot de passe oublié » en libre-service : hérité de Nadtech, réservé aux élèves qui ont une adresse email et une date de naissance. Pour les autres, la direction réinitialise. À revoir.
- L'identifiant attribué est unique sur toute la plateforme, pas par établissement.
- Inscription libre par code de classe : toujours retirée (à confirmer par Nader).
- Politiques RLS par établissement : choix fait à l'étape 6 (voir section 4 quater).

**À savoir :** les mots de passe provisoires ne sont jamais relisibles. Si la liste n'a pas été téléchargée, il faut réinitialiser les comptes concernés. En production, lancer `npm run seed:demo` une fois pour que `/demo` fonctionne.

## 4 quater. Étape 6 — Absences et retards

**Statut : ✅ FAIT** (9 octobre 2026)

- **Enseignant, menu « Appel »** (`/enseignant/appel`) : ses classes de l'année en cours et ses derniers appels. Feuille d'appel d'une classe (`/enseignant/appel/[classeId]`) pour un jour et une heure de début (8 h à 18 h) : chaque élève est présent, absent ou en retard. Renvoyer la feuille corrige l'appel.
- **Vie scolaire et direction, menu « Absences »** (`/vie-scolaire/absences`, `/direction/absences`, même écran) : absences et retards de l'établissement, filtres par statut, type et classe ; justifier une absence avec un motif, ou retirer la justification. Le tableau de bord de la vie scolaire annonce le nombre d'absences à justifier.
- **Élève** (`/eleve/absences`) et **parent** (`/parent/absences`, un onglet par enfant) : décompte et liste, en lecture seule.
- **Parents prévenus** : chaque nouvelle absence ou retard crée une notification (et un push) pour les parents liés à l'élève, dans la langue du compte.
- **Règles** : un seul appel par classe, jour et heure, qui appartient au cours qui l'a pris ; pas d'appel à une date à venir ni hors de l'année scolaire ; un enseignant corrige ses appels pendant 7 jours ; une absence qui ne change pas garde sa justification quand l'appel est corrigé ; une matière qui a des appels ne se supprime plus. Le jour et l'heure courants sont ceux de la Tunisie.
- **Base** : migration `20261009100000_absences` (tables `Appel` et `Absence`, RLS activée), appliquée à la base de développement.
- **Politiques RLS par établissement : on ne les écrit pas (choix fait à l'étape 6, soumis à Nader le 9 octobre 2026).** L'application se connecte par Prisma avec un rôle qui contourne la RLS ; des politiques par établissement demanderaient un second rôle de base et une variable de session posée à chaque requête. La RLS reste activée sans politique (l'API publique de Supabase ne lit rien), et l'isolement repose sur `lib/` et ses tests. À revoir si un accès direct à la base est ouvert un jour (application mobile, API publique).
- **Démonstration** : `npm run seed:demo` crée quatre appels récents dans la classe 7 B 1 (5 absences ou retards, dont une justifiée).
- **Code** : `lib/absences.ts`, `lib/absences-regles.ts`, `app/(espace)/absences-actions.ts`, `components/absences/`. Tous les écrans sont en français et en arabe (391 clés) ; les noms des élèves s'affichent en arabe quand ils sont renseignés (`nomCompletLocalise`).

**Vérifié :**
- `npm run typecheck`, `npm run lint`, `npm run i18n:verifier`, `npm run build`, `npm run base:verifier` (19 tables protégées).
- `npm test` : 62 tests. 7 sur les règles pures ; 10 sur la base de développement avec deux établissements jetables (`tests/absences-acces.test.ts`) : un enseignant n'appelle que les classes et les matières qu'il enseigne ; un élève d'une autre classe ou d'une autre école glissé dans la feuille refuse tout l'appel ; la vie scolaire ne voit ni ne justifie les absences d'une autre école ; un élève ne lit que ses absences ; un parent ne lit que celles des élèves qui lui sont liés ; seuls les parents liés et actifs sont prévenus.
- Dans un vrai navigateur, 62 vérifications : appel fait, relu, corrigé ; date à venir et appel trop ancien refusés ; classe inconnue en 404 ; notification reçue par le parent ; justification par la vie scolaire, filtres, retrait par la direction ; vue de l'élève ; matière avec appels non supprimable ; chaque rôle renvoyé des écrans des autres ; arabe et téléphone sans défilement horizontal ; démonstration (feuille gelée, écriture forcée refusée par le serveur avec un code 403). Seules erreurs de console : le 404 et le 403 provoqués par l'essai.
- Après les essais, l'établissement de développement est revenu à son état de départ.

**Non vérifié :** l'envoi du push (clés VAPID absentes en développement) ; les scénarios navigateur des étapes 4 et 5 n'ont pas été rejoués.

**Non fait, reporté :**
- La vie scolaire ne saisit pas elle-même une absence (journée entière, élève signalé par téléphone) : seul l'appel d'un enseignant en crée.
- Le parent ne peut pas déclarer ou justifier une absence en ligne, ni joindre un justificatif (le stockage demande la clé secrète Supabase).
- Pas de durée du retard, pas d'export ni de total par trimestre (à faire avec le bulletin, étape 8).
- Le suivi affiche les 200 lignes les plus récentes, sans pagination ni filtre par date.
- Le créneau est une heure de début ; il sera relié à l'emploi du temps en phase 2.
- La notification est écrite dans la langue du compte, qui reste le français tant que `User.langue` n'est pas réglée par l'utilisateur.

## 4 quinquies. Étape 7 — Cahier de textes

**Statut : ✅ FAIT** (9 octobre 2026), sans les pièces jointes (voir « Non fait »)

- **Enseignant, menu « Cahier de textes »** (`/enseignant/cahier`) : ses classes ; pour chacune (`/enseignant/cahier/[classeId]`), ajouter une séance (date, matière, ce qui a été fait, travail à faire et sa date), la modifier ou la supprimer. Il ne voit et n'écrit que les séances des matières qu'il enseigne dans la classe.
- **Élève** (`/eleve/cahier`), **parent** (`/parent/cahier`, un onglet par enfant) et **direction** (`/direction/cahier`, un onglet par classe) : le travail à faire des jours à venir, puis les séances de la classe, toutes matières, en lecture seule.
- **Règles** : une séance a un contenu et une date dans l'année scolaire de la classe (une séance à venir est acceptée) ; le travail est pour le jour de la séance ou après, et il lui faut une date ; 2000 caractères au plus par texte ; une matière qui a des séances ne se supprime plus.
- **Formulaires** : quand le serveur refuse un envoi, la saisie reste en place (`components/structure/formulaire-action.tsx`). Cela vaut pour tous les formulaires de l'application.
- **Base** : migration `20261009110000_cahier_de_textes` (tables `Seance` et `TravailAFaire`, RLS activée), appliquée à la base de développement.
- **Démonstration** : `npm run seed:demo` crée quatre séances dans la classe 7 B 1 (trois matières, dont une en arabe) et trois travaux à venir.
- **Code** : `lib/cahier.ts`, `lib/cahier-regles.ts`, `app/(espace)/cahier-actions.ts`, `components/cahier/cahier-de-textes.tsx`. Tous les écrans sont en français et en arabe (439 clés).

**Vérifié :**
- `npm run typecheck`, `npm run lint`, `npm run i18n:verifier`, `npm run build`, `npm run base:verifier` (21 tables protégées).
- `npm test` : 75 tests. 4 sur les règles pures ; 9 sur la base de développement avec deux établissements jetables (`tests/cahier-acces.test.ts`) : un enseignant n'ouvre, n'écrit, ne modifie et ne supprime que pour ses classes et ses matières ; un élève ne lit que le cahier de sa classe ; un parent que celui d'un élève qui lui est lié ; la direction que ses classes.
- Dans un vrai navigateur, 43 vérifications : travail sans date et travail daté avant la séance refusés ; séance ajoutée, relue, modifiée, supprimée ; vues de l'élève, du parent et de la direction sans formulaire ; chaque rôle renvoyé des écrans des autres ; arabe et téléphone sans défilement horizontal ; démonstration (formulaire gelé, écriture forcée refusée avec un code 403). Puis 8 vérifications de la saisie : conservée après un refus, vidée après un succès, feuille d'appel à jour sans rechargement.
- Après les essais, l'établissement de développement est revenu à son état de départ.

**Non vérifié :** les scénarios navigateur des étapes 4, 5 et 6 n'ont pas été rejoués en entier après le changement du formulaire commun (seule la feuille d'appel l'a été).

**Non fait, reporté :**
- **Pièces jointes** (`PieceJointe` du plan) : le stockage demande la clé secrète Supabase, toujours absente.
- Un seul travail à faire par séance dans les écrans (la base en accepte plusieurs).
- Pas de notification à l'élève ni aux parents quand un travail est donné.
- L'élève ne coche pas un travail comme fait.
- Le cahier affiche les 60 séances les plus récentes d'une classe, sans filtre par matière ni par date.
- La vie scolaire n'a pas accès au cahier de textes.

## 4 sexies. Étape 8, première partie — Saisie des notes

**Statut : ⚠️ PARTIEL — la saisie et la consultation sont faites ; les moyennes et le bulletin ne le sont pas** (9 octobre 2026)

- **Enseignant, menu « Notes »** (`/enseignant/notes`) : ses classes ; pour chacune (`/enseignant/notes/[classeId]`), créer une évaluation (intitulé, date, barème, 20 par défaut), la modifier ou la supprimer. Feuille de notes (`/enseignant/notes/[classeId]/[evaluationId]`) : une note par élève, ou « Absent », ou rien.
- **Élève** (`/eleve/notes`) et **parent** (`/parent/notes`, un onglet par enfant) : les notes par trimestre puis par matière, en lecture seule.
- **Prévenus** : l'élève et ses parents liés reçoivent une notification à chaque première note, sans que la note y figure.
- **Règles** : le trimestre d'une évaluation est celui qui contient sa date (pas d'évaluation pendant les vacances) ; une note va de 0 au barème, deux décimales au plus, avec une virgule ou un point ; le barème ne descend pas sous une note déjà saisie ; un trimestre clôturé fige ses évaluations et ses notes ; une matière qui a des évaluations ne se supprime plus.
- **Aucune moyenne n'est calculée ni affichée**, et les écrans le disent. Les règles de calcul attendent des bulletins réels.
- **Base** : migration `20261009120000_notes` (tables `Evaluation` et `Note`, RLS activée), appliquée à la base de développement.
- **Démonstration** : `npm run seed:demo` crée trois évaluations notées dans la classe 7 B 1.
- **Code** : `lib/notes.ts`, `lib/notes-regles.ts`, `app/(espace)/notes-actions.ts`, `components/notes/liste-notes.tsx`. La liste « Mes classes » de l'enseignant est devenue un composant commun à l'appel, au cahier et aux notes (`components/espace/mes-classes.tsx`). Tous les écrans sont en français et en arabe (492 clés).

**Vérifié :**
- `npm run typecheck`, `npm run lint`, `npm run i18n:verifier`, `npm run build`, `npm run base:verifier` (23 tables protégées).
- `npm test` : 93 tests. 7 sur les règles pures ; 11 sur la base de développement avec deux établissements jetables (`tests/notes-acces.test.ts`) : un enseignant ne crée, ne modifie, ne note et ne supprime que pour ses classes et ses matières ; un élève d'une autre classe ou d'une autre école glissé dans la feuille refuse tout ; un élève ne lit que ses notes ; un parent que celles des élèves qui lui sont liés ; un trimestre clôturé refuse toute écriture.
- Dans un vrai navigateur, 50 vérifications : barème et notes invalides refusés avec la saisie conservée ; évaluation créée, modifiée, supprimée ; notes saisies, relues, corrigées (absent) ; notifications de l'élève et du parent ; vues de l'élève et du parent sans champ de saisie ; chaque rôle renvoyé des écrans des autres ; arabe et téléphone sans défilement horizontal ; démonstration (feuille gelée, écriture forcée refusée avec un code 403).
- Après les essais, l'établissement de développement est revenu à son état de départ.

**Non vérifié :** la liste « Mes classes » partagée n'a été revue dans un navigateur que sur l'écran des notes ; les pages Appel et Cahier qui l'utilisent maintenant compilent mais leurs scénarios n'ont pas été rejoués.

**Reste à faire pour finir l'étape 8 (bloqué par les bulletins réels) :**
- Type de chaque évaluation (oral, contrôle, synthèse…) et son poids : la liste dépend des règles officielles. Les évaluations déjà saisies n'en ont pas.
- Moyennes par matière, moyenne générale, moyenne annuelle, rang, mentions.
- Appréciations, clôture d'un trimestre par la direction (la colonne `Periode.cloturee` existe et fige déjà les notes, mais aucun écran ne la règle), bulletin imprimable en arabe et en français.
- Vue des notes pour la direction.
- Saisie rapide (import d'un tableau, passage au champ suivant avec Entrée).

## 4 octies. Étape 8, seconde partie — Moyennes et bulletin (9 octobre 2026)

**Statut : ✅ FAIT, avec des règles réglées par chaque établissement** (décision de Nader : ne plus attendre les barèmes officiels ; l'établissement choisit ses types de devoirs et décide si le rang figure sur le bulletin)

- **Direction, menu « Bulletins »** (`/direction/bulletins`) :
  - *Réglages* : types de devoirs (nom, nom arabe, poids), mentions (nom, seuil sur 20), rang affiché ou non. Les coefficients des matières restent dans le menu « Matières ».
  - *Trimestres* : clôturer fige les notes et publie les bulletins ; rouvrir fait l'inverse.
  - *Par classe et par trimestre* : moyenne générale, rang (si activé) et mention de chaque élève, avec un lien vers son bulletin.
- **Bulletin** (`/direction/bulletins/[eleveId]`, `/eleve/bulletins`, `/parent/bulletins`) : matières, coefficients, moyennes, moyenne générale, rang sur l'effectif, mention, absences et retards du trimestre. Imprimable (bouton « Imprimer »), dans la langue de l'interface. L'élève et le parent ne le voient qu'une fois le trimestre clôturé ; la direction le voit avant, marqué « provisoire ».
- **Enseignant** : choisit le type de devoir en créant ou en modifiant une évaluation (si l'établissement en a réglé).
- **Calcul**, toujours le même (`lib/bulletins-regles.ts`, expliqué à la direction sur l'écran des réglages) : moyenne d'une matière = notes ramenées sur 20, pondérées par le poids du type (1 sans type) ; moyenne générale = moyennes pondérées par le coefficient de la matière (1 si le programme du niveau n'en donne pas) ; une évaluation où l'élève est absent ou non noté ne compte pas pour lui ; arrondi au centième ; ex æquo au même rang.
- **Base** : migration `20261009140000_bulletins` (tables `TypeEvaluation` et `Mention`, colonnes `Etablissement.bulletinAvecRang` et `Evaluation.typeId`, RLS activée). 25 tables protégées.
- **Démonstration** : trois types, quatre mentions, rang activé, premier trimestre clôturé (réglages FICTIFS, comme les coefficients).
- **Code** : `lib/bulletins.ts`, `lib/bulletins-regles.ts`, `app/(espace)/direction/bulletins-actions.ts`, `components/bulletins/`. 754 clés de traduction.

**Vérifié :**
- `npm run typecheck`, `npm run lint`, `npm run i18n:verifier`, `npm run base:verifier`.
- `npm test` : 108 tests. 5 sur les règles de calcul ; 7 sur la base avec deux établissements jetables (`tests/bulletins-acces.test.ts`) : moyennes calculées à la main et comparées, effet d'un changement de poids, rang seulement si activé, aucune lecture ni réglage d'une autre école, bulletin lisible par l'élève et son parent seulement après la clôture, notes figées par la clôture.
- **Sur le site en ligne**, dans un vrai navigateur, 31 vérifications (30 réussies ; la 31ᵉ cherchait un nom de type dans le texte de la page alors qu'il est dans un champ de saisie : erreur de l'essai, pas du site) : moyenne 15,13, rang et mention « Bien » de l'élève de démonstration, recalculés à la main ; bulletin en arabe sur téléphone ; bouton masqué à l'impression ; réglages créés, modifiés, relus par la direction de l'école de développement ; clôture puis réouverture ; chaque rôle renvoyé des écrans des autres.
- Après les essais, l'école de développement est revenue à ses réglages vides.

**Non vérifié :** l'impression sur papier ou en PDF n'a pas été regardée (seule la feuille de style d'impression a été activée dans le navigateur).

**Non fait :**
- **Les moyennes ne sont pas figées à la clôture** : elles sont recalculées à chaque affichage. Changer un poids ou un coefficient après coup change les bulletins déjà publiés.
- Moyenne annuelle (pondération des trimestres), appréciations des enseignants et du conseil, moyenne de la classe par matière, décision de passage.
- Bulletin bilingue sur une même page : il sort dans la langue de l'interface.
- Notation du primaire (par domaines) : le même calcul sur 20 s'applique à tous les cycles.
- Export PDF en un clic pour toute une classe.

## 4 septies. Corrections avant un premier client (9 octobre 2026)

**Statut : ✅ FAIT pour les points ci-dessous ; le reste de la liste de corrections est en fin de section**

- **Comptes d'essai** : `SEED_DEV_PASSWORD` remplacé par 28 caractères aléatoires (dans `.env`, jamais affiché), les six comptes `@cartabo-dev.invalid` re-hachés. Ils existent toujours, pour les essais.
- **Compte super-admin de Nader** : identifiant `nader.zaghdoudi`, créé avec un mot de passe provisoire à changer à la première connexion. Le compte `admin@cartabo-dev.invalid` reste, avec le mot de passe aléatoire.
- **Pages légales réécrites pour Cartabo**, en français et en arabe (`messages/*.json`, clé `legal` ; `components/page-legale.tsx` ; éditeur dans `lib/editeur.ts`). L'établissement y est le responsable du traitement, l'éditeur son prestataire ; référence à la loi organique n° 2004-63 et à l'INPDP ; hébergement hors de Tunisie dit clairement. Plus aucune mention de Nadtech, du RGPD ni de la CNIL.
- **Absence signalée par la vie scolaire ou la direction** (écran « Absences », après avoir choisi une classe dans les filtres) : élève, date, heure, absence ou retard. Pas de délai de sept jours. Les parents sont prévenus. Le créneau est créé sans matière (`Appel.matiereId` devient facultatif, migration `20261009130000_appel_sans_matiere`) ; l'enseignant qui fait ensuite l'appel de ce créneau le reprend avec sa matière et trouve l'élève déjà coché.
- **Direction, menu « Notes »** (`/direction/notes`) : par classe, les évaluations de toutes les matières et leurs notes, en lecture seule.
- **Comptes parents en masse** (page d'une classe) : un compte parent pour chaque élève qui n'en a pas, lié à cet élève, au nom de famille de l'élève ; accès à télécharger ou imprimer, comme pour l'import des élèves.

**Vérifié :**
- `npm run typecheck`, `npm run lint`, `npm run i18n:verifier` (545 clés), `npm run base:verifier`, `npm test` (96 tests, dont trois nouveaux sur la base : signalement et reprise du créneau, vue de la direction, parents manquants, chacun avec le refus pour une autre école).
- **Sur le site en ligne**, dans un vrai navigateur, 32 vérifications : signalement, notification du parent, reprise du créneau par l'enseignant, liste « Mes classes » sur les trois écrans de l'enseignant, parents manquants créés puis relance refusée, vue des notes de la direction, pages légales en arabe sur téléphone, connexion du nouveau super-admin retenue sur le profil, mot de passe deviné refusé. Puis la démonstration des cinq rôles.
- Après les essais, l'établissement de développement est revenu à ses cinq comptes.

**Non vérifié :**
- **Le build local ne passe plus dans ce Codespace** : il est arrêté en cours de route (code 143), sans erreur de compilation, quand trois fenêtres VS Code sont ouvertes et qu'il reste moins de 2 Go de mémoire. Le build de Vercel passe. Les essais navigateur de cette section ont donc été faits sur le site en ligne, après déploiement, et non avant.
- Les pages légales n'ont été relues par aucun juriste, et leur arabe par aucun locuteur natif.

**Reste de la liste de corrections :**
- Base de test séparée : impossible sans un troisième projet Supabase (l'offre gratuite en donne deux). Les tests écrivent toujours dans la base du site en ligne, dans des établissements jetables.
- Adresse de contact des pages légales : encore `nader.zaghdoudi@lfisousse.com` (adresse du lycée). À remplacer par une adresse propre à Cartabo, dans `lib/editeur.ts`.
- Clés VAPID pour les notifications push.
- Pièces jointes du cahier de textes : la clé secrète du `.env` local n'est pas valide (celle de Vercel l'est).
- Fin de la traduction : **faite le 9 octobre 2026 pour le profil, le pense-bête, « mot de passe oublié », les fenêtres d'installation et de notifications et la bascule de thème** (677 clés ; français passé au vouvoiement ; graphie « كرتابو » dans tous les textes arabes, le logo reste en lettres latines). Vérifié sur le site en ligne dans un navigateur : 12 puis 8 vérifications, dont les refus traduits et l'absence de fenêtre en français dans un espace en arabe. **Fini le 9 octobre 2026 (soir) :** les outils d'aide (bouton flottant : affichage, lecture à voix haute, calculatrice), le constructeur d'avatar de l'élève (5 catégories, 11 réglages, 142 choix), l'agenda Google, l'avertissement de session partagée, et trois libellés pour lecteurs d'écran (avatar, cloche des notifications, fermeture d'un message). 1219 clés. La lecture à voix haute lit en arabe quand l'interface est en arabe, si l'appareil a une voix arabe. Vérifié en local sur un build de production, dans un navigateur, en arabe puis en français sur téléphone : 25 vérifications (libellés de l'avatar, panneau des outils sans français en arabe, calcul 7 × 6, pas de défilement horizontal, console sans erreur) ; `npm run typecheck`, `npm run lint`, `npm run i18n:verifier`, `npm run build`, `npm test` (181 tests). **Non vérifié :** la lecture à voix haute elle-même (le navigateur de test n'a pas de voix) ; l'agenda Google, qu'aucune page n'affiche aujourd'hui ; l'avertissement de session partagée, qui n'apparaît qu'après 18 minutes d'inactivité sur un poste partagé. **Déployé le soir même** et revu en ligne (avatar et outils d'aide en arabe sur téléphone). L'arabe n'a été relu par personne dont c'est la langue.
- Moyennes et bulletin réglables par la direction : **faits** (section 4 octies).

## 4 nonies. Vente, création d'établissement et accès des utilisateurs (9 octobre 2026)

**Statut : ✅ FAIT dans le code, en cinq commits (`82b543d`, `bc9b241`, `43c9aea`, `ad76a02`, puis celui de la sécurité). Déployé le 9 octobre 2026 au soir et essayé en ligne : voir « Ce qui reste », plus bas.**

Il n'y a pas d'inscription libre : les établissements sont ouverts par Nader, les comptes par la direction.

**1. Vitrine publique** (`/`)
- Modules, quatre captures de la démonstration (français et arabe, `public/captures/`, refaites par `scripts/captures-demo.mjs`), deux formules « sur devis » (la seconde marquée « bientôt »), trois boutons : se connecter, voir la démo, demander une démo / un devis. La phrase « Vos identifiants vous sont fournis par votre établissement » est sous les boutons.
- Formulaire de demande : champ piège, 5 demandes par heure et par adresse IP. Chaque demande est enregistrée (table `Demande`) puis envoyée par email (`lib/email.ts`, Resend). Si l'email ne part pas, la demande reste et la console le signale.

**2. Console de la plateforme** (`/plateforme`, l'ancien `/admin` y redirige)
- Tableau de bord (établissements, élèves actifs, abonnements qui expirent sous 30 jours, nouvelles demandes), demandes reçues (statut, notes internes, bouton « Créer l'établissement » qui préremplit l'assistant), établissements, journal.
- Assistant en une page : fiche (nom, type, ville, pays, logo, langue par défaut), année scolaire, abonnement (formule, statut, dernier jour d'accès, nombre d'élèves prévu), premier compte de direction avec un mot de passe provisoire affiché une seule fois.
- Abonnement : essai, actif, expiré, suspendu. Une date de fin passée ferme l'accès toute seule. Un établissement fermé : ses comptes arrivent sur `/acces-suspendu`, leurs actions et leurs routes API sont refusées, le « mot de passe oublié » aussi. Rien n'est effacé.
- Double vérification : garde de page ou d'action (`lib/acces.ts`), puis chaque fonction de `lib/plateforme.ts` relit le compte de l'appelant en base. Journal `JournalPlateforme` : création, modification, suspension, réouverture, comptes de direction, statut des demandes ; jamais de mot de passe.

**3. Mise en route** (direction)
- Liste de démarrage en sept étapes sur le tableau de bord et page « Mise en route » : progression, étapes cochées d'après les données, liste masquable.
- Page « Imports » : professeurs (avec leurs classes et matières), élèves par classe, parents reliés à leurs enfants. Modèle Excel par import (`/api/modeles/…`) : feuille à remplir, feuille d'exemples, feuille de référence de l'établissement. Tout ou rien, avec le rapport de toutes les lignes en erreur.
- Logo de l'établissement ; comptes créés dans la langue par défaut de l'établissement (`User.langue`).

**4. Identifiants**
- Page « Distribuer les identifiants » : nouveaux mots de passe provisoires pour les élèves ou les parents d'une classe, ou tous les professeurs (par défaut, seulement les comptes jamais connectés).
- Fiches à imprimer, une page A4 par personne, français et arabe, avec QR code vers la connexion : bouton « Fiches à imprimer (PDF) » partout où des accès sont remis. Le PDF vient de la fenêtre d'impression du navigateur (« Enregistrer au format PDF ») ; il n'y a pas de fichier PDF fabriqué par le serveur.
- Envoi par email en option ; vie scolaire, menu « Comptes » : nouveau mot de passe pour un élève ou un parent.

**Base** : migrations `20261010000000_demandes`, `20261010010000_plateforme`, `20261010020000_demarrage`, appliquées à la base CARTABO. 27 tables protégées.

**Vérifié :**
- `npm run typecheck`, `npm run lint`, `npm run i18n:verifier` (1022 clés), `npm run base:verifier`, `npm run build`.
- `npm test` : 181 tests. Nouveaux : règles pures (demande, abonnement, formulaires de la console, lecture des fichiers d'import, liste de démarrage, fiches) ; sur la base, avec des établissements jetables : console refusée à tout autre compte (16 fonctions × 8 intrus), établissement suspendu ou expiré qui ne lit ni n'écrit, réactivation, journal sans mot de passe, imports qui ne peuvent citer que les classes, matières et élèves de leur établissement, modèles Excel sans donnée d'une autre école, génération par classe, limites de la vie scolaire ; et un test statique (`tests/gardes.test.ts`) : chaque page d'espace, chaque Server Action et chaque route API passe par `lib/acces.ts`.
- Dans un vrai navigateur, en local : accueil et formulaire (10 vérifications, dont un email réellement reçu par Resend), console (41, puis 7 sur les rôles), mise en route et imports (28), identifiants (19, dont un PDF de deux pages et la connexion d'un élève avec le code de sa fiche). Arabe sur téléphone sans défilement horizontal, aucune erreur de console. La base de développement est revenue à son état de départ.

**Non vérifié au moment du chantier** (liste d'origine ; ce qui a été repris en ligne depuis est dans « Ce qui reste », plus bas : déploiement, logo, `/admin`, adresse et QR code des fiches, durée des imports) **:**

*Faute de déploiement*
- **Rien de tout cela n'a été essayé sur le site en ligne.** Tous les parcours navigateur ont été faits en local, sur un build de production servi sur `localhost` (le serveur de développement faisait planter le navigateur de test, faute de mémoire dans le Codespace).
- La redirection de `/admin` vers `/plateforme`, l'adresse du site imprimée sur les fiches et le QR code n'ont été vus qu'avec `localhost`. En ligne, l'adresse vient de `NEXT_PUBLIC_SITE_URL`, qui n'est pas encore posée sur Vercel.
- Les trois migrations sont appliquées à la base, mais l'ancienne version du site, encore en ligne, n'a pas été revérifiée depuis.

*Faute de clé ou de domaine*
- **Envoi du logo** (direction et console) : la clé de stockage du `.env` local est invalide. Seul le message d'échec a été vu ; un envoi réussi, l'affichage du logo sur la fiche de l'établissement et sur les fiches d'identifiants ne l'ont pas été. La clé de Vercel est valide : à essayer en ligne.
- **Emails vers d'autres adresses que celle du compte Resend** : refusés par Resend tant qu'aucun domaine n'est vérifié (erreur 403). Un seul email est réellement arrivé : une demande de démonstration d'essai, vers l'adresse du compte Resend.
- **Envoi des identifiants par email** : seul le bilan d'un échec a été vu (« 0 envoyés, 1 en échec »). Aucun email d'identifiants n'a été reçu ni relu dans une boîte.

*Pas essayé du tout*
- Le QR code n'a pas été scanné avec un téléphone.
- Aucune fiche d'identifiants n'a été imprimée sur papier ni enregistrée en PDF depuis la fenêtre d'impression d'un vrai navigateur : le PDF de deux pages vu en essai a été produit par le navigateur de test.
- Aucun fichier Excel venu d'une vraie école n'a été importé.
- Les modèles Excel ont été relus par les tests (feuilles, en-têtes, données de l'établissement), mais jamais ouverts dans Excel ni dans LibreOffice.
- L'effet de la langue par défaut de l'établissement n'est vérifié qu'en base (`User.langue`) : l'interface suit toujours le choix du navigateur.
- Le tableau de bord de la console n'a été vu qu'avec deux ou trois établissements.
- **Durée des gros imports sur Vercel** : en local, 100 professeurs prennent 48 s et 200 parents 94 s (le hachage des mots de passe fait l'essentiel). Vercel coupe une requête à 300 s : la marge existe, mais elle n'a pas été mesurée en ligne.

*Vérifié depuis (9 octobre 2026, en local, après le premier rapport)*
- **Limite du formulaire public** : cinq demandes acceptées, la sixième refusée, cinq lignes en base. (Cet essai a envoyé cinq emails « ESSAI LIMITE » à l'adresse du compte Resend.)
- **Imports en CSV et aux tailles limites** : 61 élèves, 101 professeurs et 201 lignes de parents refusés ; 60 élèves, 100 professeurs et 200 parents importés, tous rattachés ou reliés.
- **Défaut trouvé et corrigé par ces essais** : l'import de 100 professeurs échouait (« délai de transaction dépassé », 5 s), parce que les comptes étaient créés un à un dans une transaction. Les imports de professeurs et de parents, la création des parents manquants d'une classe et la remise d'identifiants en masse passent maintenant par des insertions groupées ou une transaction au délai allongé. Un test sur la base importe 100 professeurs puis leur redonne à tous un mot de passe.
- `public/brand/cartabo-brand.zip` (qui contenait aussi un fichier de consignes) était servi publiquement : l'archive est retirée, ses onze fichiers d'identité visuelle sont dans `public/brand/`.

*Relecture*
- L'arabe des nouveaux écrans, des fiches d'identifiants, des emails et des modèles Excel n'a été relu par personne dont c'est la langue.
- Les textes commerciaux de la vitrine (formules, « sur devis ») n'ont été relus par personne.

*Limite du test statique*
- `tests/gardes.test.ts` cherche l'appel d'une garde dans le texte de chaque action. Il repère une action ajoutée sans garde, pas une garde mal placée : les tests sur la base restent la vraie preuve.

**Non fait :**
- Tarifs : aucun prix affiché (« sur devis »). La formule « Prof particulier » n'est pas sur la vitrine.
- La formule choisie n'ouvre ni ne ferme encore aucun menu (les outils avancés n'existent pas).
- Pas de rappel automatique avant l'expiration d'un abonnement (ni email, ni tâche planifiée) : le tableau de bord l'annonce.
- Pas de suppression d'un établissement ni d'une demande depuis la console.
- Le type d'un établissement ne se change plus après sa création.
- La direction n'est pas journalisée (seule la console l'est).

## Ce qui reste (point du 9 octobre 2026 au soir, après le déploiement)

**Fait le 9 octobre 2026 au soir**
- Clé Resend remplacée : nouvelle clé « Cartabo production » (envoi seulement), posée dans `.env` et sur Vercel ; l'ancienne clé « Cartabo », qui avait été collée dans une conversation, est supprimée. La nouvelle clé a elle aussi transité par la conversation qui l'a créée : pour une clé jamais vue par personne, en créer une dans le tableau de bord Resend et la poser avec `vercel env add RESEND_API_KEY production`.
- Variables posées sur Vercel (production) : `RESEND_API_KEY`, `EMAIL_DEMANDES`, `NEXT_PUBLIC_SITE_URL` (`https://cartabo.vercel.app`).
- Site déployé deux fois (`vercel deploy --prod`), la seconde avec la correction ci-dessous.

**Essayé sur le site en ligne, dans un vrai navigateur (22 vérifications, toutes réussies, puis 5 après le second déploiement)**
- une demande de démonstration : acceptée, visible dans la console, email « delivered » chez Resend (quatre demandes d'essai, quatre emails reçus sur l'adresse du compte) ;
- `/admin` renvoie vers `/plateforme` ;
- création d'un établissement depuis la console avec un logo : mot de passe provisoire affiché, logo enregistré, affiché et lisible publiquement ;
- connexion de la direction avec son mot de passe provisoire : retenue sur le profil, puis tableau de bord et « Mise en route » après le changement ;
- matières courantes, une classe, puis imports : 100 professeurs en 39 s, 60 élèves en 25 s, 60 parents reliés en 25 s (Vercel coupe à 300 s) ;
- fiches d'identifiants de 60 élèves : adresse `https://cartabo.vercel.app/connexion`, QR code, nom et logo de l'établissement, 60 pages A4 ; connexion d'un élève acceptée avec le code de sa fiche ;
- suspension (la direction arrive sur `/acces-suspendu`) puis réactivation ;
- après le second déploiement : connexion par mot de passe, renvoi d'un rôle hors de l'espace d'un autre, avatar et outils d'aide en arabe sur téléphone.
- Après les essais, les cinq établissements « ESSAI EN LIGNE » (225 comptes) et leurs quatre demandes ont été supprimés de la base ; il reste l'école de développement et l'école de démonstration.

**Défaut trouvé par ces essais et corrigé** : si le formulaire de changement du mot de passe provisoire part avant que la page ait fini de charger, le mot de passe est bien changé mais le jeton de session garde « mot de passe provisoire », et le compte est renvoyé vers son profil à chaque clic jusqu'à sa reconnexion. Le jeton relit maintenant cette information en base (`auth.ts`) et se corrige au chargement de page suivant. Rencontré seulement avec le navigateur de test, qui envoie le formulaire 1,5 s après l'arrivée sur la page ; le cas exact n'a pas été rejoué après la correction.

**Non vérifié en ligne**
- Le QR code n'a pas été scanné avec un téléphone, et aucune fiche n'a été imprimée sur papier : le PDF de 60 pages vient du navigateur de test.
- L'envoi des identifiants par email et tout email vers une autre adresse que celle du compte Resend : impossibles sans domaine vérifié.
- Les cinq logos d'essai sont restés dans le stockage Supabase (dossier `logos-etablissements`), et le journal de la console garde les lignes de ces essais.
- Les modèles Excel n'ont pas été ouverts dans Excel ; aucun fichier d'une vraie école n'a été importé (les imports d'essai étaient des CSV fabriqués).

**À dire par Nader** : quels « détails » restent à corriger sur le site (aucun n'a encore été signalé).

**Plus tard**
- Vérifier un domaine chez Resend, puis poser `EMAIL_EXPEDITEUR` : sans cela, aucun email ne part vers les familles ni vers les directions.
- Faire relire l'arabe (écrans, fiches, emails, modèles Excel) et les textes commerciaux de la vitrine.
- Ouvrir les trois modèles Excel dans Excel ; importer un vrai fichier d'école.
- Fixer les tarifs, ou les laisser « sur devis ».
- Ce qui n'est pas fait dans ce chantier : voir « Non fait » de la section 4 nonies.

**Identité visuelle** (`docs/design-cartabo.md`) : étapes 1, 2 et 3 faites. Les trois choix du plan (thème sombre retiré, menu limité aux pages qui existent, bloc « Aujourd'hui » sans emploi du temps) ont été acceptés par Nader le 9 octobre 2026.

*Étape 2, fondations (9 octobre 2026 au soir) — déployée le soir même, à la demande de Nader.*
- Thème clair unique aux couleurs de la charte (vert tableau, craie, cuir, sauge) : jetons dans `app/globals.css`, exposés à Tailwind (`vert`, `cuir`, `craie`, `encre`, `ardoise`, `sauge`, `bordure`, états `succes`/`attention`/`erreur`/`info`, modules `mod-*`). Les anciens noms (`space-*`, `ink-*`, `neon-*`) et les nuances écrites en dur (`emerald`, `amber`, `red`, `sky`) pointent vers la charte : aucune page n'a été réécrite.
- Polices : Bricolage Grotesque (titres, logo), Atkinson Hyperlegible (texte), Noto Kufi Arabic (arabe) ; police à chasse fixe du système.
- Composant `Logo` (`components/ui/logo.tsx`) : le symbole de `public/brand/cartabo-symbole.svg` et le nom « cartabo » ; en arabe « كرتابو », symbole retourné. Favicon, icônes d'application et manifeste pris dans `public/brand/` (l'icône « maskable » est refaite à partir du symbole).
- Classes `btn-*`, `input`, `card`, `page-title`, `badge`… redéfinies ; champs à bordure soutenue ; plus d'ombres ni de dégradés. Nouvelles classes `badge-succes`, `badge-attention`, `badge-erreur`, `badge-info`, `badge-nouveau`.
- Retirés : thème sombre et sa bascule, fond étoilé, hibou, trois décors animés de la connexion (`?decor=…` n'existe plus), `public/connexion/`, ancien logo. La connexion et « mot de passe oublié » sont une carte simple.
- Le mode « contraste élevé » des outils d'aide suit les nouveaux jetons.
- **Vérifié** : `npm run typecheck`, `npm run lint`, `npm run build`, `npm test` (181 tests). Dans un navigateur, en local sur un build de production : dix captures `docs/design/apres/` (mêmes écrans que `docs/design/avant/`), dix pages intérieures par la démonstration sans erreur de page, et contraste de chaque texte mesuré sur ces dix pages (tous ≥ 4,5:1 ; trois pastilles trop pâles trouvées et corrigées).
- **Non vérifié** : le mode « contraste élevé » n'a pas été regardé dans un navigateur ; l'impression du bulletin et des fiches n'a pas été revue ; les pages de la console et les formulaires de la direction n'ont été vus que sur une capture ; la vitesse (LCP) n'est pas mesurée ; pas d'image Open Graph (`public/brand/` n'en contient pas).
- **Reste de l'ancien style, prévu aux étapes suivantes** : icônes colorées du menu (sprite), pense-bête en papier jaune, emojis de la connexion, avatars pour tous les rôles, classes `lfi-*`.

*Accueil de la connexion, « choix de l'espace » (9 octobre 2026 au soir, demandé par Nader sur le modèle de la page d'accueil de Pronote ; capture de référence dans `docs/design/references/`) — déployé, et revu en ligne (11 vérifications).*
- `/connexion` présente cinq espaces (Direction, Enseignants, Vie scolaire, Parents, Élèves), chacun avec son icône, à côté d'une carte d'accueil et d'un lien vers la démonstration. Un clic ouvre `/connexion?espace=…` : le même formulaire qu'avant, sous le nom de l'espace, avec « Changer d'espace ».
- Le choix ne décide de rien : c'est toujours le compte qui fixe l'espace d'arrivée. L'administration de la plateforme n'a pas d'entrée et se connecte par n'importe laquelle. Le QR code des fiches d'identifiants mène à ce choix, pas directement au formulaire.
- Vérifié en local dans un navigateur, en français sur ordinateur et en arabe sur téléphone (11 vérifications) : cinq espaces, formulaire de l'espace choisi, connexion d'un élève, direction passée par « Parents » arrivée dans son espace, retour au choix, pas de défilement horizontal ni d'erreur de page. Captures : `docs/design/apres/connexion-choix*.webp`.
- `npm test` relancé depuis (190 tests).

*Tableau de bord de l'enseignant et « classe à distance » (9 octobre 2026 au soir, demandé par Nader à partir de l'accueil professeur de Pronote, `docs/design/references/pronote-accueil-professeur.png`) — déployé, et revu en ligne (11 vérifications).*
- **Tableau de bord** (`/enseignant`, `components/tableau/tableau-enseignant.tsx`, `lib/tableau-de-bord.ts`), en blocs, sur trois colonnes à l'ordinateur :
  - *Mes classes aujourd'hui* : chaque cours (classe et matière) avec « Faire l'appel » (créneau de l'heure en cours), « Cahier de textes », « Notes » ; le bouton devient « Appel fait » ou « Cahier rempli » quand c'est fait ce jour-là ;
  - *Cahiers de textes à compléter* : les cours des sept derniers jours dont l'appel est fait et le cahier vide ;
  - *Notes à saisir* : ses évaluations (trimestre non clôturé) où des élèves n'ont ni note ni « absent » ;
  - *Travail donné, à venir* ; *Pense-bête*.
  - Cartabo n'a pas d'emploi du temps : il n'y a donc ni grille de la semaine, ni « appels non faits » au sens de Pronote. Tout vient des appels, du cahier et des notes.
- **Classe à distance** : l'enseignant colle, pour chaque cours, l'adresse https de sa salle de visioconférence (Google Meet, Zoom, Teams, Jitsi… : service extérieur, rien n'est hébergé par Cartabo). Il a un bouton « Ouvrir la salle » ; l'élève de la classe et ses parents ont un bloc « Classe à distance » avec « Rejoindre » sur leur tableau de bord (absent tant qu'aucun lien n'existe). Le lien d'un enseignant suspendu n'est plus proposé.
- **Base** : migration `20261010030000_lien_visio` (colonne `Enseignement.lienVisio`), **appliquée à la base CARTABO** (additive, sans effet sur la version en ligne). La démonstration a une salle fictive pour la classe 7 B 1 (`seed-demo.ts`, et mise directement dans la base).
- **Vérifié** : `npm run typecheck`, `npm run lint`, `npm run i18n:verifier` (1266 clés), `npm run base:verifier`, `npm run build`, `npm test` (190 tests, dont 4 sur les règles et 5 sur la base avec deux établissements jetables : un enseignant ne voit et ne règle que ses cours, jamais ceux d'un collègue ni d'une autre école ; l'élève ne lit que les salles de sa classe, le parent que celles de ses enfants). Dans un navigateur, en local : 23 vérifications (les six blocs, l'arabe sur téléphone sans défilement horizontal, démonstration gelée, lien en http refusé avec saisie conservée, lien enregistré, relu, vu par l'élève, retiré). Le cours d'essai créé pour cela dans l'école de développement a été supprimé.
- **Non vérifié** : les blocs « cahiers à compléter » et « notes à saisir » n'ont été vus remplis que dans les tests sur la base, pas à l'écran ; aucune salle n'a été réellement ouverte.
- **Non fait, à décider par Nader** :
  - ~~formule de la classe à distance~~ : **décidé par Nader le 9 octobre 2026, fait** — elle est réservée à la formule « gestion + outils avancés » (`classeADistanceOuverte`, `lib/tableau-de-bord.ts`). Dans une autre formule, le bloc n'apparaît pas, aucun lien n'est lu ni enregistré (testé sur la base) ; un lien déjà saisi n'est pas effacé et revient avec la formule. L'école de démonstration est passée en formule avancée ; l'école de développement est en « gestion » ;
  - pas de visioconférence ni de tableau blanc intégrés, pas d'horaire de cours à distance, pas de notification aux élèves quand une salle est ouverte ;
  - **les outils par matière de Nadtech (cours interactifs, quiz, logiciels) ne sont pas revenus** : leur code est toujours dans `_reserve/espace-cours/` (147 fichiers), prévu pour la phase 2 ;
  - pas d'emploi du temps (phase 2), donc pas de vue « semaine » ;
  - ~~tableaux de bord des autres rôles~~ : faits, voir ci-dessous.

*Étape 3, coquille, et tableaux de bord en blocs des autres rôles (9 octobre 2026, nuit).*
- **Menu** (`components/nav/app-shell.tsx`, réécrit) : entrées rangées par sections titrées (élève : Ma journée, Ma scolarité, Moi ; enseignant : Ma journée, Mes classes, Moi ; parent : Suivi, Scolarité, Moi ; vie scolaire ; direction : Pilotage, Vie scolaire, Établissement, Moi ; plateforme), chacune avec une icône sur une pastille à la couleur de son module. Seules les pages qui existent y figurent. « Tableau de bord » s'appelle « Accueil ».
- **En-tête** : le logo de l'établissement (ou un monogramme, ses initiales sur un carré vert) et son nom, en français ou en arabe ; le logo Cartabo passe en bas du menu. La plateforme, sans établissement, garde le logo Cartabo.
- **Téléphone** : barre du bas avec les quatre pages de tous les jours et « Plus », qui ouvre le menu complet (langue, profil, déconnexion) ; en-tête avec retour et cloche. Le bouton des outils d'aide est remonté au-dessus de la barre.
- **Avatars** réservés aux élèves et aux enseignants ; les autres rôles ont un monogramme (ou leur photo s'ils en ont importé une).
- **Tableaux de bord en blocs**, sur trois colonnes à l'ordinateur :
  - *élève* : travail à faire, dernières notes, absences et retards, classe à distance, pense-bête ;
  - *parent* : les trois mêmes blocs pour chaque enfant, puis classe à distance et pense-bête ;
  - *vie scolaire* : absences à justifier (les cinq plus récentes), aujourd'hui (absences et retards par classe), raccourcis, pense-bête ;
  - *direction* : mise en route (tant qu'elle n'est pas finie), absences à justifier, aujourd'hui, l'établissement en chiffres, trimestres (ouvert ou clôturé), pense-bête.
  - Aucune nouvelle lecture de la base pour ces quatre rôles : les blocs appellent les fonctions existantes de `lib/absences.ts`, `lib/cahier.ts`, `lib/notes.ts`, `lib/bulletins.ts`, `lib/comptes.ts`, qui portent déjà les contrôles d'accès testés.
- **Retirés** : la pastille animée du menu, le sprite d'icônes colorées (`public/icons/`, lu à chaque requête par le layout) et son réglage dans `next.config.ts`.
- **Vérifié** : `npm run typecheck`, `npm run lint`, `npm run i18n:verifier` (1318 clés), `npm run build`, `npm test` (192 tests). Dans un navigateur, en local, pour les cinq rôles de la démonstration (50 vérifications) : sections et nombre d'entrées du menu, chaque entrée ouvre sa page et devient l'entrée active, blocs du tableau de bord ; sur téléphone en arabe : pas de défilement horizontal, barre du bas, « Plus » ouvre le menu complet et une navigation le referme ; aucune erreur de console.
- **Non vérifié** : le menu de la plateforme (super-admin) n'a pas été regardé dans un navigateur ; l'en-tête avec un vrai logo d'établissement non plus (la démonstration n'a qu'un monogramme) ; l'impression du bulletin n'a pas été revue avec la nouvelle coquille.
- **Non fait** : recherche `Ctrl + K`, menu réductible, squelettes de chargement (étape 5) ; le pense-bête est toujours en « papier jaune » ; le tableau de bord de la plateforme n'a pas changé.

*Outils d'enseignement par matière — plan validé par Nader le 9 octobre 2026 (nuit) : le tableau de bord du professeur par matière d'abord, puis le retour de TOUS les outils de Nadtech, réécrits pour Cartabo et réservés à la formule « gestion + outils avancés ».*

Ordre convenu : 1. tableau de bord par matière (**fait**, ci-dessous) ; 2. logiciels et liens par matière (**fait**, ci-dessous) ; 3. outils de classe (**faits**, ci-dessous : tirage au sort et groupes, puis cours en direct avec présence et mains levées) ; 4. quiz et flashcards ; 5. cours par matière et par chapitre (cours simples, puis pages interactives ; c'est aussi ce qui apportera les pièces jointes du cahier de textes) ; 6. casier, comptes rendus, suivi de l'oral. Laissés de côté sauf demande : tuteur IA (il faut une clé d'IA et des quotas), statistiques d'investissement, vitrine « Découvrir », espace « prof particulier ». **État au 10 octobre 2026 à midi** : étapes 1 à 4 faites, étape 5a faite (cours et fichiers des leçons), **tout est déployé et rejoué en ligne** ; l'étape 5b (pages interactives) et l'étape 6 ne sont pas commencées. **État en fin d'après-midi** : les six étapes sont écrites — la 5b sous la forme des documents interactifs, la 6 avec le casier et le suivi de l'oral, tous deux en ligne ; seuls les comptes rendus de groupe de Nadtech ne sont pas repris. Le code d'origine est toujours dans `_reserve/espace-cours/`, il ne se recolle pas tel quel (une seule école, matières et niveaux figés).

*Étape 1, tableau de bord du professeur par matière (9 octobre 2026, nuit).*
- `/enseignant` : avec une seule matière, l'écran reste celui d'avant. Avec plusieurs, une section par matière (nom, lien « Espace de la matière ») : ses classes du jour et leurs boutons, un bloc « À faire » (cahiers à compléter, notes à saisir, travail donné), ses outils ; puis le travail donné et le pense-bête, une seule fois. Au-delà de trois matières, des onglets en montrent une à la fois (`?matiere=…`).
- `/enseignant/matieres` (entrée « Mes matières » du menu) et `/enseignant/matieres/[matiereId]`, l'espace d'une matière : tout son détail, ses outils, ses salles de visio. Une matière que l'enseignant n'enseigne pas répond 404.
- **Outils de la matière** : une tuile par outil livré (aujourd'hui la classe à distance seulement ; liste `OUTILS` de `components/tableau/tableau-enseignant.tsx`). Hors formule avancée, ni tuiles ni classe à distance.
- `classeADistanceOuverte` s'appelle maintenant `outilsAvancesOuverts` : la même règle de formule servira à tous les outils.
- Le volet « Plus » du téléphone se referme dès le clic (en ligne il restait ouvert le temps que la page suivante arrive).
- Démonstration : l'enseignante a une seconde matière (Informatique, deux classes), dans `seed-demo.ts` et dans la base.
- **Vérifié** : `npm run typecheck`, `npm run lint`, `npm run i18n:verifier` (1334 clés), `npm run build`, `npm test` (193 tests ; le test sur la base vérifie aussi le rangement par matière et qu'aucun cours d'un collègue n'y entre). Dans un navigateur, en local, 19 vérifications : sections par matière, classes de chacune, salle de visio sur le bon cours, espace d'une matière sans rien d'une autre, 404, quatre autres rôles renvoyés chez eux, arabe sur téléphone.
- **Non vérifié** : les onglets (plus de trois matières) n'ont été vus dans aucun navigateur : aucun compte d'essai n'a quatre matières.
- Déployé et rejoué en ligne : 19 vérifications par matière, puis les 50 du menu et des tableaux de bord des cinq rôles (la commande `vercel deploy` est restée bloquée après un déploiement pourtant « Ready » : vérifier l'état avec `vercel inspect` plutôt que d'attendre).

*Étape 2, logiciels et liens par matière (10 octobre 2026, vers minuit).*
- **Enseignant** : `/enseignant/matieres/[matiereId]/ressources` (tuile « Logiciels et liens » des outils de la matière) — ajouter une ressource (titre, description facultative, adresse https), la proposer à toutes ses classes de la matière ou à celles qu'il coche, la modifier, la supprimer. 60 ressources au plus par matière.
- **Élève** (`/eleve/ressources`) et **parent** (`/parent/ressources`, enfant par enfant) : les ressources de la classe, rangées par matière, avec le nom de l'enseignant. L'entrée « Ressources » du menu n'existe que dans les établissements en formule avancée (`outilsAvances`, passé à `AppShell` par le layout).
- **Règles** : formule avancée obligatoire pour lire comme pour écrire ; un enseignant n'atteint que ses propres ressources, pour une matière et des classes de ses enseignements ; une ressource n'est plus montrée si son enseignant est suspendu ou n'enseigne plus la matière à la classe ; changer de formule n'efface rien.
- **Base** : migration `20261010040000_ressources` (tables `Ressource` et `RessourceClasse`, RLS activée), appliquée à la base CARTABO. 29 tables protégées. Démonstration : trois ressources (GeoGebra, Khan Academy, Scratch).
- **Code** : `lib/ressources.ts`, `lib/ressources-regles.ts`, `app/(espace)/enseignant/ressources-actions.ts`, `components/ressources/liste-ressources.tsx`. 1374 clés de traduction.
- **Vérifié** : `npm run typecheck`, `npm run lint`, `npm run i18n:verifier`, `npm run base:verifier`, `npm run build`. `npm test` : 203 tests, dont 4 sur les règles et 6 sur la base (`tests/ressources-acces.test.ts`, deux établissements jetables). Dans un navigateur, en local, 23 vérifications : démonstration (tuiles, ressources par matière, formulaire gelé, écriture forcée refusée en 403, élève, parent, quatre rôles renvoyés chez eux, arabe sur téléphone), école en formule « gestion » (pas d'entrée de menu, page vide), puis une école d'essai en formule avancée, supprimée ensuite : adresse en http refusée avec la saisie conservée, ajout, relecture, vue de l'élève, modification, suppression.
- **Test corrigé au passage** : `tests/plateforme-acces.test.ts` calculait ses dates sur le jour UTC alors que la règle prend le jour de Tunisie ; il échouait entre 23 h et minuit UTC. La suite complète a été lancée une fois avant cette correction (202 réussis, ce seul échec) ; le fichier corrigé a ensuite été relancé seul, pas la suite entière.
- Déployé le 10 octobre 2026 et rejoué en ligne : 15 vérifications (démonstration et école en formule « gestion »). L'ajout, la modification et la suppression par un vrai compte n'ont été essayés qu'en local.
- **Non fait** : pas de dépôt de fichier (il viendra avec le stockage, étape 5) ; pas d'ordre choisi par l'enseignant (les plus récentes d'abord) ; pas de notification aux élèves ; la direction ne voit pas les ressources.

*Étape 3, première partie : tirage au sort et groupes (10 octobre 2026).*
- `/enseignant/matieres/[matiereId]/tirage` (tuile « Tirage au sort et groupes ») : choisir une de ses classes de la matière, décocher les absents, tirer un élève au sort (sans tirer deux fois le même, au choix) ou former des groupes de 2 à 10 élèves, équilibrés, où personne ne reste seul.
- Tout se passe dans le navigateur : rien n'est envoyé ni enregistré. Le serveur ne fournit que les listes (`listesDeLaMatiere`, `lib/tableau-de-bord.ts` : formule avancée, classes où il enseigne la matière, élèves actifs). Il fonctionne donc aussi dans la démonstration.
- Code : `lib/tirage-regles.ts` (hasard injecté, testé), `components/outils/tirage.tsx`. 1396 clés.
- **Vérifié** : `npm run typecheck`, `npm run lint`, `npm run i18n:verifier` ; tests relancés pour les fichiers concernés seulement (règles du tirage, accès du tableau de bord, des ressources, gardes : tous réussis), pas la suite entière. Dans un navigateur, en local, 15 vérifications : quatre tirages sans doublon ni absent, « tout le monde est passé », groupes, changement de classe, aucune requête d'écriture, quatre rôles renvoyés chez eux, enseignant d'une autre école en 404, arabe sur téléphone.
- **Non fait** : pas de roue animée comme dans Nadtech (un nom affiché) ; les groupes ne sont pas enregistrés ni liés à un travail.

*Étape 3, seconde partie : cours en direct, présence en ligne et mains levées (10 octobre 2026, matin).*
- **Question tranchée en commençant (choix de Claude, confirmé par Nader le 10 octobre 2026)** : un cours à distance commence quand l'enseignant clique « Démarrer le cours » et finit quand il clique « Terminer le cours ». S'il oublie, le cours se ferme tout seul au bout de 3 heures (`DUREE_MAX_COURS_MS`, `lib/direct-regles.ts`). Il faut d'abord une salle de visioconférence pour la classe.
- **Enseignant** : `/enseignant/matieres/[matiereId]/direct` (tuile « Cours en direct »). Pour chacune de ses classes de la matière : démarrer le cours, puis un écran de suivi qui se met à jour tout seul toutes les 5 secondes — qui a rejoint le cours (« En ligne », « A rejoint », « Pas encore là », et « n sur total »), les mains levées dans l'ordre où elles l'ont été, « Baisser » une main ou « Tout baisser », « Ouvrir la salle », « Terminer le cours ».
- **Élève** : pendant un cours, sa salle est marquée « En direct » sur son tableau de bord et le bouton devient « Participer », vers `/eleve/direct` : rejoindre la salle, lever ou baisser la main. Tant que cette page est ouverte, elle donne signe de vie toutes les 30 secondes. Une main baissée par l'enseignant se baisse chez l'élève. **Parent** : il voit « En direct » sur la salle de son enfant, rien de plus.
- **Ce que « présent » veut dire** : l'élève a ouvert la page du cours dans Cartabo pendant le cours. Cartabo ne sait pas s'il est réellement dans la salle de visioconférence (service extérieur). Sur un téléphone, la page s'endort quand l'élève passe dans l'application de visio : il reste noté « a rejoint » (plus « en ligne » après 2 min 30), et sa main reste levée.
- **Règles** : formule avancée obligatoire pour lire comme pour écrire ; un enseignant n'ouvre, ne suit et ne termine que ses propres cours ; seuls les élèves actifs de la classe rejoignent le cours ; le cours d'un enseignant suspendu n'est plus proposé ; un seul cours en direct à la fois par classe et matière ; les présences d'un cours terminé sont conservées (aucun écran ne les relit encore).
- **Base** : migration `20261010050000_cours_en_direct` (tables `CoursEnDirect` et `PresenceCours`, RLS activée), **appliquée à la base CARTABO** (additive, sans effet sur la version en ligne). 31 tables protégées.
- **Code** : `lib/direct.ts`, `lib/direct-regles.ts`, `app/(espace)/enseignant/direct-actions.ts`, `app/api/direct/[coursId]/route.ts` (suivi, enseignant), `app/api/direct/[coursId]/presence/route.ts` (signe de vie, élève), `components/direct/`. `liensDeLaClasse` (`lib/tableau-de-bord.ts`) dit maintenant si une salle est en direct. 1442 clés.
- **Vérifié** : `npm run typecheck`, `npm run lint`, `npm run i18n:verifier`, `npm run base:verifier`, compilation locale (`BUILD_SANS_TYPES=1`), `npm test` en entier : **222 tests** (la suite complète, relancée d'abord à la reprise : 208 réussis ; puis 5 sur les règles et 9 sur la base, `tests/direct-acces.test.ts`, deux établissements jetables). Dans un navigateur, en local, 48 vérifications avec une école d'essai en formule avancée, supprimée ensuite : démarrage, élève qui rejoint en arabe sur téléphone, compteur et mains mis à jour sans recharger, ordre des mains, main baissée par l'enseignant, « Tout baisser », fin du cours vue par l'élève ; requêtes forcées refusées (élève d'une autre classe 404, collègue 404, élève sur le suivi 403, enseignant sur la présence 403, visiteur 401) ; hors formule (404, plus de tuile) ; démonstration (bouton gelé, présence refusée en 403) ; pas de défilement horizontal, aucune erreur de console. Capture : `docs/design/apres/enseignant-cours-en-direct.webp`.
- **Déployé le 10 octobre 2026 au matin** (commit `1862c54`, poussé sur GitHub, accord de Nader) et **rejoué en ligne** : le même parcours de 48 vérifications sur https://cartabo.vercel.app, avec une école d'essai supprimée ensuite ; 47 réussies. La 48ᵉ (« aucune erreur de console ») relève un 404 provoqué par l'essai lui-même : la page d'un élève a donné signe de vie pendant que l'essai retirait la formule avancée à l'école. `vercel deploy --prod` a affiché « Not authorized » alors que le déploiement était parti et a fini « Ready » ; relancé, il en a créé un second, identique : regarder `vercel ls cartabo` avant de relancer.
- **Non vérifié** : aucun vrai téléphone (la page qui s'endort en arrière-plan n'a pas été observée, seulement prévue par la règle) ; la fermeture automatique après 3 heures n'est vérifiée que par les tests, avec une heure simulée ; aucune classe entière (30 élèves en même temps) n'a été simulée ; l'arabe n'a été relu par personne dont c'est la langue.
- **Non fait** : dans la démonstration on ne peut pas démarrer un cours (lecture seule), donc l'écran de suivi n'y est pas visible ; pas de notification aux élèves quand un cours commence ; pas d'historique des présences à l'écran, et elles ne créent pas d'absence ; pas d'entrée « Cours en direct » dans le menu de l'élève (il y arrive par son tableau de bord) ; l'élève doit recharger son tableau de bord pour voir « En direct » apparaître.

*Étape 5a (avancée avant l'étape 4, à la demande de Nader) : cours par matière et par chapitre (10 octobre 2026, matin).*
- **Pourquoi maintenant** : Nader a ouvert la démonstration et n'y a trouvé « pas de cours, pas d'outils comme Nadtech ». Il a demandé de commencer par les cours ; les quiz (étape 4) viennent après.
- **Enseignant** : entrée « Cours » du menu (`/enseignant/cours` : ses matières, ou directement la matière s'il n'en a qu'une) et tuile « Cours » des outils de la matière. `/enseignant/matieres/[matiereId]/cours` : chapitres (titre, classes concernées), leçons de chaque chapitre, « Publier » / « Repasser en brouillon », flèches pour l'ordre, modification et suppression. Une leçon (`…/cours/nouvelle?chapitre=…`, `…/cours/[leconId]`) : titre, texte (20 000 caractères, retours à la ligne gardés), vidéo et lien facultatifs (https).
- **Élève** (`/eleve/cours`) et **parent** (`/parent/cours`, enfant par enfant), entrée « Cours » du menu : les leçons publiées, par matière et par chapitre ; la leçon se lit sur sa page, avec « précédente » et « suivante ». Une vidéo YouTube s'affiche dans la leçon (lecteur `youtube-nocookie`) ; toute autre adresse s'ouvre par un bouton.
- **Règles** : formule avancée obligatoire pour lire comme pour écrire ; un enseignant ne voit et ne modifie que ses chapitres et ses leçons, pour une matière et des classes de ses enseignements ; l'élève ne lit que les leçons publiées des chapitres proposés à sa classe (un brouillon ou la leçon d'une autre classe répond 404), le parent celles de ses enfants ; un cours disparaît si l'enseignant est suspendu ou n'enseigne plus la matière à la classe ; 40 chapitres par matière, 40 leçons par chapitre ; changer de formule n'efface rien.
- **Base** : migration `20261010060000_cours` (tables `Chapitre`, `ChapitreClasse`, `Lecon`, RLS activée), appliquée à la base CARTABO. 34 tables protégées.
- **Démonstration** : 4 chapitres et 8 leçons fictifs (`prisma/cours-demo.ts`, appelé par `seed-demo.ts`, et ajoutés directement à l'école de démonstration en place) : Mathématiques (nombres relatifs, triangles, dont un brouillon), Informatique (algorithmes, Scratch), Arabe (une leçon en arabe).
- **Code** : `lib/cours.ts`, `lib/cours-regles.ts`, `app/(espace)/enseignant/cours-actions.ts`, `components/cours/`. Dans le menu, les pages `/enseignant/matieres/…/cours` allument l'entrée « Cours ». 1517 clés.
- **Vérifié** : `npm run typecheck`, `npm run lint`, `npm run i18n:verifier`, `npm run base:verifier`, compilation locale, `npm test` en entier : **237 tests** (5 sur les règles ; 10 sur la base, `tests/cours-acces.test.ts`, deux établissements jetables). Dans un navigateur, en local, 56 vérifications avec une école d'essai supprimée ensuite (55 réussies ; la 56ᵉ attendait 7 leçons pour le parent de démonstration, qui a deux enfants et en voit 11 : erreur de l'essai, corrigée dans le script) : chapitres, leçon refusée avec saisie conservée, brouillon invisible, publication, lecture, vidéo intégrée, ordre, chapitre réservé à une classe, parent, modification, dépublication, accès refusés (404 et renvois), arabe sur téléphone, hors formule, suppressions, démonstration (élève, parent, enseignante avec boutons gelés). Captures : `docs/design/apres/enseignant-cours.webp`, `eleve-lecon.webp`.
- **Déployé le 10 octobre 2026 au matin** (commit `da0dfd8`, poussé sur GitHub) et **rejoué en ligne** : les 56 vérifications sur https://cartabo.vercel.app, toutes réussies, avec une école d'essai supprimée ensuite.
- **Non vérifié** : la vidéo intégrée n'a pas été lue (seule la présence du lecteur est vérifiée) ; l'entrée « Cours » allumée dans le menu de l'enseignant n'a été regardée sur aucune capture ; l'arabe n'a été relu par personne dont c'est la langue ; les leçons de démonstration (maths, informatique, arabe) n'ont été relues par aucun enseignant.
- **Non fait** : **pas de fichiers** (PDF, Word, images) : c'est l'étape suivante, avec le stockage, à essayer en ligne ; texte simple, sans gras, titres ni formules ; pas de pages interactives (étape 5b) ; pas de suivi de lecture par élève ; pas de notification quand une leçon est publiée ; la direction ne voit pas les cours ; pas de copie d'un chapitre d'une année à l'autre ; aucune vidéo dans la démonstration.

*Étape 5a, suite : fichiers joints aux leçons (10 octobre 2026 ; commits `835d3dd` et `0b26d41`) — **déployé le 10 octobre 2026 vers midi et essayé en ligne avec de vrais fichiers**.*
- **Enseignant** : sur la page d'une leçon déjà enregistrée, « Ajouter un fichier » : PDF, Word (.docx), PowerPoint (.pptx), Excel (.xlsx), images (JPG, PNG, WebP) ; 10 Mo au plus par fichier, 10 fichiers par leçon ; il peut retirer un fichier. Ni HTML ni SVG (ils peuvent contenir du script).
- **Élève et parent** : les fichiers figurent sous la leçon publiée, avec leur taille, et se téléchargent.
- **Comment** : le fichier ne passe pas par l'application (Vercel limite une requête à 4,5 Mo). Le serveur vérifie le fichier annoncé et délivre une adresse d'envoi signée, valable pour un seul chemin ; le navigateur dépose le fichier directement dans le stockage Supabase (bucket privé `cours-fichiers`) ; le serveur relit alors sa taille réelle avant de l'enregistrer, et le retire s'il est trop gros. Un téléchargement passe par `/api/cours/fichiers/[fichierId]`, qui contrôle l'accès puis renvoie vers une adresse signée valable une minute.
- **Règles** : formule avancée ; un enseignant ne joint et ne retire que sur ses propres leçons ; un fichier ne se télécharge que par son enseignant, par l'élève dont la classe peut lire la leçon, ou par le parent d'un tel élève (jamais pour un brouillon) ; supprimer une leçon ou un chapitre retire ses fichiers du stockage.
- **Base** : migration `20261010070000_fichiers_lecons` (table `FichierLecon`, RLS activée), appliquée à la base CARTABO. **Code** : `lib/cours-fichiers.ts`, `lib/cours-stockage.ts`, `app/api/cours/fichiers/[fichierId]/route.ts`, `components/cours/envoi-fichier.tsx`, `components/cours/liste-fichiers.tsx`.
- **Vérifié** (à la reprise, le 10 octobre vers 9 h 30 UTC) : `npm run typecheck`, `npm run lint`, `npm run i18n:verifier`, `npm run base:verifier`, `npm test` en entier : 245 tests (8 de plus : règles des fichiers, et `tests/cours-fichiers-acces.test.ts` sur deux établissements jetables, **le stockage y est simulé**).
- **Essayé en ligne** (https://cartabo.vercel.app, école d'essai supprimée ensuite), **15 vérifications, toutes réussies au second passage** : fichier de 11 Mo refusé avant l'envoi ; fichier HTML refusé par le serveur ; PDF de 3 Mo puis image déposés dans le stockage et listés avec leur taille ; téléchargement par l'enseignant, l'élève de la classe (aussi par un vrai clic dans le navigateur) et son parent, octets identiques à l'envoi ; refus pour l'élève d'une autre classe (404), un collègue (404), un visiteur (401) ; le fichier ne se lit pas sans adresse signée ; leçon repassée en brouillon : plus de téléchargement pour l'élève ni le parent ; fichier retiré, puis leçon supprimée : les fichiers quittent le stockage ; aucune erreur de console. Capture : `docs/design/apres/enseignant-lecon-fichiers.webp`.
- **Défaut trouvé par cet essai et corrigé** (commit `0b26d41`, redéployé, rejoué) : le fichier téléchargé s'enregistrait sous un nom déformé dès qu'il contenait une apostrophe ou un accent (« Cours d%27essai %E2%80%94 chapitre 1.pdf ») — l'option « download » de la bibliothèque du stockage encode le nom deux fois. Le nom est maintenant ajouté à l'adresse signée par notre code (`avecNomDeTelechargement`, `lib/cours-regles.ts`, testé).
- **Non vérifié** : toujours rien en local (la clé `SUPABASE_SERVICE_ROLE_KEY` du `.env` est invalide : 16 caractères) ; aucun fichier Word, PowerPoint ou Excel réel (seulement un PDF et une image PNG) ; un fichier proche de 10 Mo ; un envoi depuis un téléphone ou une connexion lente ; la limite de 10 fichiers par leçon (tests seulement) ; l'arabe de ces écrans dans un navigateur.
- **Non fait** : les pièces jointes du cahier de textes (même mécanisme, à écrire une fois celui-ci éprouvé en ligne) ; un fichier déposé mais jamais enregistré (envoi interrompu) reste dans le stockage ; supprimer un établissement n'efface pas ses fichiers du stockage ; pas d'aperçu dans la page (téléchargement seulement) ; pas d'analyse antivirus.

*Étape 4 : quiz et cartes de révision (10 octobre 2026, fin de matinée ; commit `4cac8af`) — **déployé le 10 octobre 2026 vers midi et rejoué en ligne**.*
- **Enseignant** : entrée « Quiz » du menu (`/enseignant/quiz` : ses matières, ou directement la matière s'il n'en a qu'une) et tuile « Quiz » des outils de la matière. `/enseignant/matieres/[matiereId]/quiz` : créer un quiz (titre, consigne facultative, classes concernées), le publier ou le repasser en brouillon. `…/quiz/[quizId]` : ses questions — un énoncé, de deux à quatre réponses dont une seule juste, une explication facultative —, leur ordre, leur modification, leur suppression ; réglages et suppression du quiz. `…/quiz/[quizId]/resultats` : classe par classe, chaque élève avec son meilleur score, son nombre de passages et la date du dernier ; question par question, la part de bonnes réponses.
- **Élève** (`/eleve/quiz`, entrée « Quiz » du menu) : les quiz publiés pour sa classe, par matière, avec son meilleur score. Il répond, rend le quiz, et reçoit la correction : son score, sa réponse et la bonne pour chaque question, l'explication. Il peut recommencer (10 passages au plus par quiz). Après un premier passage, « Réviser avec les cartes » : une carte par question, la réponse cachée puis montrée, précédente, suivante, mélanger. **Parent** (`/parent/quiz`) : les quiz proposés à ses enfants et le meilleur score de chacun ; il ne passe pas le quiz.
- **Règles** : formule avancée obligatoire pour lire comme pour écrire ; un enseignant ne voit et ne modifie que ses quiz, pour une matière et des classes de ses enseignements, et ne lit que leurs résultats ; l'élève ne voit que les quiz publiés (avec au moins une question) proposés à sa classe ; **les bonnes réponses ne partent vers l'élève qu'avec la correction d'un passage, ou dans les cartes, ouvertes après un premier passage** ; un quiz disparaît si l'enseignant est suspendu ou n'enseigne plus la matière à la classe ; un quiz sans question ne se publie pas, et repasse en brouillon si on lui retire sa dernière question ; 40 quiz par matière, 40 questions par quiz ; **les résultats ne comptent dans aucune moyenne et ne figurent pas sur le bulletin** ; changer de formule n'efface rien.
- **Démonstration** : l'élève de démonstration peut répondre et voir la correction, mais son passage n'est pas enregistré (c'est dit à l'écran). Pour cela le quiz se rend par une route API (`/api/quiz/[quizId]`) et non par une Server Action : celles-ci sont toutes fermées aux comptes de démonstration (`auth.config.ts`, inchangé), et la route n'écrit rien pour un tel compte. Quatre quiz fictifs (`prisma/quiz-demo.ts`, appelé par `seed-demo.ts`, et ajoutés directement à l'école de démonstration en place) : Mathématiques (« Les nombres relatifs », déjà passé par les cinq élèves de 7 B 1 ; « Les triangles », en brouillon), Informatique, Arabe.
- **Base** : migration `20261010080000_quiz` (tables `Quiz`, `QuizClasse`, `QuestionQuiz`, `TentativeQuiz`, `ReponseTentative`, RLS activée), **appliquée à la base CARTABO** (additive, sans effet sur la version en ligne). 40 tables protégées.
- **Code** : `lib/quiz.ts`, `lib/quiz-regles.ts`, `app/(espace)/enseignant/quiz-actions.ts`, `app/api/quiz/[quizId]/route.ts`, `components/quiz/`. Dans le menu de l'enseignant, les pages `/enseignant/matieres/…/quiz` allument l'entrée « Quiz ». 1666 clés.
- **Vérifié** : `npm run typecheck`, `npm run lint`, `npm run i18n:verifier`, `npm run base:verifier`, compilation locale, `npm test` en entier : **263 tests** (6 sur les règles, `tests/quiz-regles.test.ts` ; 12 sur la base, `tests/quiz-acces.test.ts`, deux établissements jetables). Dans un navigateur, en local, **37 vérifications, toutes réussies**, avec une école d'essai supprimée ensuite : création, question refusée avec saisie conservée, ordre, brouillon invisible (404), publication, page de l'élève sans réponse ni explication, cartes fermées avant un passage, rendu incomplet corrigé (1 / 3) puis 3 / 3, cartes, meilleur score, arabe sur téléphone, élève d'une autre classe (404), route de correction forcée (404, 403, 403, 401), parent, résultats, collègue (404), quiz ouvert à une seconde classe, modification et suppression d'une question, hors formule, suppression ; démonstration (enseignante avec formulaires gelés, résultats, élève qui passe le quiz sans rien enregistrer, cartes, parent, direction et vie scolaire renvoyées chez elles, arabe sur téléphone) ; aucune erreur de console. Après une dernière correction d'un texte arabe, seule la partie démonstration a été rejouée (12 vérifications). Captures : `docs/design/apres/enseignant-quiz-questions.webp`, `enseignant-quiz-resultats.webp`, `eleve-quiz-correction.webp`.
- **Déployé et rejoué en ligne** : le même parcours sur https://cartabo.vercel.app, 38 vérifications (les 37, plus la liste de l'élève en arabe sur téléphone), toutes réussies, avec une école d'essai supprimée ensuite.
- **Défaut trouvé par l'essai et corrigé** : la première version rendait le quiz par une Server Action, refusée à l'élève de démonstration (« An unexpected response was received from the server ») ; d'où la route API.
- **Non vérifié** : aucun vrai téléphone ; la limite de 10 passages et celles de 40 quiz et 40 questions ne sont vérifiées que par les tests (la première) ou pas du tout (les deux autres) ; les onglets au-delà de trois matières, toujours pas ; l'arabe n'a été relu par personne dont c'est la langue, et les quiz de démonstration par aucun enseignant.
- **Limites à connaître** : une seule forme de question (choix unique) ; pas d'image ni de formule dans une question ; les réponses ne sont pas mélangées d'un élève à l'autre ; pas de durée limitée ni de date d'ouverture ; modifier une question après des passages ne recalcule pas les scores déjà obtenus (c'est dit à l'enseignant) ; un élève qui change de classe garde ses passages, mais l'enseignant ne les voit que pour ses classes actuelles ; pas de notification quand un quiz est publié ; rien sur le tableau de bord de l'élève ; pas d'export des résultats ; la direction ne voit pas les quiz.
*Habillage demandé par Nader le 10 octobre 2026 (« des icônes jolies en couleur partout, des pages qui défilent sur la connexion comme sur Pronote, le vélo de Nadtech, un toggle jour/nuit, un accueil plus dynamique ») — commit `9e1c3a2`.*
- **Affiches qui défilent sur `/connexion`** (`components/connexion/affiches.tsx`) : tout ce qui est dans **`public/connexion/affiches/`** passe à l'écran, 8 secondes par affiche, avec pause, précédente, suivante. Nader y dépose ses photos (JPG, PNG, WebP, GIF, SVG) ou ses animations (MP4, WebM), sans rien écrire ; les affiches de texte (astuce, histoire, formule, journée…) sont des blocs de `affiches.json`, en français et en arabe, avec une couleur, une icône, et au besoin une période de l'année (`du`, `au`). Mode d'emploi : `public/connexion/affiches/LISEZ-MOI.md`. Neuf affiches de départ : bienvenue, Ibn Khaldoun, théorème de Pythagore, 13 août (Journée nationale de la femme), Tawhida Ben Cheikh, non au harcèlement, astuce de révision, Abou el Kacem Chebbi, Carthage. La liste est refaite à chaque `npm run dev` et à chaque mise en ligne (`scripts/generer-affiches.mjs` → `lib/affiches.generated.json`) : **une affiche ajoutée n'apparaît qu'après un déploiement**.
- **Décor du cycliste de Nadtech** derrière le formulaire de connexion (`/connexion?espace=…`) : images reprises de l'historique git (`public/connexion/`), recolorées vers les verts de la charte, carte en verre. Masqué si la personne a demandé moins d'animations ou un contraste élevé.
- **Bascule jour/nuit** pour l'élève et l'enseignant (menu sur ordinateur, en-tête sur téléphone ; `components/ui/theme-toggle.tsx`) : le thème nuit est un second jeu de couleurs dans `app/globals.css` (`.dark`), gardé dans le navigateur. Les autres rôles, les pages publiques et les impressions restent en thème clair ; les documents interactifs restent une page blanche.
- **Icônes en couleurs vives** : chaque module a sa teinte (notes violet, absences orange, cahier bleu, cours turquoise, messages rose, réglages vert, quiz doré, liens framboise) — variables `--mod-*`, donc partout : menu, tableaux de bord, tuiles, connexion, accueil.
- **Page d'accueil** : aperçu animé en haut (les quatre captures se succèdent dans un cadre, pastilles colorées qui flottent autour), cartes à icônes colorées qui apparaissent au défilement. Les captures de `public/captures/` ont été refaites : elles montraient encore l'ancien design sombre.
- **Vérifié** : `npm run typecheck`, `npm run lint`, `npm run i18n:verifier`, tests des affiches (`tests/affiches.test.ts`). Dans un navigateur, en local : neuf affiches, suivante, pause, vélo présent, bascule jour/nuit gardée après rechargement pour l'élève et l'enseignant, absente pour la direction, connexion restée claire, accueil et connexion sans défilement horizontal en arabe sur téléphone, aucune erreur de console. Captures : `docs/design/apres/connexion-affiches.webp`, `connexion-velo.webp`, `eleve-nuit.webp`, `enseignant-nuit.webp`, `accueil.webp`.
- **Non vérifié** : aucune photo ni vidéo réelle n'a été déposée dans le dossier (seules les affiches de texte ont été vues) ; le thème nuit n'a été regardé que sur les tableaux de bord, les quiz et les notes, pas page par page (un fond blanc écrit en dur peut subsister) ; les contrastes du thème nuit ne sont pas mesurés ; les faits des affiches (dates, citations) viennent de la mémoire de Claude : **à relire par Nader**, comme leur arabe.
- **À savoir** : le plan de design du 9 octobre avait retiré le thème sombre, les décors animés et les couleurs vives ; cette demande les remet, `docs/design-cartabo.md` n'est donc plus à jour sur ces points. La formule « outils avancés » porte encore la mention « bientôt » sur la page d'accueil alors que ses outils sont en ligne : à décider par Nader.

*Étape 5b et début de l'étape 6, en un seul outil : documents interactifs (10 octobre 2026, commit `3128b51`) — demandés par Nader : « le prof ouvre un document Word, PDF, HTML, il met des zones de saisie : écrire, cocher, relier, remplir, colorier, reliées au compte rendu de l'élève, et le même tableau sert dans la visioconférence ».*
- **Ce n'est pas le moteur de Nadtech recollé** (pages HTML écrites à la main, 3 000 lignes de scripts injectés) : c'est un outil général, écrit pour Cartabo.
- **Enseignant** — entrée « Documents » du menu, tuile « Documents interactifs » : `/enseignant/matieres/[matiereId]/fiches`. « Nouveau document » : il choisit un **PDF** (jusqu'à 20 pages), une à 20 **photos**, un **Word** (.docx) ou une **page HTML**. Le fichier est lu dans son navigateur : un PDF ou des photos deviennent des images de page (stockage privé, mise en page exacte) ; un Word ou du HTML deviennent un texte nettoyé (ni script, ni style, ni cadre), mis en page par Cartabo. **Éditeur** (`…/fiches/[ficheId]`) : cinq types de zones à tracer ou à cliquer — *Écrire* (plusieurs lignes), *Compléter* (un mot, un nombre), *Cocher*, *Colorier*, *Relier* (des points, deux à deux) — à déplacer, étirer, supprimer (souris, doigt ou flèches du clavier) ; une **réponse attendue** facultative par zone (plusieurs réponses acceptées avec « | », case à cocher ou à laisser vide, couleur, point à relier) ; 150 zones au plus. Publier ou repasser en brouillon.
- **Élève** — entrée « Documents » : `/eleve/fiches`. Il remplit les zones, colorie, relie, et peut écrire **au crayon** partout (huit couleurs, gomme). **Tout s'enregistre seul** (une seconde et demie après la dernière modification) ; il reprend plus tard, puis **rend son compte rendu**, qui ne se modifie plus. Il voit alors ce qui est juste ou faux sur les zones corrigées, son résultat, et le mot de son enseignant.
- **Comptes rendus** (`…/fiches/[ficheId]/rendus`) : classe par classe, qui n'a pas commencé, qui est en cours, qui a rendu, avec le résultat sur les zones corrigées. L'enseignant ouvre le compte rendu d'un élève (ce qu'il a écrit, colorié, relié, dessiné, et la correction), lui laisse **un mot**, ou le lui **rouvre**.
- **Pendant le cours en direct** (« le même tableau dans la visioconférence ») : sur l'écran du cours en direct, l'enseignant choisit un de ses documents publiés pour la classe et clique « Montrer à la classe », puis « Ouvrir le tableau » (`…/direct/[coursId]`) : il trace au crayon sur le document. L'élève voit « Document du cours » sur sa page `/eleve/direct`, l'ouvre, y travaille, et **les traits de l'enseignant apparaissent chez lui en trois secondes**, sans se mêler à son compte rendu. La visioconférence elle-même reste un service extérieur : Cartabo ne transporte ni image ni son.
- **Leçons** : case « Afficher ce lien dans la page de la leçon » (cadre intégré isolé, pour un simulateur, un exercice en ligne, une page HTML) ; le bouton « Ouvrir le lien » reste, car certains sites refusent d'être affichés ainsi.
- **Règles** : formule avancée obligatoire pour lire comme pour écrire ; un enseignant ne voit et ne modifie que ses documents, pour une matière et des classes de ses enseignements, et ne lit que les comptes rendus de ses classes ; l'élève ne voit que les documents publiés proposés à sa classe et n'écrit que son propre compte rendu, tant qu'il ne l'a pas rendu ; **les réponses attendues ne partent jamais vers l'élève** (seulement « juste » ou « faux », après le rendu) ; ce que l'élève envoie est relu d'après les zones du document, et tout le reste est écarté ; au tableau, l'enseignant ne montre qu'un de ses documents publiés, de la matière et de la classe du cours.
- **Base** : migrations `20261010090000_fiches` (tables `Fiche`, `FicheClasse`, `ReponseFiche` ; colonnes `ficheId`, `tableau`, `tableauMajLe` sur `CoursEnDirect`) et `20261010100000_lien_integre` (colonne `Lecon.lienIntegre`), appliquées à la base CARTABO, toutes additives. 43 tables protégées.
- **Code** : `lib/fiches-interactives.ts`, `lib/fiches-interactives-regles.ts` (**ne pas confondre avec `lib/fiches-regles.ts`, les fiches d'identifiants**), `lib/direct-tableau.ts`, `app/(espace)/enseignant/fiches-actions.ts`, `app/api/fiches/[ficheId]/route.ts`, `app/api/direct/[coursId]/tableau/route.ts`, `components/fiches/` (feuille commune, éditeur, saisie, création), `components/direct/tableau-direct.tsx`. Nouvelle dépendance : `pdfjs-dist` (lecture des PDF dans le navigateur ; son « worker » est copié dans `public/vendor/` à chaque build par `scripts/copier-pdf-worker.mjs`). 1877 clés.
- **Démonstration** : une fiche « Les nombres relatifs — je m'entraîne » (`prisma/fiches-demo.ts`, appelée par `seed-demo.ts` et ajoutée à l'école de démonstration en place), avec onze zones et deux comptes rendus de camarades. L'élève de démonstration peut la remplir, rien n'est enregistré.
- **Vérifié** : `npm run typecheck`, `npm run lint`, `npm run i18n:verifier`, `npm run base:verifier`, compilation locale, `npm test` en entier : **290 tests** (9 sur les règles, 9 sur les accès des documents, 4 sur ceux du tableau, avec deux établissements jetables et le stockage simulé). Dans un navigateur, en local, avec une école d'essai supprimée ensuite : **17 vérifications sur 17** pour les documents (création depuis une page HTML piégée — script, style, `onclick` retirés —, les cinq types de zones posés, déplacés, enregistrés, brouillon invisible, page de l'élève sans les réponses attendues, saisie, coloriage, liens, crayon, gomme, enregistrement automatique retrouvé après rechargement, rendu figé et corrigé 4 sur 4, refus pour l'autre classe, le collègue, le visiteur et les requêtes forcées, comptes rendus, mot de l'enseignant, réouverture, arabe sur téléphone avec les zones restées en face de leur ligne, Word converti, hors formule, suppression) et **6 sur 7** pour le tableau en direct (la septième est une comparaison mal écrite dans le script d'essai : le contenu enregistré était le bon). Captures : `docs/design/apres/enseignant-fiche-editeur.webp`, `enseignant-fiche-rendu.webp`, `eleve-fiche.webp`, `enseignant-tableau-direct.webp`.
- **Non vérifié en local** : **un PDF ou des photos** (ils passent par le stockage, indisponible en local : seul le message d'erreur a été vu) — à essayer en ligne ; aucun vrai Word de professeur (un fichier fabriqué de deux lignes) ; aucun vrai téléphone ni tablette, alors que l'outil se joue au doigt ; un document long ou de 20 pages ; 30 élèves en même temps sur un tableau.
- **Limites à connaître** : un Word ou une page HTML perdent leur mise en page d'origine (colonnes, couleurs, polices) — pour la garder, l'enregistrer en PDF ; les zones posées sur un texte (Word, HTML) peuvent se décaler d'une ligne sur un appareil qui n'a pas chargé les polices de Cartabo, pas celles posées sur un PDF ou une photo ; une zone « colorier » est un rectangle, pas la forme exacte du dessin ; le tableau en direct ne transmet que les traits de l'enseignant (pas son curseur, ni les réponses des élèves en direct), toutes les trois secondes ; le parent et la direction ne voient pas les documents ; pas de notification ; pas d'impression soignée du compte rendu ; le fichier d'origine n'est pas gardé (seules les images de page ou le texte le sont) ; les comptes rendus de groupe et la grille de l'oral de Nadtech ne sont pas repris.

*Pièces jointes du cahier de textes (10 octobre 2026, après-midi) — la dernière brique manquante de l'étape 7 de la phase 1.*
- **Enseignant** : sous chaque séance enregistrée de son cahier (`/enseignant/cahier/[classeId]`), « Joindre un fichier » : PDF, Word, PowerPoint, Excel ou image, 10 Mo au plus, **5 fichiers par séance** ; il peut en retirer un. **Élève, parent, direction** : les pièces figurent sous la séance dans le cahier et se téléchargent.
- **Toutes les formules** : le cahier fait partie de la formule « gestion », ses pièces jointes aussi (aucune condition de formule, contrairement aux fichiers de leçon).
- **Même mécanisme que les fichiers de leçon**, éprouvé en ligne : adresse d'envoi signée, dépôt direct dans le stockage privé (dossier `<établissement>/cahier/<séance>/`), relecture de la taille avant l'enregistrement, téléchargement par `/api/cahier/fichiers/[fichierId]` après contrôle d'accès. Le composant d'envoi et la liste de fichiers sont ceux des leçons (`components/cours/envoi-fichier.tsx`, `liste-fichiers.tsx`).
- **Règles** : seul un enseignant qui donne ce cours (classe et matière de la séance) joint ou retire ; téléchargent : lui, un élève de la classe, le parent d'un tel élève, la direction de l'établissement — ni un collègue d'une autre matière, ni la vie scolaire, ni une autre école ; supprimer une séance retire ses pièces du stockage.
- **Base** : migration `20261010110000_fichiers_seances` (table `FichierSeance`, RLS activée), appliquée à la base CARTABO. 44 tables protégées. **Code** : `lib/cahier-fichiers.ts`, `app/api/cahier/fichiers/[fichierId]/route.ts`, trois actions dans `app/(espace)/cahier-actions.ts`.
- **Vérifié** : `npm run typecheck`, `npm run lint`, `npm run i18n:verifier` (1879 clés), `npm run base:verifier`, compilation locale, `npm test` en entier : **294 tests** (4 de plus, `tests/cahier-fichiers-acces.test.ts`, deux établissements jetables, stockage simulé). Dans un navigateur, en local (4 vérifications) : bouton présent sous la séance, fichier HTML refusé, message clair quand le stockage manque, aucune erreur de console. L'essai avec de vrais fichiers ne peut se faire qu'en ligne : voir la fin de la section « En cours ».
- **Non fait** : pas de pièce jointe au moment même de la création de la séance (il faut l'enregistrer d'abord) ; pas de fichier propre au « travail à faire » (la pièce est jointe à la séance) ; l'élève ne dépose rien (ce serait le casier).

*Casier : travaux déposés par les élèves (10 octobre 2026, après-midi) — étape 6 du plan des outils.*
- **Enseignant** — tuile « Casier » des outils de la matière : `/enseignant/matieres/[matiereId]/casier`. Il ouvre un casier pour un travail à rendre (titre, consigne, date limite facultative, classes), le ferme, le rouvre, le supprime. `…/casier/[casierId]` : classe par classe, qui a déposé, quand, en retard ou non, le message de l'élève, ses fichiers à télécharger, et **un mot** à laisser à chacun.
- **Élève** — entrée « Casier » du menu : `/eleve/casier`. Il lit la consigne, dépose jusqu'à **5 fichiers** (PDF, Word, PowerPoint, Excel, image ; 10 Mo chacun), écrit un message, retire ou remplace un fichier **tant que le casier est ouvert**, puis lit le mot de son enseignant. Un dépôt après la date limite reste possible et porte « en retard ».
- **Règles** : formule avancée obligatoire ; un enseignant ne voit que ses casiers et les dépôts de ses classes ; un élève ne voit que les casiers ouverts à sa classe, ne dépose que dans son propre dossier (`<établissement>/casier/<casier>/<élève>/`) et ne voit jamais le dépôt d'un camarade ; un fichier ne se télécharge que par son élève, l'enseignant du casier et un parent de cet élève — ni la direction, ni un collègue ; un casier fermé n'accepte ni dépôt ni retrait ; supprimer un casier retire les fichiers du stockage.
- **Base** : migration `20261010120000_casier` (tables `Casier`, `CasierClasse`, `DepotCasier`, `FichierDepot`, RLS activée), appliquée à la base CARTABO. 48 tables protégées. **Code** : `lib/casier.ts`, `lib/casier-regles.ts`, `app/(espace)/casier-actions.ts`, `app/api/casier/fichiers/[fichierId]/route.ts` ; l'envoi et la liste de fichiers sont ceux des leçons. 1957 clés.
- **Vérifié** : `npm run typecheck`, `npm run lint`, `npm run i18n:verifier`, `npm run base:verifier`, compilation locale, `npm test` en entier : **304 tests** (3 sur les règles, 7 sur la base, `tests/casier-acces.test.ts`, stockage simulé). Dans un navigateur, en local (7 vérifications) : casier ouvert pour une classe, vu par ses élèves seulement, message enregistré, fichier HTML refusé, message clair sans stockage, hors formule, arabe sur téléphone. L'essai avec de vrais fichiers : fin de la section « En cours ».
- **Mis en ligne le 10 octobre 2026 vers 14 h 30 (heure de Tunis), avec l'accord de Nader** (push de `d3b12f9`), puis **essayé sur https://cartabo.vercel.app avec de vrais fichiers**, école d'essai supprimée ensuite : **33 vérifications sur 33** au second passage — casier ouvert pour une classe ; fichier de 11 Mo refusé avant l'envoi, fichier HTML refusé par le serveur ; PDF de 3 Mo et image déposés dans le dossier de l'élève ; message ; téléchargement par l'élève d'un vrai clic (octets identiques, nom avec accents et apostrophe intact), par l'enseignant et par le parent de l'élève ; refus pour le camarade de classe, l'élève d'une autre classe, le collègue, la direction, le parent d'un autre élève (404) et le visiteur (401) ; fichier illisible sans adresse signée ; mot de l'enseignant lu par l'élève ; fichier retiré ; casier fermé puis rouvert ; dépôt après la date limite marqué « en retard » des deux côtés ; arabe sur téléphone ; hors formule ; casier supprimé : le stockage est vide ; aucune erreur de console. Captures : `docs/design/apres/enseignant-casier.webp`, `eleve-casier.webp`. Au premier passage, trois vérifications échouaient par la faute du script d'essai : il regardait le menu avant la fin du chargement, et il rejouait une adresse signée déjà lue, que le CDN de Supabase sert encore un moment après la suppression (la table `storage.objects` montre que les fichiers étaient bien partis).
- **Non fait** : le parent n'a pas d'écran (il peut seulement télécharger si on lui donne le lien) ; rien dans la démonstration ; pas de note ni de lien avec le cahier de textes ou les notes ; pas de téléchargement groupé de tous les dépôts ; pas de notification ; pas d'entrée « Casier » dans le menu de l'enseignant (il y va par la tuile de la matière).

*Suivi de l'oral (10 octobre 2026, fin d'après-midi) — dernier point de l'étape 6 du plan des outils.*
- **Ce n'est pas le suivi de Nadtech recollé** (grilles écrites dans le code pour deux matières, étoiles et « boucliers ») : chaque enseignant écrit ses propres grilles.
- **Enseignant** — tuile « Suivi de l'oral » des outils de la matière : `/enseignant/matieres/[matiereId]/oral`. Il crée une grille (titre, consigne, de 1 à 8 critères avec chacun un coefficient de 1 à 10, classes concernées). `…/oral/[grilleId]` : classe par classe, chaque élève « à évaluer », « brouillon » ou sa note. `…/oral/[grilleId]/[eleveId]` : un niveau par critère (insuffisant, fragile, satisfaisant, très bien, excellent), un mot pour l'élève, « Enregistrer en brouillon » ou « Publier la note », « Élève suivant », « Retirer cette évaluation ».
- **Élève** (`/eleve/oral`) et **parent** (`/parent/oral`, enfant par enfant), entrée « Oral » du menu : les oraux publiés, avec la note sur 20, le niveau atteint pour chaque critère et le mot de l'enseignant.
- **Calcul** (`lib/oral-regles.ts`) : chaque critère rapporte sa part de la note selon son coefficient, de rien (insuffisant) à tout (excellent), par quarts ; note sur 20 arrondie au centième, calculée par le serveur, jamais lue dans le formulaire.
- **Règles** : formule avancée obligatoire pour lire comme pour écrire ; un enseignant ne voit que ses grilles et n'évalue que les élèves actifs des classes de la grille où il enseigne la matière ; un brouillon peut être incomplet et reste invisible pour l'élève ; une note publiée se corrige ou se retire, mais ne repasse pas en brouillon ; **les critères d'une grille ne changent plus dès qu'un élève est évalué** (le titre, la consigne et les classes, si) ; l'élève ne lit que ses oraux publiés, le parent ceux de ses enfants ; **ces notes n'entrent dans aucune moyenne et ne figurent pas sur le bulletin** (c'est dit à l'écran) ; 40 grilles par matière ; changer de formule n'efface rien.
- **Base** : migration `20261010130000_oral` (tables `GrilleOral`, `GrilleOralClasse`, `EvaluationOrale`, RLS activée), **appliquée à la base CARTABO avec l'accord de Nader** (additive). 51 tables protégées. **Code** : `lib/oral.ts`, `lib/oral-regles.ts`, `app/(espace)/enseignant/oral-actions.ts`, `components/oral/`. 2029 clés.
- **Démonstration** : une grille « Exposé : un nombre relatif dans la vie de tous les jours » en mathématiques pour la classe 7 B 1, quatre notes publiées et un brouillon (`prisma/oral-demo.ts`, appelé par `seed-demo.ts`, et ajoutée à l'école de démonstration en place). L'élève de démonstration y a 16,88 / 20.
- **Vérifié** : `npm run typecheck`, `npm run lint`, `npm run i18n:verifier`, `npm run base:verifier`, compilation locale, `npm test` en entier : **315 tests** (5 sur les règles, `tests/oral-regles.test.ts` ; 6 sur la base, `tests/oral-acces.test.ts`, deux établissements jetables). Un premier passage de la suite, lancé pendant que l'essai dans le navigateur tournait sur la même base, a eu un échec dans `tests/comptes-isolement.test.ts` (parents manquants d'une classe) ; ce fichier relancé seul, puis la suite entière relancée seule, passent — la cause de cet échec isolé n'a pas été cherchée. Dans un navigateur, en local, avec une école d'essai supprimée ensuite : **29 vérifications sur 29** au second passage (au premier, le script supposait un mauvais ordre alphabétique des élèves) — grille sans critère refusée avec la saisie conservée, grille créée, publication incomplète refusée, brouillon invisible pour l'élève, note publiée 11,25 puis corrigée 18,75, lue par l'élève et son parent, pas par le camarade ni un autre parent, « Élève suivant », suivi de la classe, critères figés puis de nouveau modifiables, accès refusés (collègue 404, élève hors de la grille 404, renvoi des autres rôles et du visiteur), arabe sur téléphone, hors formule, retrait, suppression, démonstration (enseignante avec formulaire gelé, élève, parent, direction). Captures : `docs/design/apres/enseignant-oral-evaluation.webp`, `enseignant-oral-grille.webp`, `eleve-oral.webp`.
- **Mis en ligne le 10 octobre 2026 vers 15 h 30 (heure de Tunis), avec l'accord de Nader** (push de `b887e29`), puis **rejoué sur https://cartabo.vercel.app** avec une école d'essai supprimée ensuite : les mêmes **29 vérifications, toutes réussies**. Après l'essai local, le nom de l'enseignant a été isolé du sens d'écriture dans la liste de l'élève (en arabe, un nom en lettres latines se mélangeait à la date) : revu en ligne sur la capture en arabe, la date s'affiche entière.
- **Non vérifié** : aucun vrai téléphone ; les limites de 8 critères et de 40 grilles ne sont vérifiées que par les tests (la première) ou pas du tout (la seconde) ; l'arabe n'a été relu par personne dont c'est la langue.
- **Non fait** : pas de notification à l'élève ni aux parents quand une note est publiée ; la direction ne voit pas les oraux ; pas de lien avec les notes (l'enseignant recopie la note dans une évaluation s'il veut qu'elle compte) ; pas de copie d'une grille vers une autre matière ou une autre année ; pas de tirage au sort intégré (l'outil « Tirage au sort » est à côté) ; pas d'export ; les « boucliers », les étoiles hebdomadaires et les comptes rendus de groupe de Nadtech ne sont pas repris.

**Compilation locale** (deux pièges de plus, vus le 10 octobre : la compilation échoue parfois sur `next/font` — « Cannot read properties of null » — quand le téléchargement des polices rate, il suffit de la relancer ; et `npm install` d'un paquet retire `playwright-core`, installé hors `package.json`, à remettre par `npm i --no-save playwright-core`) : `npx next build` est de nouveau tué pendant sa vérification des types (mémoire du Codespace, VS Code en occupe environ 3 Go). `BUILD_SANS_TYPES=1 npx next build --no-lint` la saute (réglage de `next.config.ts`, inactif sur Vercel) ; les types et le lint se vérifient à part (`npm run typecheck`, `npm run lint`).

Restent les étapes 4 à 6 de l'identité visuelle : pages rôle par rôle (listes, formulaires, bulletin, fiches, emails), fluidité, mesures de vitesse.

## Mise en ligne

**Statut : ⚠️ EN LIGNE POUR DÉMONSTRATION** (9 octobre 2026) — https://cartabo.vercel.app

- Projet Vercel `cartabo`, séparé du projet `lfi`. **Depuis le 10 octobre 2026 au plus tard, le dépôt GitHub est relié à Vercel : un `git push` sur `main` déploie en production.** `vercel deploy --prod` reste possible depuis ce Codespace, mais fait double emploi après un push.
- Variables de production posées sur Vercel : `DATABASE_URL`, `DIRECT_URL`, `SUPABASE_URL`, `AUTH_TRUST_HOST`, un `AUTH_SECRET` neuf, différent de celui du `.env`, et depuis le 9 octobre au soir `RESEND_API_KEY`, `EMAIL_DEMANDES`, `NEXT_PUBLIC_SITE_URL`.
- **Le site en ligne utilise la base de développement CARTABO** : elle ne contient que l'école de développement et l'école de démonstration, toutes deux fictives.

**Vérifié sur l'adresse publique, dans un vrai navigateur :** démonstration pour les cinq rôles (notes, appel, cahier, absences, classes), connexion par mot de passe, renvoi d'un rôle hors de l'espace d'un autre, accueil en arabe ; aucune erreur de console.

**Fait depuis :** mot de passe de la base changé par Nader dans Supabase le 9 octobre 2026 ; `.env` et Vercel mis à jour, site redéployé et revérifié dans un navigateur. Nader a aussi relié Supabase à Vercel (variables `POSTGRES_*` et `SUPABASE_*`, sur le projet CARTABO) ; l'application ne lit que `DATABASE_URL`, `DIRECT_URL`, `SUPABASE_URL` et `SUPABASE_SERVICE_ROLE_KEY`.

**À faire avant d'y mettre une vraie école :**
- Supprimer les six comptes `@cartabo-dev.invalid` (leur mot de passe est maintenant aléatoire, mais ils n'ont rien à faire dans une base de production).
- Faire relire les pages légales par un juriste ; vérifier les obligations INPDP (plan, section 7).
- Décider d'une base de production séparée de la base de développement (les tests automatiques écrivent dans la base de `DATABASE_URL`).
- Clés VAPID (notifications push) : absentes.
- Clé secrète Supabase : présente sur Vercel (posée par l'intégration). Dans le `.env` local, la valeur collée par Nader fait 16 caractères et n'a pas la forme d'une clé (`sb_secret_…` ou `eyJ…`) : à remplacer. Photos de profil non essayées.

## En cours

**Point de reprise du 12 octobre 2026 en soirée.**
- **En ligne** : générateur d'emploi du temps, tableau sur le modèle Pronote, feuille d'appel en tableau — poussés à la demande de Nader (« pousse ») le 12 octobre vers 19 h 45, heure de Tunis (`e144603`, déploiement Vercel « Ready »). Le journal de build dit « No pending migrations » : la production et le développement partagent la même base, la migration `20261012100000_generateur_edt` y était déjà.
- **Rejoué en ligne par la démonstration** (lecture seule), 28 écrans : emploi du temps de l'élève, du parent, de l'enseignant et de la direction, feuille d'appel de l'enseignant, liste des appels de la vie scolaire, générateur — chacun en français et en arabe, sur ordinateur et sur téléphone. Tous répondent, aucune erreur de console, aucun débordement horizontal, sens d'écriture correct.
- **Ce que cet essai ne montre pas** : l'école de démonstration n'a **aucun emploi du temps** (« L'emploi du temps n'est pas encore disponible »), donc le tableau à cellules n'a été vu en ligne chez personne, et la liste des appels de la vie scolaire y est vide.
- **En ligne aussi, poussé à la demande de Nader vers 20 h 10** (`d63d134`, déploiement réussi) : sur téléphone, les colonnes Présent / Absent / En retard du tableau d'appel sont plus étroites, pour que le nom de l'élève tienne sur une ligne ; la carte « Emploi du temps automatique » de l'accueil n'est plus « Bientôt », et son texte, au présent, ne promet plus les salles. Carte relue en ligne en français et en arabe ; il ne reste « Bientôt » que sur la carte « IA » et la formule avancée.
- **En ligne, poussé à la demande de Nader vers 20 h 25** (`7dfc124`, build Vercel terminé) (`05e6bdc`, demandé par Nader avec ses captures Pronote de `components/capture pronote/`) : **emploi du temps réduit sur l'accueil de l'enseignant** (`components/edt/edt-enseignant.tsx`, lien « Tout voir » vers le grand tableau ; sur téléphone, les seuls cours du jour ; absent tant que la direction n'a placé aucun cours) et **menu au clic sur un cours**, sur place, sans changer de page (`components/edt/menu-creneau.tsx`) : faire l'appel, saisir le cahier de textes, saisir des notes, ouvrir l'espace de la matière. Le même menu remplace le lien direct vers l'appel sur la page « Emploi du temps ». Essayé à l'écran sur une page d'essai à faux cours, retirée ensuite (français et arabe, ordinateur et téléphone : menu dans l'écran, Échap, clic dehors, action suivie). **Pas vu avec un vrai compte enseignant** : aucun compte à emploi du temps n'est accessible sans écrire dans la base partagée.
- **En ligne dans le même push, et rejouée sur https://cartabo.vercel.app en cinq vues** : **page de connexion façon Pronote** — les affiches occupent toute la scène, la fenêtre « Choisissez votre espace » est posée dedans (à côté du texte sur ordinateur, dessous sur téléphone), avec le slogan et « Voir la démonstration » en pied de fenêtre ; **plus de barres de progression** ; voile des photos assombri sur toute la scène. Le formulaire d'un espace garde le décor du cycliste. Essayé en local en cinq vues (français, arabe, ordinateur, tablette, téléphone).
- **Toujours pas vérifié** : l'enregistrement d'un appel depuis le nouveau tableau ; le tableau d'emploi du temps avec des cours chez l'élève et le parent, en arabe et sur téléphone ; l'appel de l'enseignant pendant un cours. Il faut une école d'essai avec de vraies données : sa création a été **refusée par la protection de la session**, parce que la base de développement est aussi celle de la production. À faire avec l'accord explicite de Nader, ou après avoir séparé les deux bases.
- **À décider par Nader** : donner un emploi du temps à l'école de démonstration (`prisma/seed-demo.ts`, puis `npm run seed:demo` sur la base partagée) — à savoir : dès qu'elle en a un, l'enseignante de démonstration ne fait l'appel que depuis ses créneaux ; essayer le générateur avec les vraies classes d'un établissement ; les salles ; les semaines A/B et les groupes.
- **Pour retrouver la conversation** : `cd /workspaces/cartabo && claude --continue`.

**Point de reprise du 11 octobre 2026 en fin de soirée.**
- **Tout est en ligne** (dernier déploiement : `ed2ac9f`, le 11 octobre 2026 en fin de soirée, à la demande de Nader) : logo, accueil et ses douze options, icônes Cartabo animées, notifications, annonces, messagerie, discussions en bas d'écran, présence, appel par créneau, cantine, support. `CRON_SECRET` est posé dans Vercel. Vérifié en ligne sans connexion seulement (pages publiques, bulle de contact, routes protégées).
- **À décider par Nader** : garder ou non « Emploi du temps automatique » et « IA » en « Bientôt » sur l'accueil ; notification à la publication du menu de la cantine ; bloc « menu du jour » sur le tableau de bord ; WhatsApp pour les absences (compte WhatsApp Business à ouvrir d'abord).
- **Essais que seul Nader peut faire** : le push sur un vrai téléphone avec l'application installée ; les nouveautés avec de vrais comptes en production (rien n'y a été rejoué après déploiement).
- **Pour pousser depuis ce codespace** : le jeton du codespace est celui du dépôt LFI et n'a pas accès à Cartabo ; passer par la connexion `gh` enregistrée (`env -u GITHUB_TOKEN git -c credential.helper= -c credential.helper='!gh auth git-credential' push origin main`).

**Générateur d'emploi du temps, tableau « façon Pronote » et feuille d'appel en tableau — faits le 12 octobre 2026, en ligne depuis le soir même (`e144603`).**
- **Générateur** (`/direction/emploi-du-temps/generateur`, bouton « Générateur automatique » sur la page de l'emploi du temps) — quatre étapes : 1. cadre de la semaine (jours, début, pause de midi, fin, après-midis libres, maximum d'heures par jour) ; 2. heures par semaine et durée de séance de chaque cours, classe par classe, avec copie vers les classes du même niveau ; 3. indisponibilités de chaque enseignant (cases à cocher) ; 4. proposition : chiffres, séances sans place et leur raison, aperçu classe par classe, « Autre proposition », « Appliquer ». Rien n'est écrit avant « Appliquer ».
- **Règles jamais enfreintes** : une classe et un enseignant n'ont qu'un cours à la fois ; heures ouvertes du cadre seulement, sans enjamber la pause ; indisponibilités ; maximum par jour. **Recherché** : pas de trou dans la demi-journée d'une classe, une matière pas deux fois le même jour, cours le matin, journées équilibrées, peu de trous pour les enseignants.
- **Cours placés à la main** : ils restent, le générateur ne place que les heures qui manquent. Les cours qu'il place sont marqués `genere` : « Refaire les cours générés » les remplace, « Effacer les cours générés » les retire.
- **Comment** : calcul pur dans `lib/edt-generateur.ts` (heuristique : plusieurs constructions, réparation par déplacement, amélioration ; reproductible par graine — la proposition n'est pas enregistrée, elle se recalcule à l'identique à l'application). Base : `lib/edt-generation.ts`, actions `app/(espace)/edt-generateur-actions.ts`. Migration additive `20261012100000_generateur_edt` (`Enseignement.heuresHebdo` et `seanceEdt`, `CreneauEdt.genere`, tables `CadreEdt` et `IndisponibiliteEdt`, RLS activée), appliquée à la base de développement, qui est aussi celle de la production.
- **Limites à connaître** : c'est une heuristique, pas une preuve du meilleur emploi du temps ; heures entières seulement ; **pas de salles** (choix conseillé à Nader, qui a dit « fais comme tu veux ») ; pas de semaines A/B, de groupes ni de demi-classes ; pas de jours fériés ; pas de préférences d'enseignants autres que l'indisponibilité. La carte « Emploi du temps automatique » de l'accueil porte toujours « Bientôt » : à retirer quand Nader l'aura décidé.
- **Tableau de l'emploi du temps** (`components/edt/grille-edt.tsx`), sur le modèle de la capture Pronote de Nader : cellules bordées, tiret dans une heure libre, heures fermées hachurées, cours qui remplit sa cellule, trait vert à la reprise de l'après-midi, dates de la semaine en tête de colonne (enseignant, élève, parent). Les lignes se limitent au cadre de la semaine. Sur téléphone : la liste jour par jour, inchangée. **Pas fait** : navigation de semaine en semaine et jours fériés (Cartabo n'a qu'une semaine type).
- **Feuille d'appel** (enseignant et vie scolaire), sur le modèle de la capture : à gauche les cours de la journée de l'enseignant avec l'état de chaque appel, à droite un tableau — un élève par ligne, colonnes Présent / Absent / En retard — et en pied « N élèves présents dans la salle », compté pendant la saisie (`components/absences/tableau-appel.tsx`). Les colonnes Punition, Exclusion, Dispense, Observations de Pronote n'existent pas dans Cartabo : pas ajoutées.
- **Vérifié** : typecheck, lint, clés de traduction, build, `npm test` (403 réussis, dont 8 sur le calcul — un collège de 30 classes placé sans conflit — et 5 sur la base avec deux établissements jetables). À l'écran en français sur ordinateur, site compilé, avec des données d'essai retirées ensuite : la direction règle le cadre, les heures (et les copie), une indisponibilité, lit la proposition (44 h sur 44, aucune heure creuse), l'applique, la refait ; tableau chez la direction et l'enseignant ; colonne de la journée sur la feuille de l'enseignant ; tableau d'appel chez la vie scolaire.
- **Pas vérifié** : l'arabe ; le téléphone ; le tableau d'appel côté enseignant pendant un cours (le cours d'essai était fini : appel verrouillé) ; l'enregistrement d'un appel depuis le nouveau tableau (les champs gardent le même nom) ; les vues élève et parent ; un vrai établissement.
- Les deux captures de Nader sont dans `components/avatar/` (`appel.PNG`, `exemple emploi du temps dans pronote sashboard.PNG`) : non commitées, à déplacer ou supprimer.

**Support : la bulle de l'accueil devient une discussion — fait et déployé le 12 octobre 2026 (`d0cbe87`, déploiement Vercel réussi ; la route `/api/support/visiteur` répond en production ; pas rejoué avec un vrai visiteur en production).**
- Demande de Nader : une fois le support contacté, un chat s'ouvre, et la discussion reste dans la bulle en bas.
- **Visiteur de l'accueil** : son premier message (nom, contact, texte) ouvre la discussion à la place du formulaire ; il continue d'écrire dans la bulle, et la réponse de l'équipe y arrive (relue toutes les dix secondes bulle ouverte, une fois par minute bulle fermée, avec une pastille sur la bulle). Il retrouve son fil en revenant avec le même navigateur, pendant 90 jours.
- **Comment** : un jeton aléatoire dans un cookie `cartabo_support` (illisible par les scripts), dont la base ne garde que l'empreinte (`FilSupport.jetonHash`, migration additive `20261012090000_support_visiteur`, appliquée à la base de développement ; **le prochain déploiement l'appliquera à la production**). Route publique `/api/support/visiteur` (inscrite dans `tests/gardes.test.ts`), limitée à 30 messages par heure et par fil ; le premier message garde le champ piège et la limite de cinq par heure et par adresse IP.
- **Administration** : `/plateforme/support` dit maintenant que le visiteur lira la réponse dans la bulle s'il revient avec le même navigateur, et rappelle son contact (seul moyen sûr). Les fils de visiteurs d'avant ce changement n'ont pas de jeton : pour eux, rien ne change.
- Toujours aucune IA : l'équipe répond à la main, donc pas en direct. Les comptes connectés avaient déjà leur fenêtre de discussion en bas de l'écran : inchangée.
- **Vérifié** : typecheck, lint, tests, build ; à l'écran en français sur ordinateur : premier message, deuxième message, réponse du support (écrite par `repondreParLeSupport`, pas depuis la page de l'administration), pastille, lecture qui l'efface. **Pas vérifié** : l'arabe, le téléphone, la page de l'administration à l'écran.

**Support (bulle de contact, fil avec l'équipe de Cartabo) — fait et déployé le 11 octobre 2026 au soir.**
- **Accueil public** : une bulle en bas de l'écran ouvre « Nous contacter », avec deux onglets — écrire au support (nom, email ou téléphone, message ; champ piège et limite de cinq messages par heure et par adresse IP) et demander un devis (le formulaire de la page).
- **Comptes connectés** : « Support Cartabo » épinglé en tête de l'onglet Discussions (fenêtre de discussion en bas de l'écran), entrée « Support » dans le menu, page `/support`. Un compte ne voit que son propre fil.
- **Administration de la plateforme** : `/plateforme/support` liste tous les fils (comptes et visiteurs) et permet de répondre. Une réponse à un compte lui arrive dans Cartabo avec une notification ; un visiteur sans compte ne peut être joint que par le contact qu'il a laissé (la page le rappelle).
- Tables `FilSupport` et `MessageSupport` (migration additive `20261011140000_support`, sécurité au niveau des lignes activée). Aucune IA : l'équipe répond à la main.
- **Vérifié** : typecheck, lint, tests, build ; à l'écran sur le site compilé : message d'un visiteur depuis la bulle, onglet devis, élève qui écrit depuis la fenêtre, réponse de l'administration, réponse qui arrive seule chez l'élève, page de l'équipe refusée à l'élève.
- **Pas vérifié** : l'arabe ; la bulle sur un vrai téléphone ; la limite par adresse IP ; l'envoi réel du devis depuis la bulle.
- **Base de développement** : deux fils d'essai y restent (« Visiteur Essai » et l'élève de développement).
- **WhatsApp pour les absences** : demandé par Nader, pas fait — il faut un compte WhatsApp Business (Meta) ou un prestataire, des modèles de message approuvés, le numéro et l'accord de chaque parent ; chaque message est payant.

**Accueil : toutes les options de la plateforme, et icônes animées au survol — faits et déployés le 11 octobre 2026 au soir.**
- La section « Fonctionnalités » de l'accueil public passe de quatre à douze cartes : structure, absences, cahier de textes, notes et bulletins, emploi du temps, cours interactifs, quiz et révisions, cours en direct, messages et notifications, annonces et cantine.
- **Deux cartes portent l'étiquette « Bientôt », parce que ces fonctions n'existent pas dans le code** : « Emploi du temps automatique » (aujourd'hui la direction place les cours à la main) et « Une IA qui accompagne les élèves » (aucun assistant n'est branché). Ne pas retirer l'étiquette tant qu'elles ne sont pas livrées.
- Menu des espaces : au survol d'une entrée, la pastille se soulève et l'icône rebondit ; rebond de l'icône active dans la barre du bas ; même geste sur les cartes de l'accueil. Rien ne bouge avec « moins d'animations ».
- **Vérifié** : typecheck, lint, build, clés de traduction ; section regardée à l'écran en français, survol du menu mesuré. Arabe et téléphone pas regardés.

**Menu de la cantine — fait et déployé le 11 octobre 2026 au soir (`6bd7b6d`, déploiement Vercel réussi ; pas rejoué avec de vrais comptes en production).**
- Page `/cantine`, dans le menu de tous les comptes d'un établissement : le menu de la semaine, du lundi au samedi, jour courant mis en avant, semaines précédente et suivante. Le dimanche, la page montre la semaine qui vient.
- La direction et la vie scolaire le saisissent sur la même page : un plat par ligne, en français et au besoin en arabe ; un jour vidé perd son menu. En arabe, le menu arabe s'affiche s'il existe, sinon le français.
- Table `MenuCantine` (migration additive `20261011130000_cantine`, sécurité au niveau des lignes activée), appliquée à la base de développement.
- **Vérifié** : typecheck, lint, tests, build ; à l'écran sur le site compilé : la direction saisit deux jours, l'élève les lit (ordinateur en français, téléphone en arabe) et n'a pas le formulaire ; menu d'essai retiré ensuite.
- **Pas vérifié** : la saisie par la vie scolaire, la lecture par un parent et un enseignant (même page, même garde). Pas de notification quand le menu change, pas de bloc « menu du jour » sur le tableau de bord. L'icône « cantine » est à dessiner (lucide en attendant).

**Discussions en bas d'écran, présence en ligne, appel depuis chaque créneau — faits et déployés le 11 octobre 2026 au soir (`0729838`, déploiement Vercel réussi ; routes vérifiées en ligne sans connexion, fonctions pas rejouées avec de vrais comptes en production).**
- **Onglet « Discussions »** en bas de l'écran sur ordinateur (`components/messagerie/dock.tsx`) : discussions récentes et personnes connectées ; un clic ouvre une fenêtre de discussion posée en bas (deux au plus), relue toutes les dix secondes, qui se ferme d'une croix. Sur téléphone, la fenêtre s'ouvre en plein écran. Absent des pages `/messages`.
- **Haut du tableau de bord** (tous les rôles qui ont la messagerie) : les messages non lus et les personnes connectées ; un clic ouvre la fenêtre.
- **Présence** : colonne `User.vuLe` (migration additive `20261011120000_presence`), mise à jour au plus une fois par minute par le compteur de notifications ; « connecté » = vu depuis moins de deux minutes. L'enseignant voit les élèves de ses classes ; la direction et la vie scolaire voient le personnel ; un élève ou un parent ne voit la présence de personne. Les comptes de démonstration ne sont pas suivis.
- **Emploi du temps de l'enseignant** : chaque créneau (plus seulement ceux du jour) ouvre sa feuille d'appel, à la date de ce jour dans la semaine en cours ; la feuille dit si l'appel est ouvert ou verrouillé.
- **Annonce supprimée** : ses notifications disparaissent avec elle.
- **Vérifié** : typecheck, lint, 382 tests, build ; essai à deux comptes sur le site compilé (la direction voit l'enseignante connectée, lui écrit depuis la fenêtre, l'enseignante voit le message en haut de son tableau de bord, répond, la réponse arrive seule chez la direction, la fenêtre se ferme) : 8 vérifications sur 8.
- **Pas vérifié** : le clic sur un créneau (l'enseignante de développement n'a pas d'emploi du temps) ; l'enseignant qui voit ses élèves connectés (elle n'a pas de classe en base de développement) ; la fenêtre en plein écran sur téléphone ; l'arabe.

**Chantier « icônes Cartabo, messages et notifications » : les sept étapes sont faites le 11 octobre 2026, poussées et déployées le 11 octobre 2026 au soir (`07a21bc`, déploiement Vercel réussi, pages publiques et routes vérifiées en ligne ; l'essai à deux comptes n'a pas été rejoué en ligne).** Détail, écarts et ce qui n'est pas vérifié : `docs/notifications.md`.
- **Icônes** : les 30 icônes Cartabo (`components/ui/Icon.tsx`, `public/icons/`) remplacent lucide partout où une correspondance existe ; couleurs des modules de la charte (annule pour six modules les « couleurs vives » du 10 octobre) ; émoji retirés. `lucide-react` reste : environ 80 icônes à dessiner, listées dans `docs/design-cartabo.md`, section 7.
- **Notifications** : service unique `notify` (`lib/notifications.ts`) avec préférences, priorité et regroupement sur dix minutes ; cloche et centre de notifications, toast, bandeau prioritaire, badges du menu et de la barre du bas, titre et favicon de l'onglet, réglages par type (`/notifications/reglages`).
- **Annonces de l'établissement** : nouveau module (`/direction/annonces`, `/annonces`).
- **Messagerie** : compteur par discussion, séparateur « Nouveaux messages », envoi optimiste.
- **Base** : deux migrations additives (`20261011100000_notifications`, `20261011110000_messages_non_lus`), appliquées à la base de développement. **Le prochain déploiement les appliquera à la production.**
- **Vérifié** : typecheck, lint, 380 tests, build, clés de traduction, protection des tables ; essai à deux comptes dans deux navigateurs sur le site compilé (27 vérifications sur 27, captures `docs/design/apres/notifications-*.webp`).
- **Pas vérifié** : le push sur un vrai téléphone, la pastille de l'application, le guide iPhone, l'email des absences, le rappel des devoirs, le thème sombre.
- **`CRON_SECRET`** : posé dans Vercel (Production) par Nader le 11 octobre 2026 et pris en compte par le déploiement de `0729838`. Le rappel des devoirs n'a pas été déclenché à la main : à observer un soir où un devoir est à rendre le lendemain. Les clés VAPID et `RESEND_API_KEY` y sont déjà.
- **Base de développement touchée pendant l'essai** : `npm run seed:dev` a remis le mot de passe des six comptes de développement ; l'obligation de changer de mot de passe du compte élève a été levée ; une discussion « TP de vendredi » et quelques notifications d'essai y restent.

**Logo et accueil public refaits le 11 octobre 2026, à la demande de Nader — déployés le soir même avec le chantier des notifications.**
- **Logo** : l'ancien symbole (contour ouvert et poignée) évoquait une casserole. Nouveau symbole : un cartable plein, rabat arrondi, fermoir cuir au centre. Il est symétrique, donc plus retourné en arabe. `components/ui/logo.tsx` et tous les fichiers dérivés (`public/brand/`, icônes de l'application, favicon, `app/icon.svg`) sont refaits par `node scripts/generer-marque.mjs`. Une application déjà installée sur un téléphone garde l'ancienne icône jusqu'à sa réinstallation.
- **Accueil** (`components/landing/landing-page.tsx`) : un seul bouton principal en haut de page (demander une démo), la démonstration en second, « Se connecter » en lien sous les boutons ; trois atouts cochés ; voile plus dense derrière le texte, qui se lisait mal devant les étoiles ; deux pastilles flottantes au lieu de quatre ; grands titres de section avec un trait cuir ; fonctionnalités sur quatre colonnes ; aperçu en une grande capture à onglets (au lieu de quatre vignettes illisibles) ; tarifs avec liste cochée et bouton ; formulaire de demande dans un panneau à deux colonnes ; pied de page avec le logo. Sept textes ajoutés en français et en arabe (arabe à faire relire).
- **Vérifié** : typecheck, lint des fichiers touchés, `next build`, clés de traduction ; page regardée sur ordinateur (français) et sur téléphone (français et arabe). Les polices Google ne se sont pas téléchargées pendant cet essai : les titres ont été vus dans la police de secours, pas en Bricolage Grotesque. Captures de `docs/design/apres/` pas refaites pour cette raison.

**Aucune étape n'est à moitié faite dans le code.** Dernier commit déployé avant cette séance de l'après-midi : `0b26d41`. L'habillage (`9e1c3a2`) et les documents interactifs (`3128b51`) sont commités ; leur mise en ligne et leur essai sur le site sont notés plus bas, à la fin de cette section, s'ils ont eu lieu.

**Mis en ligne le 10 octobre 2026 vers 13 h (heure de Tunis), avec l'accord de Nader** (push de `e4429b4`, déployé par Vercel), puis rejoué sur https://cartabo.vercel.app avec une école d'essai supprimée ensuite :
- documents interactifs : les 17 vérifications, dont **le premier essai réel d'un PDF** — rendu en image de page dans le stockage, zone posée par l'enseignant, remplie par l'élève, image retirée du stockage à la suppression du document (capture `docs/design/apres/enseignant-fiche-pdf.webp`). Le script en a compté 16 : il mesurait l'image de l'enseignant avant la fin de son chargement ; la capture montre la page affichée ;
- tableau du cours en direct : 7 sur 7 (document montré, trait de l'enseignant arrivé chez l'élève sans recharger, refus, effacement) ;
- quiz : 38 sur 38, pour s'assurer que rien n'a régressé ;
- habillage : neuf affiches, vélo, bascule jour/nuit gardée après rechargement, direction et connexion restées claires, aucune erreur de console ; fiche de démonstration remplie par l'élève de démonstration sans rien enregistrer.
- **Toujours pas essayé, même en ligne** : des photos comme pages d'un document ; un PDF de plusieurs pages ou un vrai Word de professeur ; un vrai téléphone ; le lien d'une leçon affiché dans la page (la case existe, aucun site réel n'a été intégré) ; une photo ou une vidéo déposée dans le dossier des affiches.

**Pièces jointes du cahier de textes : mises en ligne le 10 octobre 2026 vers 14 h 30 (heure de Tunis), avec l'accord de Nader** (push de `a893923`), puis essayées sur le site avec de vrais fichiers, école d'essai supprimée ensuite : **8 vérifications sur 8** au second passage — PDF joint à une séance, téléchargé par l'élève d'un vrai clic (octets identiques, nom avec accents et apostrophe intact), vu et téléchargé par le parent, refusé à l'élève d'une autre classe (404), au collègue d'une autre matière (404) et au visiteur (401), fichier HTML refusé, pièce retirée puis séance supprimée : le stockage est vidé. Au premier passage, la dernière vérification a planté sur une attente mal écrite du script d'essai, avant d'avoir supprimé la séance par l'écran : **un fichier d'essai de 600 Ko est resté dans le stockage** (dossier `essai-quiz-mv2dds6c/cahier/`), sans ligne en base, donc inatteignable ; à effacer à l'occasion depuis le tableau de bord Supabase. Le téléchargement par la direction n'est vérifié que par les tests, pas à l'écran.

**ATTENTION — le dépôt GitHub est maintenant relié à Vercel** (constaté le 10 octobre 2026 : un `git push` sur `main` a créé seul un déploiement de production, alias `cartabo-git-main-…`). **Pousser sur `main`, c'est déployer en production** : demander l'accord de Nader avant de pousser, comme avant `vercel deploy --prod`. Ne pas lancer `vercel deploy --prod` après un push (cela crée un second déploiement identique, c'est ce qui s'est produit le 10 octobre à 10 h 17 puis 10 h 19 UTC, et sans doute déjà le matin) ; vérifier avec `vercel ls cartabo`. Le premier push de la séance (quiz) est parti avant la question à Nader, qui a donné son accord deux minutes plus tard.

**POINT DE REPRISE — séance du 10 octobre 2026, arrêtée par Nader en fin d'après-midi (« on continue ce soir »)**

- Tout est commité, poussé et en ligne ; aucune étape n'est à moitié faite. Le plan des outils par matière est terminé (casier et suivi de l'oral essayés sur le site).
- Rien n'est décidé pour la suite. Pistes ouvertes : identité visuelle, étapes 4 à 6 (pages rôle par rôle, fluidité, vitesse) ; suites des documents interactifs et de l'oral (vue de la direction, notifications) ; la mention « bientôt » de la formule avancée sur la page d'accueil ; ce que Nader pense des écrans.
- À effacer depuis le tableau de bord Supabase : le fichier d'essai resté dans le stockage (`essai-quiz-mv2dds6c/cahier/`).

**POINT DE REPRISE PRÉCÉDENT — séance du 9 au 10 octobre 2026, arrêtée par Nader (« à demain »)**

Fait pendant cette séance, dans l'ordre (dix commits, de `ac4c5df` à `f149872`) :
1. fin de la traduction (outils d'aide, avatar, agenda, session partagée) ;
2. clé Resend remplacée, variables posées sur Vercel, premier déploiement du chantier « vente », essais en ligne, correction du jeton de session ;
3. identité visuelle, étape 2 (charte en thème clair unique, polices, logo, connexion simplifiée) ;
4. accueil de la connexion en « choix de l'espace », sur le modèle de Pronote ;
5. tableau de bord de l'enseignant en blocs et classe à distance (lien de visio), réservée à la formule « gestion + outils avancés » ;
6. identité visuelle, étape 3 (menu par sections, barre du bas sur téléphone, en-tête à l'établissement) et tableaux de bord en blocs des quatre autres rôles ;
7. plan « outils par matière » validé, puis ses étapes 1 (tableau de bord par matière), 2 (logiciels et liens) et 3, première partie (tirage au sort et groupes).

À reprendre, dans l'ordre du plan validé (`/home/codespace/.claude/plans/luminous-percolating-hippo.md`, résumé plus haut dans « Outils d'enseignement par matière ») :
1. ~~Mains levées et présence en ligne~~ : **fait le 10 octobre 2026 au matin** (voir « Étape 3, seconde partie »). Poussé, déployé et rejoué en ligne.
2. ~~Cours par matière et par chapitre~~ : **faits et déployés le 10 octobre 2026**, fichiers des leçons compris (essayés en ligne avec de vrais fichiers).
3. ~~Quiz et flashcards~~ (étape 4) : **faits, déployés et rejoués en ligne le 10 octobre 2026**.
4. ~~Pages de cours interactives et comptes rendus~~ : **faits le 10 octobre 2026 sous la forme des documents interactifs** (voir plus haut), avec le tableau du cours en direct.
5. ~~Pièces jointes du cahier de textes~~ : **faites le 10 octobre 2026** (voir plus haut).
6. ~~Casier~~ : **fait, mis en ligne et essayé avec de vrais fichiers le 10 octobre 2026** (voir plus haut). ~~Suivi de l'oral~~ : **fait le 10 octobre 2026** (voir plus haut). Le plan des outils par matière est terminé.
7. Suites possibles des documents interactifs, si Nader les veut : vue du parent, notification, forme exacte à colorier, réponses des élèves vues en direct par l'enseignant.

À vérifier en premier à la reprise :
- ~~relancer `npm test` en entier~~ : fait le 10 octobre 2026 au matin, 208 réussis avant le cours en direct, 222 après ;
- le navigateur de test : `playwright-core` attend maintenant Chromium 1248, qui n'est pas installé ; les essais passent avec celui qui l'est (`CHROMIUM=~/.cache/ms-playwright/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell`) ;
- le serveur local d'essai (`npx next start -p 3111`) : l'arrêter par son port (`ss -ltnp | grep 3111`, puis `kill`) ; s'il reste en vie après une nouvelle compilation, il sert des pages cassées ;
- les scripts d'essai dans le navigateur ne sont pas dans le dépôt (ils vivent dans le dossier temporaire de chaque séance) ; pour vérifier qu'un fichier a quitté le stockage, lire la table `storage.objects` par `DATABASE_URL` plutôt que rejouer une adresse signée, que le CDN sert encore un moment ;
- pour se connecter dans un essai : le formulaire exige de choisir « appareil personnel » ou « partagé » avant d'activer son bouton ;
- ce que Nader pense des écrans, qu'il n'a vus que par ce compte rendu : captures dans `docs/design/apres/`, ou `/demo` sur le site.

Toujours en attente de Nader : domaine vérifié chez Resend (`EMAIL_EXPEDITEUR`), relecture de l'arabe, vrais bulletins tunisiens, juriste pour les pages légales, tarifs, « détails » à corriger sur le site.

**Suite demandée par Nader le 9 octobre 2026 :** l'identité visuelle et les interfaces (prompt « Identité visuelle et interfaces de Cartabo », dossier `public/brand/`), à commencer par l'audit et `docs/design-cartabo.md`.

**Point de reprise (séance du 9 octobre 2026, interrompue par une coupure de connexion) :**
- Nader a fixé ses offres commerciales : « École — gestion », « École — gestion + outils avancés prof », « Prof particulier ». Elles sont décrites dans `docs/cartabo-plan.md`, section 9, avec ce que cela demande dans le code. **Rien de cela n'est commencé.**
- Nader a aussi un fichier `prompt-claude-code-cartabo-corrections.md` (sécurité des comptes d'essai, base de test séparée, clés push, moyennes et bulletin réglables par la direction, saisie d'absence par la vie scolaire, vue des notes pour la direction, import des parents, pièces jointes, fin de l'arabe, pages légales). **Son contenu n'a jamais été reçu** : seul son résumé a été collé. À redemander.
- Décisions données dans ce résumé : graphie arabe « كرتابو » ; inscription libre par code de classe retirée pour de bon ; Cartabo présenté comme un produit indépendant.
- Nader a répondu « commence » : les corrections d'abord, à partir du résumé (section 4 septies). L'espace « prof particulier » vient après.
- Une tentative de changer le mot de passe de la base par SQL a été refusée par Supabase (`permission denied to alter role`) : il ne se change que depuis le tableau de bord.

**Ce qui reste de la phase 1 :**
- **Étape 8 : faite avec des règles réglables** (section 4 octies). Quand Nader aura de vrais bulletins tunisiens, il s'agira de comparer leurs règles et leur mise en page à ce qui existe.
- **Fin de la traduction (étape 3)** : faite et déployée (détail en section 4 septies) ; reste la relecture de l'arabe par un locuteur natif.
- **Pièces jointes du cahier de textes** : faites le 10 octobre 2026.

*Demande de Nader du 10 octobre 2026 au soir (« l'animation galaxie de Nadtech sur l'accueil, la photo pour le prof et l'avatar seul pour l'élève, la connexion Google pour le prof, la direction et la vie scolaire ») — **fait et poussé le 10 octobre 2026 au soir**.*

- **Galaxie de Nadtech sur l'accueil** (`components/landing/galaxie.tsx`, three.js chargé à la demande, `three` est donc revenu dans les dépendances) : elle tourne derrière le haut de page, posé sur un panneau nuit (`.hero-galaxie` dans `globals.css`) parce qu'elle ne se voit pas sur fond clair. Couleurs de la charte (cœur doré, bras vert menthe) au lieu du magenta et du cyan de Nadtech : deux constantes en tête du fichier. Figée si la personne demande moins d'animations, en pause hors écran.
- **Photo et avatar** : rien à écrire, c'était déjà en place dans `/profil` (photo importée pour tous les adultes, avatar dessiné seul pour l'élève, refus côté serveur). Seul changement : une clé de stockage refusée donne le message « pas encore disponible » au lieu d'une page d'erreur. **L'import n'a pas pu être essayé** : la `SUPABASE_SERVICE_ROLE_KEY` du `.env` local est refusée par Supabase (`Invalid Compact JWS`), et l'essai sur le site en ligne n'a pas été autorisé dans cette séance.
- **Mots de passe oubliés — règle fixée par Nader** : un élève s'adresse à son enseignant, à la vie scolaire ou à la direction ; un enseignant ou la vie scolaire à la direction ; la direction à Nader (`/plateforme`). Chacun reçoit un mot de passe provisoire, à changer à la première connexion. **Ajouté** : l'enseignant en redonne un aux élèves de ses classes (`/enseignant/comptes`, menu « Mots de passe », `reinitialiserParEnseignant` dans `lib/comptes.ts`) ; ni les parents, ni les autres classes (testé). Le provisoire n'a pas de date d'expiration. Le compte de l'administrateur de la plateforme n'a toujours aucun secours.
- **Affiches de la page de connexion (demande de Nader, même soir) — fait et poussé le 10 octobre 2026 au soir** : 20 affiches au lieu de 9, dont 11 avec une photo (Ibn Khaldoun, Tawhida Ben Cheikh, Chebbi, Carthage, Kairouan, El Jem, Dougga, Zitouna, chott el-Jérid, Sidi Bou Saïd, olivier). À chaque ouverture de la page, **trois sont tirées au sort** et défilent seules (`tirerAffiches` dans `lib/affiches.ts`). Photos libres prises sur Wikimedia Commons, recadrées en 1600 × 1000 ; l'auteur et la licence s'affichent en petit sur l'affiche (champ `credit` de `affiches.json`) et sont détaillés dans `public/connexion/affiches/CREDITS.md`. Les textes arabes des nouvelles affiches sont à faire relire, comme le reste.
- **Bannière de connexion redessinée (demande de Nader, même soir) — fait et poussé le 10 octobre 2026 au soir** : les 20 affiches ont toutes une photo (ajoutées : conseils, formules, algèbre, lecture, sommeil, bienvenue, harcèlement, 13 août). La bannière change seule, **sans aucun bouton** : fondu, photo qui avance lentement, étiquette en verre, trois traits de progression ; elle s'arrête sous la souris et si la personne demande moins d'animations. **Plus de crédit sur les affiches**, à la demande de Nader : comme les licences CC BY et CC BY-SA obligent à citer l'auteur, les crédits sont publiés dans les mentions légales (section « Crédits photographiques », `creditsDesAffiches` dans `lib/affiches.ts`) et détaillés dans `CREDITS.md`. Ne pas retirer cette section sans remplacer les photos concernées.
- **Statistiques par établissement dans la console (demande de Nader, même soir ; la facturation viendra après) — fait et poussé le 10 octobre 2026 au soir** : `/plateforme/statistiques`, menu « Statistiques » (`statistiquesParEtablissement` dans `lib/plateforme.ts`). Pour chaque école cliente : comptes actifs par rôle, élèves par rapport au nombre prévu, classes, part des comptes qui se sont déjà connectés, comptes connectés en 7 jours, dernière connexion, et ce qui a été saisi en 30 jours (appels, séances du cahier, notes, absences) ; totaux en tête ; les écoles les plus actives d'abord ; alerte si personne ne s'est connecté en 7 jours. Seulement des comptages, sans migration. L'établissement de démonstration publique n'y figure pas ; « École Démo Cartabo » (comptes de développement) y figure, car elle n'est pas marquée démonstration. **Non fait** : outils avancés (cours, quiz), courbes dans le temps, export.
- **Constat de Nader le 10 octobre au soir : « aucun outil chez le prof ni chez l'élève »** dans « École Démo Cartabo ». Cause vérifiée en base : cette école est en formule `GESTION` ; les outils (cours, quiz, documents interactifs, casier, oral, cours en direct avec mains levées, ressources) n'apparaissent qu'en `GESTION_AVANCEE` (`app/(espace)/layout.tsx`). À changer dans `/plateforme` › Établissements › la fiche › Abonnement. Seul l'établissement de démonstration publique est en formule avancée.
- **Messagerie (demande de Nader, 10 octobre au soir) — écrite, testée, essayée en local et poussée le 10 octobre 2026 au soir.** Migration `20261010140000_messagerie` **appliquée à la base CARTABO par Nader lui-même** (`npx prisma migrate deploy` : la séance n'en avait pas le droit) : 5 tables additives, `Discussion`, `ParticipantDiscussion`, `MessageDiscussion`, `FichierMessage`, `SignalementMessage`, RLS activée. Essayé dans un navigateur avec les comptes d'essai : un parent écrit à la vie scolaire, qui répond et signale ; la direction lit le signalement et le classe ; l'enseignant ne peut pas ouvrir la discussion d'un autre (404) ; l'administrateur de la plateforme est renvoyé chez lui. **Pas essayé à l'écran avec un compte élève** (son mot de passe d'essai a été réinitialisé par Nader) : ses règles sont couvertes par les tests. Une discussion d'essai « Essai messagerie … » reste dans « École Démo Cartabo ».
  - **Pages** : `/messages` (commune aux cinq rôles d'établissement, entrée « Messages » du menu avec pastille des non lues), `/messages/nouvelle`, `/messages/[id]`, `/messages/signalements`. Présentation inspirée de Pronote : liste à gauche (recherche, filtre « Non lues », « Nouvelle discussion »), discussion à droite, qui se relit toutes les 20 secondes.
  - **Qui écrit à qui — règles confirmées par Nader** (`lib/messagerie-regles.ts`, `filtreDestinataires` dans `lib/messagerie.ts`) : l'élève à ses enseignants et à la vie scolaire ; le parent aux enseignants de ses enfants, à la vie scolaire et à la direction ; l'enseignant au personnel, aux élèves de ses classes et à leurs parents ; la vie scolaire et la direction à tout l'établissement. **Jamais d'élève à élève, de parent à parent, ni d'élève à parent.** Un message envoyé à plusieurs élèves ou parents ouvre une discussion par destinataire. Seuls les participants lisent une discussion.
  - **Signalement (demande de Nader)** : tout participant signale le message d'un autre, avec un motif facultatif ; l'auteur n'est pas prévenu. La direction et la vie scolaire reçoivent une notification et lisent, dans « Messages signalés », le message signalé et lui seul, puis le classent. Le message n'est ni masqué ni supprimé.
  - **Pièces jointes (demande de Nader) : seuls les enseignants et la direction en joignent** — pas l'élève, ni le parent, ni la vie scolaire. Trois par message, mêmes formats et même taille que les fichiers des leçons, stockage privé (`<établissement>/messages/<auteur>/`), téléchargement réservé aux participants (`/api/messages/fichiers/[id]`). **L'envoi réel d'un fichier n'a pas pu être essayé** : la clé de stockage du `.env` local est refusée par Supabase.
  - **Non fait** : brouillons, catégories, archives et corbeille, suppression d'un message, tuile « Discussions » sur l'accueil. Notification sur le téléphone seulement pour un nouveau message (pas de ligne dans la cloche). Disponible dans les deux formules.
  - **Tests** : `tests/messagerie-regles.test.ts` (13) et `tests/messagerie-acces.test.ts` (13, sur la base), tous réussis.
- **« Les notifications ne fonctionnent pas » (Nader, 10 octobre au soir)** — deux causes. 1. La messagerie n'annonçait un nouveau message que par une notification sur le téléphone : **corrigé et poussé** — chaque message crée aussi une ligne dans la cloche, marquée lue à l'ouverture de la discussion. 2. Les notifications sur le téléphone ne partent pour personne tant que les trois clés VAPID ne sont pas dans Vercel (`NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`) : à créer par Nader (`npx web-push generate-vapid-keys`).
- **Emploi du temps et appel par créneau (demande de Nader, 10 octobre au soir) — écrit, testé, essayé en local et poussé le 10 octobre 2026 au soir.** Migration `20261010150000_emploi_du_temps` **appliquée à la base CARTABO par Nader lui-même** (1 table additive, `CreneauEdt`, RLS activée). Essayé dans un navigateur avec les comptes d'essai : la direction place trois cours pour la 7B2, un quatrième est refusé (classe déjà prise) ; la vie scolaire voit le cours du jour « non fait » et ouvre sa feuille d'appel ; un enseignant sans cours voit le message d'attente et est renvoyé de la page de la direction ; les cours d'essai ont été retirés. **Pas essayé à l'écran** : la vue d'un enseignant qui a des cours (clic sur le créneau, appel ouvert puis verrouillé, avertissement), celles de l'élève et du parent — couvertes par les tests seulement, faute de compte d'essai utilisable.
  - **Direction** : `/direction/emploi-du-temps`, une classe à la fois ; elle place un cours (matière et enseignant de la classe, jour du lundi au samedi, heure de début de 8 h à 18 h, durée de 1 à 4 h, salle facultative). Refusé si la classe, l'enseignant ou la salle sont déjà pris. Grille en couleurs par matière (`components/edt/grille-edt.tsx`), liste jour par jour sur téléphone.
  - **Lecture** : `/enseignant/emploi-du-temps`, `/eleve/emploi-du-temps`, `/parent/emploi-du-temps` (par enfant). Dans les deux formules.
  - **Appel** (`regleDAppel` dans `lib/edt.ts`) : dès qu'un enseignant a un emploi du temps, il ne fait l'appel que depuis l'un de ses créneaux, le jour même, de 5 minutes avant le cours à 15 minutes après sa fin (tolérance choisie par Claude, Nader n'a pas répondu) ; ensuite l'appel est verrouillé pour lui. Un enseignant sans emploi du temps garde l'appel libre d'avant.
  - **Vie scolaire** : `/vie-scolaire/appels`, pour un jour, chaque cours et son appel (fait, à faire, non fait, à venir) ; elle ouvre la feuille pour corriger ou faire l'appel à la place de l'enseignant, sans fenêtre horaire. **Enseignant** : avertissement en tête de son tableau de bord (« Appel à faire maintenant », « n appels non faits aujourd'hui »).
  - **Non fait** : générateur automatique d'emploi du temps (Nader le veut, prévu en dernier) ; semaines A/B, vacances et jours fériés ; demi-heures ; notification envoyée à l'enseignant ou à la vie scolaire pour un appel non fait (il n'y a pas de tâche planifiée : c'est affiché, pas envoyé) ; tuile « emploi du temps » sur les tableaux de bord ; la direction ne voit pas le suivi des appels.
  - **Tests** : `tests/edt-regles.test.ts` (8, réussis) ; `tests/edt-acces.test.ts` (5, sur la base), tous réussis.
- **Visio intégrée aux cours en direct (JaaS, choix de Nader) — écrite et testée par les tests, PAS ESSAYÉE AVEC JaaS : il manque la clé d'API.** Quand les trois variables `JAAS_APP_ID`, `JAAS_KEY_ID` et `JAAS_PRIVATE_KEY` sont posées (Vercel et `.env`), un cours en direct n'a plus besoin de lien : « Démarrer le cours » suffit, et la salle s'ouvre dans la page, chez l'enseignant (modérateur) et chez les élèves de la classe (micro coupé à l'entrée), après un clic sur « Rejoindre le cours en vidéo ». Le serveur signe pour chacun un jeton valable pour la salle de CE cours, trois heures (`lib/visio.ts`, `lib/visio-regles.ts`, `components/direct/salle-visio.tsx`) ; sans jeton, la salle ne s'ouvre pas. Sans ces variables, rien ne change (lien collé, comme avant). L'en-tête `Permissions-Policy` ouvre la caméra, le micro et le partage d'écran à `8x8.vc`. Aucune migration. Nader a déjà son compte JaaS (identifiant d'application reçu dans la conversation) ; `JAAS_APP_ID` a été posé dans Vercel (production) par la séance, à la demande de Nader ; il reste à créer une clé d'API dans JaaS et à poser `JAAS_KEY_ID` et `JAAS_PRIVATE_KEY`. Poussé le 10 octobre 2026 au soir, inactif jusque-là. **Non fait** : enregistrement, salle d'attente, visio pour le parent, lien avec l'emploi du temps. Toujours réservé à la formule avancée, comme le cours en direct.
- **Aménagements et outils d'aide (demande de Nader, 10 octobre au soir) — écrits, testés, essayés en local et poussés le 10 octobre 2026 au soir.** Migration `20261010160000_amenagements` **appliquée à la base CARTABO par Nader lui-même** (colonne `Matiere.calculatrice`, mise à vrai pour MATHS, SC_PHYSIQUES, SCIENCES, SVT, TECHNOLOGIE, ECO_GESTION, INFORMATIQUE ; table `AmenagementEleve`, RLS activée). Essayé dans un navigateur : le clavier écrit « π≤√ç » dans un champ (touches de maths et de français, effacement) ; l'élève de la démonstration n'a pas la calculatrice sur son tableau de bord ni sur un quiz d'arabe, et l'a sur un quiz de maths et un d'informatique ; la direction a toujours les quatre outils ; la page de l'enseignant s'ouvre. **Pas essayé à l'écran** : la validation d'un aménagement par un enseignant qui a des élèves, ni son effet sur l'élève (tests seulement) ; le bouton de la direction qui autorise la calculatrice (l'école d'essai n'a qu'une matière, sans calculatrice).
  - **Pour tous, sans rien valider** (bouton « Outils d'aide », `components/espace/outils-accessibilite.tsx`) : « Aa · Affichage » (taille du texte, contraste, règle de lecture : existait déjà), lecture à voix haute (existait), et un **clavier** nouveau (accents du français, lettres arabes, signes de maths) qui écrit dans le dernier champ de texte où l'on a cliqué.
  - **Calculatrice selon la matière** : la direction l'autorise ou la retire matière par matière (`/direction/matieres`). L'élève ne la voit dans « Outils d'aide » que sur un quiz, un document interactif ou une leçon d'une matière qui l'autorise (repère `data-calculatrice`, `components/espace/calculatrice-de-la-matiere.tsx`). Les adultes l'ont toujours. **Changement visible** : avant, tout élève avait la calculatrice partout.
  - **Aménagements validés par l'enseignant** (`/enseignant/amenagements`, `lib/amenagements.ts`) : pour un élève de ses classes, il coche calculatrice dans toutes les matières (appliquée par le site), temps majoré, ordinateur en classe, sujet agrandi, consignes lues (portés à la connaissance des enseignants de la classe, avec le nom de qui a validé). **Non fait** : vue de la direction, de la vie scolaire, de l'élève et du parent ; temps majoré appliqué automatiquement (les quiz n'ont pas de durée) ; demande d'aménagement par la famille.
  - **Tests** : `tests/amenagements-regles.test.ts` (4, réussis) ; `tests/amenagements-acces.test.ts` (3, sur la base), tous réussis.
  - **Compilation locale** : `next build` est maintenant tué par manque de mémoire dans ce Codespace ; il passe avec `NODE_OPTIONS=--max-old-space-size=2300 BUILD_SANS_TYPES=1 npx next build --no-lint`.
- **Décidé par Nader le 10 octobre au soir, pas commencé** : (a) à la création d'un contenu, choisir « cours » ou « travail à faire » ; (b) le générateur automatique d'emploi du temps ; (c) il veut un rendu « waouh, pro ».
- **Clés VAPID (notifications sur téléphone) : créées et posées dans Vercel (production) par la séance le 10 octobre 2026 au soir, avec l'accord de Nader** (`NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` = l'adresse du site). La clé privée n'existe que dans Vercel : elle n'est ni dans le dépôt ni dans le `.env` local. **Pas vérifié** : la réception d'une notification sur un vrai téléphone (il faut qu'un compte accepte les notifications depuis l'application installée).
- **Captures de Pronote données par Nader** (messagerie, page d'accueil avec emploi du temps) : elles portent de vrais noms d'élèves et étaient dans `public/captures/`, donc publiées au prochain envoi. Déplacées dans `_prive/captures/`, dossier ignoré par git.
- **Demandé par Nader, pas commencé** : un emploi du temps réglé par la direction et affiché chez l'élève, le parent et l'enseignant, qu'il concevra plus tard ; la facturation.
- **Code QR qui connecte l'application** (comme Pronote) : reporté par Nader à la préparation de la version mobile.
- **Connexion avec Google : écrite puis retirée le soir même à la demande de Nader** (« c'est moi qui contrôle »). Il n'en reste rien dans le code. Les comptes ne s'ouvrent qu'avec l'identifiant et le mot de passe remis par l'établissement.

### Point de reprise — 10 octobre 2026, fin de soirée (Nader reprend le lendemain)

**En ligne** (dernier commit poussé : `794a94d`, déploiement Vercel terminé) : galaxie de l'accueil ; bannière de connexion (20 affiches avec photo, trois tirées au sort, sans bouton) ; mot de passe d'un élève redonné par son enseignant ; statistiques par établissement ; messagerie avec signalement et pièces jointes ; emploi du temps et appel par créneau ; visio intégrée JaaS (inactive) ; clavier, calculatrice par matière et aménagements. Les quatre migrations de la soirée (`messagerie`, `emploi_du_temps`, `amenagements`) sont appliquées à la base. `npm test` : 370 réussis.

**Ce que la séance ne peut pas faire seule** : appliquer une migration (`npx prisma migrate deploy`) ou écrire sur le site en ligne — c'est refusé à la séance, Nader lance la commande lui-même avec `!` devant. Les variables Vercel, elles, se posent depuis ce Codespace (`npx vercel env add NOM production`), et `npx vercel redeploy <déploiement>` relance un déploiement tombé sur la panne des polices.

**À faire par Nader** :
1. **JaaS** : créer une clé d'API sur https://jaas.8x8.vc (page « API Keys »), déposer le fichier de clé privée dans `_prive/` (ignoré par git), donner l'identifiant de la clé. La séance posera `JAAS_KEY_ID` et `JAAS_PRIVATE_KEY` dans Vercel (`JAAS_APP_ID` y est déjà) et redéploiera.
2. **Formule de « École Démo Cartabo »** : la passer en « gestion + outils avancés » (`/plateforme` › Établissements › sa fiche › Abonnement), sinon ni cours, ni quiz, ni cours en direct n'y apparaissent.
3. **Essais en ligne que la séance n'a pas pu faire** : joindre un fichier dans la messagerie depuis un compte enseignant et importer une photo de profil (stockage : la clé du `.env` local est refusée par Supabase) ; recevoir une notification sur un vrai téléphone ; ouvrir une visio une fois les clés posées.
4. **Relectures** : l'arabe de tout ce qui a été écrit ce soir (affiches, messagerie, emploi du temps, aménagements) ; les dates et chiffres des affiches, écrits de mémoire.
5. Le compte d'essai `eleve@cartabo-dev.invalid` a un mot de passe provisoire (réinitialisé pendant les essais de Nader) : la séance ne peut plus s'y connecter. Le compte `enseignant@cartabo-dev.invalid` n'a aucune classe : plusieurs écrans d'enseignant n'ont été vérifiés que par les tests.

**Suite prévue, dans l'ordre** : (a) à la création d'un contenu, choisir « cours » ou « travail à faire » — à préciser avec Nader (de quel écran parle-t-il : le cahier de textes, les leçons, les documents interactifs ?) ; (b) générateur automatique d'emploi du temps (gros chantier : disponibilités des enseignants, salles, contraintes) ; (c) facturation dans `/plateforme` ; (d) code QR qui connecte, avec la version mobile ; (e) rendu « waouh, pro » demandé par Nader, à préciser écran par écran.

**Petits restes** : une discussion d'essai « Essai messagerie … » dans « École Démo Cartabo » ; les deux captures Pronote de Nader dans `_prive/captures/` (vrais noms, jamais dans le dépôt) ; `next build` local à lancer avec `NODE_OPTIONS=--max-old-space-size=2300 BUILD_SANS_TYPES=1 npx next build --no-lint` (mémoire du Codespace) ; le compte administrateur de la plateforme n'a toujours aucun secours en cas de mot de passe oublié.

## 5. Reste à faire (phase 1)

| # | Étape | Bloquée par |
|---|---|---|
| 3 | Relecture de l'arabe (la traduction est finie) | Un locuteur natif |
| 8 | Moyenne annuelle, appréciations, mise en page conforme | De vrais bulletins tunisiens, pour comparer |

## 6. Problèmes rencontrés et limites connues

- **Mot de passe de la base** : il a été transmis dans la conversation et il est simple. À changer dans Supabase avant toute mise en production (puis mettre à jour `.env` et Vercel).
- **Hôte de la base** : le projet est en `eu-west-1` ; l'adresse du pooler est `aws-0-eu-west-1.pooler.supabase.com` (pas `aws-1`).
- **Restes internes** : classes CSS et clés de stockage préfixées `lfi-` (confort de lecture, accessibilité). Sans effet visible ; à renommer à l'occasion.
- **Pages légales** : seul le titre a changé ; le texte décrit encore Nadtech. À réécrire avant toute mise en ligne.
- **`Failed to load native binding` au build** après l'ajout de `next-intl` : son module SWC refusait le dossier `~/.cache` du Codespace, modifiable par le groupe. Corrigé par `chmod g-w ~/.cache` (réglage de la machine, à refaire si le Codespace est recréé ; noté dans le README). À surveiller au premier déploiement Vercel.
- **Création du dépôt GitHub impossible depuis le Codespace LFI** : son jeton est limité au dépôt LFI (`Resource not accessible by integration`).
- **Dépendances** : `three` retiré puis remis le 10 octobre 2026 pour la galaxie de l'accueil. `tiptap`, `mammoth`, `cheerio` ne servent plus qu'au code de `_reserve/` ; conservés pour la phase 2.

## 7. Ce qu'il faut de Nader pour continuer

0. **Vente (section 4 nonies)** : en service depuis le 9 octobre 2026 au soir. Restent : vérifier un domaine chez Resend puis poser `EMAIL_EXPEDITEUR` (sans domaine, Resend ne livre qu'à l'adresse du compte) ; fixer les tarifs, ou les laisser « sur devis ».

1. **GitHub** : fait. Pour pousser depuis ce Codespace (dont le jeton est limité au dépôt LFI) : `env -u GITHUB_TOKEN git -c credential.helper= -c credential.helper='!env -u GITHUB_TOKEN gh auth git-credential' push`.
2. **Clé secrète Supabase** (`sb_secret_…`) dans `.env` : pour les photos de profil et les pièces jointes du cahier de textes.
3. **Le contenu du fichier `prompt-claude-code-cartabo-corrections.md`**, et la priorité entre ces corrections et les nouvelles offres. Reste aussi la relecture de l'arabe par un locuteur natif.
4. **Bulletins tunisiens réels anonymisés** (un par cycle si possible) ou les barèmes officiels, pour finir l'étape 8. Il faut y lire : les coefficients par matière et par niveau (par section au lycée) ; les types de devoirs et leur poids dans la moyenne d'une matière ; le calcul de la moyenne annuelle ; les mentions et le rang ; la notation du primaire ; la mise en page, en arabe et en français.
5. Plus tard : école pilote et son cycle, logo définitif.

## Récapitulatif

| # | Chantier | Statut |
|---|----------|--------|
| — | Cadrage et plan | ✅ Fait |
| 0 | Dépôt, base, hébergement | ⚠️ Fait, mais le site en ligne utilise la base de développement (voir « Mise en ligne ») |
| 1 | Nettoyage et identité Cartabo | ✅ Fait |
| 2 | Socle (schéma, rôles, accès) | ✅ Fait |
| 3 | Arabe et français | ✅ Fait et déployé ; arabe à faire relire |
| 4 | Structure de l'établissement | ✅ Fait |
| 5 | Comptes et rôles | ✅ Fait (import des parents en masse reporté) |
| 6 | Absences et retards | ✅ Fait |
| 7 | Cahier de textes | ✅ Fait, pièces jointes comprises (10 octobre 2026) |
| 8 | Notes et bulletins | ✅ Fait, règles réglables par l'établissement (moyenne annuelle et appréciations à faire) |
| 9 | Vente, création d'établissement, accès | ✅ Fait, déployé et essayé en ligne (section 4 nonies) |
| 10 | Identité visuelle | ⚠️ Étapes 1 à 3 faites et déployées ; le 10 octobre, à la demande de Nader : affiches qui défilent et vélo sur la connexion, jour/nuit pour l'élève et l'enseignant, icônes en couleurs vives, accueil animé ; restent les pages rôle par rôle, la fluidité, la vitesse |
| 11 | Outils d'enseignement par matière (formule avancée) | ⚠️ Tableau de bord par matière, classe à distance, logiciels et liens, tirage au sort, cours en direct (présence, mains levées), cours par chapitre (texte, lien, vidéo) : faits et déployés ; fichiers des leçons, quiz avec cartes de révision : faits, déployés et rejoués en ligne ; documents interactifs (PDF, Word, HTML, photos, zones à remplir, comptes rendus, tableau du cours en direct) : faits le 10 octobre ; pièces jointes du cahier et casier (dépôt de travaux) : faits, en ligne et essayés avec de vrais fichiers le 10 octobre ; suivi de l'oral (grilles de critères, note sur 20) : fait, en ligne et rejoué sur le site le 10 octobre |

**À savoir pour les déploiements :** le build échoue parfois sur `An error occurred in next/font` (téléchargement des polices Google) ; c'est passager, il suffit de relancer. Un déploiement raté laisse en ligne la version précédente.