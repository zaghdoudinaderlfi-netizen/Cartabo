"use client";

import { useState, useTransition } from "react";
import { CalendarDays } from "lucide-react";
import { enregistrerAgendaGoogleAction } from "@/app/pense-bete-actions";

// Google Agenda du prof affiché sur son tableau de bord, par le lien
// d'intégration de Google (aucune connexion à l'API) : un agenda privé ne
// s'affiche que dans un navigateur connecté au compte Google qui y a accès.

export function AgendaGoogle({ lien }: { lien: string | null }) {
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
          <CalendarDays className="h-5 w-5" style={{ color: "rgb(var(--arcade-snt))" }} />
          Mon Google Agenda
        </h2>
        <div className="flex items-center gap-3 text-sm">
          <a
            href="https://calendar.google.com/calendar/r"
            target="_blank"
            rel="noopener noreferrer"
            className="link-muted font-medium"
          >
            Ouvrir ↗
          </a>
          {lien && (
            <button type="button" className="link-muted font-medium" onClick={() => setReglage((v) => !v)}>
              {reglage ? "Fermer" : "Régler"}
            </button>
          )}
        </div>
      </div>

      {lien && (
        <iframe
          src={lien}
          title="Google Agenda"
          className="h-[420px] w-full rounded-lg border border-space-border bg-white"
          loading="lazy"
        />
      )}

      {reglage && (
        <div className={lien ? "mt-4" : ""}>
          <p className="text-sm text-ink-secondary">
            Dans Google Agenda : <strong>⚙ Paramètres</strong> → ton agenda (à gauche) →{" "}
            <strong>Intégrer l&apos;agenda</strong> → copie le <strong>code d&apos;intégration</strong> et colle-le
            ici. Pour tes réunions, utilise le bouton <strong>📅 Agenda</strong> à côté de chaque date du
            pense-bête : il ouvre l&apos;événement pré-rempli dans Google Agenda.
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
              aria-label="Code d'intégration Google Agenda"
            />
            <button type="submit" disabled={pending || !saisie.trim()} className="btn-secondary">
              Enregistrer
            </button>
            {lien && (
              <button type="button" disabled={pending} className="btn-secondary" onClick={() => enregistrer("")}>
                Retirer l&apos;agenda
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
