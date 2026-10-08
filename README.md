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

## Langues

L'interface existe en français et en arabe (`messages/fr.json`, `messages/ar.json`). La langue est choisie par l'utilisateur et gardée dans un cookie ; en arabe, la page passe en écriture de droite à gauche.

- Tout texte affiché passe par `next-intl` (`useTranslations`, `getTranslations`), jamais en dur.
- Mise en page : classes Tailwind logiques (`ms-`, `me-`, `ps-`, `pe-`, `start-`, `end-`, `text-start`), pas `ml-`, `mr-`, `left-`, `right-`.
- `npm run i18n:verifier` contrôle que les deux langues ont les mêmes clés.

## Dépannage

`Failed to load native binding` au démarrage ou au build : le module SWC utilisé par `next-intl` refuse un dossier de cache modifiable par le groupe. Dans un Codespace : `chmod g-w ~/.cache`.
