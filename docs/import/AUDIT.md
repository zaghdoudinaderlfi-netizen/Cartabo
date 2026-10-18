# Importer des documents dans le studio — Phase A : audit

*Audit du 18 octobre 2026. Ce document est le seul changement de la phase A : aucune modification de code et aucune migration appliquée.*

Les chemins cités dans le prompt (`src/lib/course/blocks/registry.ts`, `src/lib/ai/…`) n'existent pas. Dans Cartabo :
- le registre des blocs est `lib/studio/blocs/registre.ts` ;
- la manière d'ajouter un outil est décrite dans `docs/studio/AJOUTER-UN-OUTIL.md`.

Les nouveaux fichiers suivront ce rangement :
- consignes de l'IA dans `lib/studio/` ;
- documentation dans `docs/import/`.

## 1. Ce qui existe déjà

**Une bonne partie du travail demandé est déjà en production** (ETAT.md, 17 octobre 2026). Le tableau dit, phase par phase, ce qui est fait et ce qui manque.

### 1.1 Blocs du studio

- **Registre** (`lib/studio/blocs/registre.ts`) : 20 types de blocs (titre, texte, encadré, image, image légendée, vidéo, lien, QCM, vrai-faux, trous, association, ordre, réponse libre, dépôt, minuteur, séparateur, python, document, html et page de la bibliothèque).
- **Composition d'un bloc** : chacun a `meta`, `schema` (Zod), `Editor`, `Viewer` et, s'il est corrigé automatiquement, `grade`.
- **Contenu d'un cours** : `Cours.contenu` (JSON), validé par `schemaContenu` (`lib/studio/types.ts`). Un bloc vaut `{ id, type, version, props }`.
- **Outils activés par établissement** : `Etablissement.outilsStudio` (JSON), réglés par la direction (`/direction/outils`). La fonction `outilsProposes(...)` donne la liste des outils permis pour une matière.

### 1.2 Le bloc « Document à compléter » (`lib/studio/blocs/document/`) : déjà la phase B en grande partie

| Demandé (phase B) | Existant |
| --- | --- |
| PDF ou images rendus en pages **dans le navigateur avec pdf.js**, envoyés en images vers le stockage | ✅ `lib/pages-de-document.ts`. Images WebP de 1400 px. 20 pages au plus. |
| Tracer une zone, la déplacer, la redimensionner | ✅ au doigt ou à la souris, et au clavier (flèches ; Maj + flèches) |
| Réponse courte, Nombre, Réponse longue, Case à cocher | ✅ `champ`, `nombre`, `texte`, `case` |
| Choix multiple | ⚠️ une « liste de choix » existe (une seule bonne réponse dans une liste déroulante) ; il n'y a pas de choix multiple à cases |
| Dessin | ⚠️ le crayon s'active sur **tout le document** (option `dessin`), pas zone par zone |
| Code Python | ❌ pas de zone de code ; le bloc `python` existe à part |
| Panneau de réglage de la zone (réponse attendue, tolérance, choix) | ✅ |
| Coordonnées relatives | ✅ en pratique : une page fait **1000 unités de large** quelle que soit la taille de l'écran (même repère que les anciens documents interactifs). C'est équivalent à des coordonnées de 0 à 1 multipliées par 1000. |
| Réponses dans la copie et correction automatique | ✅ un point par zone corrigeable ; les réponses attendues sont cachées à l'élève avant correction |
| Zoom, police lisible, calculatrice, dictée dans les zones | ✅ ils passent par la barre d'aménagements du lecteur, qui s'applique à tout bloc |
| **Lecture à voix haute du texte de la page** (couche texte de pdf.js) | ❌ le texte du PDF n'est pas extrait ; le bouton d'écoute ne lit que la consigne |
| Vidéo, texte ou QCM avant ou après dans le même cours | ✅ c'est un bloc parmi d'autres |

### 1.3 L'import par l'IA : déjà une version de la phase D

Fichiers concernés :
- `lib/studio/import-ia.ts` et `import-ia-regles.ts` ;
- l'écran `components/studio/convertir-ia.tsx` ;
- l'entrée « Nouveau cours → Convertir avec l'IA », qui est déjà un 4e choix.

