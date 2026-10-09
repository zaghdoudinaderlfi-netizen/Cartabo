# Cartabo — plan (version 1)

Rédigé le 8 octobre 2026. Remplace `cartabo-plan-v0-obsolete.md`, qui supposait une branche du dépôt LFI.

**Statut : validé. Étapes 1, 2, 4, 5, 6 et 7 terminées, étape 8 faite avec des règles réglables, étape 3 presque finie.** L'avancement détaillé est dans `ETAT.md`.

---

## 1. Cadrage

- **Cartabo** : plateforme de gestion scolaire pour les écoles **privées tunisiennes**, primaire, collège et lycée. Slogan : « Tout le cartable, en ligne et intelligent. »
- **Projet indépendant** : dépôt, base Supabase et projet Vercel propres. Aucun lien technique avec Nadtech ni avec le LFI.
- **Nadtech sert de modèle** : on reprend l'architecture et les tableaux de bord, pas les contenus ni les données.
- **Langues** : arabe et français dès la phase 1.
- **Espace cours** : hors phase 1. Le moteur (cours, quiz, tuteur IA) reste dans le dépôt, désactivé.

## 2. Ce qu'on reprend, retire, adapte

| | Éléments |
|---|---|
| **Repris tels quels** | `AppShell` et navigation, système de design Tailwind, composants `ui`, authentification NextAuth (JWT, limitation des tentatives, PC partagé, mot de passe provisoire), import de comptes CSV/Excel, notifications et push, PWA, pense-bête, profil et avatar, gardes du mode démo, styles d'impression. |
| **Retiré** | Contenus (`contenu/`, `public/cours`, `sujets-pdf`, TP MakeCode), liens Pronote et Padlet, stage de 3ème, certification, fiches de révision, suivi oral et grilles d'oral, `CycleTrimestre`, toutes les migrations existantes, scripts propres au LFI, `ETAT.md` actuel. |
| **Mis de côté, désactivé** | Cours interactifs, quiz, casier, comptes rendus, tuteur IA, logiciels. Code conservé, sans entrée de menu, pour la phase 2. |
| **Réécrit** | Schéma Prisma (une seule migration initiale propre), rôles et contrôle d'accès, niveaux et matières, page d'accueil, métadonnées. |

Comme la base démarre vide, la contrainte « migrations additives uniquement » ne s'applique plus : le schéma est conçu multi-établissement dès le départ.

## 3. Architecture

### 3.1 Multi-établissement

- Chaque table métier porte `etablissementId` (non nul), directement ou par sa table parente.
- Un seul point d'entrée, `lib/acces.ts` : chaque page et chaque Server Action commence par une garde qui renvoie l'utilisateur, son rôle et son établissement, ou refuse.
- Tout identifiant reçu du navigateur est revérifié contre l'établissement et le périmètre de l'appelant.
- Deuxième barrière à étudier à l'étape 1 : sécurité au niveau des lignes de PostgreSQL (RLS), pour qu'un oubli dans le code ne suffise pas à croiser deux écoles.

### 3.2 Rôles

| Rôle | Périmètre |
|---|---|
| `SUPER_ADMIN` | Toi. Crée les établissements et leur premier compte direction. Ne voit pas les données d'élèves par défaut. |
| `DIRECTION` | Tout son établissement : structure, comptes, bulletins. |
| `VIE_SCOLAIRE` | Absences, retards, justificatifs de son établissement. |
| `ENSEIGNANT` | Uniquement ses classes et ses matières. |
| `ELEVE` | Uniquement ses propres données. |
| `PARENT` | Uniquement ses enfants liés. |

Le rôle `PROF` administrateur global de Nadtech disparaît. Espaces : `app/admin`, `app/direction`, `app/vie-scolaire`, `app/enseignant`, `app/eleve`, `app/parent`, tous sur le même `AppShell`.

### 3.3 Système scolaire tunisien

