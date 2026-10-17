# Ajouter un outil au studio

Un outil (un « bloc ») vit dans **un seul dossier**. On l'inscrit à **deux endroits**, puis on ajoute ses **textes**. Le studio, la palette, l'aperçu, la page « Outils du studio » de la direction et la validation des enregistrements le prennent en charge tout seuls. **On ne modifie jamais le studio lui-même.**

## 1. Créer le dossier `lib/studio/blocs/<nom>/`

`<nom>` s'écrit en minuscules, avec des chiffres et des tirets si besoin. Exemples : `qcm`, `texte-a-trous`.

| Fichier | Rôle | Obligatoire |
| --- | --- | --- |
| `meta.ts` | identité de l'outil : nom technique, version, clé de traduction, icône, catégorie, matières, activé par défaut | oui |
| `schema.ts` | `schema` (Zod) : les réglages permis ; `defaut()` : les réglages d'un bloc tout juste ajouté | oui |
| `Editor.tsx` | ce que voit l'enseignant dans le studio (`"use client"`). Peut aussi exporter `Reglages` pour le panneau de droite. | oui |
| `Viewer.tsx` | ce que voit l'élève, et l'aperçu | oui |
| `grade.ts` | correction automatique : `grade(props, reponse) → { points, sur }` | si l'outil se corrige seul |

`schema.ts` peut aussi exporter, selon l'outil :

| Export | Rôle |
| --- | --- |
| `schemaReponse` | forme (Zod) de la réponse de l'élève ; obligatoire si l'outil attend une réponse |
| `verifier(props)` | ce qui manque pour publier : une raison (clé `studio.blocs.<cle>.problemes.<raison>`), ou `null` |
| `masquer(props)` | les réglages envoyés à l'élève avant correction, **sans les bonnes réponses** |
| `medias(props)` | les fichiers du stockage utilisés par le bloc (images, vidéos) |

### `meta.ts`

```ts
import { ListChecks } from "lucide-react";
import type { MetaBloc } from "../types";

export const meta: MetaBloc = {
  type: "qcm",             // = nom du dossier
  version: 1,              // à augmenter si le format des réglages change
  cle: "qcm",              // textes : studio.blocs.qcm.nom, .description…
  icone: ListChecks,       // icône Cartabo ou lucide-react
  famille: "questions",    // rangement dans la palette : contenu, questions, documents, programmation, classe
  categorie: "essentiels", // « essentiels » (toutes matières) ou « matiere » (outil de spécialité)
  matieres: "toutes",      // ou ["NSI", "SNT"] : codes des matières qui le proposent
  actifParDefaut: true,    // proposé tant que la direction ne l'a pas désactivé
};
```

### `schema.ts`

```ts
import { z } from "zod";

export const schema = z.object({ question: z.string().max(500), choix: z.array(z.string().max(200)).min(2).max(6) });
export type PropsQcm = z.infer<typeof schema>;
export const defaut = (): PropsQcm => ({ question: "", choix: ["", ""] });
```

Le schéma est **la seule barrière** : tout bloc enregistré passe par lui côté serveur (`validerContenu`). Il faut donc des longueurs maximales partout, aucun HTML libre, et des liens limités à `http(s)`.

### `Editor.tsx` et `Viewer.tsx`

- `Editor` reçoit `EditorProps<P>` : `props`, `onChange(props)`, `langue` (`"fr"` ou `"ar"`, la langue du cours), `onSlash` (à appeler si l'enseignant tape « / » dans un bloc vide) et `autoFocus`.
- `Viewer` reçoit `ViewerProps<P, R>` : `props`, `langue`, `blocId`, et pour un outil à réponse `reponse`, `onReponse(r)` (absent : lecture seule), `corrige` (montrer la correction), `onVerifier` et `onRecommencer` (boutons « Vérifier » et « Réessayer » de l'aperçu). Les boutons tout faits sont dans `blocs/commun.tsx`.
- Fichiers : `useMedias()` (`blocs/medias-contexte.tsx`) donne l'adresse d'un fichier, et dans le studio l'envoi direct vers le stockage ; le bouton `EnvoiMedia` (`blocs/envoi-media.tsx`) fait tout. Un fichier ne passe jamais par l'application.
- `Viewer` : Il ne doit **jamais** injecter de HTML (`dangerouslySetInnerHTML` est interdit) : on rend des éléments React.
- Tous les textes passent par `useTranslations("studio.blocs.<cle>")`, sans aucun texte écrit en dur.
- Sens d'écriture : utiliser `dir="auto"` sur les champs, et les propriétés logiques (`ms-`, `me-`, `ps-`, `start-`).
- Zones tactiles : 44 px minimum (`min-h-11`). Chaque action à la souris doit avoir son équivalent au clavier.

## 2. L'inscrire

1. **`lib/studio/blocs/registre.ts`** : importer `schema`, `defaut` (et `grade`, `schemaReponse`, `verifier`, `masquer`, `medias`) et `meta`, puis ajouter une ligne à `DEFINITIONS` (l'ordre est celui de la palette) :
   ```ts
   { meta: metaQcm, schema: qcm.schema, defaut: qcm.defaut, schemaReponse: qcm.schemaReponse, grade: gradeQcm, verifier: qcm.verifier, masquer: qcm.masquer },
   ```
2. **`lib/studio/blocs/composants.ts`** : ajouter ses composants à `COMPOSANTS` :
   ```ts
   qcm: { Editor: EditorQcm, Viewer: ViewerQcm, Reglages: ReglagesQcm },
   ```

## 3. Les textes (français **et** arabe)

Dans `messages/fr.json` et `messages/ar.json`, sous `studio.blocs.<cle>`, mettre au minimum `nom` et `description`, plus les textes propres à l'outil.

`npm run i18n:verifier` refuse une clé présente dans une seule des deux langues.

## 4. Vérifier

```bash
npm run typecheck && npm run lint && npm run i18n:verifier && npm test
```

`tests/studio-registre.test.ts` vérifie tout seul que chaque outil du registre :
- a un nom technique unique et valide ;
- a des réglages de départ acceptés par son schéma.

Pour un outil corrigé automatiquement, ajouter des tests de `grade` dans `tests/studio-<nom>.test.ts`.

## Ce qu'il ne faut pas faire

- Modifier `components/studio/` pour un outil précis : si l'outil a besoin de quelque chose de nouveau, l'ajouter au contrat (`lib/studio/blocs/types.ts`) pour tous les outils.
- Charger une grosse bibliothèque (moteur Python, éditeur de code…) au premier chargement : l'importer dans `Editor.tsx` et `Viewer.tsx` avec `next/dynamic`, pour que les cours qui n'utilisent pas l'outil restent légers.
- Changer le sens des réglages d'une version publiée sans augmenter `version` : un devoir pointe sur une version figée du cours.
