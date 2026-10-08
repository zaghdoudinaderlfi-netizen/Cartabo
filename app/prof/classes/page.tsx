import Link from "next/link";
import { PlusCircle, Users, Star, BarChart3, ChevronRight } from "lucide-react";
import { auth } from "@/auth";
import { accesProfOuCollegue } from "@/lib/acces-prof";
import { anneeScolaireParDefaut, listerClasses, NIVEAU_LABELS } from "@/lib/classes";
import { regrouperParDivision } from "@/lib/classes-constants";
import { ClasseForm } from "../classe-form";
import { ControleInscription } from "./controle-inscription";

export default async function ProfClassesPage() {
  const session = await auth();
  const acces = await accesProfOuCollegue();
  const estCollegue = acces?.role === "COLLEGUE";
  const toutesClasses = await listerClasses({ estDemo: session?.user?.isDemo ?? false });
  // Un collègue ne voit que les classes qui lui sont confiées.
  const classes = acces?.classeIds
    ? toutesClasses.filter((c) => acces.classeIds!.includes(c.id))
    : toutesClasses;
  const divisions = regrouperParDivision(classes);

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <h1 className="page-title animate-fade-in-up">Mes classes</h1>

      {!estCollegue && (
      <section className="card animate-fade-in-up p-6">
        <h2 className="section-title mb-4 flex items-center gap-2">
          <PlusCircle className="h-5 w-5 text-neon-cyan" />
          Créer une classe
        </h2>
        <ClasseForm anneeScolaireParDefaut={anneeScolaireParDefaut()} />
      </section>
      )}

      <section className="card animate-fade-in-up p-6 [animation-delay:60ms]">
        <h2 className="section-title mb-4 flex items-center gap-2">
          <Users className="h-5 w-5 text-neon-violet" />
          Classes existantes
        </h2>

        {classes.length === 0 ? (
          <p className="text-sm text-ink-muted">
            Aucune classe pour le moment. Crée ta première classe ci-dessus.
          </p>
        ) : (
          <div className="flex flex-col gap-3">
            {divisions.map((division) => {
              const totalEleves = division.classes.reduce((n, c) => n + c.nombreEleves, 0);
              return (
              <details key={division.cle} className="group rounded-xl border border-space-border">
                <summary className="flex cursor-pointer list-none items-center gap-3 p-4 [&::-webkit-details-marker]:hidden">
                  <ChevronRight className="h-4 w-4 shrink-0 text-ink-muted transition-transform group-open:rotate-90" />
                  <span className="font-heading font-semibold text-ink-primary">{division.cle}</span>
                  <span className="text-sm text-ink-secondary">
                    {division.classes.length > 1 && `${division.classes.length} groupes · `}
                    {totalEleves} {totalEleves > 1 ? "élèves" : "élève"}
                  </span>
                </summary>
          <ul className="flex flex-col gap-3 px-4 pb-4">
            {division.classes.map((classe) => (
              <li
                key={classe.id}
                className="card-interactive flex flex-col p-4"
              >
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="font-medium text-ink-primary">{classe.nom}</p>
                  <p className="text-sm text-ink-secondary">
                    {NIVEAU_LABELS[classe.niveau]} · {classe.anneeScolaire}{" "}
                    · {classe.nombreEleves}{" "}
                    {classe.nombreEleves > 1 ? "élèves" : "élève"}
                  </p>
                </div>
                <div className="flex flex-col items-start gap-2 sm:items-end">
                  <span className="eyebrow mb-1">Code d&apos;inscription</span>
                  <span className="rounded-md bg-space-surface2 px-3 py-1 font-mono text-lg font-bold text-neon-cyan">
                    {classe.codeInscription}
                  </span>
                  <div className="flex flex-wrap gap-2 sm:justify-end">
                    <Link href={`/prof/classes/${classe.id}/suivi`} className="btn-secondary">
                      <Star className="h-4 w-4" />
                      Suivi oral
                    </Link>
                    <Link href={`/prof/classes/${classe.id}/investissement`} className="btn-secondary">
                      <BarChart3 className="h-4 w-4" />
                      Investissement
                    </Link>
                  </div>
                </div>
                </div>
                {!session?.user?.isDemo && (
                  <ControleInscription
                    classeId={classe.id}
                    inscriptionsOuvertes={classe.inscriptionsOuvertes}
                    codeExpireLe={classe.codeExpireLe?.toISOString() ?? null}
                  />
                )}
              </li>
            ))}
          </ul>
              </details>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
