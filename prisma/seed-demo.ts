// Établissement de DÉMONSTRATION publique : fictif, en lecture seule, ouvert
// sans mot de passe depuis /demo (un compte par rôle).
//
// Rejouable : l'établissement de démonstration est effacé puis recréé. Le
// script ne touche à rien d'autre ; il peut tourner en production.
//
// Usage : npm run seed:demo
import "dotenv/config";
import { randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { ID_ETABLISSEMENT_DEMO, ROLES_DEMO, emailDemo } from "../lib/demo";
import { MATIERES_COURANTES, SECTIONS_TUNISIE, niveauxDesCycles } from "../lib/referentiel-tunisie";
import { genererEdt, type CadreEdt } from "../lib/edt-generateur";
import { periodeDeLaDate } from "../lib/notes-regles";
import { libelleAnnee, trimestresParDefaut } from "../lib/structure-regles";
import { creerCoursDemo } from "./cours-demo";
import { creerQuizDemo } from "./quiz-demo";
import { creerFicheDemo } from "./fiches-demo";
import { creerOralDemo } from "./oral-demo";

// Client dédié : lib/prisma.ts charge "server-only" et ne s'importe pas hors de Next.js.
const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DIRECT_URL }) });
const etablissementId = ID_ETABLISSEMENT_DEMO;

const PERSONNEL = {
  DIRECTION: { nom: "Ben Salah", prenom: "Leïla", nomAr: "بن صالح", prenomAr: "ليلى" },
  VIE_SCOLAIRE: { nom: "Trabelsi", prenom: "Karim", nomAr: "الطرابلسي", prenomAr: "كريم" },
  ENSEIGNANT: { nom: "Gharbi", prenom: "Sonia", nomAr: "الغربي", prenomAr: "سنية" },
  ELEVE: { nom: "Mansouri", prenom: "Yassine", nomAr: "المنصوري", prenomAr: "ياسين" },
  PARENT: { nom: "Mansouri", prenom: "Hedi", nomAr: "المنصوري", prenomAr: "الهادي" },
} as const;

const AUTRES_ENSEIGNANTS = [
  { nom: "Jebali", prenom: "Mourad", nomAr: "الجبالي", prenomAr: "مراد" },
  { nom: "Chaabane", prenom: "Amel", nomAr: "شعبان", prenomAr: "أمل" },
];

// Camarades fictifs, répartis entre les classes.
const ELEVES = [
  ["Ben Ali", "Sarra", "بن علي", "سارة"],
  ["Hammami", "Aziz", "الهمامي", "عزيز"],
  ["Chebbi", "Nour", "الشابي", "نور"],
  ["Saidi", "Rayen", "السعيدي", "ريان"],
  ["Bouazizi", "Mariem", "البوعزيزي", "مريم"],
  ["Khelifi", "Adam", "الخليفي", "آدم"],
  ["Mejri", "Lina", "الماجري", "لينا"],
  ["Mansouri", "Ines", "المنصوري", "إيناس"],
  ["Dridi", "Skander", "الدريدي", "إسكندر"],
  ["Ayari", "Farah", "العياري", "فرح"],
  ["Zouari", "Malek", "الزواري", "مالك"],
  ["Ferchichi", "Yasmine", "الفرشيشي", "ياسمين"],
] as const;

// Ressources de démonstration : sites publics et gratuits, par matière ; « classes » = rangs dans la liste des classes.
const RESSOURCES_DEMO = [
  { matiere: "MATHS", titre: "GeoGebra", description: "Tracer des figures et des courbes, en ligne, sans rien installer.", lien: "https://www.geogebra.org/classic", classes: [0, 1, 2] },
  { matiere: "MATHS", titre: "Khan Academy — Mathématiques", description: "Leçons en vidéo et exercices corrigés.", lien: "https://fr.khanacademy.org/math", classes: [0, 1] },
  { matiere: "INFORMATIQUE", titre: "Scratch", description: "Programmer en assemblant des blocs.", lien: "https://scratch.mit.edu/", classes: [0] },
] as const;

