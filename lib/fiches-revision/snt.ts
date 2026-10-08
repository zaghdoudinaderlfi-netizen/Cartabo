// Fiches de révision SNT (seconde), rédigées à partir des cours de
// contenu/cours/. Numéros = chapitres de la base (champ Cours.chapitre).
import type { FicheChapitre } from "./types";

export const FICHES_SNT: FicheChapitre[] = [
  {
    slug: "snt-ch1-reseaux-sociaux",
    matiere: "SNT",
    numero: 1,
    titre: "Les réseaux sociaux",
    accroche: "Graphes et petit monde, données personnelles, cyberharcèlement, intox et modèle économique.",
    motsCles: ["graphe", "sommet / arête", "distance", "excentricité", "centre · rayon · diamètre", "petit monde", "RGPD", "intox"],
    blocs: [
      {
        titre: "Représenter un réseau par un graphe",
        emoji: "🕸️",
        points: [
          "Un **graphe** = des **sommets** (les personnes, des cercles) reliés par des **arêtes** (les relations, des segments).",
          "« X est ami avec Y » et « Y est ami avec X » = la **même** relation → **une seule arête**.",
          "On peut aussi utiliser un **tableau à double entrée** : il est **symétrique** (cocher (A ; B) coche aussi (B ; A)).",
          "Deux dessins différents représentent le même graphe s'ils ont les mêmes sommets et les mêmes arêtes.",
        ],
        memo: "Nombre d'amis d'une personne = nombre d'arêtes qui partent de son sommet. Somme des amis ÷ 2 = nombre d'arêtes.",
      },
      {
        titre: "Les six mots à connaître",
        emoji: "📚",
        points: ["Exemples sur le graphe du cours : A–B, A–C, A–D, B–D, C–D, C–E, D–E, D–F, E–F."],
        tableau: {
          entetes: ["Mot", "Définition", "Exemple"],
          lignes: [
            ["Chaîne", "Suite d'arêtes consécutives reliant x à y", "A-D-E-C"],
            ["Distance", "Nombre **minimum** d'arêtes entre deux sommets", "d(A ; F) = 2 (A-D-F)"],
            ["Excentricité", "Distance **maximale** d'un sommet aux autres", "A : 1,1,1,2,2 → 2"],
            ["Centre", "Sommet(s) d'excentricité **minimale**", "D (excentricité 1)"],
            ["Rayon", "Excentricité d'un centre", "1"],
            ["Diamètre", "Distance **maximale** entre deux sommets", "2"],
          ],
        },
        memo: "**Rayon = la plus petite** excentricité, **diamètre = la plus grande**. Comme pour un cercle : rayon ≤ diamètre.",
        attention: "Le centre n'est **pas forcément unique** : si plusieurs sommets ont la même excentricité minimale, ils sont tous des centres.",
      },
      {
        titre: "La méthode pour mesurer un graphe",
        emoji: "📏",
        points: [
          "1. Remplir le **tableau des distances** (reliés = 1 ; un voisin commun = 2 ; etc.).",
          "2. **Excentricité** d'un sommet = le plus grand nombre de **sa ligne**.",
          "3. **Diamètre** = le plus grand nombre de **tout le tableau** (= la plus grande excentricité).",
          "4. **Rayon** = la plus petite excentricité ; **centre(s)** = le(s) sommet(s) qui l'ont.",
        ],
      },
      {
        titre: "Le petit monde",
        emoji: "🌍",
        points: [
          "**Expérience de Milgram (1967)** : des personnes du centre des États-Unis devaient faire parvenir une lettre à un destinataire près de Boston, en passant seulement par des connaissances.",
          "Résultat : environ **6 intermédiaires** → les « **six degrés de séparation** ».",
          "Dans un graphe du monde, l'excentricité d'un sommet quelconque serait donc d'environ **6**.",
          "Avec les réseaux sociaux, les distances ont **diminué** : sur Facebook, distance moyenne ≈ **4,7 (2011)** puis ≈ **4,6 (2016)**.",
        ],
        memo: "**Milgram 1967 → 6 degrés** : le **6** de 19**6**7.",
      },
      {
        titre: "Les critiques de Milgram",
        emoji: "🔍",
        points: [
          "**Peu de lettres arrivées** (environ 1 sur 5) : on ne mesure que les chaînes réussies.",
          "**Échantillon petit et peu représentatif** (une seule région, un seul pays).",
          "Beaucoup de chaînes **abandonnées** en route.",
          "Des études plus récentes, à grande échelle, ont vérifié le résultat.",
        ],
      },
      {
        titre: "Identité numérique et données",
        emoji: "🔐",
        points: [
          "Les réseaux proposent des **paramètres de confidentialité** (compte privé, mentions, localisation, pubs personnalisées).",
          "Le **RGPD** (Europe) garantit le **droit à la portabilité** : obtenir une copie de ses données.",
          "**Désactiver** un compte = réversible ; **supprimer** = définitif.",
          "Les réponses se trouvent dans la **politique de confidentialité** (astuce : Ctrl + F).",
          "La **CNIL** s'occupe des données personnelles et des droits des utilisateurs.",
        ],
      },
      {
        titre: "Cyberharcèlement",
        emoji: "🛡️",
        points: [
          "Formes : insultes, moqueries répétées, usurpation d'identité, diffusion d'images sans accord, exclusion d'un groupe.",
          "C'est un **délit** puni par la loi, avec circonstances aggravantes si la victime est mineure.",
          "Réagir : **ne pas répondre**, **garder les preuves** (captures), **signaler**, **bloquer**, **en parler à un adulte**.",
        ],
        tableau: {
          entetes: ["Numéro", "Pour quoi"],
          lignes: [
            ["📞 3018", "Cyberharcèlement — gratuit, confidentiel, 7j/7 (association e-Enfance)"],
            ["📞 119", "Enfance en danger"],
          ],
        },
        memo: "Si ça t'arrive, ou à quelqu'un que tu connais : **3018**, et parle à un adulte de confiance (parent, prof, CPE, infirmière).",
      },
      {
        titre: "Info ou intox ?",
        emoji: "🕵️",
        points: [
          "Signaux d'alerte : **urgence** (« partagez vite »), MAJUSCULES et emoji d'alarme, « on vous cache la vérité », **compte récent**, **aucune source**, lien vers une **boutique**.",
          "Signes de fiabilité : **source identifiable**, lien vers le document original, méthode expliquée, ton neutre, **corrections publiques** datées.",
          "Vérifier une photo : **recherche d'image inversée**.",
        ],
        memo: "Les 4 réflexes : **Qui** publie ? **Quand** ? **Quelle source** ? **Que ressens-tu** ? Colère ou panique = ralentis avant de partager.",
      },
      {
        titre: "Le modèle économique",
        emoji: "💰",
        points: [
          "Revenus : **publicité ciblée**, abonnements, commissions, partenariats avec des créateurs.",
          "Les **données personnelles** valent de l'argent : elles permettent de cibler les publicités.",
          "Revenu annuel ÷ nombre d'utilisateurs = ce que « vaut » un utilisateur.",
        ],
        memo: "**Si c'est gratuit, cherche d'où vient l'argent** : ce sont les annonceurs qui paient.",
      },
    ],
    aRetenir: [
      "Graphe = sommets (personnes) + arêtes (relations).",
      "Distance = minimum d'arêtes ; excentricité = distance max d'un sommet.",
      "Rayon = plus petite excentricité (centre) ; diamètre = plus grande distance.",
      "Milgram 1967 : six degrés de séparation ; critiqué ; plus court aujourd'hui.",
      "Cyberharcèlement : 3018. Intox : qui ? quand ? quelle source ?",
    ],
    flashcards: [
      { question: "Dans un graphe de réseau social, que représentent les sommets et les arêtes ?", reponse: "**Sommets** = les personnes ; **arêtes** = les relations." },
      { question: "Qu'est-ce que la distance entre deux sommets ?", reponse: "Le **nombre minimum d'arêtes** d'une chaîne qui les relie." },
      { question: "Qu'est-ce que l'excentricité d'un sommet ?", reponse: "La **distance maximale** entre ce sommet et tous les autres." },
      { question: "Qu'est-ce que le centre d'un graphe ?", reponse: "Le ou les sommets d'**excentricité minimale**." },
      { question: "Qu'est-ce que le rayon d'un graphe ?", reponse: "L'**excentricité d'un centre** (la plus petite excentricité)." },
      { question: "Qu'est-ce que le diamètre d'un graphe ?", reponse: "La **distance maximale** entre deux sommets." },
      { question: "Le centre d'un graphe est-il toujours unique ?", reponse: "**Non**, plusieurs sommets peuvent avoir l'excentricité minimale." },
      { question: "Somme des amis de tous les abonnés = 16. Combien d'arêtes ?", reponse: "16 ÷ 2 = **8** arêtes (chaque arête a deux extrémités)." },
      { question: "Qui a fait l'expérience du petit monde, et quand ?", reponse: "**Stanley Milgram**, en **1967**." },
      { question: "Que sont les « six degrés de séparation » ?", reponse: "Deux personnes au hasard sont reliées par une chaîne d'environ **6** connaissances." },
      { question: "Pourquoi l'expérience de Milgram est-elle critiquée ?", reponse: "Peu de lettres arrivées (≈ 1 sur 5), échantillon petit et peu représentatif, chaînes abandonnées." },
      { question: "Les réseaux sociaux ont-ils rapproché les gens ?", reponse: "**Oui** : distance moyenne ≈ 4,6–4,7 sur Facebook." },
      { question: "Désactiver ou supprimer un compte : quelle différence ?", reponse: "Désactiver = **réversible** ; supprimer = **définitif**." },
      { question: "Quel droit du RGPD permet d'obtenir une copie de ses données ?", reponse: "Le **droit à la portabilité**." },
      { question: "Numéro contre le cyberharcèlement ?", reponse: "Le **3018** (gratuit, confidentiel)." },
      { question: "Cite 3 signaux d'une intox.", reponse: "Urgence à partager, aucune source, compte récent (aussi : majuscules, « on vous cache », lien commercial)." },
      { question: "Comment un réseau social gratuit gagne-t-il de l'argent ?", reponse: "Surtout par la **publicité ciblée**, payée par les annonceurs grâce aux données." },
    ],
  },
];
