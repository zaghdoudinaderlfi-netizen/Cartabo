import fs from "fs";
import path from "path";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, FileText, Image as ImageIcon, MonitorPlay, Paperclip } from "lucide-react";
import { accesProfOuCollegue } from "@/lib/acces-prof";
import { SupprimerCoursButton } from "./supprimer-cours-button";
import { obtenirCoursParId, MATIERE_LABELS, urlImageCouverture } from "@/lib/cours";
import { NIVEAU_LABELS } from "@/lib/classes";
import { listerPiecesJointes, formaterTaille } from "@/lib/pieces-jointes";
import { listerQuizProf } from "@/lib/quiz";
import { modifierCoursAction } from "../actions";
import { CoursForm } from "../cours-form";
import { ContenuForm } from "./contenu-form";
import { PieceJointeForm } from "./pieces-jointes-form";
import { supprimerPieceJointeAction } from "./pieces-jointes-actions";
import { PageInteractiveForm } from "./page-interactive-form";
import { ImageCouvertureForm } from "./image-couverture-form";
import { ContenuSimpleForm } from "./contenu-simple-form";

const LABEL_TYPE_SIMPLE: Record<string, string> = {
  HTML: "Fichier HTML importé",
  PDF: "PDF importé",
  WORD: "Document Word importé",
  VIDEO: "Vidéo",
  QCM: "Quiz",
};

function listerFichiersHtmlCours(): string[] {
  // Deux emplacements : public/cours (servi tel quel) et contenu/cours (servi
  // par /cours/[fichier], qui filtre les corrections selon le toggle du prof).
  const dossiers = [
    path.join(process.cwd(), "public", "cours"),
    path.join(process.cwd(), "contenu", "cours"),
  ];

  const fichiers = dossiers.flatMap((dir) => {
    try {
      return fs.readdirSync(dir).filter((f) => f.endsWith(".html"));
    } catch {
      return [];
    }
  });

  return [...new Set(fichiers)].sort();
}

