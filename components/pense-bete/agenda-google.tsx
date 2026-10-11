"use client";

import { useState, useTransition } from "react";
import { Icon } from "@/components/ui/Icon";
import { useTranslations } from "next-intl";
import { enregistrerAgendaGoogleAction } from "@/app/pense-bete-actions";

// Google Agenda du prof affiché sur son tableau de bord, par le lien
// d'intégration de Google (aucune connexion à l'API) : un agenda privé ne
// s'affiche que dans un navigateur connecté au compte Google qui y a accès.

export function AgendaGoogle({ lien }: { lien: string | null }) {
  const t = useTranslations("penseBete.agendaGoogle");
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<string>();
  const [saisie, setSaisie] = useState("");
  const [reglage, setReglage] = useState(!lien);

  function enregistrer(valeur: string) {
    startTransition(async () => {
      const erreur = await enregistrerAgendaGoogleAction(valeur);
      setMessage(erreur);
      if (!erreur) {
        setSaisie("");
        setReglage(!valeur);
      }
    });
  }

  return (
    <section className="card-hard card-hard-snt animate-fade-in-up p-6">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="section-title flex items-center gap-2">
          <Icon name="emploi-du-temps" className="h-5 w-5" style={{ color: "rgb(var(--arcade-snt))" }} />
          {t("titre")}
        </h2>
        <div className="flex items-center gap-3 text-sm">
          <a
            href="https://calendar.google.com/calendar/r"
            target="_blank"
            rel="noopener noreferrer"
            className="link-muted font-medium"
          >
            {t("ouvrir")} ↗
          </a>
          {lien && (
            <button type="button" className="link-muted font-medium" onClick={() => setReglage((v) => !v)}>
              {reglage ? t("fermer") : t("regler")}
            </button>
          )}
        </div>
      </div>

      {lien && (
        <iframe
          src={lien}
          title={t("cadre")}
          className="h-[420px] w-full rounded-lg border border-space-border bg-white"
          loading="lazy"
        />
      )}

      {reglage && (
        <div className={lien ? "mt-4" : ""}>
          <p className="text-sm text-ink-secondary">
            {t.rich("aide", { b: (texte) => <strong>{texte}</strong> })}
          </p>
          <form
            className="mt-3 flex flex-wrap gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              enregistrer(saisie);
            }}
          >
            <input
              value={saisie}
              onChange={(e) => setSaisie(e.target.value)}
              className="input min-w-0 flex-1 basis-64"
              placeholder='<iframe src="https://calendar.google.com/calendar/embed?…'
              aria-label={t("champ")}
              dir="ltr"
            />
            <button type="submit" disabled={pending || !saisie.trim()} className="btn-secondary">
              {t("enregistrer")}
            </button>
            {lien && (
              <button type="button" disabled={pending} className="btn-secondary" onClick={() => enregistrer("")}>
                {t("retirer")}
              </button>
            )}
          </form>
          {message && (
            <p className="mt-2 text-sm text-red-400" role="alert">
              {message}
            </p>
          )}
        </div>
      )}
    </section>
  );
}
