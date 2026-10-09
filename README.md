# Cartabo

Tout le cartable, en ligne et intelligent.

Plateforme de gestion scolaire pour les écoles privées tunisiennes (primaire, collège, lycée), en arabe et en français : structure de l'établissement, comptes, absences et retards, cahier de textes, notes et bulletins.

- Plan et avancement : `docs/cartabo-plan.md`
- Stack : Next.js (App Router), TypeScript, Tailwind, Prisma, PostgreSQL (Supabase), Auth.js
- `_reserve/` : code hérité mis de côté, non compilé (voir `_reserve/README.md`)

## Démarrer

```bash
npm ci
cp .env.example .env   # puis renseigner les valeurs
npm run dev
```

Ne jamais pointer `.env` vers une base de production.

## Commandes

| Commande | Rôle |
|---|---|
| `npm run dev` | Serveur de développement |
| `npm run build` | Applique les migrations à la base de `.env`, puis compile |
| `npm test` | Tests automatisés (vitest) |
| `npm run lint` / `npm run typecheck` | ESLint / TypeScript |
| `npm run base:verifier` | Affiche la base visée et vérifie que toutes les tables sont protégées (RLS) |
| `npm run seed:dev` | Crée l'établissement et les comptes de développement |
| `npm run seed:demo` | Recrée l'établissement de démonstration publique (`/demo`) |
| `npm run i18n:verifier` | Vérifie que le français et l'arabe ont les mêmes clés |

## Règles de sécurité

- Chaque page et chaque Server Action appelle une garde de `lib/acces.ts` ; le layout et le middleware ne suffisent pas.
- Toute donnée métier est filtrée par `etablissementId`, et tout identifiant venu du navigateur est revérifié.
- Chaque migration active la sécurité au niveau des lignes sur les tables qu'elle crée (`ALTER TABLE "…" ENABLE ROW LEVEL SECURITY;`).

## Langues

L'interface existe en français et en arabe (`messages/fr.json`, `messages/ar.json`). La langue est choisie par l'utilisateur et gardée dans un cookie ; en arabe, la page passe en écriture de droite à gauche.

- Tout texte affiché passe par `next-intl` (`useTranslations`, `getTranslations`), jamais en dur.
- Mise en page : classes Tailwind logiques (`ms-`, `me-`, `ps-`, `pe-`, `start-`, `end-`, `text-start`), pas `ml-`, `mr-`, `left-`, `right-`.
- `npm run i18n:verifier` contrôle que les deux langues ont les mêmes clés.

## Dépannage

`Failed to load native binding` au démarrage ou au build : le module SWC utilisé par `next-intl` refuse un dossier de cache modifiable par le groupe. Dans un Codespace : `chmod g-w ~/.cache`.
