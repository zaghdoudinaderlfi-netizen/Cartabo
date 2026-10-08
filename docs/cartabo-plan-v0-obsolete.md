# Cartabo — plan de la phase 1

Audit réalisé le 8 octobre 2026 sur `main` (commit `4d6bdad`), sans modifier de code.
Branche de travail : `cartabo`. Tag de sauvegarde : `nadtech-v1` (créé en local, **pas encore poussé**).

**Statut : en attente de validation.** Rien n'est commencé tant que les questions de la section 9 n'ont pas de réponse.

---

## 1. Ce que l'audit a trouvé

### 1.1 Base de données — point bloquant

| Constat | Source |
|---|---|
| Sur Vercel, `DATABASE_URL` et `DIRECT_URL` sont **une seule et même variable partagée entre Production et Preview**. | `vercel env ls` |
| Le `.env` local vise le projet Supabase `peld…` (pooler `aws-1-eu-central-1`, ports 6543 / 5432). | `.env` (hôtes lus, pas les secrets) |
| Il n'existe aucune autre configuration de base dans le dépôt. `ETAT.md` (2 juillet) montre des migrations appliquées depuis ce Codespace directement sur cette base. | `ETAT.md` |

Conclusion : **le Codespace vise très probablement la base de production**, et un déploiement Preview de la branche `cartabo` appliquerait les migrations Cartabo à la production (`build` = `prisma migrate deploy && next build`).

Conséquences tant qu'une base de développement séparée n'existe pas :
- aucune commande `prisma migrate dev` / `migrate deploy` / `db push` ne sera lancée ;
- aucun script de données ne sera exécuté ;
- la branche `cartabo` ne sera pas poussée.

Les étapes 0 à 7 ci-dessous supposent une base de développement dédiée (voir question Q1).

### 1.2 Stack réelle

Next.js 15.5 (App Router), React 19, TypeScript 6, Tailwind 3, Prisma 7.8 (adaptateur `pg`), NextAuth 5 beta (JWT), Supabase (Postgres + stockage), PWA (`next-pwa`), notifications push, Gemini pour le tuteur IA. Pas de tests automatisés (`npm test` est un échec volontaire) : la vérification repose sur `lint`, `build` et un parcours manuel.

### 1.3 Rôles et accès aujourd'hui

- `Role` = `PROF | ELEVE | COLLEGUE`. 73 tests `role === / !==` répartis dans 25 fichiers.
- `PROF` est administrateur global de tout Nadtech (toutes classes, tous élèves, `/prof/admin`).
- `COLLEGUE` ne passe aucun test `role === "PROF"` ; il est borné à `Classe.collegues` par `lib/acces-prof.ts`.
- `auth.config.ts` ne protège que `/prof` et `/eleve`. Tout le reste est public.
- **Piège** : un rôle qui n'est ni `PROF` ni `ELEVE` est renvoyé de `/prof` vers `/eleve`, puis de `/eleve` vers `/prof` : boucle de redirection infinie pour tout nouveau rôle. `app/page.tsx`, `app/connexion/page.tsx` et `app/inscription/page.tsx` envoient aussi tout « non élève » vers `/prof`.
- La session JWT porte `id, role, doitChangerMdp, isDemo, appareil`. Le middleware n'a pas accès à la base.

### 1.4 Mode démo

- Toute Server Action d'un compte `isDemo` est bloquée dans `auth.config.ts` (en-tête `next-action`), sur toutes les routes couvertes par le middleware : les nouveaux espaces en héritent sans rien faire.
- Les routes `/api/*` sont hors middleware : chaque route qui écrit doit appeler `reponseDemoBloquee()` (`lib/demo-guard.ts`).
- Les lectures démo sont filtrées dans les requêtes (`estDemo` sur `Classe`).
- Le fournisseur de connexion « demo » n'accepte que deux comptes fixes, `ELEVE` et `PROF`.

### 1.5 Ce qui existe déjà pour les modules demandés

