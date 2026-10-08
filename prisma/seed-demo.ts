import "dotenv/config";
import { randomUUID } from "crypto";
import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import {
  CODE_INSCRIPTION_CLASSE_DEMO,
  EMAIL_ELEVE_DEMO,
  EMAIL_PROF_DEMO,
} from "../lib/demo-constants";

// Client Prisma dédié à ce script (pas d'import de lib/prisma.ts, qui charge
// "server-only" et casse hors runtime Next.js — voir aussi prisma/seed.ts).
const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter });

// Seed dédié à la démo publique (bouton "Voir la démo" sur l'accueil, sans
// connexion) — indépendant de prisma/seed.ts (bootstrap initial de la base).
// Rejouable à volonté : tout est fait par upsert, donc relancer ce script
// (`npm run seed:demo`) remet les comptes et données de démo dans un état
// propre si elles se sont dégradées (ex: un visiteur a quand même réussi à
// modifier quelque chose, ou pour rafraîchir les dates).
//
// Niveau/matière : PREMIERE ⇔ NSI (voir MATIERE_PAR_NIVEAU dans
// lib/classes-constants.ts — c'est la seule combinaison valide pour ce
// niveau, toutes les requêtes élève/prof filtrent strictement les deux
// ensemble).

function anneeScolaireActuelle(): string {
  const maintenant = new Date();
  const annee = maintenant.getFullYear();
  // L'année scolaire démarre en septembre (mois index 8).
  return maintenant.getMonth() >= 8 ? `${annee}-${annee + 1}` : `${annee - 1}-${annee}`;
}

async function motDePasseInutilisable(): Promise<string> {
  // Les comptes démo ne se connectent jamais via le formulaire email/mot de
  // passe (voir demarrerDemoAction) : ce hash ne sert donc jamais, mais le
  // champ est requis en base et bcrypt.compare doit pouvoir s'exécuter dessus
  // sans erreur si jamais quelqu'un essayait.
  return bcrypt.hash(randomUUID() + randomUUID(), 10);
}

// Fichiers HTML interactifs réels du chapitre 1 (activité) et du chapitre 7
// (cours) — voir contenu/cours/*.html. La démo réutilise ces vrais cours
// NSI (déjà publiés pour les classes réelles) plutôt que du contenu
// inventé : un cours démo n'a pas d'isolation par classe (voir
// lib/cours.ts, listerCoursPublies), donc toute classe PREMIERE/NSI — y
// compris la classe démo — les voit déjà automatiquement dès qu'ils sont
// publiés et visibleEleves. Pas de "vrai" cours créé ici : juste une
// référence par pageInteractive, résolue à l'exécution.
const FICHIER_ACTIVITE = "nadtech-nsi-ch1-exercices.html";
const FICHIER_COURS_ENTIERS = "nadtech-nsi-ch7-representation-entiers.html";

