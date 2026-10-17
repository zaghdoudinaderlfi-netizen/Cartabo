# Prompt Claude Code — Intégrer le moteur des cours HTML de Nadtech dans Cartabo

Copie tout ce qui est sous la ligne dans Claude Code, ouvert sur le dépôt Cartabo. Le dossier `_import/nadtech-moteur-cours/` doit déjà être présent dans le dépôt.

---

Le dossier `_import/nadtech-moteur-cours/` contient le moteur de Nadtech, ma plateforme de cours. Ce moteur transforme une page de cours HTML au moment où l'élève l'ouvre : il masque les corrections et ajoute les outils d'aide (police dys, lecture à voix haute, calculatrice, dictée, consignes découpées PAP), le dépôt de travaux, la sauvegarde de la progression, l'avis de l'élève et l'assistant IA. Lis d'abord `LISEZMOI.md`, `source/docs/creer-un-cours.md` et les deux routes `source/app/cours/[fichier]/route.ts` et `source/app/api/cours/[id]/html/route.ts`.

**Objectif** : que mes cours HTML Nadtech fonctionnent dans Cartabo avec tous leurs outils, adaptés au modèle multi-établissement de Cartabo.

## Règles

- **Travail par phases** : arrêt à la fin de chacune, avec un résumé et la rubrique « Comment tester » en étapes simples. J'écris « VALIDÉ » pour continuer.
- **Migrations Prisma additives uniquement** : montre-moi le SQL avant de l'appliquer.
- **Secrets** : ne lis jamais `.env`. Les nouvelles variables vont dans `.env.example`, avec une valeur factice.
- **Copie, n'invente pas** : reprends le code de Nadtech en l'adaptant (noms des modèles, rôles, établissement). Ne réécris pas les widgets de zéro.
- **Bilingue** : français et arabe pour les textes des widgets, quand c'est raisonnable.
- **Charte** : couleurs Cartabo et icônes Cartabo dans les boutons ajoutés.
- **Déploiement** : quand une phase est validée et que le build passe, fusionne dans `main`.

## PHASE 0 — Audit (lecture seule)

