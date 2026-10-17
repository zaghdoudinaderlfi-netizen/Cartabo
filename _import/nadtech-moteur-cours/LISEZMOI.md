# Moteur des cours HTML de Nadtech — à intégrer dans Cartabo

Ce dossier contient le code de Nadtech qui **transforme une page de cours HTML** au moment où un élève l'ouvre. Le serveur lit le fichier HTML, puis il lui ajoute :

| Fonction (dans `lib/cours-interactif.ts`) | Ce qu'elle ajoute |
|---|---|
| `retirerCorrections` / `activerCorrections` | cache les blocs `class="correction"` tant que « Corrigé visible » est désactivé |
| `injecterWidgetAccessibilite` | panneau **Outils d'aide** : zoom, contraste, police dys, espacement, lignes courtes, règle de lecture, mode concentration, minuteur |
| `injecterConfortLecture` | réglages de confort du profil élève (police, interligne, fond teinté, animations réduites) |
| `injecterWidgetLectureVoixHaute` | lecture à voix haute |
| `injecterCalculatrice` | calculatrice |
| `injecterDictee` | dictée vocale sous les zones de réponse |
| `injecterConsignesDecoupees` | aménagement PAP : consignes affichées étape par étape |
| `injecterWidgetDepot` + `injecterContexteEleve` + `injecterMessageDelaiDepasse` | dépôt du travail (compte rendu), date limite |
| `injecterScriptProgression` | sauvegarde des réponses et de la progression |
| `injecterBlocageCollage` / `injecterMentionDroits` | interdiction du copier-coller, mention de droits |
| `injecterBasculeThemeCours`, `injecterBoutonAccueil`, `injecterBoutonPdf`, `injecterStylesImpression` | thème jour/nuit, retour à l'accueil, export PDF, impression |
| `injecterWidgetFeedback` | avis de l'élève sur le cours |
| `injecterWidgetTuteurIA` | assistant IA (nécessite une clé API côté serveur) |
| `injecterBattementPresence`, `injecterSignalActiviteSession` | présence en ligne |

## Contenu du dossier `source/`

- `lib/` : le moteur et ses dépendances (dépôt, progression, avis, tuteur IA, fichiers…).
- `app/cours/[fichier]/route.ts` et `app/api/cours/[id]/html/route.ts` : les deux routes qui servent les pages en appelant le moteur. Elles montrent **l'ordre des injections** et les contrôles d'accès.
- `app/api/...` : les routes appelées par les widgets (progression, comptes-rendus, avis, tuteur IA, présence).
- `docs/creer-un-cours.md` : les règles qu'une page HTML doit respecter.
- `scripts/verifier-cours.ts`, `scripts/generer-mode-jour.py` : les outils de vérification.
- `schema-nadtech-reference.prisma` : le schéma de Nadtech, **pour référence seulement**. Ne pas le copier tel quel dans Cartabo.

Aucun secret n'est inclus. Les clés (Supabase, IA) sont lues dans les variables d'environnement.

## Comment l'utiliser

1. Dézippe ce dossier à la racine du dépôt Cartabo, sous le nom `_import/nadtech-moteur-cours/`.
2. Colle le fichier `PROMPT-CLAUDE-CODE.md` dans Claude Code (claude.ai/code, dépôt Cartabo).
