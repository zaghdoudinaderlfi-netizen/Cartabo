import Link from "next/link";
import { Suspense } from "react";
import { ArrowLeft, BookOpen, MonitorPlay, PlusCircle } from "lucide-react";
import type { Matiere } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { accesProfOuCollegue } from "@/lib/acces-prof";
import { listerCoursProf, matieresPresentes, regrouperParChapitre, lienCoursInteractif, MATIERE_LABELS } from "@/lib/cours";
import { compterFeedbacksParCours } from "@/lib/cours-feedback";
import { NIVEAU_LABELS } from "@/lib/classes";
import { estMatiereValide } from "@/lib/classes-constants";
import { MatiereTabs } from "@/components/matiere-tabs";
import { SupprimerCoursButton } from "./[id]/supprimer-cours-button";
import { VisibiliteToggle } from "./visibilite-toggle";
import { EstPublicToggle } from "./estpublic-toggle";
import { VitrineButton } from "./vitrine-button";
import { EnteteChapitre } from "@/components/entete-chapitre";
import { CorrectionToggle } from "./correction-toggle";
import { CollageToggle } from "./collage-toggle";
import { DepotToggle } from "./depot-toggle";
import { DateLimiteDepotInput } from "./date-limite-depot-input";
import { CoursTriables } from "./cours-triables";
import { TitreCoursEditable } from "./titre-cours-editable";
import { ChapitresTriables } from "./chapitres-triables";
import { ChapitreCoursEditable } from "./chapitre-cours-editable";

