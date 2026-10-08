import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { accesProfOuCollegue, peutAccederClasse } from "@/lib/acces-prof";
import { TAILLE_MAX_GROUPE, obtenirGrille } from "@/lib/grilles-oral";
import { formaterNomComplet } from "@/lib/utilisateurs";
import { listerDepotsProjet } from "@/lib/evaluation-orale";
import { LiensDepotEleve } from "../liens-depot";
import { GrilleNotationForm } from "./grille-notation-form";

export default async function NoterOralPage({
  searchParams,
}: {
  searchParams: Promise<{ grille?: string; eleve?: string | string[] }>;
}) {
  const acces = await accesProfOuCollegue();
  if (!acces) notFound();

  const { grille: grilleId, eleve } = await searchParams;
  const grille = obtenirGrille(grilleId ?? "");
  const eleveIds = [...new Set(Array.isArray(eleve) ? eleve : eleve ? [eleve] : [])];
  if (!grille || eleveIds.length === 0 || eleveIds.length > TAILLE_MAX_GROUPE) notFound();

  const eleves = await prisma.user.findMany({
    where: { id: { in: eleveIds }, role: "ELEVE" },
    select: {
      id: true,
      nom: true,
      prenom: true,
      classeId: true,
      classe: { select: { nom: true } },
      evaluationsOrales: { where: { grille: grille.id }, select: { niveaux: true, note: true, commentaire: true } },
    },
    orderBy: [{ nom: "asc" }, { prenom: "asc" }],
  });
  if (eleves.length !== eleveIds.length || eleves.some((e) => !peutAccederClasse(acces, e.classeId))) notFound();

  // Pré-remplissage à partir des évaluations existantes : pour chaque
  // critère, le niveau le plus fréquent du groupe devient le niveau commun,
  // les autres deviennent des ajustements. Commentaire : commun s'il est
  // identique pour tous, sinon repris en commentaire personnel de chacun.
  const niveauxExistants = eleves.map(
    (e) => (e.evaluationsOrales[0]?.niveaux as Record<string, number> | undefined) ?? null,
  );
  const niveauxInitiaux: Record<string, number> = {};
  const ajustementsInitiaux: Record<string, Record<string, number>> = {};
  for (const c of grille.criteres) {
    const valeurs = niveauxExistants.map((n) => n?.[c.id]).filter((v): v is number => v !== undefined);
    if (valeurs.length === 0) continue;
    const frequences = new Map<number, number>();
    for (const v of valeurs) frequences.set(v, (frequences.get(v) ?? 0) + 1);
    const commun = [...frequences].sort((a, b) => b[1] - a[1])[0][0];
    niveauxInitiaux[c.id] = commun;
    eleves.forEach((e, i) => {
      const v = niveauxExistants[i]?.[c.id];
      if (v !== undefined && v !== commun) ajustementsInitiaux[e.id] = { ...ajustementsInitiaux[e.id], [c.id]: v };
    });
  }
  const commentaires = eleves.map((e) => e.evaluationsOrales[0]?.commentaire ?? "");
  const commentairesIdentiques = commentaires.every((c) => c === commentaires[0]);
  const commentaireInitial = commentairesIdentiques ? commentaires[0] : "";
  const commentairesPersoInitiaux = commentairesIdentiques
    ? {}
    : Object.fromEntries(eleves.map((e, i) => [e.id, commentaires[i]]));
  const depots = await listerDepotsProjet(
    grille,
    eleves.map((e) => e.id),
  );
  const dejaNotes = eleves.flatMap((e) => {
    const note = e.evaluationsOrales[0]?.note;
    return note == null ? [] : [{ eleve: e, note }];
  });
  const enBrouillon = eleves.filter((e) => e.evaluationsOrales[0]?.note === null);
  const estGroupe = eleves.length > 1;

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-6 pb-10">
      <Link
        href={`/prof/oral?grille=${grille.id}&classe=${eleves[0].classeId ?? ""}`}
        className="btn-secondary w-fit animate-fade-in-up"
      >
        <ArrowLeft className="h-4 w-4" />
        Liste de la classe
      </Link>

      <div className="animate-fade-in-up">
        <p className="eyebrow mb-1">
          {grille.titre}
          {estGroupe && ` · groupe de ${eleves.length}`}
        </p>
        <h1 className="page-title">{eleves.map((e) => formaterNomComplet(e)).join(", ")}</h1>
        <p className="text-sm text-ink-secondary">
          {[...new Set(eleves.map((e) => e.classe?.nom ?? "Sans classe"))].join(", ")}
          {estGroupe && " · grille commune, ajustable élève par élève"}
        </p>
        {dejaNotes.length > 0 && (
          <p className="mt-1 text-sm text-amber-400">
            Déjà noté{dejaNotes.length > 1 ? "s" : ""} :{" "}
            {dejaNotes.map(({ eleve: e, note }) => `${formaterNomComplet(e)} (${note.toFixed(1)}/20)`).join(", ")}{" "}
            — publier remplace la note.
          </p>
        )}
        {enBrouillon.length > 0 && (
          <p className="mt-1 text-sm text-amber-400">
            Brouillon en cours : {enBrouillon.map((e) => formaterNomComplet(e)).join(", ")} — pas encore visible
            par l&apos;élève.
          </p>
        )}
      </div>

      {grille.coursPageInteractive && (
        <section className="card flex flex-col gap-2 p-4 animate-fade-in-up">
          <p className="eyebrow">Projet déposé</p>
          <ul className="flex flex-col gap-2">
            {eleves.map((e) => (
              <li key={e.id} className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm font-medium text-ink-primary">{formaterNomComplet(e)}</span>
                <LiensDepotEleve depot={depots.get(e.id) ?? null} />
              </li>
            ))}
          </ul>
        </section>
      )}

      <GrilleNotationForm
        key={eleveIds.join(",")}
        grille={grille}
        eleves={eleves.map((e) => ({ id: e.id, nom: formaterNomComplet(e) }))}
        niveauxInitiaux={niveauxInitiaux}
        ajustementsInitiaux={ajustementsInitiaux}
        commentaireInitial={commentaireInitial}
        commentairesPersoInitiaux={commentairesPersoInitiaux}
        brouillonPossible={dejaNotes.length === 0}
      />
    </div>
  );
}
