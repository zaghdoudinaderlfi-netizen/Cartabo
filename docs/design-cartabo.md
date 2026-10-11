# Identité visuelle et interfaces de Cartabo

Document de travail du chantier « identité visuelle ». Il contient l'audit de départ, les jetons, les composants à créer, l'ordre des travaux et les choix de design qui n'étaient pas dans la demande.

Règle du chantier : **aucune fonctionnalité, aucune donnée, aucune route ne change**. Seules l'apparence, la navigation et l'ergonomie bougent.

État au 9 octobre 2026 : **étape 1 faite (audit, ce document, captures « avant »). Rien n'est encore modifié dans l'interface.**

---

## 1. Audit de départ

### 1.1 Ce que l'interface doit à Nadtech

Cartabo a hérité du thème « arcade spatiale » de Nadtech. Presque tout ce que la demande interdit en vient.

| Élément hérité | Où | Volume |
| --- | --- | --- |
| Thème sombre par défaut, fond étoilé, couleurs néon (cyan, bleu, violet, rose) | `app/globals.css` (1 283 lignes), `tailwind.config.ts` | `neon-` : 113 usages ; `text-neon` : 42 |
| Effets de verre (menu, tiroir, séparateurs) | classes `glass-*`, `backdrop-blur` | 53 et 7 usages |
| Dégradés (boutons, logo, titres, pastilles du menu) | classes `btn-primary`, `btn-arcade-*`, `icon-badge-*` | 33 usages de `gradient` |
| Ombres portées et lueurs | `shadow-glow-*`, `shadow-arcade*`, `shadow-card` | 36 usages |
| Animations décoratives (apparition de chaque carte, étoiles, pulsations) | `animate-fade-in-up`, `twinkle`, `glow-pulse`, `wiggle`, `shake-screen` | 148 usages de `animate-` |
| Cartes à bordure colorée (`card-hard-techno`, `-snt`, `-nsi`, `-violet`) | accueil public | 14 usages |
| Mascotte : le hibou | `components/hibou-tuteur/`, `app/connexion/scene-hibou.tsx`, 20 classes `hibou-*` | 2 composants |
| Décors de la connexion (forêt, cycliste, lampe à tirer) | `app/connexion/scene-*.tsx`, `public/connexion/*.webp`, 21 classes `lampe-*` | 3 scènes, 7 images |
| Icônes « sprite » en couleur | `public/icons/icones-dashboard.svg`, `components/ui/icon.tsx`, lu par `app/layout.tsx` | menu des espaces |
| Polices Space Grotesk, Space Mono, Nunito, Cairo | `app/layout.tsx` | 4 familles |
| Emoji dans l'interface | pense-bête (« 📌 »), quelques messages | à relever page par page |
| Noms de matières de Nadtech dans les jetons (`techno`, `snt`, `nsi`) | `tailwind.config.ts`, `globals.css` | 6 couleurs |
| Préfixe `lfi-` (classes de confort de lecture, clés de stockage du navigateur) | `globals.css`, 6 composants | 44 usages |
| Manifeste : `theme_color` #22d3ee, fond #06081a | `public/manifest.webmanifest` | 1 fichier |
| Avatars dessinés pour tous les rôles | `components/avatar/`, `AccueilEspace`, `AppShell` | tous les espaces |

