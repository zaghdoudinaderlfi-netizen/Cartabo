// Données de DÉVELOPPEMENT : un établissement fictif et un compte par rôle,
// pour pouvoir se connecter à chaque espace. Rejouable (tout est fait par
// upsert). Ne jamais lancer sur une base de production : le script refuse de
// tourner sur Vercel ou avec NODE_ENV=production.
//
// Usage : npm run seed:dev   (mot de passe commun : SEED_DEV_PASSWORD dans .env)
import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaClient, type Role } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { NIVEAUX_TUNISIE, SECTIONS_TUNISIE } from "../lib/referentiel-tunisie";

if (process.env.VERCEL || process.env.NODE_ENV === "production") {
  throw new Error("seed-dev refuse de s'exécuter en production.");
}
const motDePasse = process.env.SEED_DEV_PASSWORD;
if (!motDePasse || motDePasse.length < 10) {
  throw new Error("SEED_DEV_PASSWORD (10 caractères minimum) doit être défini dans .env.");
}

// Client dédié : lib/prisma.ts charge "server-only" et ne s'importe pas hors de Next.js.
const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DIRECT_URL }) });

const DOMAINE = "cartabo-dev.invalid";
const ID_ETABLISSEMENT = "etab-dev-cartabo";

async function main() {
  const hash = await bcrypt.hash(motDePasse!, 12);

  const etablissement = await prisma.etablissement.upsert({
    where: { id: ID_ETABLISSEMENT },
    update: {},
    create: {
      id: ID_ETABLISSEMENT,
      nom: "École Démo Cartabo",
      nomAr: "مدرسة Cartabo التجريبية",
      type: "GROUPE_SCOLAIRE",
      ville: "Sousse",
    },
  });
  const etablissementId = etablissement.id;

  for (const n of NIVEAUX_TUNISIE) {
    await prisma.niveau.upsert({
      where: { etablissementId_code: { etablissementId, code: n.code } },
      update: { nom: n.nom, nomAr: n.nomAr, ordre: n.ordre, cycle: n.cycle },
      create: { etablissementId, ...n },
    });
  }
  for (const s of SECTIONS_TUNISIE) {
    await prisma.section.upsert({
      where: { etablissementId_code: { etablissementId, code: s.code } },
      update: { nom: s.nom, nomAr: s.nomAr, ordre: s.ordre },
      create: { etablissementId, ...s },
    });
  }

  const annee = await prisma.anneeScolaire.upsert({
    where: { etablissementId_libelle: { etablissementId, libelle: "2026-2027" } },
    update: { courante: true },
    create: {
      etablissementId,
      libelle: "2026-2027",
      dateDebut: new Date("2026-09-15"),
      dateFin: new Date("2027-06-30"),
      courante: true,
    },
  });
  const trimestres = [
    { ordre: 1, nom: "1ᵉʳ trimestre", nomAr: "الثلاثي الأول", dateDebut: "2026-09-15", dateFin: "2026-12-19" },
    { ordre: 2, nom: "2ᵉ trimestre", nomAr: "الثلاثي الثاني", dateDebut: "2027-01-04", dateFin: "2027-03-20" },
    { ordre: 3, nom: "3ᵉ trimestre", nomAr: "الثلاثي الثالث", dateDebut: "2027-04-05", dateFin: "2027-06-30" },
  ];
  for (const t of trimestres) {
    await prisma.periode.upsert({
      where: { anneeScolaireId_ordre: { anneeScolaireId: annee.id, ordre: t.ordre } },
      update: {},
      create: {
        anneeScolaireId: annee.id,
        ordre: t.ordre,
        nom: t.nom,
        nomAr: t.nomAr,
        dateDebut: new Date(t.dateDebut),
        dateFin: new Date(t.dateFin),
      },
    });
  }

  const niveau7 = await prisma.niveau.findUniqueOrThrow({
    where: { etablissementId_code: { etablissementId, code: "C7" } },
  });
  const classe = await prisma.classe.upsert({
    where: { anneeScolaireId_nom: { anneeScolaireId: annee.id, nom: "7 B 1" } },
    update: {},
    create: { etablissementId, anneeScolaireId: annee.id, niveauId: niveau7.id, nom: "7 B 1" },
  });

  const comptes: { cle: string; role: Role; nom: string; prenom: string; etab: boolean; classeId?: string }[] = [
    { cle: "admin", role: "SUPER_ADMIN", nom: "Plateforme", prenom: "Admin", etab: false },
    { cle: "direction", role: "DIRECTION", nom: "Ben Salah", prenom: "Leïla", etab: true },
    { cle: "vie-scolaire", role: "VIE_SCOLAIRE", nom: "Trabelsi", prenom: "Karim", etab: true },
    { cle: "enseignant", role: "ENSEIGNANT", nom: "Gharbi", prenom: "Sonia", etab: true },
    { cle: "eleve", role: "ELEVE", nom: "Mansouri", prenom: "Yassine", etab: true, classeId: classe.id },
    { cle: "parent", role: "PARENT", nom: "Mansouri", prenom: "Hedi", etab: true },
  ];
  const ids: Record<string, string> = {};
  for (const c of comptes) {
    const email = `${c.cle}@${DOMAINE}`;
    const donnees = {
      nom: c.nom,
      prenom: c.prenom,
      role: c.role,
      motDePasse: hash,
      etablissementId: c.etab ? etablissementId : null,
      classeId: c.classeId ?? null,
    };
    const user = await prisma.user.upsert({ where: { email }, update: donnees, create: { email, ...donnees } });
    ids[c.cle] = user.id;
  }

  await prisma.lienParentEleve.upsert({
    where: { parentId_eleveId: { parentId: ids.parent, eleveId: ids.eleve } },
    update: {},
    create: { parentId: ids.parent, eleveId: ids.eleve, lien: "père" },
  });

  console.log(`Établissement « ${etablissement.nom} », classe ${classe.nom}, ${comptes.length} comptes :`);
  for (const c of comptes) console.log(`  ${c.role.padEnd(13)} ${c.cle}@${DOMAINE}`);
  console.log("Mot de passe : valeur de SEED_DEV_PASSWORD dans .env");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
