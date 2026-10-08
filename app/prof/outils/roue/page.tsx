import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Icon } from "@/components/ui/icon";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { accesProfOuCollegue, peutAccederClasse } from "@/lib/acces-prof";
import { MATIERE_PAR_NIVEAU } from "@/lib/classes-constants";
import { GRILLES_ORAL } from "@/lib/grilles-oral";
import { entreesRoue, listerDepotsProjet, listerElevesAvecEvaluation } from "@/lib/evaluation-orale";
import { RoueOral } from "../../oral/roue-oral";

/**
 * Outil « Roue de la chance » : désigne qui passe à l'oral, dans n'importe
 * quelle classe. Si la matière de la classe a
 * une grille d'oral, les élèves déjà notés sont retirés et le gagnant se note
 * en un clic ; si la grille a un projet, on peut tirer par groupe.
 */
export default async function RoueChancePage({ searchParams }: { searchParams: Promise<{ classe?: string }> }) {
  const acces = await accesProfOuCollegue();
  if (!acces) notFound();

  const { classe: classeParam } = await searchParams;
  const classes = await prisma.classe.findMany({
    where: acces.classeIds === null ? {} : { id: { in: acces.classeIds } },
    select: { id: true, nom: true, niveau: true, _count: { select: { eleves: true } } },
    orderBy: [{ niveau: "asc" }, { nom: "asc" }],
  });
  const classe = classes.find((c) => c.id === classeParam && peutAccederClasse(acces, c.id)) ?? null;

  const grille = classe ? GRILLES_ORAL.find((g) => g.matiere === MATIERE_PAR_NIVEAU[classe.niveau]) : undefined;
  const eleves = classe ? await listerElevesAvecEvaluation(classe.id, grille?.id ?? "") : [];
  const depots =
    grille?.coursPageInteractive
      ? await listerDepotsProjet(
          grille,
          eleves.map((e) => e.id),
        )
      : null;
  const roue = entreesRoue(eleves, depots);

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6 pb-10">
      <Link href="/prof/outils" className="btn-secondary w-fit animate-fade-in-up">
        <ArrowLeft className="h-4 w-4" />
        Outils
      </Link>

      <div className="animate-fade-in-up">
        <h1 className="page-title flex items-center gap-2">
          <Icon name="roue" className="h-8 w-8" />
          Roue de la chance
        </h1>
        <p className="text-sm text-ink-secondary">Tire au sort qui passe à l&apos;oral, élève par élève ou par groupe.</p>
      </div>

      <section className="card flex flex-col gap-3 p-5 animate-fade-in-up [animation-delay:40ms]">
        <p className="eyebrow">Choisis la classe</p>
        {classes.length === 0 ? (
          <p className="text-sm text-ink-muted">Aucune classe accessible.</p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {classes.map((c) => (
              <Link
                key={c.id}
                href={`/prof/outils/roue?classe=${c.id}`}
                className={c.id === classe?.id ? "btn-primary" : "btn-secondary"}
              >
                {c.nom}
                <span className="text-xs opacity-70">({c._count.eleves})</span>
              </Link>
            ))}
          </div>
        )}

        {classe &&
          (eleves.length === 0 ? (
            <p className="text-sm text-ink-muted">Aucun élève dans cette classe.</p>
          ) : (
            <RoueOral key={classe.id} grilleId={grille?.id ?? null} groupes={roue.groupes} eleves={roue.eleves} />
          ))}
      </section>
    </div>
  );
}