Ce qui est sain et se garde : la structure des pages (Server Components, une garde par page), le formulaire commun `FormulaireAction` (saisie conservée après un refus, bouton gelé pendant l'envoi), les notifications (`components/ui/toast.tsx`), les classes logiques pour l'arabe (`ms-`, `pe-`, `text-start`), les outils de confort de lecture, `lucide-react` déjà installé.

### 1.2 Classes de style utilisées par les pages

Les pages n'utilisent presque que des classes « composant » définies dans `globals.css`. C'est une chance : en redéfinissant ces classes, la plupart des écrans changent sans être réécrits.

| Classe | Usages | Devient |
| --- | --- | --- |
| `input` | 282 | champ : fond blanc, bordure 1 px, rayon 8 px |
| `card` | 117 | carte : fond blanc, bordure fine, rayon 12 px, aucune ombre |
| `field-label` | 98 | libellé de champ |
| `btn-secondary` | 64 | bouton secondaire (bordure) |
| `btn-primary` | 62 | bouton principal vert tableau |
| `section-title` | 57 | titre de section |
| `page-title` | 41 | titre de page (dans l'en-tête de page) |
| `eyebrow` | 20 | surtitre |
| `link-muted` | 16 | lien discret |
| `btn-danger` | 15 | bouton de danger |
| `card-hard*`, `btn-arcade*`, `card-interactive` | 25 | supprimées, remplacées par `card` et `btn-*` |
| couleurs `text-ink-*`, `bg-space-*`, `border-space-*` | 426 + 51 | renommées vers les jetons Cartabo (remplacement mécanique) |

### 1.3 Composants d'interface existants

| Composant | Rôle | Sort |
| --- | --- | --- |
| `nav/app-shell.tsx` (361 lignes), `nav/nav-glass-list.tsx` (220) | menu latéral, en-tête, tiroir mobile | réécrits (étape 3) |
| `espace/accueil-espace.tsx` | salutation, avatar, pense-bête | réécrit : blocs « Aujourd'hui » selon le rôle |
| `structure/formulaire-action.tsx` | formulaire relié à une action, accès à remettre, rapport d'import | gardé, restylé |
| `ui/toast.tsx`, `ui/skeleton.tsx`, `ui/switch.tsx`, `ui/reglage.tsx`, `ui/champ-mot-de-passe.tsx` | briques d'interface | gardés, restylés |
| `ui/theme-toggle.tsx` | bascule clair / sombre | retiré avec le thème sombre (voir 5.1) |
| `ui/success-burst.tsx`, `ui/page-transition.tsx` | animations décoratives | retirés |
| `ui/icon.tsx` + sprite | icônes de Nadtech | retirés, remplacés par `lucide-react` en pastille |
| `hibou-tuteur/`, `connexion/scene-*.tsx` | mascotte et décors | retirés |
| `avatar/avatar-builder.tsx`, `avatar-display.tsx`, `profil/photo-avatar-form.tsx` | avatars | gardés pour élèves et professeurs seulement |
| `landing/*`, `page-legale.tsx`, `legal-links.tsx` | pages publiques | restylés |
| `bulletins/bulletin.tsx`, `lib/fiches-regles.ts` | documents à imprimer | logo et couleurs de la charte |
| `espace/outils-accessibilite.tsx` (616 lignes) | confort de lecture | gardé ; bouton flottant restylé, préfixe `lfi-` renommé |
| `pense-bete/*` | pense-bête et agenda | gardé, sans emoji ni papier jaune |

### 1.4 Pages par rôle (51 pages, aucune ne change d'adresse)

| Espace | Ambiance | Pages |
| --- | --- | --- |
| Public | — | `/`, `/connexion`, `/demo`, `/mot-de-passe-oublie`, `/mentions-legales`, `/politique-confidentialite`, `/acces-suspendu` |
| Plateforme (`/plateforme`) | établissement | tableau de bord, demandes, établissements, nouvel établissement, fiche d'un établissement, journal |
| Direction (`/direction`) | établissement | tableau de bord, mise en route, imports, identifiants, établissement, classes, une classe, matières, comptes, un compte, absences, cahier, notes, bulletins, un bulletin |
| Vie scolaire (`/vie-scolaire`) | établissement | tableau de bord, absences, comptes |
| Parent (`/parent`) | établissement | tableau de bord, cahier, notes, bulletins, absences |
| Enseignant (`/enseignant`) | classe | tableau de bord, appel, feuille d'appel, cahier, cahier d'une classe, notes, notes d'une classe, feuille de notes |
| Élève (`/eleve`) | classe | tableau de bord, cahier, notes, bulletins, absences |
| Commun | selon le rôle | `/profil`, `/notifications` |

### 1.5 Captures « avant »

Dans `docs/design/avant/` (prises sur le build de production, démonstration et compte de la plateforme) : `accueil`, `accueil-ar-telephone`, `connexion`, `tableau-de-bord-direction`, `-vie-scolaire`, `-enseignant`, `-eleve`, `-eleve-ar-telephone`, `-parent`, `-plateforme`. Le script `scripts/captures-design.mjs` refait exactement les mêmes écrans pour les captures « après » (`docs/design/apres/`).

---

## 2. Jetons

Déclarés en variables CSS dans `app/globals.css` et exposés à Tailwind (`tailwind.config.ts`). Aucune couleur écrite en dur dans une page.

### 2.1 Couleurs de la charte

| Jeton | Hex | Rôle |
| --- | --- | --- |
| `vert` (vert tableau) | #1F4D3A | boutons principaux, liens, élément actif du menu, anneau de focus |
| `cuir` | #E3793B | point du logo, badge « nouveau », alerte douce. Jamais du texte sur fond clair |
| `craie` | #F6F1E7 | fond général |
| `blanc` | #FFFFFF | cartes, tableaux, formulaires |
| `encre` | #16201B | texte principal |
| `ardoise` | #4E5A54 | texte secondaire |
| `sauge` | #DCE8E0 | fond léger, ligne survolée, élément sélectionné |
| `bordure` | #E2D9C6 | traits fins des cartes et des tableaux |

### 2.2 Contrastes mesurés (WCAG, rapport de luminance)

| Paire | Rapport | Verdict |
| --- | --- | --- |
| encre sur craie / sur blanc | 14,85 / 16,71 | texte |
| ardoise sur craie / blanc / sauge | 6,40 / 7,21 / 5,72 | texte secondaire |
| vert sur craie / sur sauge | 8,55 / 7,64 | liens, entrée active du menu |
| blanc sur vert / craie sur vert | 9,63 / 8,55 | texte des boutons principaux |
| cuir sur blanc / sur craie | 2,97 / 2,64 | **insuffisant pour du texte** : confirmé, le cuir reste décoratif |
| encre sur cuir | 5,62 | texte d'un badge à fond cuir |
| bordure sur blanc | 1,40 | décoratif seulement (voir 5.2) |

### 2.3 Couleurs d'état

| État | Couleur | Fond de badge | Texte sur ce fond | Rapport |
| --- | --- | --- | --- | --- |
| succès | #2F7A4F | #E3F1E8 | #256B43 | 5,52 |
| attention | #B7791F | #FAEFD9 | #8A5A12 | 5,18 |
| erreur | #B42318 | #FBE7E4 | #B42318 | 5,53 |
| info | #2E5E8C | #DDE8F2 | #2E5E8C | 5,46 |

Le succès et l'attention de la demande n'atteignent pas 4,5:1 comme texte sur leur fond clair (4,48 et 3,19) : le texte des badges prend une nuance plus foncée de la même teinte ; la couleur d'origine sert aux icônes et aux traits.

### 2.4 Couleurs des modules (icône sur pastille de 32 px)

| Module | Icône | Pastille | Rapport |
| --- | --- | --- | --- |
| Notes, bulletins | #1F4D3A | #DCE8E0 | 7,64 |
| Absences, appel | #B9572A | #F7E3D6 | 3,79 |
| Cahier de textes | #2E5E8C | #DDE8F2 | 5,46 |
| Espace cours | #1E6E6A | #D9ECEA | 4,91 |
| Messages, notifications | #7A3E65 | #F0E1EB | 6,17 |
| Établissement, comptes, réglages | #4E5A54 | #E7EAE5 | 5,94 |

Une icône est un élément graphique : le seuil est 3:1, tous le passent. Le libellé d'une entrée de menu reste en encre ou en vert, jamais dans la couleur du module.

### 2.5 Mesures

- Grille de 4 px : espacements 4, 8, 12, 16, 24, 32, 48.
- Rayons : 8 px (champs, boutons, badges, pastilles), 12 px (cartes, fenêtres).
- Bordures de 1 px ; aucune ombre, sauf une ombre courte sous les éléments flottants (menu déroulant, palette de recherche, toast), qui doivent se détacher de la page.
- Zones tactiles : 44 px au moins sur téléphone ; boutons de 40 px sur ordinateur.
- Focus : anneau de 2 px vert tableau, décalé de 2 px, sur tout élément atteignable au clavier.

### 2.6 Typographie (`next/font/google`)

| Usage | Police | Graisses |
| --- | --- | --- |
| Titres, logo | Bricolage Grotesque | 700, 800 ; interlettrage −0,02 em (−0,03 em pour le logo) |
| Texte, interface | Atkinson Hyperlegible | 400, 700 ; 15 px dans les tableaux denses, 16 px ailleurs |
| Arabe | Noto Kufi Arabic | 400, 700 ; remplace les deux autres quand `dir="rtl"` |
| Identifiants, codes | la police à chasse fixe du système | — |

Chiffres tabulaires (`tabular-nums`) dans les tableaux de notes, les bulletins et les statistiques. La police OpenDyslexic du confort de lecture reste une option de l'utilisateur.

---

## 3. Composants à créer

Dans `components/ui/`, chacun en Server Component sauf mention.

| Composant | Contenu |
| --- | --- |
| `Logo` | symbole SVG inline (cartable plein, rabat et fermoir cuir ; refait le 11 octobre 2026, l'ancien tracé ouvert évoquait une casserole) + « cartabo » (ou « كرتابو », symbole symétrique, non retourné) ; fichiers refaits par `node scripts/generer-marque.mjs` ; variantes `couleur`, `blanc`, `symbole-seul` ; tailles `sm`, `md`, `lg` |
| `PastilleIcone` | icône lucide (trait 1,75) sur carré arrondi de 32 px, couleur du module |
| `Bouton` et classes `btn-*` | principal, secondaire, discret, danger ; état d'envoi |
| `Champ`, `Selection`, `ZoneTexte` | libellé, aide, erreur sous le champ |
| `Badge` | neutre, succès, attention, erreur, info, nouveau (cuir) |
| `Tableau` | en-tête collant, lignes survolées en sauge, chiffres tabulaires, défilement horizontal sur téléphone |
| `EnTetePage` | titre, sous-titre, fil de retour, action principale à droite |
| `EtatVide` | une phrase, un bouton |
| `Squelette` | aux dimensions des blocs qu'il remplace (`loading.tsx` par espace) |
| `Toast` (client) | succès court ; « Annuler » après une suppression |
| `Monogramme` | initiales de l'établissement sur carré vert ; initiales d'une personne sur cercle sauge |
| `Onglets`, `Filtres` | les mêmes sur toutes les pages de liste |
| `Palette` (client) | recherche `Ctrl/Cmd + K` : pages, classes, élèves |

Coquille (`components/nav/`) : `MenuLateral` (sections titrées, réductible), `BarreMobile` (4 ou 5 entrées et « Plus »), `EnTeteEspace` (logo de l'établissement, recherche, notifications, compte).

---

## 4. Ordre des travaux

Après chaque étape : `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`, puis parcours dans un navigateur en français et en arabe, sur ordinateur et sur téléphone.

1. **Audit** — fait.
2. **Fondations** — fait le 9 octobre 2026, pas encore déployé (détail dans ETAT.md) ; restent pour plus tard l'image Open Graph et le sprite d'icônes, retiré avec la coquille : fichiers de `public/brand/` en place (favicon, icônes, manifeste, image Open Graph), jetons, polices, `Logo`, puis les classes `btn-*`, `input`, `card`, `page-title`… redéfinies. À la fin de cette étape, tout le site a déjà les couleurs et les polices de la charte, sans qu'aucune page ait été réécrite. Retrait du hibou, des décors de la connexion, du sprite, des animations décoratives.
3. **Coquille** — fait le 9 octobre 2026 (détail dans ETAT.md) : menu groupé, barre mobile, en-tête avec le logo de l'établissement, avatars réservés aux élèves et aux professeurs.
4. **Pages**, rôle par rôle : élève, professeur, vie scolaire, direction, parent, plateforme ; puis accueil public, connexion, bulletin, fiches d'identifiants, emails.
5. **Fluidité** : appel optimiste, saisie des notes au clavier, validation au fil de la saisie, « Annuler », palette de recherche, squelettes.
6. **Fin** : captures « après », mesures de vitesse (LCP sur téléphone), ETAT.md, déploiement.

---

## 5. Choix qui n'étaient pas dans la demande

### 5.1 Thème sombre : reporté

Le thème sombre existe, et il est même le thème par défaut. Mais il est fait des couleurs néon de Nadtech : le garder demanderait de dessiner une seconde palette complète (fonds, bordures, six couleurs de module, quatre états) et de revérifier tous les contrastes. La demande dit de le reporter s'il ne peut pas être refait proprement : il l'est. Le site passe en thème clair unique, la bascule disparaît. Les jetons étant des variables CSS, un thème sombre pourra revenir sans toucher aux pages.

### 5.2 Bordure des champs

La bordure de la charte (#E2D9C6) a un rapport de 1,40 sur blanc : assez pour séparer des cartes, pas pour délimiter un champ de saisie (seuil de 3:1). Les champs prennent une bordure plus soutenue (#8A938D, 3,16 sur blanc), qui passe au vert tableau quand le champ est actif.

### 5.3 Entrées de menu demandées qui n'ont pas de page

La demande cite des entrées de menu pour des pages qui n'existent pas dans Cartabo : *Devoirs*, *Espace cours Nadtech*, *Quiz*, *Fiches*, *Messages* (élève) ; *Classes*, *Évaluations*, *Espace cours Nadtech*, *Quiz*, *Statistiques*, *Messages* (professeur). Comme aucune route ne doit être créée, **le menu ne montre que ce qui existe**, rangé dans les sections demandées :

- Élève : *Ma journée* (Accueil, Cahier de textes) ; *Ma scolarité* (Notes, Absences, Bulletins) ; *Moi* (Notifications, Profil).
- Professeur : *Ma journée* (Accueil, Appel, Cahier de textes) ; *Mes classes* (Notes) ; *Moi* (Notifications, Profil).

La section *Apprendre* / *Enseigner* apparaîtra avec l'espace cours (phase 2). « Devoirs » est aujourd'hui dans le cahier de textes (travail à faire) ; « Évaluations » dans les notes. « Messages » n'existe pas : les notifications prennent sa place et sa couleur.

### 5.4 Blocs « Aujourd'hui » : seulement ce que la base sait

Cartabo n'a pas d'emploi du temps. Le bloc « Aujourd'hui » ne peut donc pas afficher un « prochain cours » ni les « cours du jour ». Sans changer de fonctionnalité, il montrera :

- Élève : travail à rendre dans les 48 h, dernières notes, absences non justifiées.
- Professeur : ses classes avec le bouton « Faire l'appel » (créneau de l'heure en cours), les classes sans séance au cahier de textes aujourd'hui, les évaluations sans notes, les notifications non lues.

### 5.5 Logo de l'établissement

Il vient de `Etablissement.logoUrl` (envoyé par la direction ou depuis la console). Sans logo : un monogramme, les initiales du nom sur un carré vert tableau.

### 5.6 Pense-bête

Le pense-bête en « papier jaune » avec une punaise en emoji est remplacé par une carte ordinaire. Sa fonction ne change pas.

### 5.7 Préfixe `lfi-`

Les classes CSS `lfi-*` sont renommées `cartabo-*`. Les clés de stockage du navigateur (`lfi-install-prompt-ignore-le`, etc.) gardent leur nom : les renommer ferait réapparaître des fenêtres que des utilisateurs ont déjà fermées.

---

## 6. Vitesse : ce qui sera mesuré

- LCP sur téléphone en 4G (Lighthouse, profil mobile) sur l'accueil, la connexion et le tableau de bord de l'élève : objectif sous 2,5 s. Mesure « avant » à prendre au début de l'étape 2, sur le même build que les captures.
- Poids du JavaScript du premier chargement (colonne « First Load JS » du build) : 105 kB partagés aujourd'hui ; il ne doit pas monter.
- Réaction à un clic sous 100 ms sur l'appel et la saisie des notes (mise à jour optimiste).

---

## 7. Icônes Cartabo (11 octobre 2026)

Le jeu de 30 icônes dessinées pour Cartabo remplace lucide partout où une correspondance existe : `components/ui/Icon.tsx` (`<Icon name="notes" />`), fichiers dans `public/icons/`, variables et liseré dans `app/globals.css`. `components/ui/icone-module.tsx` affiche une icône de module, qu'elle soit déjà dessinée ou encore tirée de lucide. Les couleurs des modules sont revenues à celles du tableau 2.4 ; quiz et liens gardent leur couleur vive du 10 octobre. En arabe, seules `chevron` et `deconnexion` se retournent.

### Icônes qui manquent, à dessiner

Elles restent en lucide en attendant (`lucide-react` reste donc dans les dépendances).

- **Menu** : cantine, comptes, matières, demandes et casier, journal, mise en route, oral, ressources, aménagements, mots de passe.
- **Espaces de la connexion** : enseignant, élève (cartable).
- **Actions** : supprimer, télécharger, envoyer un fichier, lien externe, monter, descendre, retour (flèche), envoyer, joindre, signaler, nouvelle discussion, voir, masquer, enregistrer, mélanger, tirage au sort, verrou, lieu, langue, partager, téléphone.
- **Cours en direct** : caméra, raccrocher, main levée, crayon, gomme, lecture, pause, image.
- **États** : rappel, information, succès, erreur, tout lu, calendrier (ajouter, validé, horloge), rapide, outils.
- **Confort de lecture et éditeur de fiches** : taille du texte, effacer, clavier, calculatrice, contraste, moins, espacement, son, case à cocher, bouton radio, pointeur, remplissage, champ de texte, lune, soleil.
- **Affiches de la connexion** : 18 icônes de matières, décoratives, hors du jeu.

