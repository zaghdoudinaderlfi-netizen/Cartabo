# Icônes Cartabo, messages et notifications : audit et plan

Chantier ouvert le 11 octobre 2026. Ce document contient l'audit de départ et l'ordre des travaux. Il sera tenu à jour étape par étape.

Règles : migrations **additives uniquement**, aucune donnée existante modifiée, aucun secret dans le code.

État : **les sept étapes sont faites en local le 11 octobre 2026 (commits locaux, non poussés). Deux migrations additives sont appliquées à la base de développement seulement.**

### Ce qui est fait

- **Icônes** : jeu Cartabo installé, 34 fichiers passés à `<Icon>`, émoji de l'interface retirés (pense-bête, choix de l'appareil, installation, avatar). `lucide-react` reste pour les icônes sans équivalent (`docs/design-cartabo.md`, section 7).
- **Modèle** : la table `Notification` existante est étendue (`titre`, `corps`, `priorite`, `luLe`, `nombre`, cinq types, deux index) ; tables `NotificationPreference` et `Annonce` ; `TravailAFaire.rappelLe` ; `ParticipantDiscussion.nonLus`.
- **Service** : `notify(userIds, charge)` dans `lib/notifications.ts` — préférences, priorité, regroupement sur dix minutes, push avec étiquette, email. Branché sur : message, note, absence ou retard (urgente), devoir donné, rappel de la veille, cours publié, bulletin (clôture du trimestre, importante), annonce, signalement d'un message.
- **Annonces** : nouveau module — `/direction/annonces` pour écrire (public, classe, priorité), `/annonces` pour lire.
- **Interface** : `NotificationsProvider` (30 s, retour sur l'onglet, signal du service worker), cloche et centre (380 px sur ordinateur, plein écran sur téléphone), toast, bandeau prioritaire, badges du menu et de la barre du bas, titre et favicon de l'onglet, pastille de l'application, page `/notifications/reglages`.
- **Push** : icône et badge refaits avec le nouveau logo, étiquette par discussion, clic qui ramène l'onglet, carte d'explication sur l'accueil, guide iPhone.
- **Messagerie** : compteur par discussion, séparateur « Nouveaux messages », envoi optimiste (« Envoi… » puis « Envoyé »), zone de saisie collée au-dessus de la barre du bas.

### Écarts avec la demande

- **Rappel des devoirs** : la veille à 17 h (heure de Tunis), pas « 24 h avant » à l'heure près — une tâche planifiée quotidienne (`vercel.json`), parce que le forfait gratuit de Vercel n'autorise qu'un passage par jour. Elle exige la variable `CRON_SECRET` dans Vercel ; sans elle, aucun rappel ne part.
- **Devoir donné** : prévenu à la création de la séance seulement ; un devoir ajouté en corrigeant une séance existante ne prévient pas.
- **Bulletin publié** : l'événement est la clôture du trimestre par la direction.
- **« Tout marquer comme lu »** garde les notifications (l'ancien bouton les effaçait).
- **Barre du bas** : trois pages du quotidien, Messages, puis « Plus » (Messages remplace la quatrième page).
- **Une notification déjà regroupée** dans un type que l'utilisateur consulte à ce moment est marquée lue aussitôt arrivée (son badge ne s'affiche pas sur la page ouverte).

### Vérifié

- `npm run typecheck`, `npm run lint`, `npm test` (380 tests), `next build`, `npm run i18n:verifier`, `npm run base:verifier` (toutes les tables protégées).
- Essai à deux comptes dans deux navigateurs, sur le site compilé, base de développement : la direction écrit à l'élève, trois notes sont envoyées par le service, une annonce urgente est publiée. Vu chez l'élève, sur ordinateur et sur téléphone : compteur de la cloche, toast (en bas à droite, en haut sur téléphone), badge du menu sur Messages et sur Notes, badge chiffré et point orange de la barre du bas, titre « (1) Cartabo… », favicon à point, panneau de 380 px, Échap et retour du focus, plein écran sur téléphone, séparateur « Nouveaux messages », envoi optimiste, badge effacé à l'ouverture de la page, bandeau de l'annonce urgente. 27 vérifications sur 27. Captures dans `docs/design/apres/notifications-*.webp`.

### Pas vérifié

- **Le push réel** sur un téléphone (application installée, Android et iPhone), la pastille sur l'icône de l'application et le guide iPhone : impossibles à essayer depuis un navigateur sans écran.
- **Le message envoyé par un professeur à un élève** : dans la base de développement, le professeur n'enseigne pas dans la classe de l'élève ; c'est la direction qui a écrit. Le chemin de code est le même.
- **La note publiée depuis l'écran de saisie** : les trois notes de l'essai sont passées par `notify` directement.
- **L'email des absences** (suppose `RESEND_API_KEY` et une adresse sur le compte du parent), le rappel des devoirs, la notification de cours et celle de bulletin : écrits, compilés, non rejoués.
- **Le thème sombre** : les couleurs sont prévues, l'écran n'a pas été regardé.
- **Le glissement vers le haut** pour fermer un toast : non essayé au doigt.

---

## 1. Ce que l'audit a trouvé

### 1.1 Deux écarts avec la demande

**Une table `Notification` existe déjà.** Elle n'a pas les champs demandés :

| Demandé | Existant | Ce qui est prévu |
| --- | --- | --- |
| `userId` | `destinataireId` | gardé tel quel (le renommer ne serait pas additif) |
| `title`, `body` | `message` (un seul texte) | colonnes `titre` et `corps` ajoutées, facultatives ; les anciennes lignes gardent `message` |
| `link` | `lien` | gardé |
| `priority` | absent | colonne `priorite` ajoutée, `NORMALE` par défaut |
| `readAt` | `lu` (oui / non) | colonne `luLe` ajoutée ; `lu` reste écrit en même temps, pour ne casser aucune lecture |
| type : 7 valeurs | `GENERALE`, `NOTE`, `ABSENCE` | valeurs `MESSAGE`, `DEVOIR`, `BULLETIN`, `ANNONCE`, `COURS` ajoutées à l'énumération ; `GENERALE` reste |
| index `(userId, readAt)`, `(userId, createdAt)` | index sur `destinataireId` | deux index ajoutés |

Créer une seconde table du même nom est impossible ; créer une table parallèle ferait deux sources de vérité. La table existante est donc **étendue**, sans toucher aux lignes en place. Les noms restent en français, comme le reste du schéma.

**`lucide-react` ne peut pas être supprimé.** L'interface utilise 117 icônes lucide dans 63 fichiers ; le jeu Cartabo en compte 30. Environ 40 usages ont une correspondance, les autres non (liste en 1.3). La demande interdit de créer une icône : celles qui manquent restent en lucide en attendant d'être dessinées, et la dépendance reste.

### 1.2 Icônes à remplacer

Correspondances retenues (lucide → Cartabo) :

| lucide | Cartabo | Remarque |
| --- | --- | --- |
| `House` | `accueil` | |
| `NotebookPen` | `cahier-textes` | |
| `ListTodo` | `devoirs` | |
| `GraduationCap` | `notes` | |
| `CalendarX2` | `absences` | |
| `ClipboardCheck`, `ListChecks` (appels) | `appel` | `ListChecks` de la mise en route : pas de correspondance |
| `FileText` (entrée Bulletins) | `bulletins` | `FileText` d'une pièce jointe → `documents` |
| `Library` | `cours` | |
| `CircleHelp` | `quiz` | |
| `FilePenLine` | `fiches` | |
| `MessagesSquare` | `messages` | |
| `Bell` | `notifications` | |
| `User` | `profil` | |
| `School` | `classes` | |
| `BookOpenCheck` | `evaluations` | |
| `ChartColumn`, `BarChart3` | `statistiques` | |
| `Building2` | `etablissement` | |
| `CalendarDays` | `emploi-du-temps` | |
| `Search` | `recherche` | |
| `LogOut` | `deconnexion` | retournée en arabe |
| `Plus` | `ajouter` | |
| `X` | `fermer` | |
| `Menu` | `menu` | |
| `Check` | `valider` | |
| `ChevronRight`, `ChevronLeft`, `ChevronDown` | `chevron` | tournée par CSS ; retournée en arabe |

Fichiers touchés, par zone :

- **Coquille** : `components/nav/app-shell.tsx` (menu, barre mobile, en-tête : 30 icônes), `components/nav/notifications-liste.tsx`, `components/espace/bandeau-demo.tsx`.
- **Tableaux de bord** : `components/tableau/tableau-enseignant.tsx`, `suivi-eleve.tsx`, `blocs-absences.tsx`, `classe-a-distance.tsx` ; `app/(espace)/direction/page.tsx`, `vie-scolaire/page.tsx`.
- **Listes à chevron** : `eleve/casier`, `eleve/fiches`, `enseignant/cours`, `enseignant/fiches`, `enseignant/quiz`, `enseignant/matieres` et `matieres/[matiereId]/oral/[grilleId]` ; `components/cours/liste-cours.tsx`, `components/quiz/liste-quiz.tsx`, `cartes-revision.tsx`.
- **Messagerie** : `app/(espace)/messages/page.tsx`, `components/messagerie/fil.tsx`, `nouvelle-discussion.tsx`, `volet-discussions.tsx`, `joindre-fichiers.tsx`.
- **Fermer / valider / ajouter** : `components/ui/toast.tsx`, `success-burst.tsx`, `install-app-button.tsx`, `install-prompt-popup.tsx`, `pwa-install-prompt.tsx`, `push-notification-prompt.tsx`, `profil/photo-avatar-form.tsx`, `quiz/passer-quiz.tsx`, `fiches/remplir-fiche.tsx`, `espace/outils-accessibilite.tsx`, `enseignant/matieres/[matiereId]/cours` et `quiz/[quizId]`.
- **Pages publiques** : `components/landing/landing-page.tsx`, `landing-header.tsx`, `app/connexion/page.tsx`.
- **Émoji** : `lib/notifications.ts` (titres des push), `lib/messagerie.ts`, `components/pense-bete/pense-bete.tsx`, `components/install-app-button.tsx`, `components/fiches/editeur-fiche.tsx`, `components/avatar/avatar-builder.tsx`, `app/connexion/login-form.tsx` : à relever un par un.
- Aucun sprite hérité de Nadtech ne reste (`public/icons/` n'existe plus).

### 1.3 Icônes sans correspondance (à dessiner)

Elles restent en lucide tant qu'elles ne sont pas dessinées. La liste sera recopiée dans `docs/design-cartabo.md` à la fin de l'étape « icônes ».

- **Menu** : comptes (`Users`), matières (`BookOpen`), demandes et casier (`Inbox`), journal (`ScrollText`), mise en route (`ListChecks`), oral (`Mic`), ressources (`Link2`), aménagements (`Accessibility`), mots de passe (`KeyRound`).
- **Actions** : supprimer (`Trash2`), télécharger (`Download`), envoyer un fichier (`Upload`, `FileUp`), lien externe (`ExternalLink`), monter / descendre (`ArrowUp`, `ArrowDown`), retour (`ArrowLeft`, `ArrowRight`, `CornerUpLeft`), envoyer (`Send`), joindre (`Paperclip`), signaler (`Flag`), nouvelle discussion (`MessageSquarePlus`), voir / masquer (`Eye`, `EyeOff`), enregistrer (`Save`), mélanger (`Shuffle`), tirage (`Dices`), verrou (`Lock`), lieu (`MapPin`), langue (`Languages`), partager (`Share`, `PlusSquare`), téléphone (`Smartphone`).
- **Cours en direct** : caméra (`Video`), raccrocher (`PhoneOff`), main levée (`Hand`), crayon, gomme (`Pencil`, `Eraser`), lecture (`Play`, `Pause`, `PlayCircle`), image (`Image`).
- **États** : rappel (`BellRing`), information, succès, erreur (`Info`, `CheckCircle2`, `XCircle`, `Circle`, `CheckCheck`), calendrier (`CalendarPlus`, `CalendarCheck2`, `CalendarClock`), rapide (`Zap`), outils (`Wrench`), bouclier (`ShieldCheck`).
- **Outils de confort et éditeur de fiches** : `ALargeSmall`, `Delete`, `Keyboard`, `Sparkles`, `Calculator`, `Contrast`, `Minus`, `MoveHorizontal`, `Volume2`, `CheckSquare`, `CircleDot`, `MousePointer2`, `PaintBucket`, `RectangleEllipsis`, `TextCursorInput`, `Moon`, `Sun`.
- **Affiches de la connexion** (18 icônes de matières : `Anchor`, `Backpack`, `Feather`, `FlaskConical`, `Globe`…) : décor, hors du jeu d'icônes.

### 1.4 Notifications : ce qui existe

- `lib/notifications.ts` : `notifierUtilisateurs(ids, message, { lien, type })` crée les lignes et envoie le push à tous, sans préférences ni priorité ni regroupement.
- `lib/push.ts` : envoi Web Push (clés VAPID lues dans l'environnement), abonnements dans `PushSubscription`.
- `worker/index.js` : affiche le push et ouvre le lien au clic. Pas de `tag`, pas de badge dédié, pas de `postMessage` vers la page.
- `app/api/notifications/compte` : compteur par type, interrogé par `components/nav/notification-son.tsx`.
- `components/nav/app-shell.tsx` : cloche dans l'en-tête et pastille sur Messages.
- `components/push-notification-prompt.tsx` : demande d'autorisation.
- Page `/notifications` : liste simple ; « Tout lu » **efface** les notifications.

### 1.5 Où brancher `notify`

| Événement | Fichier | Aujourd'hui |
| --- | --- | --- |
| Nouveau message | `lib/messagerie.ts` | `notifierUtilisateurs` → devient `notify`, type `MESSAGE` |
| Note publiée | `app/(espace)/notes-actions.ts` | `notifierUtilisateurs`, type `NOTE` → élève et parents |
| Absence ou retard à l'appel | `app/(espace)/absences-actions.ts` | `notifierUtilisateurs`, type `ABSENCE` → parents, priorité `URGENTE` |
| Devoir donné | `app/(espace)/cahier-actions.ts` | rien → à brancher (travail à faire d'une séance) |
| Rappel 24 h avant un devoir | — | rien → tâche planifiée Vercel (route protégée par un secret), une fois par heure |
| Bulletin publié | actions des bulletins (direction) | à vérifier : la publication est-elle un événement distinct ? |
| Annonce de l'établissement | — | **aucun module d'annonces n'existe** : à décider (voir 3) |
| Nouveau cours | actions des cours par matière | rien → à brancher à la publication d'une leçon |
| Mot de passe réinitialisé | `lib/reinitialisation-mdp.ts` | `notifierUtilisateurs` → reste en type `GENERALE` |

---

## 2. Ordre des travaux

Après chaque étape : `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`.

1. **Icônes** : `components/ui/Icon.tsx`, `icons.css` dans les styles globaux, `public/icons/` ; pastilles avec `--cb-cut` ; remplacement selon 1.2 ; retournement de `chevron` et `deconnexion` en arabe ; liste 1.3 dans `docs/design-cartabo.md`.
2. **Modèle et service** : migration additive (colonnes, valeurs d'énumération, index, table `NotificationPreference`) ; `notify(userIds, charge)` avec préférences, priorité et regroupement sur 10 minutes ; branchements du tableau 1.5 ; tests.
3. **Interface ordinateur** : routes `GET /api/notifications/unread-count` et `GET /api/notifications?cursor=` ; `NotificationsProvider` (30 s, retour sur l'onglet, `postMessage`) ; pastille de la cloche (#B9572A, « 9+ ») ; centre de notifications de 380 px ; badges du menu ; toast ; bandeau prioritaire ; titre et favicon de l'onglet.
4. **Interface téléphone** : cloche de l'en-tête, pastilles de la barre du bas, centre en plein écran, toasts en haut avec fermeture par glissement.
5. **Push et pastille de l'application** : icône et badge du service worker, `tag` par conversation, clic qui ramène l'onglet, `setAppBadge`, carte d'explication avant la demande, guide iPhone.
6. **Messagerie** : non-lues en gras avec compteur, séparateur « Nouveaux messages », envoi optimiste, zone de saisie au-dessus du clavier, initiales sur cercle sauge.
7. **Fin** : essai à deux comptes dans deux navigateurs, contrastes, ETAT.md, captures avant / après, déploiement avec l'accord de Nader.

---

## 3. Points à trancher par Nader

- **Annonces de l'établissement** : il n'y a pas de module d'annonces. Soit il est créé (écran de rédaction pour la direction, public ciblé, priorité), soit l'événement attend ce module.
- **« Tout marquer comme lu »** : aujourd'hui le bouton efface les notifications. Avec l'onglet « Toutes », elles seraient gardées et seulement marquées lues.
- **Email des absences aux parents** : activé par défaut dans la demande ; il suppose que l'envoi d'emails soit en service en production.
- **Icône « comptes »** : `parents` peut servir en attendant, ou l'entrée garde `Users` jusqu'au dessin d'une icône.