async function main() {
  const existant = await prisma.etablissement.findUnique({ where: { id: etablissementId }, select: { estDemo: true } });
  if (existant && !existant.estDemo) throw new Error("L'identifiant de démonstration désigne un vrai établissement : arrêt.");

  // Les classes retiennent l'année et le niveau (onDelete: Restrict) : elles partent d'abord.
  await prisma.user.deleteMany({ where: { etablissementId } });
  await prisma.classe.deleteMany({ where: { etablissementId } });
  await prisma.etablissement.deleteMany({ where: { id: etablissementId } });

  // Année scolaire en cours au moment du lancement (rentrée en septembre).
  const maintenant = new Date();
  const debut = maintenant.getUTCMonth() >= 7 ? maintenant.getUTCFullYear() : maintenant.getUTCFullYear() - 1;
  const dateDebut = new Date(Date.UTC(debut, 8, 15));
  const dateFin = new Date(Date.UTC(debut + 1, 5, 30));

  await prisma.etablissement.create({
    data: {
      id: etablissementId,
      nom: "Collège et lycée Les Jasmins (démonstration)",
      nomAr: "إعدادية ومعهد الياسمين (عرض تجريبي)",
      type: "GROUPE_SCOLAIRE",
      ville: "Sousse",
      // Sa page de connexion : /ecole/les-jasmins.
      adresse: "les-jasmins",
      // Formule complète, pour que la démonstration montre aussi la classe à distance.
      formule: "GESTION_AVANCEE",
      estDemo: true,
      niveaux: { create: niveauxDesCycles(["COLLEGE", "LYCEE"]) },
      sections: { create: SECTIONS_TUNISIE },
      matieres: { create: MATIERES_COURANTES },
      anneesScolaires: {
        create: {
          libelle: libelleAnnee(dateDebut, dateFin),
          dateDebut,
          dateFin,
          courante: true,
          periodes: { create: trimestresParDefaut(dateDebut, dateFin) },
        },
      },
    },
  });

  const [annee, niveaux, sections, matieres] = await Promise.all([
    prisma.anneeScolaire.findFirstOrThrow({ where: { etablissementId } }),
    prisma.niveau.findMany({ where: { etablissementId } }),
    prisma.section.findMany({ where: { etablissementId } }),
    prisma.matiere.findMany({ where: { etablissementId } }),
  ]);
  const niveau = (code: string) => niveaux.find((n) => n.code === code)!.id;
  const matiere = (code: string) => matieres.find((m) => m.code === code)!.id;

  const classes = [];
  for (const c of [
    { nom: "7 B 1", niveauId: niveau("C7"), sectionId: null },
    { nom: "7 B 2", niveauId: niveau("C7"), sectionId: null },
    { nom: "2 Sc 1", niveauId: niveau("L2"), sectionId: sections.find((s) => s.code === "SCIENCES")!.id },
  ]) {
    classes.push(await prisma.classe.create({ data: { etablissementId, anneeScolaireId: annee.id, ...c } }));
  }

  // Coefficients FICTIFS, pour montrer l'écran : ce n'est pas un barème officiel.
  const coefficientsDemo: Record<string, number> = { ARABE: 4, FRANCAIS: 4, MATHS: 4, ANGLAIS: 2, SVT: 2, HIST_GEO: 2, EPS: 1 };
  await prisma.programme.createMany({
    data: Object.entries(coefficientsDemo).map(([code, coefficient]) => ({
      etablissementId,
      niveauId: niveau("C7"),
      matiereId: matiere(code),
      coefficient,
    })),
  });

  // Mot de passe inutilisable : ces comptes ne s'ouvrent que par la page /demo.
  const motDePasse = await bcrypt.hash(randomBytes(32).toString("hex"), 12);
  const commun = { etablissementId, motDePasse, isDemo: true };

  const ids: Record<string, string> = {};
  for (const role of ROLES_DEMO) {
    const compte = await prisma.user.create({
      data: { ...commun, ...PERSONNEL[role], role, email: emailDemo(role), classeId: role === "ELEVE" ? classes[0].id : null },
    });
    ids[role] = compte.id;
  }
  const autresEnseignants = [];
  for (const [i, e] of AUTRES_ENSEIGNANTS.entries()) {
    autresEnseignants.push(await prisma.user.create({ data: { ...commun, ...e, role: "ENSEIGNANT", identifiant: `demo-enseignant-${i + 2}` } }));
  }
  const eleves = [];
  for (const [i, [nom, prenom, nomAr, prenomAr]] of ELEVES.entries()) {
    eleves.push(
      await prisma.user.create({
        data: { ...commun, nom, prenom, nomAr, prenomAr, role: "ELEVE", identifiant: `demo-eleve-${i + 2}`, classeId: classes[i % classes.length].id },
      })
    );
  }

  // Le parent de démonstration suit deux enfants : Yassine et sa sœur Ines.
  const soeur = eleves.find((e) => e.prenom === "Ines")!;
  await prisma.lienParentEleve.createMany({
    data: [
      { parentId: ids.PARENT, eleveId: ids.ELEVE, lien: "père" },
      { parentId: ids.PARENT, eleveId: soeur.id, lien: "père" },
    ],
  });

  await prisma.enseignement.createMany({
    data: [
      // Classe à distance : une salle fictive, pour montrer le bloc aux visiteurs.
      { classeId: classes[0].id, matiereId: matiere("MATHS"), enseignantId: ids.ENSEIGNANT, lienVisio: "https://meet.jit.si/cartabo-demonstration" },
      { classeId: classes[1].id, matiereId: matiere("MATHS"), enseignantId: ids.ENSEIGNANT },
      { classeId: classes[2].id, matiereId: matiere("MATHS"), enseignantId: ids.ENSEIGNANT },
      // Une seconde matière pour la même enseignante : son tableau de bord est rangé par matière.
      { classeId: classes[0].id, matiereId: matiere("INFORMATIQUE"), enseignantId: ids.ENSEIGNANT },
      { classeId: classes[2].id, matiereId: matiere("INFORMATIQUE"), enseignantId: ids.ENSEIGNANT },
      { classeId: classes[0].id, matiereId: matiere("ARABE"), enseignantId: autresEnseignants[0].id },
      { classeId: classes[1].id, matiereId: matiere("ARABE"), enseignantId: autresEnseignants[0].id },
      { classeId: classes[0].id, matiereId: matiere("FRANCAIS"), enseignantId: autresEnseignants[1].id },
      { classeId: classes[2].id, matiereId: matiere("FRANCAIS"), enseignantId: autresEnseignants[1].id },
    ],
  });

  // Emploi du temps : les heures par semaine de chaque cours, le cadre de la semaine, puis la
  // proposition du générateur, appliquée telle quelle (cours marqués « générés »). Les élèves, les
  // parents et les enseignants y voient le tableau de la semaine ; la direction, le générateur réglé.
  const HEURES_DEMO: Record<string, { heures: number; seance: number }> = { MATHS: { heures: 4, seance: 2 }, INFORMATIQUE: { heures: 2, seance: 1 }, ARABE: { heures: 5, seance: 1 }, FRANCAIS: { heures: 4, seance: 2 } };
  const cadreDemo: CadreEdt = { jours: [1, 2, 3, 4, 5, 6], debut: 8, fin: 17, pauseDebut: 12, pauseFin: 14, apresMidisLibres: [3, 6], maxParJour: 7 };
  await prisma.cadreEdt.create({ data: { etablissementId, ...cadreDemo } });
  for (const [code, volume] of Object.entries(HEURES_DEMO)) {
    await prisma.enseignement.updateMany({ where: { matiereId: matiere(code), classe: { etablissementId } }, data: { heuresHebdo: volume.heures, seanceEdt: volume.seance } });
  }
  const coursDemo = await prisma.enseignement.findMany({ where: { classe: { etablissementId } }, orderBy: { id: "asc" } });
  const propositionDemo = genererEdt({
    cadre: cadreDemo,
    cours: coursDemo.map((c) => ({ id: c.id, classeId: c.classeId, enseignantId: c.enseignantId, matiereId: c.matiereId, heures: c.heuresHebdo, seance: c.seanceEdt })),
    fixes: [],
    // L'enseignante de démonstration n'a pas cours le samedi : l'écran des indisponibilités n'est pas vide.
    indisponibilites: [8, 9, 10, 11].map((heure) => ({ enseignantId: ids.ENSEIGNANT, jour: 6, heure })),
  });
  await prisma.indisponibiliteEdt.createMany({ data: [8, 9, 10, 11].map((heure) => ({ etablissementId, enseignantId: ids.ENSEIGNANT, jour: 6, heure })) });
  await prisma.creneauEdt.createMany({ data: propositionDemo.places.map((c) => ({ etablissementId, enseignementId: c.enseignementId, jour: c.jour, heure: c.heure, duree: c.duree, genere: true })) });
  if (propositionDemo.nonPlaces.length > 0) console.warn(`Emploi du temps de démonstration : ${propositionDemo.nonPlaces.length} séance(s) sans place.`);

  // Quelques appels récents de la classe de Yassine, pour montrer les absences
  // aux cinq rôles. Les jours sont pris avant aujourd'hui, dans l'année scolaire.
  const jour = (reculDeJours: number) => {
    const date = new Date(Date.UTC(maintenant.getUTCFullYear(), maintenant.getUTCMonth(), maintenant.getUTCDate() - reculDeJours));
    return date < dateDebut ? dateDebut : date;
  };
  const classeDeYassine = classes[0].id;
  const camarades = eleves.filter((e) => e.classeId === classeDeYassine);
  const appelsDemo = [
    { recul: 1, heure: 8, matiereCode: "MATHS", enseignantId: ids.ENSEIGNANT, marques: [{ eleveId: ids.ELEVE, type: "RETARD" as const }] },
    { recul: 2, heure: 10, matiereCode: "ARABE", enseignantId: autresEnseignants[0].id, marques: [{ eleveId: camarades[0].id, type: "ABSENCE" as const }] },
    {
      recul: 3,
      heure: 9,
      matiereCode: "MATHS",
      enseignantId: ids.ENSEIGNANT,
      marques: [
        { eleveId: ids.ELEVE, type: "ABSENCE" as const, motif: "Certificat médical" },
        { eleveId: camarades[1].id, type: "ABSENCE" as const },
      ],
    },
    { recul: 6, heure: 14, matiereCode: "FRANCAIS", enseignantId: autresEnseignants[1].id, marques: [{ eleveId: ids.ELEVE, type: "ABSENCE" as const }] },
  ];
  for (const a of appelsDemo) {
    await prisma.appel.create({
      data: {
        etablissementId,
        classeId: classeDeYassine,
        matiereId: matiere(a.matiereCode),
        enseignantId: a.enseignantId,
        date: jour(a.recul),
        heure: a.heure,
        absences: {
          create: a.marques.map((m) => ({
            etablissementId,
            eleveId: m.eleveId,
            type: m.type,
            ...("motif" in m
              ? { statut: "JUSTIFIEE" as const, motif: m.motif, justifieeParId: ids.VIE_SCOLAIRE, justifieeLe: maintenant }
              : {}),
          })),
        },
      },
    });
  }

  // Cahier de textes de la même classe : séances récentes et travail à venir.
  const dans = (jours: number) => {
    const date = new Date(Date.UTC(maintenant.getUTCFullYear(), maintenant.getUTCMonth(), maintenant.getUTCDate() + jours));
    return date > dateFin ? dateFin : date;
  };
  const seancesDemo = [
    { recul: 1, matiereCode: "MATHS", enseignantId: ids.ENSEIGNANT, contenu: "Les nombres relatifs : addition et soustraction.\nExercices 1 à 4 corrigés en classe.", travail: { description: "Exercices 5 et 6 page 32.", pourLe: dans(2) } },
    { recul: 2, matiereCode: "ARABE", enseignantId: autresEnseignants[0].id, contenu: "دراسة نص: «الوطن». شرح المفردات والأفكار الرئيسية.", travail: { description: "تحرير فقرة من خمسة أسطر حول حبّ الوطن.", pourLe: dans(4) } },
    { recul: 3, matiereCode: "MATHS", enseignantId: ids.ENSEIGNANT, contenu: "Introduction aux nombres relatifs. Repérage sur une droite graduée.", travail: null },
    { recul: 6, matiereCode: "FRANCAIS", enseignantId: autresEnseignants[1].id, contenu: "Lecture : extrait du « Petit Prince ». Les temps du récit.", travail: { description: "Relire le texte et relever cinq verbes à l'imparfait.", pourLe: dans(1) } },
  ];
  for (const sc of seancesDemo) {
    const date = jour(sc.recul);
    await prisma.seance.create({
      data: {
        etablissementId,
        classeId: classeDeYassine,
        matiereId: matiere(sc.matiereCode),
        enseignantId: sc.enseignantId,
        date,
        contenu: sc.contenu,
        travaux: sc.travail ? { create: { etablissementId, ...sc.travail } } : undefined,
      },
    });
  }

  // Notes de la même classe : deux évaluations de mathématiques, une d'arabe.
  // Placées dans le trimestre qui contient leur date ; aucune hors trimestre.
  const periodes = await prisma.periode.findMany({ where: { anneeScolaireId: annee.id } });
  const classeEntiere = [ids.ELEVE, ...camarades.map((e) => e.id)];
  const evaluationsDemo = [
    { recul: 8, type: "controle", matiereCode: "MATHS", enseignantId: ids.ENSEIGNANT, titre: "Devoir de contrôle n° 1", notes: [14.5, 11, 16, 9.5, 13] },
    { recul: 2, type: "oral", matiereCode: "MATHS", enseignantId: ids.ENSEIGNANT, titre: "Interrogation : nombres relatifs", bareme: 10, notes: [8, 6.5, null, 7, 9] },
    { recul: 5, type: "controle", matiereCode: "ARABE", enseignantId: autresEnseignants[0].id, titre: "فرض مراقبة عدد 1", notes: [15, 12.5, 13, 10, 17] },
  ] as const;

  // Réglages du bulletin, FICTIFS eux aussi : types de devoirs, mentions, rang affiché.
  const types = {
    oral: await prisma.typeEvaluation.create({ data: { etablissementId, nom: "Oral", nomAr: "شفاهي", poids: 1 } }),
    controle: await prisma.typeEvaluation.create({ data: { etablissementId, nom: "Devoir de contrôle", nomAr: "فرض مراقبة", poids: 1 } }),
    synthese: await prisma.typeEvaluation.create({ data: { etablissementId, nom: "Devoir de synthèse", nomAr: "فرض تأليفي", poids: 2 } }),
  };
  await prisma.mention.createMany({
    data: [
      { etablissementId, seuil: 10, nom: "Passable", nomAr: "متوسط" },
      { etablissementId, seuil: 12, nom: "Assez bien", nomAr: "قريب من الحسن" },
      { etablissementId, seuil: 14, nom: "Bien", nomAr: "حسن" },
      { etablissementId, seuil: 16, nom: "Très bien", nomAr: "حسن جدًا" },
    ],
  });
  await prisma.etablissement.update({ where: { id: etablissementId }, data: { bulletinAvecRang: true } });
  for (const ev of evaluationsDemo) {
    const date = jour(ev.recul);
    const periode = periodeDeLaDate(date, periodes);
    if (!periode) continue;
    await prisma.evaluation.create({
      data: {
        etablissementId,
        classeId: classeDeYassine,
        matiereId: matiere(ev.matiereCode),
        periodeId: periode.id,
        typeId: types[ev.type].id,
        enseignantId: ev.enseignantId,
        titre: ev.titre,
        date,
        bareme: "bareme" in ev ? ev.bareme : 20,
        notes: {
          // Une note absente du tableau (null) : élève absent à l'évaluation.
          create: classeEntiere.slice(0, ev.notes.length).map((eleveId, i) => ({ etablissementId, eleveId, valeur: ev.notes[i], absent: ev.notes[i] === null })),
        },
      },
    });
  }

  // Le trimestre en cours est clôturé dans la démonstration, pour que l'élève
  // et le parent y voient un bulletin publié.
  const trimestreEnCours = periodeDeLaDate(jour(0), periodes);
  if (trimestreEnCours) await prisma.periode.update({ where: { id: trimestreEnCours.id }, data: { cloturee: true } });

  // Logiciels et liens par matière (outils avancés) : ce que l'enseignante propose à ses classes.
  const idsDesClasses: string[] = classes.map((c) => c.id);
  const nomsDesClasses = (rangs: readonly number[]) => rangs.map((i) => idsDesClasses[i]);
  for (const r of RESSOURCES_DEMO) {
    await prisma.ressource.create({
      data: {
        etablissementId,
        enseignantId: ids.ENSEIGNANT,
        matiereId: matiere(r.matiere),
        titre: r.titre,
        description: r.description,
        lien: r.lien,
        classes: { create: nomsDesClasses(r.classes).map((classeId) => ({ classeId })) },
      },
    });
  }

  // Cours par matière (outils avancés) : quelques chapitres et leçons, dont un brouillon.
  await creerCoursDemo(prisma, {
    etablissementId,
    enseignantPrincipalId: ids.ENSEIGNANT,
    autresEnseignantIds: autresEnseignants.map((e) => e.id),
    matiereId: (code) => matieres.find((m) => m.code === code)?.id,
    classeIds: idsDesClasses,
  });

  // Quiz par matière (outils avancés) : dont un brouillon, et un quiz déjà passé par la première classe.
  await creerQuizDemo(prisma, {
    etablissementId,
    enseignantPrincipalId: ids.ENSEIGNANT,
    autresEnseignantIds: autresEnseignants.map((e) => e.id),
    matiereId: (code) => matieres.find((m) => m.code === code)?.id,
    classeIds: idsDesClasses,
    elevesDeLaPremiereClasse: [ids.ELEVE, ...eleves.filter((e) => e.classeId === idsDesClasses[0]).map((e) => e.id)],
  });

  // Document interactif (outils avancés) : une fiche d'exercices, avec deux comptes rendus de camarades.
  await creerFicheDemo(prisma, {
    etablissementId,
    enseignantId: ids.ENSEIGNANT,
    matiereId: (code) => matieres.find((m) => m.code === code)?.id,
    classeId: idsDesClasses[0],
    camarades: eleves.filter((e) => e.classeId === idsDesClasses[0]).map((e) => e.id),
  });

  // Suivi de l'oral (outils avancés) : une grille, quatre notes publiées et un brouillon dans la première classe.
  await creerOralDemo(prisma, {
    etablissementId,
    enseignantId: ids.ENSEIGNANT,
    matiereId: (code) => matieres.find((m) => m.code === code)?.id,
    classeId: idsDesClasses[0],
    eleves: [ids.ELEVE, ...eleves.filter((e) => e.classeId === idsDesClasses[0]).map((e) => e.id)],
  });

  const comptes = await prisma.user.count({ where: { etablissementId } });
  console.log(`Établissement de démonstration recréé : ${classes.length} classes, ${matieres.length} matières, ${comptes} comptes.`);
  console.log("Entrée : /demo");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
