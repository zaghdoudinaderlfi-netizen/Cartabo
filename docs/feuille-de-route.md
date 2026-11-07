# Cartabo — feuille de route (7 novembre 2026)

Demande de Nader : fiabilité « comme un pro », vente de packs (écoles et
professeurs), assistant IA du prof, outils de cours à distance par matière,
tableau de bord technique (abonnements, paiements, pilotage), et des idées
nouvelles pour l'enseignement. Chaque phase se termine par un résumé, un
« Comment tester » et l'attente de « VALIDÉ ». Toute migration est montrée
avant d'être appliquée.

## Phase 1 — Fiabilité (en cours)

| Chantier | État | Migration |
|---|---|---|
| Écran d'erreur lisible (FR/AR, cause technique) | fait | non |
| Remontée automatique des plantages du navigateur → journaux Vercel (« erreur-client ») | fait | non |
| Base de test séparée (Supabase `cartabo-test` + déploiements « test ») | guide prêt, à décider : `docs/exploitation/base-de-test.md` | non |
| Sauvegardes : vérifier l'offre Supabase, essai de restauration | à faire par Nader (guide) | non |
| Test réel de la classe virtuelle à 5–10 personnes | à organiser (Lasaad + élèves) | non |

## Phase 2 — Les parents voient les travaux du Studio ✅ (7 novembre 2026)

Devoirs du Studio donnés à la classe de l'enfant, rendu ou non, note et
commentaire une fois corrigé. Lecture seule. Sans migration.

## Phase 3 — Tableau de bord plateforme (admin technique)

Pour le compte plateforme (SUPER_ADMIN) :
- **Établissements** : formule, date de fin, nombre de comptes, dernière activité.
- **Abonnements** : formule école (Gestion / Gestion + outils avancés), packs
  professeur, renouvellements, relances avant échéance, suspension automatique.
- **Paiements et factures** : virement, chèque, espèces enregistrés à la main
  d'abord ; paiement en ligne ensuite (passerelle tunisienne à choisir :
  Konnect, Flouci, Paymee… ou Stripe pour l'étranger). Factures PDF numérotées.
- **Pilotage** : revenus du mois, écoles actives, comptes actifs par semaine,
  usage des outils (studio, classe virtuelle, IA), coût IA et vidéo.
- **Santé technique** : erreurs du navigateur (phase 1, ensuite gardées en
  base), état des clés (sans jamais montrer les valeurs), migrations, quotas.

Migration nécessaire (tables Abonnement, Paiement, Facture, ErreurClient) :
SQL montré avant.

## Phase 4 — Vitrine et packs sur l'accueil

Page d'accueil refaite pour vendre : offres école (Gestion, Gestion + outils
avancés), packs professeur, démo en un clic (classe virtuelle, tableau blanc,
studio), témoignages, FAQ, formulaire de devis. Bilingue FR/AR.

## Phase 5 — Packs de cours interactifs (catalogue)

- La plateforme publie des **collections de cours du Studio** (par matière et
  niveau, programme tunisien) : « Maths 7e — Fractions », « Physique 9e — Électricité »…
- Achetées par **un professeur** (pour lui) ou par **l'école** (pour tous ses professeurs).
- Elles apparaissent dans **Studio → Mes cours → Catalogue** : aperçu, puis
  « Ajouter à mes cours » (copie modifiable), donner à une classe, projeter en direct.
- Plus tard : des professeurs auteurs vendent leurs cours (reversement).

## Phase 6 — Pack « Assistant IA du professeur »

(Clé `ANTHROPIC_API_KEY` nécessaire.) Un assistant qui connaît la classe sans
voir les données personnelles des élèves :
- **Préparer** : « Fais-moi un cours de 50 min sur Thalès pour une 9e » → cours
  du Studio prêt à modifier (blocs, QCM, exercices).
- **Différencier** : la même fiche en 3 niveaux, version « dys » (police,
  consignes courtes), version arabe/française.
- **Évaluer** : générer un devoir avec barème, proposer une correction des
  réponses ouvertes que le prof valide.
- **Analyser** : « Quelles notions la 7 B 1 n'a pas comprises ? » d'après les
  réponses aux questions en direct et aux devoirs.
- Quotas par pack, coût suivi dans le tableau de bord plateforme.

## Phase 7 — Outils de cours à distance par matière

Dans la classe virtuelle et le tableau blanc :
- **Maths** : règle, équerre, rapporteur, compas, formes (droite, cercle,
  polygone), repère et **traceur de courbes**, écriture de formules.
- **Physique-chimie** : schémas électriques (composants à glisser), simulations
  simples (circuit, chute libre), tableau de mesures → graphique.
- **SVT** : image ou schéma à annoter en direct, légendes à placer par les élèves.
- **Langues (français, arabe, anglais)** : dictée en direct, lecture à voix
  haute enregistrée, clavier arabe, texte à trous projeté.
- **Informatique / NSI** : éditeur Python partagé en direct (le prof code, les
  élèves voient et exécutent).
- **Histoire-géo** : cartes à annoter, frise chronologique.
- Commun : **page d'un PDF ou image sur le tableau** pour écrire dessus,
  **sondage éclair**, **minuteur**, **tirage au sort** d'un élève en direct,
  **travail en groupes** (sous-salles).

## Idées « révolutionnaires » (à discuter)

1. **Classe hybride sans effort** : le cours du Studio est le même en classe
   (vidéoprojecteur), à distance (classe virtuelle) et en devoir — le prof
   prépare une fois.
2. **Carte des notions de chaque élève** : chaque QCM du Studio rattaché à une
   notion du programme ; Cartabo montre, élève par élève, ce qui est acquis et
   propose automatiquement des exercices de remédiation.
3. **Rattrapage automatique** : un élève absent reçoit le résumé du cours
   (tableau enregistré, blocs projetés, questions) et le refait chez lui.
4. **Tuteur IA de l'élève** cadré par le prof (déjà commencé : l'assistant des
   devoirs), qui ne donne pas la réponse mais guide.
5. **Parents acteurs** : 1 minute par semaine — « ce que votre enfant a appris,
   ce qu'il doit revoir, comment l'aider ce week-end » (FR/AR).
6. **Banque de cours tunisienne** partagée entre écoles (catalogue + auteurs).
7. **Mode faible connexion** partout : audio seul, cours téléchargeable,
   synchronisation quand le réseau revient.

## Décisions de Nader (7 novembre 2026)

- **Paiement** : pas de paiement en ligne avant la partie légale ; les écoles
  paient par **virement**, enregistré à la main dans le tableau de bord plateforme.
- **Prix** : proposition dans `docs/offres-et-prix.md` (à valider).

## Décisions encore attendues

1. Base de test séparée : oui / non (voir le guide).
2. Passerelle de paiement en ligne (ou paiements enregistrés à la main d'abord).
3. Prix des formules école et des packs professeur (je peux proposer une grille).
4. Ordre des phases 2 à 7.