- **Cycles et niveaux** : préparatoire ; 1ʳᵉ à 6ᵉ année primaire ; 7ᵉ à 9ᵉ année de base ; 1ʳᵉ à 4ᵉ année secondaire.
- **Sections** du secondaire : modélisées comme une donnée (`Section`), rattachée à la classe, pas comme un enum figé.
- **Matières et coefficients** : table `Matiere` par établissement, coefficients définis par niveau et section (`Programme`). Un jeu de départ conforme aux barèmes officiels est chargé à la création d'un établissement, puis modifiable par la direction.
- **Périodes** : trois trimestres par défaut, dates réglables.
- **Primaire** : un enseignant peut porter plusieurs matières d'une même classe ; le modèle `Enseignement` (enseignant ↔ classe ↔ matière) le permet sans cas particulier.

Décision du 9 octobre 2026 : aucune règle officielle n'est codée. Chaque établissement règle lui-même ses types de devoirs, leurs poids, ses coefficients, ses mentions et l'affichage du rang ; le calcul applique ces réglages (`lib/bulletins-regles.ts`).

### 3.4 Arabe et français

- Bibliothèque `next-intl`, langue choisie par utilisateur et mémorisée, `dir="rtl"` en arabe.
- Classes Tailwind logiques (`ms-`, `me-`, `ps-`, `pe-`, `start`, `end`) à la place de gauche/droite dans les composants repris : c'est le plus gros travail d'adaptation du socle.
- Champs en double écriture : nom et prénom de l'élève, nom de la matière, nom de l'établissement.
- Police arabe à ajouter (les polices actuelles, Nunito et Space Grotesk, ne couvrent pas l'arabe).
- Bulletin disponible dans les deux langues.

### 3.5 Mode démo

Conservé : un établissement de démonstration en lecture seule, avec un compte par rôle. Les gardes existantes (blocage des Server Actions et des routes API) sont reprises.

## 4. Modèle de données (phase 1)

| Domaine | Modèles |
|---|---|
| Établissement | `Etablissement`, `AnneeScolaire`, `Periode`, `Niveau`, `Section`, `Classe`, `Matiere`, `Programme`, `Enseignement` |
| Comptes | `User`, `LienParentEleve`, `TokenReinitMdp`, `LimiteAcces`, `PushSubscription`, `Notification` |
| Absences | `Appel`, `Absence` (type absence ou retard, statut de justification, motif) |
| Notes | `Evaluation`, `Note`, `AppreciationBulletin`, `BulletinCloture` (moyennes figées à la clôture d'une période) |
| Cahier de textes | `Seance`, `TravailAFaire`, `PieceJointe` |

## 5. Phases

**Phase 1 — gestion scolaire**
1. Structure de l'établissement
2. Comptes et rôles, import, liaison parent ↔ élève
3. Absences et retards
4. Cahier de textes et devoirs
5. Notes et bulletins

**Phase 2** : frais de scolarité, emploi du temps, messagerie, espace cours simplifié (PDF, vidéo, quiz).

**Phase 3** : cours interactifs, tuteur IA avec quotas par établissement, classe à distance, statistiques.

## 6. Ordre des étapes de la phase 1

Un commit par étape ; `npm run lint` et `npm run build` passent après chacune.

| # | Fait | Étape | Contenu |
|---|---|---|---|
| 0 | ◐ | Préalables | Projet Supabase fait. Dépôt GitHub et projet Vercel en attente (voir section 8). |
| 1 | ☑ | Nettoyage | Retrait des contenus et pages propres au LFI, mise de côté de l'espace cours, identité Cartabo. Fait le 8 octobre 2026 (commit `0136b83`). |
| 2 | ☑ | Socle | Nouveau schéma, migration initiale, rôles, `lib/acces.ts`, layouts des six espaces, premiers tests automatisés sur les contrôles d'accès, configuration du lint. Fait le 9 octobre 2026. |
| 3 | ◐ | Bilingue | `next-intl`, bascule droite-à-gauche, adaptation de l'`AppShell` et des composants `ui`. Socle fait le 8 octobre 2026 ; traduction des pages restantes à finir (liste dans `ETAT.md`). |
| 4 | ☑ | Structure | Espace direction : années, périodes, niveaux, sections, classes, matières, programmes, enseignements. Espace super-admin. Fait le 9 octobre 2026. |
| 5 | ☑ | Comptes | Création, import, liaison parent ↔ élève, seed de démonstration. Fait le 9 octobre 2026 (import des parents en masse reporté). |
| 6 | ☑ | Absences | Appel par l'enseignant, justification par la vie scolaire, vues élève et parent. Fait le 9 octobre 2026. |
| 7 | ☑ | Cahier de textes | Séances, travail à faire, vues élève, parent et direction. Fait le 9 octobre 2026 ; pièces jointes reportées (clé secrète Supabase). |
| 8 | ☑ | Notes et bulletins | Évaluations, saisie, moyennes, clôture et bulletin imprimable faits le 9 octobre 2026, avec des règles réglées par chaque établissement (types de devoirs et poids, mentions, rang). Moyenne annuelle et appréciations à faire. |

L'étape 8 est volontairement la dernière : elle dépend des bulletins réels à fournir.

## 7. Risques

| Risque | Parade |
|---|---|
| Fuite de données entre établissements | Garde unique, revérification des identifiants, tests automatisés dès l'étape 2, RLS à étudier. |
| Règles de calcul des bulletins inexactes | Aucune règle codée sans document source ; validation sur des bulletins réels d'une école pilote. |
| Adaptation droite-à-gauche sous-estimée | Faite au socle (étape 3), avant d'écrire les nouveaux écrans. |
| Périmètre trop large (trois cycles, deux langues, cinq modules) | Schéma conçu pour les trois cycles, mais test et livraison sur le cycle de l'école pilote d'abord. |
| Données de mineurs | Loi tunisienne sur la protection des données personnelles (INPDP) : déclaration et consentement des parents à vérifier avec un juriste avant la première école. |
| Coûts (Supabase, Vercel, IA) à l'échelle d'une école | Paliers gratuits suffisants pour le développement et un pilote ; à chiffrer avant la commercialisation. Tuteur IA exclu de la phase 1. |

## 8. À faire de ton côté

1. **Créer un dépôt GitHub privé vide** nommé `cartabo` (sans README). Le jeton de ce Codespace est limité au dépôt LFI : je ne peux pas le créer à ta place.
2. **Créer un projet Supabase** `cartabo` et me donner `DATABASE_URL`, `DIRECT_URL`, `SUPABASE_URL` et la clé de service.
3. **Projet Vercel** : à créer plus tard, au premier déploiement.
4. **Bulletins réels anonymisés**, un par cycle si possible, ou les barèmes officiels de coefficients.
5. **École pilote** : en as-tu une, et quel cycle ?

## 9. Offres commerciales (décidé par Nader le 9 octobre 2026)

Nader reste le seul super-admin. Il ouvre lui-même chaque espace client ; il n'y a pas d'inscription libre.

| Formule | Client | Contenu | Qui crée les comptes |
|---|---|---|---|
| **École — gestion** | École privée | Structure, comptes, absences, cahier de textes, notes, bulletins, espace parent | La direction de l'école |
| **École — gestion + outils avancés** | École privée | La gestion, plus les outils d'enseignement pour ses professeurs (cours interactifs, classe en direct, tableau blanc, groupes, outils par matière) | La direction de l'école |
| **Prof particulier** | Professeur de cours particuliers (dont Nader lui-même) | Gestion de ses cours : ses groupes, ses élèves, cahier, notes, présence, et les outils d'enseignement | Le professeur lui-même |

Les packs de cours interactifs se vendent en plus, aux professeurs des trois formules.

Ce que cela demande dans le code :

1. **Formule de l'établissement**, choisie par le super-admin à la création et modifiable : elle ouvre ou ferme les menus d'outils avancés.
2. **Espace « prof particulier »** : un établissement d'une seule personne, où le même compte gère (classes, élèves, parents) et enseigne (appel, cahier, notes). Aujourd'hui un compte n'a qu'un rôle : c'est le changement le plus délicat, il touche `lib/acces.ts` et le routage par rôle.
3. **Lien d'invitation** d'un élève dans un groupe, pour le prof particulier.
4. **Outils avancés** : réactivation de l'espace cours (`_reserve/`), puis classe en direct avec un service de visioconférence et un tableau blanc intégrés, non développés en interne.
5. **Paiement** : à la main au départ ; en ligne plus tard.