| Sujet | Existant | Réutilisable ? |
|---|---|---|
| Appel | `RappelAppelPopup` : simple rappel quotidien en `localStorage`, aucune donnée. | Le popup gagne un bouton « Faire l'appel ». Pas de modèle à réutiliser. |
| Présence | `lib/presence.ts` + battement de cœur : présence **en ligne**, pas présence en classe. | Le motif de liste d'élèves par classe est repris ; l'indicateur « en ligne » peut s'afficher à côté de l'appel. |
| Assiduité | `EntreeSuivi.assiduite` : note en étoiles 0-5 du suivi oral. | Non : ce n'est pas un registre d'absences. Laissé intact. |
| Notes | `EvaluationOrale` (grilles), note orale /20 par trimestre (`lib/suivi-oral.ts`), étoiles des comptes rendus. `app/eleve/notes` affiche tout cela. | La page est conservée ; une section « Notes par matière » s'ajoute au-dessus. |
| Trimestres | `CycleTrimestre` : verrou global unique « note orale visible ou non », sans dates ni établissement. `enum Trimestre` (T1-T3) calculé depuis la date. | Non pour les bulletins (voir 3.4). Laissé intact. |
| Aménagements PAP | Champs sur `User` (`tempsMajoreMultiplicateur`, `consignesDecoupees`, `pasDeSignalementOrthographe`), édités dans `/prof/admin`. | Inchangés. Jamais exposés au parent ni à la vie scolaire en phase 1. |
| Import | `lib/import-eleves.ts` (pur) + `lib/import-eleves-serveur.ts`. Colonnes Nom / Prénom, identifiant généré, mot de passe temporaire. | Oui, généralisé (voir 4.2). |
| PDF | Aucune bibliothèque PDF. Impression navigateur (`@media print` dans `globals.css`, `imprimer-fiche-bouton.tsx`). | Oui pour le bulletin (voir Q5). |
| Matières | `enum Matiere` = `TECHNOLOGIE | SNT | NSI`, lié au niveau par `MATIERE_PAR_NIVEAU` (un niveau = une matière). | Reste propre à Nadtech. Les matières scolaires de Cartabo sont un nouveau modèle. |

### 1.6 Points fragiles repérés

