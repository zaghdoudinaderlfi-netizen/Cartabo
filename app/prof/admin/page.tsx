import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { accesProfOuCollegue } from "@/lib/acces-prof";
import { AdminClient } from "./admin-client";

export default async function AdminPage() {
  const acces = await accesProfOuCollegue();
  if (!acces) redirect("/eleve");
  const filtreClasse = acces.classeIds === null ? {} : { id: { in: acces.classeIds } };
  const filtreEleve = acces.classeIds === null ? {} : { classeId: { in: acces.classeIds } };


  const [classes, eleves] = await Promise.all([
    prisma.classe.findMany({
      where: filtreClasse,
      orderBy: [{ niveau: "asc" }, { nom: "asc" }],
      select: { id: true, nom: true, niveau: true, anneeScolaire: true },
    }),
    prisma.user.findMany({
      where: { role: "ELEVE", ...filtreEleve },
      orderBy: [{ nom: "asc" }, { prenom: "asc" }],
      select: {
        id: true,
        nom: true,
        prenom: true,
        email: true,
        identifiant: true,
        dateNaissance: true,
        doitChangerMdp: true,
        tempsMajoreMultiplicateur: true,
        consignesDecoupees: true,
        pasDeSignalementOrthographe: true,
        classeId: true,
        classe: {
          select: { id: true, nom: true, niveau: true },
        },
      },
    }),
  ]);

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-6">
      <div className="animate-fade-in-up">
        <h1 className="page-title">Gestion des élèves</h1>
        <p className="mt-1 text-sm text-ink-secondary">
          Réinitialise les mots de passe, corrige les noms et change les classes.
        </p>
      </div>

      <AdminClient eleves={eleves} classes={classes} peutSupprimerClasse={acces.role === "PROF"} />
    </div>
  );
}
