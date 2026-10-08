# ÉTAT DES LIEUX — Cartabo (8 octobre 2026)

Projet séparé de Nadtech : dépôt local `/workspaces/cartabo`, **rien n'est encore poussé sur GitHub**, **aucune base de données n'est configurée**. Plan complet : `docs/cartabo-plan.md`.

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

## 3. Étape 3 — Arabe et français

**Statut : ⚠️ PARTIEL — le socle est fait, la traduction de toutes les pages ne l'est pas** (faite avant l'étape 2, qui attend la base)

**Fait :**
- `next-intl` sans préfixe d'URL : la langue vient du cookie `cartabo-langue` (`i18n/config.ts`, `i18n/request.ts`).
- Sélecteur de langue (`components/ui/selecteur-langue.tsx`) sur l'accueil, la connexion et dans le menu des espaces. Il n'utilise pas de Server Action, donc il fonctionne aussi en mode démo.
- `<html lang dir>` : l'arabe passe en droite-à-gauche. Police Cairo en arabe (`app/layout.tsx`, fin de `app/globals.css`).
- Classes gauche/droite converties en classes logiques dans 19 fichiers de `app/` et `components/`.
- Traduits dans les deux langues (69 clés) : métadonnées, accueil, connexion et ses messages d'erreur, menu et en-tête des espaces, liste des notifications, tableau de bord prof (annonce, classes), salutation du tableau de bord élève.
- `npm run i18n:verifier` contrôle que `messages/fr.json` et `messages/ar.json` ont les mêmes clés.

**Vérifié :** `npx tsc --noEmit` sans erreur ; `npx next build` réussi ; captures d'écran de l'accueil et de la connexion, en français et en arabe, bureau et mobile : sens d'écriture, police et mise en page corrects, aucune erreur dans la console.

**Non vérifié :** les espaces connectés en arabe (menu latéral, tableaux de bord), faute de base de données pour se connecter.

**Reste à faire :**
- Pages encore en français seulement : `inscription`, `mot-de-passe-oublie`, `mentions-legales`, `politique-confidentialite`, `eleve/profil`, `prof/profil`, `prof/admin`, `prof/annonce`, `prof/classes`.
- Composants encore en français seulement : pense-bête, bulle d'annonce, popups (changement de mot de passe, date de naissance, rappel d'appel, installation, notifications push), outils d'accessibilité, validation des inscriptions, mots bloqués, bascule de thème.
- Plusieurs de ces pages seront réécrites aux étapes 2, 4 et 5 : elles seront traduites à ce moment-là plutôt que deux fois.
- **Relecture de l'arabe par un locuteur natif** : les textes sont en arabe standard avec le vocabulaire scolaire tunisien (قسم, عدد, بطاقة أعداد, ولي), à valider.
- Le nom « Cartabo » reste en lettres latines dans les textes arabes : graphie arabe de la marque à décider.
- Langue enregistrée sur le compte utilisateur (aujourd'hui seulement dans le cookie du navigateur) : à l'étape 2, avec le nouveau schéma.
- Décors animés de la connexion et bascule de thème : volontairement non inversés en arabe.

## 4. Reste à faire (phase 1)

| # | Étape | Bloquée par |
|---|---|---|
| 0 | Dépôt GitHub `cartabo`, projet Vercel, identifiants de la base | Actions de Nader (voir section 6) |
| 2 | Socle : nouveau schéma, rôles, `lib/acces.ts`, six espaces, tests d'accès, lint | Mot de passe de la base |
| 3 | Fin de la traduction (voir section 3) | Étapes 2, 4 et 5 pour les pages à réécrire |
| 4 | Structure de l'établissement, espace super-admin | Étape 2 |
| 5 | Comptes, import, lien parent ↔ élève, seed de démonstration | Étape 2 |
| 6 | Absences et retards | Étape 4 |
| 7 | Cahier de textes | Étape 4 |
| 8 | Notes et bulletins | Étape 4 + bulletins tunisiens réels |

## 5. Problèmes rencontrés et limites connues

- **Schéma encore hérité de Nadtech** : `prisma/schema.prisma` et ses 67 migrations sont ceux de Nadtech (niveaux et matières français, rôle `PROF` administrateur global). Ils seront remplacés par une migration initiale unique à l'étape 2. **Ne pas lancer `prisma migrate` sur une base Cartabo avant cela.**
- **`npm run build` échoue sans base** : le script lance `prisma migrate deploy` avant `next build`. Pour vérifier la compilation seule : `npx next build` avec des variables d'environnement renseignées.
- **`npm run lint` n'est pas configuré** (jamais fait dans Nadtech) : la commande pose une question interactive. À configurer à l'étape 2.
- **Mode démo inopérant** : les boutons « Voir la démo » sont retirés de l'accueil et `prisma/seed-demo.ts` référence des cours supprimés. À refaire à l'étape 5.
- **Pages légales** : seul le titre a changé ; le texte décrit encore Nadtech. À réécrire avant toute mise en ligne.
- **Restes internes** : clés de stockage et classes CSS préfixées `lfi-`, `MATIERE_PAR_NIVEAU`, `app/prof` (à renommer `app/enseignant`). Traités à l'étape 2.
- **`Failed to load native binding` au build** après l'ajout de `next-intl` : son module SWC refusait le dossier `~/.cache` du Codespace, modifiable par le groupe. Corrigé par `chmod g-w ~/.cache` (réglage de la machine, à refaire si le Codespace est recréé ; noté dans le README). À surveiller au premier déploiement Vercel.
- **Création du dépôt GitHub impossible depuis le Codespace LFI** : son jeton est limité au dépôt LFI (`Resource not accessible by integration`).
- **Dépendances** : `three` retiré. `tiptap`, `mammoth`, `cheerio` ne servent plus qu'au code de `_reserve/` ; conservés pour la phase 2.

## 6. Ce qu'il faut de Nader pour continuer

Projet Supabase **CARTABO** créé le 8 octobre 2026 (`vgftieoofktoimwpvlqq`, région eu-west-1), distinct de celui de Nadtech. Base vérifiée vide. Le `.env` local contient `SUPABASE_URL` et `AUTH_SECRET` ; `DATABASE_URL`, `DIRECT_URL` et `SUPABASE_SERVICE_ROLE_KEY` sont encore vides.

1. **Mot de passe de la base CARTABO** (ou les deux adresses du bouton Connect) : bloque l'étape 2.
2. Autoriser GitHub : `! env -u GITHUB_TOKEN gh auth login -h github.com -p https -w -s repo`, ou créer à la main un dépôt privé vide `cartabo`.
3. Clé secrète Supabase (`sb_secret_…`) : nécessaire seulement pour les fichiers (photos, pièces jointes).
4. Plus tard : bulletins tunisiens réels anonymisés (étape 8), école pilote et son cycle, logo définitif.

## Récapitulatif

| # | Chantier | Statut |
|---|----------|--------|
| — | Cadrage et plan | ✅ Fait |
| 0 | Dépôt, base, hébergement | ⏳ En attente de Nader |
| 1 | Nettoyage et identité Cartabo | ✅ Fait |
| 2 | Socle (schéma, rôles, accès) | ❌ À faire |
| 3 | Arabe et français | ⚠️ Partiel (socle fait, traduction à finir) |
| 4 | Structure de l'établissement | ❌ À faire |
| 5 | Comptes et rôles | ❌ À faire |
| 6 | Absences et retards | ❌ À faire |
| 7 | Cahier de textes | ❌ À faire |
| 8 | Notes et bulletins | ❌ À faire |
