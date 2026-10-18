"use client";

import { useTranslations } from "next-intl";
import { FileText, Users } from "lucide-react";
import { useMedias } from "../medias-contexte";
import type { ReponseBibliotheque } from "./schema";

/** Correction : le travail de l'élève sur la page (groupe, fichiers, avis, parties pas comprises, réponses). */
export function ResumeTravail({ reponse }: { reponse: ReponseBibliotheque }) {
  const t = useTranslations("studio.blocs.bibliotheque.resume");
  const { adresseFichier } = useMedias();
  const exercices = Object.entries(reponse.exercices ?? {}).filter(([, v]) => v.trim() !== "");
  const vide = !exercices.length && !reponse.fichiers?.length && !reponse.avis && !reponse.difficultes?.length && !reponse.groupe?.length && !reponse.groupeDe;
  return (
    <section className="flex flex-col gap-3 rounded-2xl border border-space-border bg-space-surface p-4" aria-label={t("titre")}>
      <h3 className="font-bold text-ink-primary">{t("titre")}</h3>
      {vide && <p className="text-sm text-ink-muted">{t("vide")}</p>}
      {(reponse.groupe?.length || reponse.groupeDe) && (
        <p className="flex items-center gap-2 text-sm text-ink-secondary">
          <Users className="h-4 w-4 text-vert" aria-hidden />
          {reponse.groupeDe ? t("renduPar", { nom: reponse.groupeDe.nom }) : t("avec", { noms: reponse.groupe!.map((m) => m.nom).join(", ") })}
        </p>
      )}
      {!!reponse.fichiers?.length && (
        <ul className="flex flex-col gap-1">
          {reponse.fichiers.map((f) => {
            const adresse = adresseFichier?.(f.id);
            return (
              <li key={f.id} className="flex items-center gap-2 text-sm">
                <FileText className="h-4 w-4 text-vert" aria-hidden />
                {adresse ? <a href={adresse} target="_blank" rel="noopener noreferrer" className="link" dir="auto">{f.nom}</a> : <span dir="auto">{f.nom}</span>}
              </li>
            );
          })}
        </ul>
      )}
      {reponse.avis && <p className="text-sm text-ink-secondary">{t(reponse.avis === "POSITIF" ? "avisPositif" : "avisNegatif")}</p>}
      {!!reponse.difficultes?.length && (
        <div className="text-sm">
          <p className="font-semibold text-attention-texte">{t("difficultes")}</p>
          <ul className="ms-5 list-disc text-ink-secondary">
            {reponse.difficultes.map((p) => <li key={p} dir="auto">{p}</li>)}
          </ul>
        </div>
      )}
      {exercices.map(([cle, valeur]) => (
        <div key={cle} className="flex flex-col gap-1">
          <p className="text-xs font-bold uppercase tracking-wide text-ink-muted" dir="auto">{cle}</p>
          <pre className="max-h-72 overflow-auto whitespace-pre-wrap rounded-xl bg-space-surface2 p-3 text-sm text-ink-primary" dir="auto">{valeur}</pre>
        </div>
      ))}
    </section>
  );
}
