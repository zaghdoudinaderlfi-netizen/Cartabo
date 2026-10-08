import Link from "next/link";
import { ArrowRight, Layers } from "lucide-react";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { MATIERES_FICHES, fichesDeMatiere, matierePourNiveau } from "@/lib/fiches-revision";
import { ACCENT_MATIERE, couleurNotion } from "@/components/fiches/palette";

export const metadata = { title: "Fiches de révision" };

export default async function EleveFichesPage() {
  const session = await auth();
  const user = session?.user?.id
    ? await prisma.user.findUnique({
        where: { id: session.user.id },
        select: { classe: { select: { niveau: true } } },
      })
    : null;

  // L'élève voit la matière de son niveau ; sans classe, on montre tout.
  const matiereEleve = matierePourNiveau(user?.classe?.niveau);
  const matieres = matiereEleve ? [matiereEleve] : MATIERES_FICHES;

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-8">
      <div className="flex items-center gap-4 animate-fade-in-up">
        <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-500 via-pink-500 to-amber-400 text-white shadow-lg">
          <Layers className="h-7 w-7" />
        </span>
        <div>
          <p className="eyebrow">Réviser · Mémoriser</p>
          <h1 className="page-title">Fiches de révision</h1>
          <p className="text-sm text-ink-secondary">
            Tout le chapitre sur une seule page, en couleurs, puis des flashcards pour t&apos;entraîner.
          </p>
        </div>
      </div>

      {matieres.map((m) => {
        const fiches = fichesDeMatiere(m.matiere);
        const accent = ACCENT_MATIERE[m.matiere];
        return (
          <section key={m.matiere} className="flex flex-col gap-4 animate-fade-in-up [animation-delay:60ms]">
            <h2 className={`section-title ${accent.texte}`}>
              {m.label} · {m.classe}
            </h2>
            {fiches.length === 0 ? (
              <p className="text-sm text-ink-muted">Pas encore de fiche pour cette matière.</p>
            ) : (
              <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {fiches.map((f, i) => {
                  const couleur = couleurNotion(i);
                  return (
                    <li key={f.slug}>
                      <Link
                        href={`/eleve/fiches/${f.slug}`}
                        className={`card-interactive flex h-full flex-col gap-2 border-l-4 p-5 ${couleur.bord}`}
                      >
                        <span className="flex items-center gap-2">
                          <span
                            className={`flex h-9 w-9 items-center justify-center rounded-xl font-heading text-lg font-extrabold ring-1 ${couleur.pastille} ${couleur.titre}`}
                          >
                            {f.numero}
                          </span>
                          <span className={`text-xs font-bold uppercase tracking-wider ${couleur.titre}`}>
                            Chapitre {f.numero}
                          </span>
                        </span>
                        <span className="section-title">{f.titre}</span>
                        <span className="text-sm text-ink-secondary">{f.accroche}</span>
                        <span className="mt-2 flex flex-wrap gap-1">
                          {f.blocs.map((b) => (
                            <span key={b.titre} title={b.titre} className="text-base">
                              {b.emoji}
                            </span>
                          ))}
                        </span>
                        <span className="mt-auto flex items-center justify-between pt-2 text-xs text-ink-muted">
                          {f.blocs.length} notions · {f.flashcards.length} flashcards
                          <ArrowRight className={`h-4 w-4 ${couleur.titre}`} />
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        );
      })}
    </div>
  );
}