| Demandé | Existant |
| --- | --- |
| Envoi direct au stockage, par URL signée, dans un dépôt privé | ✅ dépôt **`cours-fichiers`** (privé), dossier `imports/<établissement>/<enseignant>/<jour>/` |
| Plusieurs fichiers, vidéos et liens | ❌ **un seul fichier** (PDF, Word, photo) |
| PDF envoyé tel quel à Claude (texte et images, y compris les scans) | ✅ bloc `document` de l'API |
| Word par mammoth | ⚠️ seulement le **texte** (extrait dans le navigateur), pas les images |
| L'IA ne rend que du JSON, validé par Zod, et la page est fabriquée par le lecteur | ✅ sortie structurée (`output_config.format` json_schema), dans un format plat qui est ensuite converti en blocs puis validé par le registre |
| Un bloc invalide devient un Texte « À vérifier » | ❌ aujourd'hui, un bloc invalide est **écarté** (compté dans `ecartes`) |
| `page`, `box`, `aVerifier`, `reponseProposeeParIA` | ❌ |
| Seulement les types activés pour l'établissement | ❌ liste fixe : titre, texte, encadré, QCM, trous, réponse libre, séparateur |
| Rien n'est publié automatiquement | ✅ le cours créé est un **brouillon**, ouvert dans le studio |
| Tâche de fond, statut interrogé toutes les 3 secondes | ❌ conversion **synchrone** dans une action serveur (`maxDuration = 300` sur la page « Nouveau cours ») |
| Modèle | `claude-opus-5-5`, effort moyen, repli serveur. Le prompt demande Haiku : voir la question 4. |
| Jetons, coût, `AiUsage`, budget mensuel global | ❌ rien n'est enregistré |
| Quota | ⚠️ 10 conversions **par enseignant et par jour**, comptées par le nombre de fichiers dans le dossier du jour |
| Rappel « pas de noms d'élèves » | ❌ |
| Vérification côte à côte (original et blocs) | ❌ le studio s'ouvre seul ; il n'y a pas de bouton « Voir le document original » côté élève |

### 1.4 Envoi de fichiers

- **Toujours du navigateur vers Supabase**, par adresse signée (`adresseDEnvoi`, `lib/cours-stockage.ts`).
- **Dépôts privés** : `cours-fichiers` pour le studio, les leçons et les copies.
- **Lecture** par adresses signées de courte durée (`adressesDesMedias`).
- Rien ne passe par une fonction Vercel, ce qui évite la limite de 4,5 Mo.

### 1.5 Offres et abonnements

- `Etablissement.formule` : **`GESTION`** ou **`GESTION_AVANCEE`**.
- Avec `abonnementStatut`, `abonnementFinLe` et `nbElevesPrevu`, elle est réglée par le super-administrateur dans `/plateforme/etablissements/[id]` (`lib/plateforme.ts`, journalisé).
- **« Offre 2 » = `GESTION_AVANCEE`.** On la teste avec `outilsAvancesOuverts(etablissementId)` (`lib/tableau-de-bord.ts`).
- ⚠️ **Le studio entier est réservé à `GESTION_AVANCEE`** : `bibliotheque`, `coursPourStudio` et `creerCours` renvoient « introuvable » ou « formule » sinon. Le « mode simple pour toutes les offres » demande donc d'ouvrir le studio (ou au moins l'import et le bloc document) à la formule `GESTION`. Voir la question 1.

### 1.6 Ce qui servira aussi

- **Limites de fréquence** : `LimiteAcces` et `limiterFrequence` (déjà utilisés par le tuteur).
- **Notifications** : modèle `Notification` et envoi push, pour l'alerte « budget dépassé » au super-administrateur.
- **Journal de la plateforme** : `JournalPlateforme`, pour tracer l'activation de la conversion et le changement de quota.
- **Tableau de la plateforme** : `/plateforme/statistiques` existe ; on y ajoutera la consommation de l'IA.

## 2. Modèle de données proposé (migration additive)