export default async function ProfCoursPage({
  searchParams,
}: {
  searchParams: Promise<{ matiere?: string }>;
}) {
  const { matiere: matiereParam } = await searchParams;
  const tousLesCours = await listerCoursProf();

  const acces = await accesProfOuCollegue();
  const estCollegue = acces?.role === "COLLEGUE";
  const matieres = matieresPresentes(tousLesCours);
  const afficherOnglets = matieres.length > 1;

  const matiereActive: Matiere | null = afficherOnglets
    ? (estMatiereValide(matiereParam) && matieres.includes(matiereParam) ? matiereParam : matieres[0])
    : matieres[0] ?? null;

  const cours = matiereActive ? tousLesCours.filter((c) => c.matiere === matiereActive) : tousLesCours;
  const parChapitre = regrouperParChapitre(cours);
  const chapitresNumerotes = [...parChapitre.entries()].filter(
    (e): e is [number, typeof cours] => e[0] !== null,
  );
  const sansChapitre = parChapitre.get(null);
  const feedbacksParCours = await compterFeedbacksParCours(cours.map((c) => c.id));

  const listeCours = (coursDuChapitre: typeof cours) => (
    <CoursTriables
      items={coursDuChapitre.map((c) => ({
        id: c.id,
        contenu: (
          <>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div className="min-w-0">
                <p className="eyebrow mb-1 flex flex-wrap items-center gap-1.5">
                  {lienCoursInteractif(c) ? (
                    <MonitorPlay className="h-3.5 w-3.5 text-neon-blue" />
                  ) : (
                    <BookOpen className="h-3.5 w-3.5" />
                  )}
                  {MATIERE_LABELS[c.matiere]} · {NIVEAU_LABELS[c.niveau]}
                <ChapitreCoursEditable coursId={c.id} chapitre={c.chapitre} />
                  {lienCoursInteractif(c) && (
                    <span className="badge bg-neon-blue/15 px-2 text-neon-blue ring-1 ring-neon-blue/30">
                      Interactif
                    </span>
                  )}
                </p>
                <TitreCoursEditable coursId={c.id} titre={c.titreInteractif ?? c.titre} />
              </div>
              <div className="flex shrink-0 flex-wrap items-center gap-2">
                <span
                  className={`badge px-3 ${
                    c.publie
                      ? "bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-500/30"
                      : "bg-amber-500/15 text-amber-300 ring-1 ring-amber-500/30"
                  }`}
                >
                  {c.publie ? "Publié" : "Brouillon"}
                </span>
                {(() => {
                  const f = feedbacksParCours.get(c.id);
                  if (!f || f.positifs + f.negatifs === 0) return null;
                  return (
                    <span className="badge bg-space-surface2 px-3 text-ink-secondary ring-1 ring-space-border">
                      😊 {f.positifs} · 😕 {f.negatifs}
                    </span>
                  );
                })()}
                <Link href={`/prof/cours/${c.id}`} className="btn-secondary">
                  Modifier
                </Link>
                {!estCollegue && <SupprimerCoursButton coursId={c.id} titreCours={c.titre} />}
              </div>
            </div>

            <div className="flex flex-col gap-3 border-t border-space-border/70 pt-3">
              <div>
                <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                  Diffusion
                </p>
                <div className="grid gap-2 sm:grid-cols-2">
                  <VisibiliteToggle coursId={c.id} visibleEleves={c.visibleEleves} />
                  <EstPublicToggle coursId={c.id} estPublic={c.estPublic} />
                  <VitrineButton coursId={c.id} enVitrine={c.enVitrine} />
                </div>
              </div>
              <div>
                <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                  Exercices
                </p>
                <div className="grid gap-2 sm:grid-cols-2">
                  {c.aCorrectionsMasquables && (
                    <CorrectionToggle coursId={c.id} correctionVisible={c.correctionVisible} />
                  )}
                  <CollageToggle
                    coursId={c.id}
                    collageAutorise={c.collageAutorise}
                    correctionVisible={c.correctionVisible}
                  />
                  {(c.pageInteractive || c.typeSimple === "HTML") && (
                    <>
                      <DepotToggle coursId={c.id} depotActive={c.depotActive} />
                      <DateLimiteDepotInput
                        coursId={c.id}
                        dateLimiteDepot={
                          c.dateLimiteDepot ? c.dateLimiteDepot.toISOString().slice(0, 10) : null
                        }
                      />
                    </>
                  )}
                </div>
              </div>
            </div>
          </>
        ),
      }))}
    />
  );

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <div className="flex flex-col gap-4 animate-fade-in-up sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="page-title mb-1">Cours</h1>
          <p className="text-ink-secondary">
            Crée, édite et publie les cours par niveau et matière. Attrape la poignée
            d&apos;une carte pour changer l&apos;ordre des cours dans son chapitre, celle
            d&apos;un bandeau pour déplacer tout le chapitre — ou clique sur son numéro
            pour en taper un autre.
          </p>
        </div>
        <div className="flex gap-2">
          <Link href="/prof" className="btn-secondary">
            <ArrowLeft className="h-4 w-4" />
            Espace prof
          </Link>
          {!estCollegue && (
            <Link href="/prof/cours/nouveau" className="btn-primary">
              <PlusCircle className="h-4 w-4" />
              Nouveau cours
            </Link>
          )}
        </div>
      </div>

      {afficherOnglets && (
        <Suspense fallback={null}>
          <MatiereTabs
            matiereActive={matiereActive}
            basePath="/prof/cours"
            storageKey="prof-cours-matiere-filtre"
          />
        </Suspense>
      )}

      <div className="card animate-fade-in-up p-6 [animation-delay:60ms]">
        {cours.length === 0 ? (
          <p className="text-sm text-ink-muted">
            Aucun cours pour le moment. Crée le premier cours ci-dessus.
          </p>
        ) : (
          <div className="flex flex-col gap-8">
            <ChapitresTriables
              matiere={matiereActive ?? ""}
              chapitres={chapitresNumerotes.map(([ch, coursDuChapitre]) => ({
                numero: ch,
                nombre: coursDuChapitre.length,
                contenu: listeCours(coursDuChapitre),
              }))}
            />
            {sansChapitre && (
              <section>
                <EnteteChapitre numero={null} libelleSans="Sans chapitre" nombre={sansChapitre.length} />
                {listeCours(sansChapitre)}
              </section>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
