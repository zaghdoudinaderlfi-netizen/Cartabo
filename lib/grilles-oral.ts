// Grilles d'évaluation orale communes — définies dans le code (et non en base)
// pour que tous les élèves soient notés sur exactement la même grille. Pur :
// importable côté client (formulaire de notation) comme côté serveur.
//
// Chaque critère a 5 niveaux. Le barème est volontairement exigeant : le
// niveau « Satisfaisant » partout donne 10/20, et « Excellent » n'est
// accordé que si TOUT ce que décrit le niveau « Bien » est acquis ET que
// l'élève va au-delà.

export const NIVEAUX = [
  { label: "Insuffisant", facteur: 0 },
  { label: "Fragile", facteur: 0.25 },
  { label: "Satisfaisant", facteur: 0.5 },
  { label: "Bien", facteur: 0.75 },
  { label: "Excellent", facteur: 1 },
] as const;

/** Nombre maximum d'élèves notés ensemble (oral de groupe). */
export const TAILLE_MAX_GROUPE = 4;

export type CritereGrille = {
  id: string;
  titre: string;
  points: number;
  // Un descripteur par niveau, dans l'ordre de NIVEAUX.
  descripteurs: [string, string, string, string, string];
};

export type GrilleOral = {
  id: string;
  titre: string;
  matiere: "SNT" | "NSI" | "TECHNOLOGIE";
  consigne: string;
  // Page interactive du projet (Cours.pageInteractive) : les liens déposés
  // par les élèves sur ce cours sont affichés à côté de leur nom pendant la
  // notation.
  coursPageInteractive?: string;
  criteres: CritereGrille[];
};