**Noms en français**, comme tout le schéma (`Cours`, `DevoirCours`, `LimiteAcces`…) :
- `SourceFile` devient **`FichierSource`** ;
- `ConversionJob` devient **`ConversionIa`** ;
- `AiUsage` devient **`ConsommationIa`**.

Chaque table porte `etablissementId`, comme toutes les autres.

```prisma
// Sur Etablissement (réglages de l'établissement)
conversionIa         Boolean @default(false)
quotaConversionsMois Int     @default(100)

enum TypeFichierSource { PDF DOCX IMAGE VIDEO LIEN }
enum StatutConversion  { EN_ATTENTE EN_COURS TERMINEE ERREUR }

model FichierSource {
  id, etablissementId,
  coursId?        // nul tant que le cours n'est pas créé (les fichiers sont déposés avant le choix du mode)
  conversionId?   // la conversion qui l'a lu
  envoyeParId, type, nom,
  chemin?         // dans le stockage ; nul pour un lien
  url?            // lien, YouTube, Vimeo
  taille?, nbPages?, createdAt
}

model ConversionIa {
  id, etablissementId, coursId?, demandeParId,
  statut @default(EN_ATTENTE), erreur?,
  tokensLus @default(0), tokensEcrits @default(0),
  coutUsd Decimal(10,4) @default(0), modele?,
  createdAt, commenceLe?, termineLe?
}

model ConsommationIa {
  id, etablissementId, mois ("2026-10"),
  nbConversions @default(0), coutUsd Decimal(10,4) @default(0), updatedAt
  @@unique([etablissementId, mois])
}
```

**Choix**
- **`coutUsd` en `Decimal`** et non en nombre à virgule flottante : les petits coûts additionnés ne dérivent pas.
- **Des fichiers sans cours au départ** : on dépose d'abord, puis on choisit « Document simple » ou « Tout convertir ».
- **Suppressions** :
  - un cours supprimé met `coursId` à nul ; la consommation, elle, reste ;
  - un établissement supprimé efface ses lignes.
- **Aucune nouvelle colonne obligatoire sans valeur par défaut** : l'ancien code continue de marcher pendant le déploiement.
- **`aVerifier` et `reponseProposeeParIA`** n'ont pas besoin de colonne. Ce sont des champs facultatifs du bloc, dans le JSON `Cours.contenu`, ajoutés au schéma Zod en phase D.

### SQL exact (généré par `prisma migrate diff`, non appliqué)