async function main() {
  // ── Classe démo (isolée des vraies classes) ──────────────────────────
  const classe = await prisma.classe.upsert({
    where: { codeInscription: CODE_INSCRIPTION_CLASSE_DEMO },
    update: { estDemo: true },
    create: {
      nom: "Classe Démo",
      niveau: "PREMIERE",
      codeInscription: CODE_INSCRIPTION_CLASSE_DEMO,
      anneeScolaire: anneeScolaireActuelle(),
      estDemo: true,
    },
  });

  // ── Comptes démo ──────────────────────────────────────────────────────
  const motDePasse = await motDePasseInutilisable();

  const eleveDemo = await prisma.user.upsert({
    where: { email: EMAIL_ELEVE_DEMO },
    update: { isDemo: true, classeId: classe.id, nom: "Démo", prenom: "Élève", role: "ELEVE" },
    create: {
      email: EMAIL_ELEVE_DEMO,
      nom: "Démo",
      prenom: "Élève",
      motDePasse,
      role: "ELEVE",
      classeId: classe.id,
      isDemo: true,
    },
  });

  // Photo statique servie depuis /public (voir avatarPhotoUrl, prioritaire
  // sur l'avatar Avataaars généré dans AvatarDisplay).
  const avatarPhotoUrlProfDemo = "/WhatsApp%20Image%202026-06-19%20at%2018.49.39.jpeg";

  const profDemo = await prisma.user.upsert({
    where: { email: EMAIL_PROF_DEMO },
    update: { isDemo: true, nom: "Démo", prenom: "Prof", role: "PROF", avatarPhotoUrl: avatarPhotoUrlProfDemo },
    create: {
      email: EMAIL_PROF_DEMO,
      nom: "Démo",
      prenom: "Prof",
      motDePasse,
      role: "PROF",
      isDemo: true,
      avatarPhotoUrl: avatarPhotoUrlProfDemo,
    },
  });

  // ── Cours ─────────────────────────────────────────────────────────────
  // findFirstOrThrow (et non upsert) : ce sont de vrais cours de production
  // gérés par le prof via l'éditeur, pas des fixtures de démo — le script
  // échoue bruyamment si l'un des deux a été renommé/supprimé plutôt que de
  // recréer silencieusement un doublon.
  const coursActivite = await prisma.cours.findFirstOrThrow({
    where: { pageInteractive: FICHIER_ACTIVITE },
  });
  const coursEntiers = await prisma.cours.findFirstOrThrow({
    where: { pageInteractive: FICHIER_COURS_ENTIERS },
  });

  // ── Quiz : deux quiz, scores variés ─────────────────────────────────
  let quiz1 = await prisma.quiz.findFirst({ where: { titre: "Quiz démo : bases de Python" } });
  if (!quiz1) {
    quiz1 = await prisma.quiz.create({
      data: {
        titre: "Quiz démo : bases de Python",
        niveau: "PREMIERE",
        matiere: "NSI",
        chapitre: 1,
        visibleEleves: true,
        auteurId: profDemo.id,
        questions: {
          create: [
            { enonce: "Quelle fonction affiche du texte en Python ?", choixA: "print()", choixB: "echo()", choixC: "afficher()", choixD: "log()", bonneReponse: 0, ordre: 1 },
            { enonce: "Comment déclare-t-on une variable en Python ?", choixA: "var x = 1", choixB: "x = 1", choixC: "int x = 1", choixD: "let x = 1", bonneReponse: 1, ordre: 2 },
            { enonce: "Quel symbole commence un commentaire ?", choixA: "//", choixB: "<!--", choixC: "#", choixD: "/*", bonneReponse: 2, ordre: 3 },
            { enonce: "Que renvoie type(3.14) ?", choixA: "int", choixB: "str", choixC: "bool", choixD: "float", bonneReponse: 3, ordre: 4 },
          ],
        },
      },
    });
  }

  // Recherché aussi par son ancien titre ("algorithmique") : ce quiz existait
  // déjà côté représentation-des-entiers avant ce changement, on le renomme
  // en place plutôt que d'en recréer un doublon orphelin.
  let quiz2 = await prisma.quiz.findFirst({
    where: { titre: { in: ["Quiz démo : algorithmique", "Quiz démo : représentation des entiers"] } },
  });
  const donneesQuiz2 = {
    titre: "Quiz démo : représentation des entiers",
    niveau: "PREMIERE" as const,
    matiere: "NSI" as const,
    chapitre: 7,
    visibleEleves: true,
  };
  const questionsQuiz2 = [
    { enonce: "Combien de valeurs distinctes peut-on représenter sur 8 bits ?", choixA: "8", choixB: "16", choixC: "128", choixD: "256", bonneReponse: 3, ordre: 1 },
    { enonce: "Quelle est l'écriture binaire de 13 ?", choixA: "1101", choixB: "1011", choixC: "1110", choixD: "1001", bonneReponse: 0, ordre: 2 },
    { enonce: "En complément à deux sur 8 bits, comment représente-t-on un nombre négatif ?", choixA: "On ajoute un signe -", choixB: "On inverse les bits et on ajoute 1", choixC: "On inverse juste le premier bit", choixD: "On stocke sa valeur absolue", bonneReponse: 1, ordre: 3 },
  ];
  if (!quiz2) {
    quiz2 = await prisma.quiz.create({
      data: { ...donneesQuiz2, auteurId: profDemo.id, questions: { create: questionsQuiz2 } },
    });
  } else if (quiz2.titre !== donneesQuiz2.titre) {
    quiz2 = await prisma.quiz.update({
      where: { id: quiz2.id },
      data: { ...donneesQuiz2, questions: { deleteMany: {}, create: questionsQuiz2 } },
    });
  }

  async function creerTentative(quizId: string, score: number, bonnesReponses: number, total: number) {
    const dejaJoue = await prisma.tentativeQuiz.findFirst({ where: { quizId, eleveId: eleveDemo.id } });
    if (dejaJoue) return;
    await prisma.tentativeQuiz.create({
      data: {
        quizId,
        eleveId: eleveDemo.id,
        score,
        bonnesReponses,
        serieActuelle: 0,
        serieMax: Math.min(bonnesReponses, total),
      },
    });
  }
  await creerTentative(quiz1.id, 340, 3, 4);
  await creerTentative(quiz2.id, 210, 2, 3);

  // ── Suivi "vie de classe" : de quoi débloquer un palier avancé ──────
  const entreesExistantes = await prisma.entreeSuivi.count({ where: { eleveId: eleveDemo.id } });
  if (entreesExistantes === 0) {
    const etoiles = [
      [5, 5, 4], [4, 5, 5], [5, 4, 5], [4, 4, 4], [5, 5, 5],
      [3, 4, 4], [5, 5, 4], [4, 5, 5], [5, 4, 4], [4, 4, 5],
      [5, 5, 5], [4, 4, 4],
    ];
    for (let i = 0; i < etoiles.length; i++) {
      const [travailFait, assiduite, comportement] = etoiles[i];
      const date = new Date();
      date.setDate(date.getDate() - (etoiles.length - i) * 7);
      await prisma.entreeSuivi.create({
        data: {
          eleveId: eleveDemo.id,
          classeId: classe.id,
          date,
          travailFait,
          assiduite,
          comportement,
        },
      });
    }
  }

  // ── Comptes-rendus : un noté, un en attente (pour le prof démo) ────
  const crExistants = await prisma.compteRendu.count({ where: { eleveId: eleveDemo.id } });
  if (crExistants === 0) {
    await prisma.compteRendu.create({
      data: {
        coursId: coursActivite.id,
        noms: "Démo Élève",
        eleveId: eleveDemo.id,
        classeId: classe.id,
        noteEtoiles: 4,
        dateDepot: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000),
      },
    });
    await prisma.compteRendu.create({
      data: {
        coursId: coursEntiers.id,
        noms: "Démo Élève",
        eleveId: eleveDemo.id,
        classeId: classe.id,
        noteEtoiles: null,
        dateDepot: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000),
      },
    });
  }

  // ── Notification de démo ────────────────────────────────────────────
  const notifExistante = await prisma.notification.findFirst({
    where: { destinataireId: eleveDemo.id, message: { contains: "compte-rendu" } },
  });
  if (!notifExistante) {
    await prisma.notification.create({
      data: {
        destinataireId: eleveDemo.id,
        message: "Ton compte-rendu sur « Arithmétique et variables » a été noté : 4/5 ⭐",
        matiere: "NSI",
        type: "NOTE",
        lu: false,
      },
    });
  }

  console.log("Classe démo :", classe.nom, "-", classe.codeInscription);
  console.log("Élève démo :", eleveDemo.email);
  console.log("Prof démo  :", profDemo.email);
  console.log("Cours démo :", coursActivite.titre, "/", coursEntiers.titre);
  console.log("Quiz démo  :", quiz1.titre, "/", quiz2.titre);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
