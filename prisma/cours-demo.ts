// Cours de DÉMONSTRATION : quelques chapitres et leçons fictifs, pour que
// l'entrée « Cours » montre quelque chose aux visiteurs. Utilisé par
// prisma/seed-demo.ts.
import type { PrismaClient } from "@prisma/client";

type LeconDemo = { titre: string; contenu: string; lien?: string; publiee?: boolean };
type ChapitreDemo = { matiere: string; /** Rang de l'enseignant : « principal » ou rang parmi les autres enseignants. */ enseignant: "principal" | number; /** Rangs dans la liste des classes. */ classes: number[]; titre: string; lecons: LeconDemo[] };

export const COURS_DEMO: ChapitreDemo[] = [
  {
    matiere: "MATHS",
    enseignant: "principal",
    classes: [0, 1],
    titre: "Chapitre 1 — Les nombres relatifs",
    lecons: [
      {
        titre: "Découvrir les nombres relatifs",
        contenu: `Un nombre relatif est un nombre précédé d'un signe : + ou −.

• Les nombres positifs sont plus grands que 0 : +3 ; +7,5 ; +12.
  On peut les écrire sans leur signe : +3 = 3.
• Les nombres négatifs sont plus petits que 0 : −2 ; −4,5 ; −10.
• 0 est à la fois positif et négatif.

Dans la vie courante
— Température : −3 °C, c'est 3 degrés en dessous de zéro.
— Altitude : la mer Morte est à environ −430 m.
— Étages : le parking est au niveau −1.

Sur une droite graduée
Chaque point est repéré par un nombre relatif, son abscisse.
Les nombres négatifs sont à gauche de 0, les nombres positifs à droite.

À retenir
La distance à zéro d'un nombre est le nombre sans son signe.
La distance à zéro de −5 est 5 ; celle de +5 est 5 aussi.
−5 et +5 sont des nombres opposés.`,
      },
      {
        titre: "Comparer deux nombres relatifs",
        contenu: `Règle 1 — Un nombre négatif est toujours plus petit qu'un nombre positif.
Exemple : −8 < 2.

Règle 2 — De deux nombres positifs, le plus grand est celui qui a la plus grande distance à zéro.
Exemple : 3 < 7.

Règle 3 — De deux nombres négatifs, le plus grand est celui qui a la plus PETITE distance à zéro.
Exemple : −7 < −3, car −3 est plus près de 0.

Astuce
Sur la droite graduée, le plus petit des deux nombres est toujours celui qui est le plus à gauche.

Exercice
Range dans l'ordre croissant : 4 ; −6 ; 0 ; −1,5 ; 2,5.
Réponse : −6 < −1,5 < 0 < 2,5 < 4.`,
      },
      {
        titre: "Additionner deux nombres relatifs",
        contenu: `Cas 1 — Les deux nombres ont le même signe
On additionne les distances à zéro et on garde le signe commun.
(+3) + (+5) = +8
(−3) + (−5) = −8

Cas 2 — Les deux nombres sont de signes contraires
On soustrait les distances à zéro et on garde le signe de celui qui a la plus grande distance à zéro.
(−7) + (+4) = −3   (7 − 4 = 3, et −7 l'emporte)
(+9) + (−2) = +7

Cas particulier
La somme de deux nombres opposés est égale à 0 : (−5) + (+5) = 0.

Exercice
Calcule : (−6) + (−4) ; (−6) + (+10) ; (+2,5) + (−4).
Réponses : −10 ; +4 ; −1,5.`,
        lien: "https://www.geogebra.org/classic",
      },
      { titre: "Soustraire deux nombres relatifs", contenu: "Leçon en préparation : soustraire un nombre, c'est ajouter son opposé.", publiee: false },
    ],
  },
  {
    matiere: "MATHS",
    enseignant: "principal",
    classes: [0, 1],
    titre: "Chapitre 2 — Les triangles",
    lecons: [
      {
        titre: "La somme des angles d'un triangle",
        contenu: `Propriété
Dans un triangle, la somme des mesures des trois angles est égale à 180°.

Exemple
Dans le triangle ABC, l'angle A mesure 50° et l'angle B mesure 60°.
Angle C = 180° − (50° + 60°) = 180° − 110° = 70°.

Cas particuliers
• Triangle rectangle : un angle droit (90°) ; les deux autres angles font 90° à eux deux.
• Triangle isocèle : les deux angles à la base sont égaux.
• Triangle équilatéral : les trois angles mesurent 60°.

Exercice
Un triangle isocèle a un angle au sommet de 40°. Combien mesure chaque angle à la base ?
Réponse : (180° − 40°) ÷ 2 = 70°.`,
      },
    ],
  },
  {
    matiere: "INFORMATIQUE",
    enseignant: "principal",
    classes: [0],
    titre: "Algorithmes et programmation",
    lecons: [
      {
        titre: "Qu'est-ce qu'un algorithme ?",
        contenu: `Un algorithme est une suite d'instructions, dans un ordre précis, qui permet de résoudre un problème.

Exemples de tous les jours
— une recette de cuisine ;
— le chemin pour aller de la maison à l'école ;
— la méthode pour poser une addition.

Un bon algorithme est
• précis : chaque instruction se comprend d'une seule façon ;
• ordonné : l'ordre des instructions compte ;
• fini : il s'arrête.

Exemple — Préparer un thé
1. Faire bouillir l'eau.
2. Mettre le thé dans la théière.
3. Verser l'eau.
4. Attendre trois minutes.
5. Servir.

Question
Que se passe-t-il si l'on échange les étapes 1 et 3 ?`,
      },
      {
        titre: "Premiers pas avec Scratch",
        contenu: `Scratch permet de programmer en assemblant des blocs de couleur, sans rien installer.

Les familles de blocs à connaître
• Mouvement (bleu) : avancer, tourner.
• Apparence (violet) : dire quelque chose, changer de costume.
• Événements (jaune) : « quand le drapeau vert est cliqué ».
• Contrôle (orange) : répéter, attendre, si… alors.

Premier programme
Quand le drapeau vert est cliqué
  répéter 4 fois
    avancer de 100 pas
    tourner de 90 degrés

Que dessine le lutin si son stylo est en position d'écriture ? Un carré.`,
        lien: "https://scratch.mit.edu/projects/editor/",
      },
    ],
  },
  {
    matiere: "ARABE",
    enseignant: 0,
    classes: [0],
    titre: "النص السردي",
    lecons: [
      {
        titre: "بنية النص السردي",
        contenu: `النص السردي نصّ يروي أحداثًا تقوم بها شخصيات في زمان ومكان محدَّدين.

يتكوّن من ثلاث مراحل:
١. وضع البداية: تقديم الشخصيات والزمان والمكان.
٢. سياق التحوّل: حدث يغيّر الوضع، ثم تتوالى الأحداث حتى تبلغ العقدة.
٣. وضع الختام: الحلّ والنهاية.

مقوّمات السرد:
• الشخصيات: رئيسية وثانوية.
• الإطار الزماني والإطار المكاني.
• الأحداث مرتّبة ترتيبًا زمنيًا.

تمرين:
اقرأ قصة قصيرة وحدّد فيها المراحل الثلاث.`,
      },
    ],
  },
];

