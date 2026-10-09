import "server-only";
import type { Langue } from "@prisma/client";
import { prisma } from "./prisma";
import { adresseDemandes, envoyerEmail } from "./email";
import type { DemandeValide } from "./demandes-regles";

// Demandes de démonstration ou de devis. L'enregistrement est public (page
// d'accueil) ; la lecture et le suivi sont réservés à l'administrateur de la
// plateforme (lib/plateforme.ts).

const LIBELLE_TYPE: Record<DemandeValide["type"], string> = {
  ECOLE: "École primaire",
  COLLEGE: "Collège",
  LYCEE: "Lycée",
  GROUPE_SCOLAIRE: "Groupe scolaire",
};

/** Texte de l'email d'avertissement (en français : il n'est lu que par l'éditeur). */
export function texteEmailDemande(demande: DemandeValide): string {
  return [
    "Nouvelle demande de démonstration ou de devis sur Cartabo.",
    "",
    `Établissement : ${demande.nomEtablissement}`,
    `Type : ${LIBELLE_TYPE[demande.type]}`,
    `Ville : ${demande.ville}`,
    `Élèves (environ) : ${demande.nbEleves ?? "non précisé"}`,
    "",
    `Contact : ${demande.contactNom}${demande.contactFonction ? ` (${demande.contactFonction})` : ""}`,
    `Téléphone : ${demande.telephone}`,
    `Email : ${demande.email}`,
    "",
    "Message :",
    demande.message ?? "(aucun)",
    "",
    "Suivi : console de la plateforme, menu « Demandes ».",
  ].join("\n");
}

/**
 * Enregistre la demande, puis prévient l'éditeur par email. La demande est
 * gardée même si l'email ne part pas : `emailEnvoye` le dit dans la console.
 */
export async function enregistrerDemande(demande: DemandeValide, langue: Langue): Promise<{ id: string; emailEnvoye: boolean }> {
  const { id } = await prisma.demande.create({ data: { ...demande, langue }, select: { id: true } });

  const envoi = await envoyerEmail({
    a: adresseDemandes(),
    sujet: `Cartabo — demande de ${demande.nomEtablissement} (${demande.ville})`,
    texte: texteEmailDemande(demande),
    repondreA: demande.email,
  });
  if (envoi.ok) await prisma.demande.update({ where: { id }, data: { emailEnvoye: true } });
  else console.error(`[demandes] email non envoyé pour ${id} : ${envoi.raison} ${envoi.detail ?? ""}`);

  return { id, emailEnvoye: envoi.ok };
}
