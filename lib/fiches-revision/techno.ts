// Fiches de révision Technologie (3ème), rédigées à partir des cours de
// contenu/cours/. Numéros = chapitres de la base (champ Cours.chapitre).
import type { FicheChapitre } from "./types";

export const FICHES_TECHNO: FicheChapitre[] = [
  {
    slug: "techno-ch1-analyse-fonctionnelle",
    matiere: "TECHNOLOGIE",
    numero: 1,
    titre: "Analyse fonctionnelle et cahier des charges",
    accroche: "Du besoin du client au cahier des charges fonctionnel (CdCF) : bête à cornes, pieuvre, fonctions, contraintes.",
    motsCles: ["besoin", "bête à cornes", "pieuvre", "FP / FC", "contraintes", "critère / niveau", "CdCF", "FAST"],
    blocs: [
      {
        titre: "Un produit naît d'un besoin",
        emoji: "💭",
        points: [
          "Le chemin est toujours le même : **je rêve → j'ai besoin → on conçoit et fabrique → le produit existe**.",
          "L'**analyse fonctionnelle externe** part du besoin pour définir les fonctions attendues du produit.",
          "À ce stade, le produit **n'existe pas encore** : on se place du point de vue du **client**, sans chercher de solution.",
        ],
      },
      {
        titre: "Le cahier des charges (CdCF)",
        emoji: "📄",
        points: [
          "C'est un **document écrit** utilisé lors de l'étude d'un projet : la « commande ».",
          "Il définit **le besoin** auquel le projet doit répondre et **les contraintes** à respecter.",
          "Les concepteurs partent de ce document pour proposer des **solutions techniques**.",
        ],
        memo: "Pas de bon produit sans bon cahier des charges : un besoin mal défini donne une mauvaise solution, même bien fabriquée.",
      },
      {
        titre: "Énoncer le besoin : la bête à cornes",
        emoji: "🐂",
        points: [
          "Outil graphique de la méthode **APTE** pour **énoncer le besoin**.",
          "On répond à **trois questions** :",
        ],
        tableau: {
          entetes: ["Question", "Réponse"],
          lignes: [
            ["🔵 À qui le produit rend-il service ?", "Au client / à l'usager"],
            ["🟢 Sur quoi agit-il ?", "Sur la matière d'œuvre"],
            ["🔴 Dans quel but existe-t-il ?", "Pour satisfaire le besoin"],
          ],
        },
        memo: "**Qui ? Quoi ? Pourquoi ?** — les deux cornes en haut (qui, quoi), le but en bas.",
      },
      {
        titre: "Le diagramme pieuvre",
        emoji: "🐙",
        points: [
          "Le produit au centre, entouré des **Éléments du Milieu Extérieur** (EME).",
          "**Fonction principale (FP)** : relie **deux EME** en passant **par le produit**. Elle satisfait le besoin.",
          "**Fonction contrainte (FC)** : relie **un seul EME** au produit. Elle adapte le produit à son environnement.",
        ],
        memo: "**FP** = le trait **traverse** le produit (2 EME). **FC** = le trait **touche** le produit (1 EME).",
      },
      {
        titre: "Formuler une fonction de service",
        emoji: "✍️",
        points: [
          "Formulation normalisée : **un verbe à l'infinitif** + des **compléments** (les EME concernés).",
          "Exemples (lampe de bureau) :",
        ],
        tableau: {
          entetes: ["Fonction", "Formulation"],
          lignes: [
            ["FP1", "PERMETTRE à l'utilisateur d'éclairer le plan de travail"],
            ["FC1", "NE PAS ÉBLOUIR l'utilisateur"],
            ["FC2", "PLAIRE à l'œil"],
            ["FC3", "ÊTRE de prise en main facile"],
            ["FC4", "ÊTRE compétitif (prix)"],
            ["FC5", "ÊTRE ALIMENTÉ en énergie"],
          ],
        },
        attention: "Toujours le **verbe en premier**, à l'infinitif : Permettre, Plaire, Être…",
      },
      {
        titre: "Les 5 familles de contraintes",
        emoji: "🧱",
        points: ["L'environnement du produit impose des contraintes, rangées en **5 familles** :"],
        tableau: {
          entetes: ["Famille", "Exemples"],
          lignes: [
            ["⚙️ Fonctionnement", "consommation d'énergie, mise en œuvre, maintenance"],
            ["🌦️ Milieu extérieur", "résister à l'eau, au froid, aux chocs"],
            ["💰 Économiques", "coût de fabrication, de vente, d'utilisation"],
            ["🦺 Sécurité", "utilisation sans danger"],
            ["🌱 Environnementales", "matériaux, durée de vie, recyclage"],
          ],
        },
        memo: "**F-M-É-S-E** → « **F**ais **M**es **E**xos **S**ans **E**rreur ».",
      },
      {
        titre: "Qualifier et quantifier",
        emoji: "📐",
        points: [
          "**Qualifier** = choisir un **critère d'appréciation** (ce qu'on mesure, une grandeur).",
          "**Quantifier** = donner le **niveau** (la valeur à atteindre).",
        ],
        tableau: {
          entetes: ["Critère (qualifier)", "Niveau (quantifier)"],
          lignes: [
            ["Distance en autonomie", "50 km minimum"],
            ["Durée de vie", "5 ans minimum"],
            ["Vitesse", "de 0 à 20 km/h"],
          ],
        },
        memo: "Le **critère** = le mot (la vitesse). Le **niveau** = le chiffre (20 km/h). Un critère sans valeur ne sert à rien.",
      },
      {
        titre: "La méthode complète",
        emoji: "🪜",
        points: [
          "1. Énoncer le besoin → **bête à cornes**.",
          "2. Recenser le milieu extérieur → **pieuvre**.",
          "3. Formuler les fonctions **FP et FC**.",
          "4. Caractériser : **critères + niveaux**.",
          "→ Le **CdCF** est prêt !",
        ],
      },
      {
        titre: "Et après : le diagramme FAST",
        emoji: "🌳",
        points: [
          "Il relie **fonction de service → fonctions techniques (FT) → solutions techniques (ST)**.",
          "À gauche ce que veut le client, au milieu comment le faire, à droite avec quoi (les choix des concepteurs).",
          "Lien avec SysML : le CdCF donne le **diagramme des exigences**, la pieuvre prépare **contexte** et **cas d'utilisation**.",
        ],
      },
    ],
    aRetenir: [
      "CdCF = document écrit : besoin + contraintes.",
      "Bête à cornes = énoncer le besoin (qui ? quoi ? pourquoi ?).",
      "Pieuvre : FP relie 2 EME via le produit, FC relie 1 EME au produit.",
      "Fonction = verbe à l'infinitif + compléments.",
      "Critère = ce qu'on mesure ; niveau = la valeur.",
    ],
    flashcards: [
      { question: "Qu'est-ce qu'un cahier des charges ?", reponse: "Un **document écrit** qui définit le **besoin** et les **contraintes** du projet." },
      { question: "Quel outil sert à **énoncer le besoin** ?", reponse: "La **bête à cornes**." },
      { question: "Quelles sont les 3 questions de la bête à cornes ?", reponse: "À qui rend-il service ? Sur quoi agit-il ? Dans quel but ?" },
      { question: "« Sur quoi le produit agit-il ? » — comment s'appelle la réponse ?", reponse: "La **matière d'œuvre**." },
      { question: "Que signifie EME ?", reponse: "**Élément du Milieu Extérieur**." },
      { question: "Une fonction principale (FP) relie…", reponse: "**Deux EME** par l'intermédiaire du produit." },
      { question: "Une fonction contrainte (FC) relie…", reponse: "**Un EME** et le produit." },
      { question: "« NE PAS ÉBLOUIR l'utilisateur » : FP ou FC ?", reponse: "**FC** (un seul EME : l'utilisateur)." },
      { question: "« RÉSISTER à la pluie » : FP ou FC ?", reponse: "**FC** (milieu extérieur)." },
      { question: "Comment formule-t-on une fonction de service ?", reponse: "**Verbe à l'infinitif** + compléments (les EME)." },
      { question: "Cite les 5 familles de contraintes.", reponse: "Fonctionnement, Milieu extérieur, Économiques, Sécurité, Environnementales." },
      { question: "« 50 km minimum » : critère ou niveau ?", reponse: "Un **niveau** (une valeur). Le critère, c'est la distance en autonomie." },
      { question: "Que relie le diagramme FAST ?", reponse: "Fonction de service → **fonctions techniques** → **solutions techniques**." },
      { question: "L'analyse fonctionnelle externe se place du point de vue de…", reponse: "**Du client** (le produit n'existe pas encore)." },
    ],
  },
  {
    slug: "techno-ch2-sysml",
    matiere: "TECHNOLOGIE",
    numero: 2,
    titre: "Le diagramme SysML",
    accroche: "Des schémas normalisés pour décrire un objet technique : chaque diagramme répond à UNE question.",
    motsCles: ["SysML", "exigences", "contexte", "cas d'utilisation", "séquence", "blocs", "états", "activité"],
    blocs: [
      {
        titre: "Le SysML, c'est quoi ?",
        emoji: "🌍",
        points: [
          "**SysML** = Systems Modeling Language = **langage de modélisation de systèmes**.",
          "Il représente un objet technique par des schémas appelés **diagrammes**.",
          "Langage **commun** : un ingénieur en France ou au Japon lit le même schéma de la même façon.",
          "Fil rouge du cours : le **store automatisé** (« protéger automatiquement la terrasse des rayons du soleil »).",
        ],
      },
      {
        titre: "Les 3 familles de diagrammes",
        emoji: "🗂️",
        points: ["Chaque famille répond à une grande question :"],
        tableau: {
          entetes: ["Famille", "Question", "Diagrammes"],
          lignes: [
            ["📝 Fonctionnels", "Que doit-il FAIRE ?", "Exigences"],
            ["⚙️ Comportementaux", "Comment SE COMPORTE-t-il ?", "Cas d'utilisation, séquence, états, activité"],
            ["🔩 Structurels", "Comment EST-IL CONSTRUIT ?", "Définition de blocs / contexte, blocs internes"],
          ],
        },
        memo: "**Faire – Se comporter – Être construit** : les 3 questions pour choisir la bonne famille.",
      },
      {
        titre: "Une question = un diagramme",
        emoji: "🎯",
        points: ["La table à connaître par cœur :"],
        tableau: {
          entetes: ["Je veux savoir…", "Diagramme"],
          lignes: [
            ["Ce que l'objet DOIT faire", "Exigences"],
            ["QUI / QUOI interagit avec lui", "Contexte"],
            ["Quels SERVICES il rend aux acteurs", "Cas d'utilisation"],
            ["Dans quel ORDRE se font les échanges", "Séquence"],
            ["De QUOI il est composé", "Définition de blocs"],
            ["Comment CIRCULENT énergie et information", "Blocs internes"],
            ["Dans quels ÉTATS il peut être", "États"],
            ["Quelles ACTIONS selon quelles DÉCISIONS", "Activité"],
          ],
        },
      },
      {
        titre: "Exigences et contexte",
        emoji: "📋",
        points: [
          "**Exigences** : le cahier des charges du système (« Le système doit… »). La mission principale en haut, décomposée en exigences unitaires (une par boîte).",
          "**Contexte** : l'objet **au centre**, les **acteurs extérieurs** autour.",
        ],
        attention: "Dans le contexte, on ne met **jamais** comme acteur un élément qui fait partie de l'objet (la toile, les capteurs du store…).",
      },
      {
        titre: "Cas d'utilisation et séquence",
        emoji: "🎬",
        points: [
          "**Cas d'utilisation** : un grand rectangle = la frontière de l'objet ; acteurs humains à gauche, non humains à droite ; les **services** dans des **ovales** (verbe à l'infinitif). Il dit **ce que fait l'objet**, pas comment.",
          "**Séquence** : les acteurs en haut avec leur **ligne de vie** verticale ; les flèches = les échanges, lus **de haut en bas** (ordre chronologique).",
        ],
      },
      {
        titre: "Définition de blocs et blocs internes",
        emoji: "🧩",
        points: [
          "**Définition de blocs** : simple **inventaire** des blocs et sous-blocs (le losange ♦ = composition). Pas besoin de dire comment ils interagissent.",
          "**Blocs internes** : montre comment **information, énergie et matière circulent** entre les blocs, avec un code couleur (ex. **EM** = énergie mécanique, EE = énergie électrique).",
          "Le diagramme des blocs internes **remplace la chaîne d'énergie et d'information**.",
        ],
        memo: "Définition de blocs = la **liste de courses**. Blocs internes = le **plan de circulation**.",
      },
      {
        titre: "États et activité",
        emoji: "🔄",
        points: [
          "**États** : le point noir = état initial ; les états dans des boîtes arrondies (store **replié / déplié**) ; les flèches = les **événements** qui font changer d'état (luminosité forte, vent fort). État final : ◉.",
          "**Activité** : départ au point noir ; **actions dans des rectangles**, **décisions dans des losanges**. Il remplace les **algorigrammes**.",
        ],
        memo: "Losange = **choix** (comme un panneau de carrefour) ; rectangle = **action**.",
      },
    ],
    aRetenir: [
      "SysML = Systems Modeling Language.",
      "3 familles : fonctionnels (faire), comportementaux (se comporter), structurels (construit).",
      "Blocs internes = remplace la chaîne d'énergie et d'information.",
      "Contexte : jamais un élément interne comme acteur.",
      "Activité : losange = décision ; séquence : lue de haut en bas.",
    ],
    flashcards: [
      { question: "Que signifie SysML ?", reponse: "**Systems Modeling Language** (langage de modélisation de systèmes)." },
      { question: "Combien de familles de diagrammes ?", reponse: "**3** : fonctionnels, comportementaux, structurels." },
      { question: "Quel diagramme dit ce que l'objet DOIT faire ?", reponse: "Le diagramme des **exigences**." },
      { question: "Liste des pièces qui composent l'objet ?", reponse: "Diagramme de **définition de blocs**." },
      { question: "Ordre des échanges entre acteurs et objet ?", reponse: "Diagramme de **séquence** (lu de haut en bas)." },
      { question: "Montrer qu'un objet est ALLUMÉ ou ÉTEINT et ce qui le fait changer ?", reponse: "Diagramme d'**états**." },
      { question: "Tout ce qui est EXTÉRIEUR et interagit avec l'objet ?", reponse: "Diagramme de **contexte**." },
      { question: "Comment l'énergie circule de la batterie au moteur ?", reponse: "Diagramme des **blocs internes**." },
      { question: "Les décisions d'un arrosage automatique (s'il pleut…) ?", reponse: "Diagramme d'**activité**." },
      { question: "Les services qu'une borne de recharge rend au conducteur ?", reponse: "Diagramme des **cas d'utilisation**." },
      { question: "Le diagramme des blocs internes remplace…", reponse: "La **chaîne d'énergie et d'information**." },
      { question: "Peut-on mettre la toile du store comme acteur du contexte ?", reponse: "**Non** : elle fait partie de l'objet." },
      { question: "Dans un diagramme d'activité, que sont les losanges ?", reponse: "Les **décisions** (nœuds de décision)." },
      { question: "Que signifie « EM » sur un flux ?", reponse: "**Énergie mécanique**." },
    ],
  },
  {
    slug: "techno-ch5-tp-maqueen",
    matiere: "TECHNOLOGIE",
    numero: 5,
    titre: "TP Maqueen : un robot motorisé",
    accroche: "Programmer le robot Maqueen avec une carte micro:bit : composants, procédure, vitesse et sirène.",
    motsCles: ["micro:bit", "Maqueen", "broches", "capteurs de ligne", ".hex", "Reset", "néopixel"],
    blocs: [
      {
        titre: "Qui commande le robot ?",
        emoji: "🤖",
        points: [
          "Maqueen est une voiture-robot pilotée par une **carte micro:bit**.",
          "Le programme est **transféré** dans la carte, qui devient **autonome** : elle l'exécute sur les **piles** du robot, câble débranché.",
          "Le fichier transféré porte l'extension **.hex** (programme traduit pour le microcontrôleur).",
        ],
      },
      {
        titre: "Les composants et leurs broches",
        emoji: "🔌",
        points: [
          "Dessus : 2 LED rouges, 2 moteurs, buzzer, interrupteur ON/OFF.",
          "Dessous : les **capteurs de ligne**, tournés vers le sol, et 4 LED RGB (néopixel).",
          "Les capteurs mesurent la **lumière réfléchie** : surface claire = beaucoup de lumière, ligne noire = très peu.",
        ],
        tableau: {
          entetes: ["Composant", "Broche"],
          lignes: [
            ["LED rouge gauche", "P8"],
            ["LED rouge droite", "P12"],
            ["Buzzer", "P0"],
            ["Capteur de ligne gauche", "P13"],
            ["Capteur de ligne droit", "P14"],
            ["LED RGB (néopixel)", "P15"],
          ],
        },
      },
      {
        titre: "La procédure de démarrage",
        emoji: "🪜",
        points: [
          "1. Brancher la micro:bit à l'ordinateur et la placer sur le robot.",
          "2. **Téléverser** le code (ou « Télécharger .HEX ») et attendre la fin.",
          "3. Débrancher le câble, poser le robot au sol.",
          "4. Interrupteur sur **ON**.",
          "5. Appuyer sur **Reset** pour relancer le programme.",
          "Téléverser directement : **Chrome ou Edge**. Sinon, glisser le .hex sur le lecteur MICROBIT.",
        ],
        attention: "Mettre ON quand le robot est encore relié au câble sur la table : il part en tirant sur le fil !",
        memo: "**Reset** relance le programme depuis le début, il ne l'efface pas.",
      },
      {
        titre: "Clignoter, rouler, mesurer",
        emoji: "🏎️",
        points: [
          "Attente plus courte → clignotement plus **rapide** ; sous ~40 ms, l'œil voit les LED allumées en continu (comme le cinéma à 24 images/s).",
          "**distance = vitesse × temps** : pour parcourir 2 m, on règle la **durée** et/ou la **vitesse**.",
          "Méthode : mesurer la distance en 5 s → en déduire 1 s → calculer la durée pour 2 m. La vitesse réelle dépend des piles et du sol.",
        ],
      },
      {
        titre: "Le véhicule de pompier",
        emoji: "🚒",
        points: [
          "Les 4 LED RGB en **rouge**, la sirène alterne **435 Hz** et **488 Hz**, les phares clignotent.",
          "Chaque note : **600 ms** + pause **300 ms** = 900 ms. Deux notes → **1800 ms ≈ 2 s** par cycle, soit ~30 cycles par minute.",
          "Structure : au démarrage LED rouges ; puis dans « répéter indéfiniment » : note 435 Hz, phares ON, pause, note 488 Hz, phares OFF, pause.",
        ],
      },
    ],
    aRetenir: [
      "La micro:bit exécute le programme ; fichier .hex.",
      "Ordre : brancher → téléverser → débrancher → ON → Reset.",
      "distance = vitesse × temps.",
      "Capteurs de ligne sous le robot : lumière réfléchie.",
    ],
    flashcards: [
      { question: "Qui commande le robot Maqueen ?", reponse: "La **carte micro:bit**, qui exécute le programme téléversé." },
      { question: "Extension du fichier transféré ?", reponse: "**.hex**" },
      { question: "À quoi sert le bouton Reset ?", reponse: "À **relancer** le programme depuis le début (il ne l'efface pas)." },
      { question: "Où sont les capteurs de ligne ?", reponse: "**Sous** le robot, tournés vers le sol." },
      { question: "Comment un capteur de ligne voit-il une ligne noire ?", reponse: "Elle renvoie **très peu de lumière** (une surface claire en renvoie beaucoup)." },
      { question: "Broche du buzzer ?", reponse: "**P0**." },
      { question: "Broches des LED rouges ?", reponse: "**P8** (gauche) et **P12** (droite)." },
      { question: "Quels navigateurs pour le bouton Téléverser ?", reponse: "**Chrome** ou **Edge**." },
      { question: "Pour parcourir 2 m exactement, sur quoi agir ?", reponse: "La **durée** et/ou la **vitesse** (distance = vitesse × temps)." },
      { question: "Durée d'un cycle de sirène (2 notes de 600 ms + 2 pauses de 300 ms) ?", reponse: "**1800 ms**, environ 2 secondes." },
      { question: "Pourquoi mettre ON seulement une fois le robot au sol ?", reponse: "Sinon il démarre sur la table et **tire sur le câble**." },
    ],
  },
];
