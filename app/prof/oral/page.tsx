import Link from "next/link";
import { ArrowLeft, Mic } from "lucide-react";
import { notFound } from "next/navigation";
import { accesProfOuCollegue, peutAccederClasse } from "@/lib/acces-prof";
import { GRILLES_ORAL, obtenirGrille, totalPointsGrille } from "@/lib/grilles-oral";
import {
  entreesRoue,
  listerClassesPourGrille,
  listerDepotsProjet,
  listerElevesAvecEvaluation,
} from "@/lib/evaluation-orale";
import { formaterNomComplet } from "@/lib/utilisateurs";
import { ListeElevesOral } from "./liste-eleves-oral";
import { RoueOral } from "./roue-oral";

export default async function OralPage({
  searchParams,
}: {
  searchParams: Promise<{ grille?: string; classe?: string }>;
}) {
  const acces = await accesProfOuCollegue();
  if (!acces) notFound();

  const { grille: grilleParam, classe: classeParam } = await searchParams;
  const grille = obtenirGrille(grilleParam ?? "") ?? GRILLES_ORAL[0];
  const classes = await listerClassesPourGrille(grille, acces.classeIds);
  const classe =
    classes.find((c) => c.id === classeParam && peutAccederClasse(acces, c.id)) ?? null;
  const eleves = classe ? await listerElevesAvecEvaluation(classe.id, grille.id) : [];
  const depots = await listerDepotsProjet(
    grille,
    eleves.map((e) => e.id),
  );
  // Les brouillons (note null) ne comptent ni dans le total ni dans la moyenne.
  const notes = eleves.flatMap((e) => e.evaluationsOrales.flatMap((ev) => (ev.note === null ? [] : [ev.note])));
  const moyenne = notes.length > 0 ? notes.reduce((a, b) => a + b, 0) / notes.length : null;

  const roue = entreesRoue(eleves, grille.coursPageInteractive ? depots : null);

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6 pb-10">
      <Link href="/prof" className="btn-secondary w-fit animate-fade-in-up">
        <ArrowLeft className="h-4 w-4" />
        Espace prof
      </Link>

      <div className="animate-fade-in-up">
        <h1 className="page-title flex items-center gap-2">
          <Mic className="h-6 w-6" />
          Oral — notation
        </h1>
        <p className="text-sm text-ink-secondary">
          Choisis la classe puis l&apos;élève, et note-le sur la grille commune (sur{" "}
          {totalPointsGrille(grille)} points, ramenés à 20). Une fois publiée, la note apparaît aussitôt dans
          « Mes notes » de l&apos;élève ; en brouillon, tu peux commencer pendant l&apos;oral et finir plus tard.
        </p>
      </div>

      {GRILLES_ORAL.length > 1 && (
        <div className="card flex flex-wrap gap-2 p-4 animate-fade-in-up">
          {GRILLES_ORAL.map((g) => (
            <Link
              key={g.id}
              href={`/prof/oral?grille=${g.id}`}
              className={g.id === grille.id ? "btn-primary" : "btn-secondary"}
            >
              {g.titre}
            </Link>
          ))}
        </div>
      )}

      <section className="card flex flex-col gap-3 p-5 animate-fade-in-up [animation-delay:40ms]">
        <div>
          <p className="eyebrow mb-1">Grille</p>
          <p className="font-heading text-lg font-bold text-ink-primary">{grille.titre}</p>
        </div>
        <p className="eyebrow">1. Choisis la classe</p>
        {classes.length === 0 ? (
          <p className="text-sm text-ink-muted">Aucune classe de {grille.matiere} accessible.</p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {classes.map((c) => (
              <Link
                key={c.id}
                href={`/prof/oral?grille=${grille.id}&classe=${c.id}`}
                className={c.id === classe?.id ? "btn-primary" : "btn-secondary"}
              >
                {c.nom}
                <span className="text-xs opacity-70">({c._count.eleves})</span>
              </Link>
            ))}
          </div>
        )}
      </section>

      {classe && eleves.length > 0 && (
        <section className="card flex flex-col gap-3 p-5 animate-fade-in-up [animation-delay:60ms]">
          <p className="eyebrow">Tirage au sort — qui passe à l&apos;oral ?</p>
          <RoueOral key={classe.id} grilleId={grille.id} groupes={roue.groupes} eleves={roue.eleves} />
        </section>
      )}

      {classe && (
        <section className="card flex flex-col gap-3 p-5 animate-fade-in-up [animation-delay:80ms]">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <p className="eyebrow">2. Choisis l&apos;élève — {classe.nom}</p>
            <p className="text-xs text-ink-muted">
              {notes.length} / {eleves.length} noté{notes.length > 1 ? "s" : ""}
              {moyenne !== null && ` · moyenne ${moyenne.toFixed(1)}/20`}
            </p>
          </div>
          {eleves.length === 0 ? (
            <p className="text-sm text-ink-muted">Aucun élève dans cette classe.</p>
          ) : (
            <ListeElevesOral
              key={classe.id}
              grilleId={grille.id}
              eleves={eleves.map((e) => ({
                id: e.id,
                nom: formaterNomComplet(e),
                note: e.evaluationsOrales[0]?.note ?? null,
                brouillon: e.evaluationsOrales[0]?.note === null,
                depot: grille.coursPageInteractive ? (depots.get(e.id) ?? null) : undefined,
                groupe: depots.get(e.id)?.compteRenduId ?? null,
              }))}
            />
          )}
        </section>
      )}
    </div>
  );
}
