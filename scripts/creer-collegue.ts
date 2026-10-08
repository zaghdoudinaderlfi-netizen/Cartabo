// Crée (ou met à jour) un compte COLLEGUE rattaché à une classe.
// Usage : npx tsx scripts/creer-collegue.ts <email> <nom> <prenom> <mdpTemporaire> <nomClasse>
// Le mot de passe est provisoire : doitChangerMdp force son changement à la
// première connexion. Prérequis : la migration 20260921120000_role_collegue.
import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });

async function main() {
  const [email, nom, prenom, mdp, nomClasse] = process.argv.slice(2);
  if (!email || !nom || !prenom || !mdp || !nomClasse) {
    throw new Error("Usage : creer-collegue.ts <email> <nom> <prenom> <mdpTemporaire> <nomClasse>");
  }

  const classe = await prisma.classe.findFirst({ where: { nom: nomClasse, estDemo: false } });
  if (!classe) throw new Error(`Classe introuvable : ${nomClasse}`);

  const existant = await prisma.user.findUnique({ where: { email: email.toLowerCase() } });
  if (existant && existant.role !== "COLLEGUE") {
    throw new Error(`${email} existe déjà avec le rôle ${existant.role} : abandon.`);
  }

  const motDePasse = await bcrypt.hash(mdp, 12);
  const user = await prisma.user.upsert({
    where: { email: email.toLowerCase() },
    create: {
      email: email.toLowerCase(),
      nom,
      prenom,
      motDePasse,
      role: "COLLEGUE",
      doitChangerMdp: true,
      classesConfiees: { connect: { id: classe.id } },
    },
    update: { classesConfiees: { connect: { id: classe.id } } },
  });
  console.log(`OK : ${user.email} (${user.role}) → ${classe.nom}`);
}

main().finally(() => prisma.$disconnect());
