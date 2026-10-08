import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Download, MonitorPlay } from "lucide-react";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { CoursContenu } from "@/components/cours-contenu";
import { PiecesJointesListe } from "@/components/pieces-jointes-liste";
import { ReadingProgress } from "@/components/ui/reading-progress";
import { obtenirCoursPublieParSlug, MATIERE_LABELS, urlImageCouverture, lienCoursInteractif } from "@/lib/cours";
import { listerPiecesJointes } from "@/lib/pieces-jointes";
import { NIVEAU_LABELS } from "@/lib/classes";
import { TelechargerPdfBouton } from "./telecharger-pdf-bouton";

export default async function CoursLecturePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const session = await auth();

  const user = session?.user
    ? await prisma.user.findUnique({
        where: { id: session.user.id },
        include: { classe: true },
      })
    : null;

  if (!user?.classe) {
    notFound();
  }

  const cours = await obtenirCoursPublieParSlug(slug, user.classe.niveau);

  if (!cours) {
    notFound();
  }

  const piecesJointes = await listerPiecesJointes(cours.id);
  const lienInteractif = lienCoursInteractif(cours);

  // Un cours n'a une version HTML téléchargeable que s'il a un contenu HTML
  // (pas les formats PDF/WORD/VIDEO/QCM, qui ont déjà leur propre mode de
  // consultation, voir CoursContenu).
  const peutTelechargerHtml =
    !!cours.pageInteractive ||
    (cours.typeSimple === "HTML" && !!cours.fichierUrl) ||
    (!cours.typeSimple && cours.typeContenu === "HTML" && cours.contenu.trim().length > 0);

  return (
    <div>
      <ReadingProgress />
      <div className="mx-auto flex max-w-3xl flex-col gap-6 pb-10">
        <Link
          href="/eleve/cours"
          className="btn-secondary w-fit animate-fade-in-up"
        >
          <ArrowLeft className="h-4 w-4" />
          Retour aux cours
        </Link>

        <article className="card animate-fade-in-up overflow-hidden">
          {/* Bandeau header */}
          <div className="bg-gradient-to-br from-neon-blue/10 to-neon-violet/10 border-b border-space-border px-6 pt-6 pb-5 sm:px-10">
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <span className="badge bg-space-surface2/80 px-3 text-neon-cyan ring-1 ring-neon-cyan/30">
                {MATIERE_LABELS[cours.matiere]}
              </span>
              <span className="badge bg-space-surface2/80 px-3 text-ink-secondary ring-1 ring-space-border">
                {NIVEAU_LABELS[cours.niveau]}
              </span>
            </div>
            <h1 className="text-3xl font-extrabold tracking-tight text-ink-primary sm:text-4xl font-heading">
              {cours.titre}
            </h1>

            {peutTelechargerHtml && (
              <div className="mt-4 flex flex-col items-start gap-1.5">
                <div className="flex flex-wrap gap-2">
                  <a
                    href={`/api/cours/${cours.id}/telecharger-html`}
                    download
                    className="btn-secondary w-fit"
                  >
                    <Download className="h-4 w-4" />
                    Télécharger (HTML)
                  </a>
                  <TelechargerPdfBouton coursId={cours.id} />
                </div>
                <p className="text-xs text-ink-muted">
                  Pour consulter ce cours hors connexion. Les parties interactives (Python) ont
                  besoin d&apos;internet pour fonctionner — seul le contenu reste consultable sans.
                  Pour le PDF, choisis « Enregistrer en PDF » dans la fenêtre d&apos;impression qui
                  s&apos;ouvre.
                </p>
              </div>
            )}
          </div>

          {/* Contenu */}
          <div className="p-6 sm:p-10">
            <PiecesJointesListe pieces={piecesJointes} />

            {lienInteractif ? (
              <a
                href={lienInteractif}
                target="_blank"
                rel="noopener noreferrer"
                className="group mb-6 flex flex-col overflow-hidden rounded-xl border border-space-border bg-space-surface2/60 transition-all hover:border-neon-blue/50 hover:shadow-lg hover:shadow-neon-blue/10"
              >
                {/* Vignette */}
                <div className="relative h-48 w-full overflow-hidden bg-gradient-to-br from-neon-blue/15 to-neon-violet/20">
                  {(() => {
                    const imageUrl = urlImageCouverture(cours.imageCouvertureChemin);
                    return imageUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={imageUrl}
                        alt=""
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center">
                        <MonitorPlay className="h-16 w-16 text-neon-blue/30" />
                      </div>
                    );
                  })()}
                  <span className="absolute bottom-3 left-3 badge bg-neon-blue/20 px-2.5 py-1 text-neon-blue ring-1 ring-neon-blue/40 backdrop-blur-sm">
                    <MonitorPlay className="mr-1.5 inline h-3.5 w-3.5" />
                    Cours interactif
                  </span>
                </div>

                {/* Corps */}
                <div className="flex items-center justify-between gap-4 p-5">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-neon-blue/70 mb-1">
                      {MATIERE_LABELS[cours.matiere]}
                    </p>
                    <p className="font-semibold text-ink-primary text-lg leading-snug">
                      {cours.titreInteractif ?? cours.titre}
                    </p>
                  </div>
                  <span className="shrink-0 rounded-lg bg-neon-blue/10 px-4 py-2 text-sm font-medium text-neon-blue ring-1 ring-neon-blue/30 group-hover:bg-neon-blue/20 transition-colors">
                    Ouvrir →
                  </span>
                </div>
              </a>
            ) : (
              <CoursContenu cours={cours} />
            )}
          </div>
        </article>
      </div>
    </div>
  );
}