```sql
CREATE TYPE "TypeFichierSource" AS ENUM ('PDF', 'DOCX', 'IMAGE', 'VIDEO', 'LIEN');
CREATE TYPE "StatutConversion" AS ENUM ('EN_ATTENTE', 'EN_COURS', 'TERMINEE', 'ERREUR');

ALTER TABLE "Etablissement" ADD COLUMN "conversionIa" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "quotaConversionsMois" INTEGER NOT NULL DEFAULT 100;

CREATE TABLE "FichierSource" (
    "id" TEXT NOT NULL,
    "etablissementId" TEXT NOT NULL,
    "coursId" TEXT,
    "conversionId" TEXT,
    "envoyeParId" TEXT NOT NULL,
    "type" "TypeFichierSource" NOT NULL,
    "nom" TEXT NOT NULL,
    "chemin" TEXT,
    "url" TEXT,
    "taille" INTEGER,
    "nbPages" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "FichierSource_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ConversionIa" (
    "id" TEXT NOT NULL,
    "etablissementId" TEXT NOT NULL,
    "coursId" TEXT,
    "demandeParId" TEXT NOT NULL,
    "statut" "StatutConversion" NOT NULL DEFAULT 'EN_ATTENTE',
    "erreur" TEXT,
    "tokensLus" INTEGER NOT NULL DEFAULT 0,
    "tokensEcrits" INTEGER NOT NULL DEFAULT 0,
    "coutUsd" DECIMAL(10,4) NOT NULL DEFAULT 0,
    "modele" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "commenceLe" TIMESTAMP(3),
    "termineLe" TIMESTAMP(3),
    CONSTRAINT "ConversionIa_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ConsommationIa" (
    "id" TEXT NOT NULL,
    "etablissementId" TEXT NOT NULL,
    "mois" TEXT NOT NULL,
    "nbConversions" INTEGER NOT NULL DEFAULT 0,
    "coutUsd" DECIMAL(10,4) NOT NULL DEFAULT 0,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "ConsommationIa_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "FichierSource_etablissementId_idx" ON "FichierSource"("etablissementId");
CREATE INDEX "FichierSource_coursId_idx" ON "FichierSource"("coursId");
CREATE INDEX "FichierSource_conversionId_idx" ON "FichierSource"("conversionId");
CREATE INDEX "ConversionIa_etablissementId_createdAt_idx" ON "ConversionIa"("etablissementId", "createdAt");
CREATE INDEX "ConversionIa_statut_idx" ON "ConversionIa"("statut");
CREATE UNIQUE INDEX "ConsommationIa_etablissementId_mois_key" ON "ConsommationIa"("etablissementId", "mois");

ALTER TABLE "FichierSource" ADD CONSTRAINT "FichierSource_etablissementId_fkey" FOREIGN KEY ("etablissementId") REFERENCES "Etablissement"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "FichierSource" ADD CONSTRAINT "FichierSource_coursId_fkey" FOREIGN KEY ("coursId") REFERENCES "Cours"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "FichierSource" ADD CONSTRAINT "FichierSource_conversionId_fkey" FOREIGN KEY ("conversionId") REFERENCES "ConversionIa"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "FichierSource" ADD CONSTRAINT "FichierSource_envoyeParId_fkey" FOREIGN KEY ("envoyeParId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ConversionIa" ADD CONSTRAINT "ConversionIa_etablissementId_fkey" FOREIGN KEY ("etablissementId") REFERENCES "Etablissement"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ConversionIa" ADD CONSTRAINT "ConversionIa_coursId_fkey" FOREIGN KEY ("coursId") REFERENCES "Cours"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "ConversionIa" ADD CONSTRAINT "ConversionIa_demandeParId_fkey" FOREIGN KEY ("demandeParId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ConsommationIa" ADD CONSTRAINT "ConsommationIa_etablissementId_fkey" FOREIGN KEY ("etablissementId") REFERENCES "Etablissement"("id") ON DELETE CASCADE ON UPDATE CASCADE;
```

**Effet sur la base de production** : 2 types, 3 tables vides et 2 colonnes sur `Etablissement` (valeurs par défaut : conversion désactivée, quota de 100). Aucune donnée existante n'est modifiée. Rien n'est supprimé ni renommé.

## 3. Questions pour Nader (avant la phase B)

1. **« Mode simple pour toutes les offres »** : aujourd'hui, le studio entier est réservé à l'offre 2 (`GESTION_AVANCEE`). Faut-il ouvrir le studio, ou seulement l'import et le bloc document, aux établissements en formule `GESTION` ?
2. **Dépôt de stockage** : le prompt demande un nouveau dépôt privé `course-sources`. Pour le créer, il faut une action dans Supabase. Je propose de **réutiliser le dépôt privé existant `cours-fichiers`** avec un dossier `sources/<établissement>/…`. Rien n'est alors à créer ni à régler dans Supabase. D'accord ?
3. **Noms des tables en français** (`FichierSource`, `ConversionIa`, `ConsommationIa`) plutôt que les noms anglais du prompt, pour suivre le reste du schéma : d'accord ?
4. **Modèle de l'IA** :
   - le prompt demande `claude-haiku-4-5-20251001` ;
   - un modèle plus récent de la même gamme existe (`claude-haiku-5-5`) ;
   - l'import actuel utilise Opus 5.5, plus cher mais plus précis sur les scans ;
   - je propose de lire le modèle dans `ANTHROPIC_MODEL` comme demandé. Je vérifierai les prix exacts en phase D, avant de les mettre dans la constante de coût.
5. **Quota actuel de 10 conversions par enseignant et par jour** : faut-il le garder en plus du quota mensuel de l'établissement (100 par défaut) ?
6. **Choix multiple dans le document** : faut-il ajouter une zone « cases à cocher, plusieurs bonnes réponses », en plus de la liste à une seule bonne réponse ? Et faut-il un crayon zone par zone, ou le crayon sur toute la page suffit-il ?