export default async function ModifierCoursPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const cours = await obtenirCoursParId(id);

  if (!cours) {
    notFound();
  }

  const piecesJointes = await listerPiecesJointes(id);
  const quizzesDisponibles =
    cours.typeSimple === "QCM"
      ? (await listerQuizProf()).map((q) => ({ id: q.id, titre: q.titre, niveau: q.niveau, matiere: q.matiere }))
      : [];

  return (
    <div>
      <div className="mx-auto flex max-w-3xl flex-col gap-6 pb-10">
        <div className="flex items-center justify-between gap-4 animate-fade-in-up">
          <div>
            <Link href="/prof/cours" className="link-muted inline-flex items-center gap-1.5 text-sm">
              <ArrowLeft className="h-4 w-4" />
              Retour aux cours
            </Link>
            <h1 className="page-title mt-1">Modifier le cours</h1>
            <p className="text-sm text-ink-secondary">
              {NIVEAU_LABELS[cours.niveau]} · {MATIERE_LABELS[cours.matiere]}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <Link href={`/prof/cours/${cours.id}/apercu`} className="btn-secondary">
              Aperçu
            </Link>
            {(await accesProfOuCollegue())?.role === "PROF" && (
              <SupprimerCoursButton coursId={cours.id} titreCours={cours.titre} />
            )}
          </div>
        </div>

        <div className="card animate-fade-in-up p-6">
          <CoursForm action={modifierCoursAction} cours={cours} submitLabel="Enregistrer" />
        </div>

        <div className="card animate-fade-in-up flex flex-col gap-4 p-6 [animation-delay:30ms]">
          <div>
            <h2 className="section-title flex items-center gap-2">
              <ImageIcon className="h-5 w-5 text-neon-violet" />
              Image de couverture
            </h2>
            <p className="mt-1 text-sm text-ink-secondary">
              Affichée en vignette dans la liste des cours élève, et sur l&apos;accueil si ce cours est mis en vitrine.
            </p>
          </div>

          <ImageCouvertureForm
            coursId={cours.id}
            imageCouvertureUrl={urlImageCouverture(cours.imageCouvertureChemin)}
          />
        </div>

        {cours.typeSimple ? (
          <div className="card animate-fade-in-up flex flex-col gap-4 p-6 [animation-delay:60ms]">
            <h2 className="section-title flex items-center gap-2">
              <FileText className="h-5 w-5 text-neon-cyan" />
              {LABEL_TYPE_SIMPLE[cours.typeSimple]}
            </h2>

            {cours.typeSimple === "VIDEO" && cours.videoUrl && (
              <p className="text-sm text-ink-secondary">
                Lien actuel :{" "}
                <a href={cours.videoUrl} target="_blank" rel="noopener noreferrer" className="text-neon-blue underline underline-offset-2">
                  {cours.videoUrl}
                </a>
              </p>
            )}

            {cours.typeSimple === "QCM" && (
              <p className="text-sm text-ink-secondary">
                {cours.quizId ? (
                  <Link href={`/prof/quiz/${cours.quizId}`} className="text-neon-blue underline underline-offset-2">
                    Voir le quiz associé
                  </Link>
                ) : (
                  "Aucun quiz associé."
                )}
              </p>
            )}

            {(cours.typeSimple === "HTML" || cours.typeSimple === "PDF" || cours.typeSimple === "WORD") && cours.fichierUrl && (
              <p className="text-sm text-ink-secondary">
                Fichier actuel :{" "}
                <a href={cours.fichierUrl} target="_blank" rel="noopener noreferrer" className="text-neon-blue underline underline-offset-2">
                  Ouvrir
                </a>
              </p>
            )}

            <ContenuSimpleForm coursId={cours.id} typeSimple={cours.typeSimple} quizzesDisponibles={quizzesDisponibles} />
          </div>
        ) : (
          <div className="card animate-fade-in-up flex flex-col gap-4 p-6 [animation-delay:60ms]">
            <h2 className="section-title flex items-center gap-2">
              <FileText className="h-5 w-5 text-neon-cyan" />
              Contenu du cours
            </h2>

            {cours.typeContenu === "PDF" && cours.pdfNom ? (
              <p className="text-sm text-ink-secondary">
                📄 PDF importé : <span className="font-medium text-ink-primary">{cours.pdfNom}</span>
                {cours.pdfTaille != null && ` (${formaterTaille(cours.pdfTaille)})`}
              </p>
            ) : cours.contenu.trim() ? (
              <p className="text-sm text-ink-secondary">
                📝 Contenu texte (importé depuis un fichier Word).
              </p>
            ) : (
              <p className="text-sm text-ink-muted">Aucun contenu importé pour le moment.</p>
            )}

            <ContenuForm coursId={cours.id} />
          </div>
        )}

        <div className="card animate-fade-in-up flex flex-col gap-4 p-6 [animation-delay:150ms]">
          <div>
            <h2 className="section-title flex items-center gap-2">
              <MonitorPlay className="h-5 w-5 text-neon-blue" />
              Page interactive
            </h2>
            <p className="mt-1 text-sm text-ink-secondary">
              Associe un fichier HTML interactif (depuis <code className="text-neon-cyan">public/cours/</code> ou <code className="text-neon-cyan">contenu/cours/</code>) à ce cours.
              Les élèves verront un bouton « Ouvrir le cours interactif » qui ouvre la page dans un nouvel onglet.
            </p>
          </div>

          {cours.pageInteractive && (
            <p className="text-sm text-ink-secondary">
              Page associée : <span className="font-medium text-neon-cyan">{cours.pageInteractive}</span>
              {" · "}
              <a
                href={`/cours/${cours.pageInteractive}`}
                target="_blank"
                rel="noopener noreferrer"
                className="text-neon-blue underline underline-offset-2"
              >
                Ouvrir
              </a>
            </p>
          )}

          <PageInteractiveForm
            coursId={cours.id}
            pageInteractive={cours.pageInteractive}
            titreInteractif={cours.titreInteractif}
            fichiersDisponibles={listerFichiersHtmlCours()}
          />
        </div>

        <div className="card animate-fade-in-up flex flex-col gap-4 p-6 [animation-delay:180ms]">
          <h2 className="section-title flex items-center gap-2">
            <Paperclip className="h-5 w-5 text-neon-cyan" />
            Pièces jointes
          </h2>

          {piecesJointes.length > 0 ? (
            <ul className="flex flex-col gap-2">
              {piecesJointes.map((piece) => (
                <li
                  key={piece.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-space-border bg-space-surface2/60 px-3 py-2"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-ink-primary">{piece.nom}</p>
                    <p className="text-xs text-ink-muted">{formaterTaille(piece.taille)}</p>
                  </div>
                  <form action={supprimerPieceJointeAction}>
                    <input type="hidden" name="id" value={piece.id} />
                    <input type="hidden" name="coursId" value={cours.id} />
                    <button type="submit" className="text-sm font-medium text-red-400 hover:underline">
                      Supprimer
                    </button>
                  </form>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-ink-muted">Aucune pièce jointe pour ce cours.</p>
          )}

          <PieceJointeForm coursId={cours.id} />
        </div>
      </div>
    </div>
  );
}
