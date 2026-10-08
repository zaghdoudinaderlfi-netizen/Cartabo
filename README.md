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
