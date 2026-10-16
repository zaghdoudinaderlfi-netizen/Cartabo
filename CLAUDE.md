# Cartabo — consignes pour Claude

État du projet, décisions et historique : `ETAT.md`.

## Façon de travailler

- Nader travaille seul. Chemin unique : développer → fusionner dans `main` → Vercel déploie en production → vérification sur https://cartabo.vercel.app.
- Il n'y a qu'**une seule base : celle de la production**. Tout ce qui écrit en base (migrations, `npm run seed:*`, `npm test` avec `DATABASE_URL`) touche la production.
- Pas de déploiements de prévisualisation : `vercel.json` ne déploie que `main`.
- Pour chaque demande : développer, vérifier (`npm run build`, `npm test`, `npm run typecheck`, `npm run lint`), puis fusionner directement dans `main` et pousser, **sans attendre d'accord** — sauf si une migration touche la base (voir plus bas).
- Après chaque fusion, mettre `ETAT.md` à jour et dire à Nader quoi vérifier en ligne.

## Migrations Prisma

- **Additives uniquement** : ajouter des tables ou des colonnes. Jamais supprimer ni renommer une table ou une colonne.
- **Toute nouvelle colonne a une valeur par défaut ou est facultative**, pour que l'ancien code continue de marcher pendant le déploiement.
- Le build ne lance `prisma migrate deploy` que si `VERCEL_ENV=production` ou hors de Vercel (`scripts/migrer.mjs`).
- **Avant chaque fusion dans `main`** : `npm run build` et les tests passent, et dire à Nader en une phrase si une migration va s'appliquer à la base de production. Si oui : expliquer ce qu'elle fait et **attendre son « ok »** avant de fusionner.

## Interdits

- Ne jamais toucher aux variables d'environnement ni aux secrets (Vercel, Supabase, `.env`).
- Ne jamais demander un mot de passe, une clé ou un jeton à Nader.
