import bcrypt from "bcryptjs";
import { prisma } from "./prisma";
import { formaterCodeInscription } from "./classes";
import { nomContientMotBloque } from "./mots-bloques";
import { parserDateNaissance } from "./utilisateurs";

export class InscriptionError extends Error {}

export async function inscrireEleve({
  nom,
  prenom,
  email,
  motDePasse,
  codeInscription,
  dateNaissance,
}: {
  nom: string;
  prenom: string;
  email: string;
  motDePasse: string;
  codeInscription: string;
  dateNaissance: string;
}) {
  if (!nom || !prenom || !email || !motDePasse || !codeInscription || !dateNaissance) {
    throw new InscriptionError("Tous les champs sont obligatoires.");
  }

  if (motDePasse.length < 8) {
    throw new InscriptionError(
      "Le mot de passe doit contenir au moins 8 caractères."
    );
  }

  const resultatDate = parserDateNaissance(dateNaissance);
  if ("erreur" in resultatDate) {
    throw new InscriptionError(resultatDate.erreur);
  }
  const dateNaissanceParsee = resultatDate.date;

  // Liste de blocage tenue par le prof (vide par défaut). Message neutre :
  // ne dit pas quel mot a déclenché le refus.
  if (await nomContientMotBloque(nom, prenom)) {
    throw new InscriptionError(
      "Cette inscription n'a pas pu aboutir, adresse-toi à ton professeur."
    );
  }

  const emailNettoye = email.trim().toLowerCase();

  const classe = await prisma.classe.findFirst({
    where: {
      codeInscription: {
        in: [formaterCodeInscription(codeInscription), codeInscription.trim()],
      },
    },
  });

  // Même message dans les trois cas (inconnu, expiré, fermé) pour ne rien
  // révéler à quelqu'un qui essaie des codes au hasard.
  if (
    !classe ||
    !classe.inscriptionsOuvertes ||
    (classe.codeExpireLe && classe.codeExpireLe < new Date())
  ) {
    throw new InscriptionError(
      "Code de classe invalide, expiré ou inscriptions fermées. Adresse-toi à ton professeur."
    );
  }

  const existant = await prisma.user.findUnique({ where: { email: emailNettoye } });
  if (existant) {
    throw new InscriptionError("Un compte existe déjà avec cet email.");
  }

  const motDePasseHash = await bcrypt.hash(motDePasse, 10);

  return prisma.user.create({
    data: {
      nom,
      prenom,
      email: emailNettoye,
      motDePasse: motDePasseHash,
      role: "ELEVE",
      statut: "EN_ATTENTE",
      classeId: classe.id,
      dateNaissance: dateNaissanceParsee,
    },
  });
}