1. `Record<Niveau, …>` (4 dans `lib/classes-constants.ts`) et `Record<Role, …>` (3 dans `app-shell.tsx`) : ajouter une valeur d'enum casse la compilation tant qu'ils ne sont pas complétés.
2. `MATIERE_PAR_NIVEAU[niveau]` est utilisé dans 9 fichiers. Pour un nouveau niveau la valeur serait `undefined`, et Prisma **ignore** un filtre `matiere: undefined` : un élève de 6ème verrait potentiellement du contenu non filtré par matière. À traiter explicitement.
3. PostgreSQL : une valeur ajoutée à un enum ne peut pas être utilisée dans la même transaction. Les ajouts d'enum et le rattachement des données doivent être séparés.
4. Toutes les requêtes Nadtech sont globales (pas de notion d'établissement).

---

## 2. Principes retenus

1. **Nadtech reste mono-établissement en phase 1.** Les requêtes Nadtech existantes ne sont pas réécrites. L'isolement par établissement s'applique strictement à tout ce qui est nouveau.
2. **`PROF` garde son sens actuel** (administrateur global de Nadtech). Aucun test `role === "PROF"` n'est élargi.
3. **Les enseignants créés par une direction reçoivent le rôle `COLLEGUE`**, déjà borné aux classes confiées. Le rattachement prof ↔ classe de Cartabo alimente `Classe.collegues`. (Voir Q3.)
4. **Les nouveaux droits passent par un module dédié**, `lib/acces-cartabo.ts`, sur le modèle de `lib/acces-prof.ts`.
5. **L'établissement n'est pas mis dans le JWT.** Il est lu en base à chaque requête (mis en cache par requête avec `cache()` de React) : pas de session périmée, contrôle serveur systématique.
6. **Un `etablissementId` nul ne casse rien** : Nadtech fonctionne comme avant ; les pages Cartabo affichent un état vide « compte non rattaché à un établissement ».

---

## 3. Modèle de données

Toutes les migrations sont additives : nouvelles tables, colonnes nullables, valeurs d'enum ajoutées. Aucune suppression, aucun renommage.

### 3.1 Enums

```prisma
enum Role   { PROF ELEVE COLLEGUE  + DIRECTION VIE_SCOLAIRE PARENT }

enum Niveau { TROISIEME SECONDE PREMIERE
              + PETITE_SECTION MOYENNE_SECTION GRANDE_SECTION
              + CP CE1 CE2 CM1 CM2
              + SIXIEME CINQUIEME QUATRIEME TERMINALE }

enum TypeEtablissement { ECOLE COLLEGE LYCEE GROUPE_SCOLAIRE }
enum TypeAbsence       { ABSENCE RETARD }
enum StatutAbsence     { NON_JUSTIFIEE EN_ATTENTE JUSTIFIEE }
enum StatutNote        { NOTEE ABSENT DISPENSE NON_RENDU }
```

Les nouvelles valeurs de `Niveau` s'ajoutent à la fin de l'enum en base (l'ordre d'affichage est géré dans le code, pas par l'ordre de l'enum).

### 3.2 Établissement et structure

| Modèle | Champs principaux | Remarques |
|---|---|---|
| `Etablissement` | `nom`, `type`, `ville`, `pays`, `logoUrl?`, `estDemo`, `moduleNadtechActif` | `moduleNadtechActif` décide si « Espace cours » est proposé. |
| `AnneeScolaire` | `etablissementId`, `libelle` (« 2026-2027 »), `dateDebut`, `dateFin`, `courante` | L'« année scolaire en cours » est la ligne `courante = true`. `Classe.anneeScolaire` (texte) reste tel quel. |
| `Periode` | `anneeScolaireId`, `nom`, `ordre`, `dateDebut`, `dateFin`, `cloturee` | Trimestres ou semestres du bulletin. |
| `MatiereScolaire` | `etablissementId`, `nom`, `code?`, `coefficientDefaut`, `matiereNadtech Matiere?` | Nouveau modèle ; l'enum `Matiere` n'est pas touché. Le lien optionnel permet de relier « NSI » à l'Espace cours. |
| `Enseignement` | `classeId`, `matiereScolaireId`, `profId`, `coefficient?` | Rattachement prof ↔ classe ↔ matière. Unique sur le triplet. |
| `LienParentEleve` | `parentId`, `eleveId`, `lien?` | Unique sur la paire. |
| `User` | `+ etablissementId?` | Colonne nullable + index. |
| `Classe` | `+ etablissementId?`, `+ anneeScolaireId?` | Colonnes nullables + index. |

### 3.3 Absences et retards

| Modèle | Champs principaux |
|---|---|
| `Appel` | `etablissementId`, `classeId`, `enseignementId?`, `profId`, `date`, `heureDebut`, `heureFin?`, `valideLe?` — unique `(classeId, date, heureDebut)` |
| `Absence` | `etablissementId`, `eleveId`, `appelId?`, `type`, `debut`, `fin?`, `minutesRetard?`, `statut`, `motif?`, `saisieParId`, `justifieeParId?`, `justifieeLe?` |

`appelId` est nullable : la vie scolaire peut saisir une absence hors appel (journée entière, appel téléphonique d'un parent).

### 3.4 Notes et bulletins

| Modèle | Champs principaux |
|---|---|
| `Evaluation` | `enseignementId`, `periodeId`, `titre`, `date`, `bareme` (20 par défaut), `coefficient`, `publiee` |
| `Note` | `evaluationId`, `eleveId`, `valeur?`, `statut`, `commentaire?` — unique `(evaluationId, eleveId)` |
| `AppreciationBulletin` | `periodeId`, `eleveId`, `enseignementId?` (nul = appréciation générale), `texte`, `auteurId` |

Pourquoi ne pas réutiliser `CycleTrimestre` : il est global, sans dates, sans établissement, et sert de verrou à la note orale Nadtech. Y greffer les bulletins changerait le comportement de `/eleve/notes` pour les élèves actuels. `Periode` est donc un modèle distinct ; `CycleTrimestre`, `/prof/trimestre` et la note orale restent inchangés.

Moyennes : calculées à la lecture dans `lib/notes.ts` (moyenne pondérée par coefficient et ramenée sur 20, `ABSENT` / `DISPENSE` exclus, `NON_RENDU` selon Q6). Rien n'est stocké tant qu'une période n'est pas clôturée.

### 3.5 Cahier de textes

| Modèle | Champs principaux |
|---|---|
| `SeanceCahier` | `enseignementId`, `date`, `contenu` (texte), `coursId?`, `auteurId` |
| `TravailAFaire` | `enseignementId`, `seanceId?`, `donneLe`, `pourLe`, `description`, `coursId?` |

`coursId` optionnel : un prof peut pointer vers un cours Nadtech depuis une séance ou un devoir. Le nom `TravailAFaire` évite la confusion avec l'ancienne table `Devoir` supprimée en septembre.

### 3.6 Migrations prévues

| # | Migration | Contenu |
|---|---|---|
| 1 | `cartabo_enums` | Ajout des valeurs à `Role` et `Niveau`. Seule, pour respecter la contrainte PostgreSQL. |
| 2 | `cartabo_etablissement` | `Etablissement`, `AnneeScolaire`, `Periode`, `MatiereScolaire`, `Enseignement`, `LienParentEleve`, colonnes nullables sur `User` et `Classe`. |
| 3 | `cartabo_absences` | `Appel`, `Absence`. |
| 4 | `cartabo_notes` | `Evaluation`, `Note`, `AppreciationBulletin`. |
| 5 | `cartabo_cahier_textes` | `SeanceCahier`, `TravailAFaire`. |

Le rattachement à « LFI Sousse » n'est **pas** dans une migration : c'est un script séparé, `scripts/cartabo-rattacher-lfi-sousse.ts`, idempotent, en simulation par défaut (`--appliquer` pour écrire), qui affiche l'hôte de la base visée et demande confirmation. Il crée l'établissement « LFI Sousse » s'il n'existe pas, puis remplit `etablissementId` uniquement là où il est nul, en ignorant les comptes `isDemo` et les classes `estDemo`.

---

## 4. Code

### 4.1 Accès et sécurité

| Fichier | Rôle |
|---|---|
| `lib/roles.ts` (nouveau, sans dépendance serveur) | `accueilDuRole(role)` : `/prof`, `/eleve`, `/direction`, `/vie-scolaire`, `/parent`. Utilisé par `auth.config.ts`, `app/page.tsx`, `app/connexion/page.tsx`, `app/inscription/page.tsx`. Supprime la boucle de redirection. |
| `lib/etablissement.ts` (nouveau, `server-only`) | `etablissementCourant()` : `user.etablissementId ?? user.classe.etablissementId`. `filtreEtablissement()` pour les `where` Prisma. `exigerEtablissement()` qui lève si nul. |
| `lib/acces-cartabo.ts` (nouveau, `server-only`) | `accesDirection()`, `accesVieScolaire()`, `accesParent()` (renvoie les `eleveIds` liés), `accesEnseignant()` (renvoie les `enseignementIds`), `peutVoirEleve(acces, eleveId)`. Chaque fonction vérifie la session, l'établissement et `isDemo`. |
| `auth.config.ts` | Trois préfixes protégés de plus. Redirections via `accueilDuRole`. Changement de mot de passe provisoire imposé aussi aux nouveaux rôles. Le comportement pour `PROF`, `ELEVE`, `COLLEGUE` est strictement conservé. |
| `types/next-auth.d.ts` | Aucun changement (le type `Role` vient de Prisma). |

Règles appliquées à chaque page et action nouvelle :
- la garde est appelée **dans** la page ou l'action, jamais seulement dans le layout ou le menu ;
- tout identifiant reçu du client (`eleveId`, `classeId`, `evaluationId`…) est revérifié contre l'établissement et le périmètre de l'appelant ;
- un parent ne lit que ses enfants liés ; un élève que lui-même ; un enseignant que ses enseignements ; vie scolaire et direction que leur établissement ;
- les écritures refusent `isDemo` explicitement, en plus du filet du middleware ;
- les aménagements PAP ne sont sélectionnés par aucune requête Cartabo.

### 4.2 Import des comptes

`lib/import-eleves.ts` reste tel quel pour `/prof/admin`. Ajouts :
- `lib/import-comptes.ts` (pur) : réutilise `analyserLignesImport` et `genererIdentifiantsUniques`, ajoute la détection de colonnes optionnelles (classe, email, rôle, identifiant de l'enfant pour un parent) ;
- `lib/import-comptes-serveur.ts` : création par rôle, toujours avec `etablissementId`, mot de passe temporaire et `doitChangerMdp: true`.

`genererMdpTemporaire()` utilise `Math.random()` : la version Cartabo utilisera `crypto.randomInt`, sans modifier la fonction existante (voir Q8).

### 4.3 Navigation et AppShell

- `AppShell` : `Role` étendu aux trois nouveaux rôles, trois `Record<Role, …>` complétés, trois listes de menu ajoutées. Pas de réécriture.
- `NavItem` gagne un champ optionnel `groupe`. Les entrées Nadtech actuelles (Mes cours, Quiz, Fiches, TP, Casier, Logiciels, Certification, Comptes-rendus, Statistiques, Oral, Outils…) sont regroupées sous un intitulé repliable **« Espace cours »**, ouvert par défaut. Mêmes liens, mêmes pages, mêmes URL.
- Entrées ajoutées — prof : Appel, Notes, Cahier de textes. Élève : Absences, Cahier de textes (Mes notes existe déjà).
- Les liens Pronote et Padlet sont propres au LFI : ils ne s'affichent que si l'établissement est LFI Sousse ou si le compte n'a pas d'établissement (comportement actuel conservé).

### 4.4 Routes

**Direction — `app/direction`**
- `/direction` tableau de bord (effectifs, absences du jour, périodes)
- `/direction/etablissement` fiche, années scolaires, périodes
- `/direction/classes` classes et niveaux (réutilise `classe-form.tsx` et `lib/classes.ts`)
- `/direction/matieres`
- `/direction/enseignements` rattachement profs ↔ classes ↔ matières
- `/direction/comptes` création, import, liaison parent ↔ élève, réinitialisation de mot de passe
- `/direction/bulletins` bulletins par classe et par période
- `/direction/profil`

**Vie scolaire — `app/vie-scolaire`**
- `/vie-scolaire` absences et retards du jour, appels non faits
- `/vie-scolaire/absences` liste filtrable, justification, saisie manuelle
- `/vie-scolaire/eleves/[id]` historique d'un élève
- `/vie-scolaire/profil`

**Parent — `app/parent`**
- `/parent` choix de l'enfant, résumé
- `/parent/[eleveId]/absences`, `/notes`, `/bulletins`, `/cahier-de-textes`
- `/parent/profil`

**Prof (ajouts) — `app/prof`**
- `/prof/appel` et `/prof/appel/[classeId]`
- `/prof/notes`, `/prof/notes/[enseignementId]`, `/prof/notes/evaluation/[id]`
- `/prof/cahier-de-textes` et `/prof/cahier-de-textes/[enseignementId]`

**Élève (ajouts) — `app/eleve`**
- `/eleve/absences`
- `/eleve/cahier-de-textes`
- `/eleve/notes` : section « Notes par matière » et lien vers les bulletins, au-dessus des sections actuelles

**Bulletin** : `/bulletin/[eleveId]/[periodeId]`, page imprimable protégée par sa propre garde (élève concerné, parent lié, enseignant de la classe, vie scolaire, direction).

### 4.5 Composants réutilisés

`AppShell`, `NavGlassList`, `DemoBanner`, `PageTransition`, `ThemeToggle`, `AvatarDisplay`, composants de `components/ui`, classes utilitaires (`page-title`, `section-title`, `card-hard`, `item-arcade`, `btn-primary`), `classe-form.tsx`, la modale d'import de `/prof/admin` (extraite en composant partagé sans changer son comportement), `ChangerMdpForm`, `lib/notifications.ts` (notification à l'élève et au parent pour une note publiée ou une absence), styles d'impression existants.

### 4.6 Identité visuelle

Sur la branche `cartabo` uniquement : titre et métadonnées dans `app/layout.tsx`, `public/manifest.webmanifest`, logo de l'en-tête dans `app-shell.tsx`, page d'accueil (`components/landing`). « Nadtech » reste le nom du module (« Espace cours Nadtech »). Le logo Cartabo sera un SVG simple à valider (voir Q7). Les e-mails `@nadtech-demo.invalid` et `lib/demo-constants.ts` ne changent pas.

### 4.7 Données de démonstration

`prisma/seed-cartabo.ts` + script `npm run seed:cartabo`. Crée un établissement « Collège Démo Cartabo » (`estDemo`), une année, trois périodes, une classe de 5ème, quatre matières, deux enseignants, six élèves, un parent lié à deux élèves, un compte direction, un compte vie scolaire, des évaluations, des notes, des absences et quelques séances. Tout par `upsert`. `prisma/seed-demo.ts` n'est pas touché. Le script refuse de s'exécuter si l'hôte de la base est celui de la production, sauf option explicite.

---

## 5. Ordre des étapes

Un commit par étape. Après chacune : `npm run lint`, `npm run build`, puis parcours manuel de `/prof`, `/eleve`, un cours, un quiz et le mode démo.

| # | Étape | Livrable |
|---|---|---|
| 0 | **Préalables** | Base de développement confirmée, `.env` du Codespace pointé dessus, `prisma migrate status` vérifié. |
| 1 | **Socle** | Migrations 1 et 2. `lib/roles.ts`, `lib/etablissement.ts`, `lib/acces-cartabo.ts`. `Record` complétés, garde sur `MATIERE_PAR_NIVEAU`. `auth.config.ts`. Layouts vides des trois espaces. Script de rattachement LFI Sousse (exécuté en dev seulement). Aucun changement visible pour Nadtech. |
| 2 | **Module 6 — Espace cours** | Regroupement du menu, identité Cartabo. Fait tôt car il ne touche pas aux données et fixe la navigation pour la suite. |
| 3 | **Module 1 — Structure** | `/direction` : établissement, années, périodes, classes, matières, enseignements. |
| 4 | **Module 2 — Comptes** | Création, import, liaison parent ↔ élève. Seed Cartabo. |
| 5 | **Module 3 — Absences** | Migration 3. Appel prof, vie scolaire, vues élève et parent. |
| 6 | **Module 4 — Notes** | Migration 4. Évaluations, saisie, moyennes, bulletin imprimable. |
| 7 | **Module 5 — Cahier de textes** | Migration 5. Saisie prof, vues élève et parent. |

`ETAT.md` est complété à la fin de chaque module, dans le style existant (fait / partiel / reste à faire).

---

## 6. Risques

| Risque | Gravité | Parade |
|---|---|---|
| Migration appliquée à la production par un déploiement Preview ou depuis le Codespace | Critique | Étape 0 bloquante. Aucun `git push` de `cartabo` avant confirmation. |
| Boucle de redirection pour les nouveaux rôles | Élevée | `accueilDuRole` dès l'étape 1, testé avec un compte de chaque rôle. |
| Un nouveau rôle hérite de droits prof par un test « pas élève » | Élevée | Les tests `!== "ELEVE"` ont été relus un par un : tous refusent l'accès, sauf les trois redirections « sinon `/prof` », corrigées à l'étape 1. Les autres tests de rôle (73 au total, 25 fichiers) n'ont été que recensés : ils seront relus un par un à l'étape 1, avant la migration des enums. |
| Élève d'un nouveau niveau voyant du contenu Nadtech non filtré (`matiere: undefined`) | Élevée | `MATIERE_PAR_NIVEAU` devient partiel et les 9 appelants renvoient une liste vide quand la matière est absente. |
| Un enseignant d'un autre établissement voit des données Nadtech du LFI | Élevée | Jamais de rôle `PROF` créé par une direction. Espace cours masqué si `moduleNadtechActif` est faux. Reste une limite connue : le contenu Nadtech global (cours, quiz) n'est pas cloisonné (voir Q3). |
| Fuite de données entre établissements dans les nouveaux modules | Élevée | `etablissementId` sur chaque table racine, garde dans chaque page et action, revérification de tout identifiant reçu. |
| Compte démo qui écrit via une nouvelle route API | Moyenne | Peu de routes API prévues (Server Actions privilégiées) ; chacune appelle `reponseDemoBloquee()`. |
| Valeurs d'enum impossibles à retirer | Moyenne | Listes de `Role` et `Niveau` validées avant la migration 1 (Q4). |
| Régression silencieuse faute de tests | Moyenne | Parcours manuel après chaque étape ; petites étapes ; un commit par étape pour pouvoir revenir en arrière. |
| Fusion ultérieure dans `main` appliquant cinq migrations à la production | Moyenne | Toutes additives et sans réécriture de table. Sauvegarde Supabase recommandée avant la fusion, que tu feras toi-même. |

---

## 7. Hors périmètre

Emploi du temps, messagerie, classe à distance, statistiques avancées, finances. Par conséquent l'appel se fait par classe et créneau saisi à la main, sans emploi du temps pour le préremplir.

Non prévu non plus en phase 1 : cloisonnement par établissement des données Nadtech existantes, justification d'absence déposée par le parent, compétences et évaluation sans note, extension du bouton « Voir la démo » aux nouveaux rôles.

---

## 8. Ce qui ne change pas

Schéma existant (aucune table, colonne ni valeur d'enum retirée ou renommée), `prisma/seed.ts`, `prisma/seed-demo.ts`, connexion et limitation des tentatives, inscription par code de classe, validation des inscriptions, comptes démo, `CycleTrimestre` et la note orale, aménagements PAP, toutes les URL `/prof/*` et `/eleve/*` existantes.

---

## 9. Questions à trancher avant de commencer

**Q1 — Base de développement (bloquant).** Peux-tu créer une base séparée (nouveau projet Supabase ou branche Supabase), puis :
- mettre ses URL dans les variables **Preview** de Vercel, en séparant `DATABASE_URL` et `DIRECT_URL` qui sont aujourd'hui partagées avec Production ;
- me donner ses URL pour le `.env` du Codespace ?

Peux-tu aussi confirmer que le projet Supabase `peld…` du `.env` actuel est bien la production ?

**Q2 — Tag.** `nadtech-v1` est créé en local. Je le pousse (`git push origin nadtech-v1`) ? Un tag ne déclenche pas de déploiement Vercel.

**Q3 — Enseignants des autres établissements.** D'accord pour qu'ils soient créés en `COLLEGUE` (jamais `PROF`), et pour que le contenu Nadtech reste celui du LFI en phase 1, masqué aux établissements sans `moduleNadtechActif` ?

**Q4 — Listes d'enum définitives.** Les 12 niveaux ajoutés en 3.1 te conviennent-ils (maternelle en trois sections, pas de niveaux post-bac) ? Les valeurs ne pourront pas être retirées ensuite.

**Q5 — Bulletin PDF.** Je recommande une page imprimable (« Enregistrer en PDF » du navigateur), cohérente avec les fiches de révision et sans nouvelle dépendance. L'alternative est un vrai fichier PDF généré côté serveur (`@react-pdf/renderer`), plus lourd. Laquelle ?

**Q6 — Règles de calcul.** Moyenne générale = moyenne des moyennes de matière pondérée par le coefficient de la matière ? Un travail non rendu compte-t-il zéro ou est-il exclu ?

**Q7 — Logo Cartabo.** As-tu un logo, ou je propose un SVG simple (cartable stylisé) à valider ?

**Q8 — Mots de passe temporaires.** Le format actuel fait 8 chiffres tirés avec `Math.random()`. D'accord pour un tirage cryptographique dans les nouveaux imports, sans toucher à l'existant ?

**Q9 — Rattachement LFI Sousse en production.** Le script ne sera lancé qu'en développement. Son exécution en production reste une décision à toi, au moment de la fusion. D'accord ?