export const GRILLES_ORAL: GrilleOral[] = [
  {
    id: "snt-projet-reseaux-sociaux",
    titre: "SNT — Oral du projet de recherche « Réseaux sociaux »",
    matiere: "SNT",
    coursPageInteractive: "nadtech-snt-reseaux-sociaux.html",
    consigne:
      "Note chaque critère au niveau réellement atteint, pas au niveau espéré. Au moindre doute entre deux niveaux, retiens le plus bas. « Excellent » exige que tout le niveau « Bien » soit acquis ET un vrai plus.",
    criteres: [
      {
        id: "notions",
        titre: "Maîtrise du sujet et des notions SNT",
        points: 5,
        descripteurs: [
          "Sujet non traité, hors sujet ou erreurs graves (confond réseau social, Internet et Web).",
          "Notions citées mais pas expliquées ; récitation, confusions fréquentes.",
          "Les notions principales sont expliquées correctement mais restent superficielles (au moins graphe ou algorithme de recommandation ou modèle économique).",
          "Notions expliquées avec précision et exemples concrets ; vocabulaire juste (graphe, sommet, arête, degré, petit monde, recommandation, données personnelles).",
          "Explique les mécanismes ET les relie entre eux (graphe → recommandation → modèle économique → données), sans aucune erreur, et va au-delà du cours.",
        ],
      },
      {
        id: "recherche",
        titre: "Recherche documentaire et sources",
        points: 3,
        descripteurs: [
          "Aucune source, ou copier-coller visible.",
          "Une seule source, ou des sources non citées / peu fiables (forum, IA sans vérification).",
          "Plusieurs sources citées mais de même type, fiabilité non questionnée.",
          "Sources variées (article, étude, site officiel), datées et citées ; l'élève justifie leur fiabilité.",
          "Sources variées, croisées et comparées ; l'élève repère une contradiction ou une limite et l'explique.",
        ],
      },
      {
        id: "analyse",
        titre: "Analyse et esprit critique",
        points: 3,
        descripteurs: [
          "Aucune prise de recul : description ou opinion seule.",
          "Avis personnel sans argument ni exemple.",
          "Cite des enjeux (vie privée, cyberharcèlement, bulles de filtre, identité numérique) sans les analyser.",
          "Analyse argumentée d'au moins deux enjeux, avantages ET risques, avec exemples précis.",
          "Analyse nuancée et personnelle, propose des solutions concrètes et discute leurs limites.",
        ],
      },
      {
        id: "expression",
        titre: "Expression orale et posture",
        points: 4,
        descripteurs: [
          "Lit intégralement ses notes ou l'écran, inaudible, ou refuse de présenter.",
          "Lit la plupart du temps ; débit trop rapide ou hésitations constantes, peu de regard vers l'auditoire.",
          "S'exprime de façon compréhensible mais s'appuie souvent sur ses notes ; langage parfois familier.",
          "Parle sans lire (notes seulement en appui), voix claire, regarde l'auditoire, langage soutenu.",
          "Aisance remarquable : captive l'auditoire, rythme maîtrisé, vocabulaire précis, gère le trac.",
        ],
      },
      {
        id: "structure",
        titre: "Structure et support",
        points: 2,
        descripteurs: [
          "Aucun plan ni support, ou support illisible.",
          "Plan confus ; support surchargé de texte ou recopié.",
          "Plan identifiable ; support correct mais qui double le discours.",
          "Plan annoncé et suivi, transitions ; support clair (schémas, mots-clés) ; temps respecté.",
          "Construction rigoureuse avec introduction problématisée et conclusion ; support qui apporte une vraie plus-value.",
        ],
      },
      {
        id: "capsule",
        titre: "Capsule vidéo de sensibilisation",
        points: 4,
        descripteurs: [
          "Aucune capsule rendue, ou vidéo hors sujet.",
          "Capsule très incomplète : message confus, son inaudible ou durée non respectée, pas de partie en anglais.",
          "Message compréhensible (définition du cyberharcèlement, au moins une conséquence) mais réalisation sommaire ; partie en anglais très courte ou fautive.",
          "Message juste et complet (définition, conséquences, solutions, numéro 3018) ; son clair, montage soigné, 1 à 3 min, partie en anglais correcte.",
          "Capsule percutante et originale (scénario, mise en scène) qui pourrait réellement sensibiliser d'autres élèves, tout le niveau « Bien » étant acquis.",
        ],
      },
      {
        id: "questions",
        titre: "Réponses aux questions",
        points: 3,
        descripteurs: [
          "Ne répond pas ou répond à côté.",
          "Réponses très courtes ou hésitantes, sans justification.",
          "Répond correctement aux questions simples, en difficulté dès qu'on approfondit.",
          "Réponses justifiées et précises, y compris sur une question inattendue.",
          "Rebondit sur les questions pour approfondir, défend son point de vue avec des arguments solides.",
        ],
      },
    ],
  },
];

export function obtenirGrille(id: string): GrilleOral | undefined {
  return GRILLES_ORAL.find((g) => g.id === id);
}

export function totalPointsGrille(grille: GrilleOral): number {
  return grille.criteres.reduce((acc, c) => acc + c.points, 0);
}

/** Points d'un critère pour un niveau donné (0..4), au quart de point. */
export function pointsCritere(critere: CritereGrille, niveau: number): number {
  const facteur = NIVEAUX[niveau]?.facteur ?? 0;
  return Math.round(critere.points * facteur * 4) / 4;
}

/**
 * Note /20 à partir des niveaux choisis (critère id → niveau 0..4), arrondie
 * au demi-point inférieur — jamais d'arrondi à l'avantage de l'élève.
 * Renvoie null tant qu'un critère n'est pas noté.
 */
export function noteGrille(grille: GrilleOral, niveaux: Record<string, number>): number | null {
  let total = 0;
  for (const c of grille.criteres) {
    const n = niveaux[c.id];
    if (!Number.isInteger(n) || n < 0 || n >= NIVEAUX.length) return null;
    total += pointsCritere(c, n);
  }
  const sur20 = (total / totalPointsGrille(grille)) * 20;
  return Math.floor(sur20 * 2 + 1e-9) / 2;
}