/** Crée les chapitres et les leçons de démonstration. Les matières absentes de l'établissement sont ignorées. */
export async function creerCoursDemo(
  prisma: PrismaClient,
  cible: { etablissementId: string; enseignantPrincipalId: string; autresEnseignantIds: string[]; matiereId: (code: string) => string | undefined; classeIds: string[] }
): Promise<number> {
  const rangs = new Map<string, number>();
  let lecons = 0;
  for (const chapitre of COURS_DEMO) {
    const matiereId = cible.matiereId(chapitre.matiere);
    const enseignantId = chapitre.enseignant === "principal" ? cible.enseignantPrincipalId : cible.autresEnseignantIds[chapitre.enseignant];
    if (!matiereId || !enseignantId) continue;
    const cle = `${enseignantId}|${matiereId}`;
    const ordre = rangs.get(cle) ?? 0;
    rangs.set(cle, ordre + 1);
    await prisma.chapitre.create({
      data: {
        etablissementId: cible.etablissementId,
        enseignantId,
        matiereId,
        titre: chapitre.titre,
        ordre,
        classes: { create: chapitre.classes.map((rang) => ({ classeId: cible.classeIds[rang] })) },
        lecons: {
          create: chapitre.lecons.map((l, i) => ({ etablissementId: cible.etablissementId, titre: l.titre, contenu: l.contenu, lien: l.lien ?? null, publiee: l.publiee ?? true, ordre: i })),
        },
      },
    });
    lecons += chapitre.lecons.length;
  }
  return lecons;
}