Écris `docs/moteur-cours/AUDIT.md`. Ce document doit répondre aux points suivants :
1. Pour chaque fonction `injecter…` et pour chaque route API du moteur : ce dont elle dépend (modèles Prisma, champs, routes, bucket Supabase, variables d'environnement).
2. L'équivalent dans Cartabo : existe déjà, à créer, ou à adapter. Par exemple, `confortPoliceAdaptee` et `consignesDecoupees` dans Nadtech face au profil d'aménagements de Cartabo.
3. **La sécurité, point important.** Dans Nadtech, les pages HTML sont écrites par moi seul. Elles sont donc servies sur le même domaine que l'application, avec la session de l'élève. Dans Cartabo, n'importe quel enseignant de n'importe quel établissement pourra envoyer du HTML. Une page servie sur le même domaine pourrait alors lire la session d'un élève ou agir à sa place (faille XSS). Propose la solution la plus simple et sûre. Je pense à deux niveaux :
   - **Niveau A, « Bibliothèque Nadtech officielle »** : seules les pages ajoutées par l'administrateur de la plateforme (moi) sont servies comme dans Nadtech, avec tous les outils.
   - **Niveau B, « HTML des enseignants »** : les pages envoyées par les enseignants sont servies depuis une autre origine, ou dans une `iframe sandbox="allow-scripts"` sans `allow-same-origin`. Les widgets (dépôt, progression) communiquent alors avec l'application par `postMessage`, avec vérification de l'origine.
4. Le stockage : dans Nadtech, les comptes-rendus sont dans un bucket **public**. Dans Cartabo, il faut un bucket **privé**, lu par URL signée de courte durée.

Liste aussi tes questions.

**STOP.**

## PHASE 1 — Le moteur sans base de données

- Copie `lib/cours-interactif.ts`, `lib/confort-lecture.ts`, `lib/cours-mode-jour.ts` et leurs petites dépendances (`fichiers`, `groupes`, `appareil`) dans `lib/cours-html/`.
- Adapte les imports.
- **Garde les fonctions pures** (HTML en entrée, HTML en sortie).
- Ajoute des tests unitaires qui vérifient au minimum :
  - les corrections sont retirées quand elles ne sont pas autorisées ;
  - chaque widget est bien injecté avant `</body>` ;
  - une page sans `</body>` ne plante pas.
- Copie aussi `scripts/verifier-cours.ts`, `scripts/generer-mode-jour.py` et `docs/creer-un-cours.md`, adaptés à Cartabo.

**Critères d'acceptation** :
- les tests passent ;
- le build passe ;
- rien n'est encore visible pour les utilisateurs.

**STOP.**

## PHASE 2 — Servir un cours HTML (niveau A)

- **Modèle** : un « Cours HTML » rattaché à un cours Cartabo. Il contient le fichier HTML (Supabase Storage, bucket privé), la correction visible (oui/non), le dépôt activé (oui/non), la date limite et le copier-coller autorisé (oui/non). Utilise un modèle existant s'il convient ; sinon, migration additive.
- **Route** : une route sert la page, sur le modèle de `app/cours/[fichier]/route.ts`, en appliquant les mêmes injections dans le même ordre.
- **Contrôles d'accès** : seuls ont accès l'élève de la classe à qui le cours est assigné, l'enseignant propriétaire et la direction de l'établissement.
- **Réglages élève** : les réglages de confort et l'aménagement « consignes découpées » viennent du profil d'aménagements de l'élève dans Cartabo. Les consignes découpées ne s'appliquent qu'aux élèves concernés.
- **Super-administrateur** : un écran pour envoyer une page HTML dans la « Bibliothèque Nadtech » et la rendre disponible aux établissements que je choisis.

**Critères d'acceptation** :
- j'envoie ma page `nadtech-nsi-ch1-arithmetique-variables.html` ;
- un élève de test l'ouvre avec tous les outils d'aide ;
- la correction reste cachée tant que « Corrigé visible » est désactivé ;
- un élève d'un autre établissement reçoit une erreur 404.

**STOP.**

## PHASE 3 — Dépôt, progression et avis

- Porte les routes `progression`, `comptes-rendus` (dépôt, fichiers, aperçu HTML) et `cours-feedback`, en les adaptant aux modèles Cartabo (devoir, rendu, fichiers de rendu) s'ils existent.
- Les fichiers passent directement du navigateur vers Supabase, par URL signée : pas de passage par une fonction Vercel.
- L'enseignant voit les rendus dans la même page « Rendus » que les autres devoirs de Cartabo.

**Critères d'acceptation** :
- un élève répond, recharge la page et retrouve ses réponses ;
- il dépose un fichier de 10 Mo ;
- je vois son rendu, je le note et je le lui renvoie.

**STOP.**

## PHASE 4 — HTML des enseignants (niveau B)

- Un enseignant peut envoyer sa propre page HTML (2 Mo maximum).
- La page est servie selon la solution sûre validée en phase 0 : autre origine ou iframe isolée. Les outils d'aide restent disponibles, avec le dépôt et la progression transmis par `postMessage`.
- **Test de sécurité** : une page piégée qui tente de lire `document.cookie`, `window.parent.document` ou d'appeler `/api/auth/session` doit échouer.

**STOP.**

## PHASE 5 — Facultatif : tuteur IA et présence

- Porte `tuteur-ia` uniquement si une clé API est configurée ; sinon, le bouton est masqué. Aucune donnée nominative d'élève ne doit être envoyée à l'IA.
- Porte le battement de présence seulement si Cartabo n'a pas déjà son propre système.

**STOP.**

**Commence par la PHASE 0 uniquement.**
