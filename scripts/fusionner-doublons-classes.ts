// Fusionne les classes en double d'une même division (ex. trois « 2nd D »
// créées séparément) dans celle qui a le plus d'élèves. Les demi-groupes
// (« … groupe 1 », « … groupe 2 ») ne sont jamais fusionnés : seules les
// classes SANS suffixe de groupe et de même division sont concernées, et
// jamais les classes de test ou de démo.
//
// Par défaut : simulation, rien n'est écrit. Pour appliquer :
//   npx tsx scripts/fusionner-doublons-classes.ts --appliquer
//
// Tout ce qui pointe vers une classe fusionnée est rattaché à la classe
// cible (élèves, comptes rendus, suivi, mains levées, oraux, collègues),
// puis la classe vide est supprimée — son code d'inscription ne marche plus.
import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { DIVISION_TESTS, divisionClasse } from "../lib/classes-constants";

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});
const appliquer = process.argv.includes("--appliquer");
const EST_DEMI_GROUPE = /groupe\s*\d+\s*$/i;

async function main() {
  const classes = await prisma.classe.findMany({
    where: { estDemo: false },
    include: { _count: { select: { eleves: true } }, collegues: { select: { id: true } } },
  });

  const parDivision = new Map<string, typeof classes>();
  for (const c of classes) {
    if (EST_DEMI_GROUPE.test(c.nom)) continue;
    const division = divisionClasse(c.nom, c.niveau).cle;
    if (division === DIVISION_TESTS) continue;
    const cle = `${c.anneeScolaire} ${division}`;
    parDivision.set(cle, [...(parDivision.get(cle) ?? []), c]);
  }

  let fusions = 0;
  for (const [cle, groupe] of parDivision) {
    if (groupe.length < 2) continue;
    groupe.sort((a, b) => b._count.eleves - a._count.eleves || +a.createdAt - +b.createdAt);
    const [cible, ...sources] = groupe;
    console.log(`\n${cle}`);
    console.log(`  garde   « ${cible.nom} » (${cible.niveau}, ${cible._count.eleves} élèves, code ${cible.codeInscription})`);
    for (const s of sources) {
      console.log(`  fusionne « ${s.nom} » (${s.niveau}, ${s._count.eleves} élèves, code ${s.codeInscription})`);
    }
    if (!appliquer) continue;

    const ids = sources.map((s) => s.id);
    const collegues = sources.flatMap((s) => s.collegues);
    await prisma.$transaction([
      prisma.user.updateMany({ where: { classeId: { in: ids } }, data: { classeId: cible.id } }),
      prisma.compteRendu.updateMany({ where: { classeId: { in: ids } }, data: { classeId: cible.id } }),
      prisma.entreeSuivi.updateMany({ where: { classeId: { in: ids } }, data: { classeId: cible.id } }),
      prisma.mainLevee.updateMany({ where: { classeId: { in: ids } }, data: { classeId: cible.id } }),
      prisma.evaluationOrale.updateMany({ where: { classeId: { in: ids } }, data: { classeId: cible.id } }),
      prisma.classe.update({
        where: { id: cible.id },
        data: { collegues: { connect: collegues } },
      }),
      prisma.classe.deleteMany({ where: { id: { in: ids } } }),
    ]);
    fusions += sources.length;
  }

  console.log(
    appliquer
      ? `\n${fusions} classe(s) fusionnée(s).`
      : "\nSimulation : rien n'a été modifié. Relance avec --appliquer pour fusionner."
  );
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
