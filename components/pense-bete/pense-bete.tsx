"use client";

import { useState, useTransition } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Icon } from "@/components/ui/Icon";
import { ajouterRappelAction, supprimerRappelAction } from "@/app/pense-bete-actions";
import { TEXTE_MAX, lienAjoutAgendaGoogle, type Rappel } from "@/lib/pense-bete-constants";

// Note autocollante du tableau de bord (élève et prof) : rappels personnels,
// avec une date facultative pour faire ressortir les échéances proches.

function joursRestants(date: string): number {
  const auj = new Date();
  const debut = Date.UTC(auj.getFullYear(), auj.getMonth(), auj.getDate());
  return Math.round((Date.parse(`${date}T00:00:00Z`) - debut) / 86_400_000);
}

function Echeance({ date, heure }: { date: string; heure: string | null }) {
  const t = useTranslations("penseBete.echeance");
  const langue = useLocale();
  const n = joursRestants(date);
  const jour = new Date(`${date}T00:00:00Z`).toLocaleDateString(langue === "ar" ? "ar-TN" : "fr-FR", {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
  const libelle =
    n < 0 ? t("retard") : n === 0 ? t("aujourdhui") : n === 1 ? t("demain") : n <= 3 ? t("dans", { n }) : jour;
  const classe =
    n < 0
      ? "bg-red-600 text-white"
      : n <= 1
        ? "bg-orange-500 text-white"
        : n <= 3
          ? "bg-amber-300 text-amber-950"
          : "bg-amber-950/10 text-amber-950";
  return (
    <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold ${classe}`} title={jour}>
      {libelle}
      {heure ? ` · ${heure}` : ""}
    </span>
  );
}

export function PenseBete({ rappels, agendaGoogle = false }: { rappels: Rappel[]; agendaGoogle?: boolean }) {
  const t = useTranslations("penseBete");
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<string>();
  const [texte, setTexte] = useState("");
  const [date, setDate] = useState("");
  const [heure, setHeure] = useState("");

  const urgents = rappels.filter((r) => r.date && joursRestants(r.date) <= 3).length;

  function lancer(action: () => Promise<string | undefined>, apres?: () => void) {
    startTransition(async () => {
      const erreur = await action();
      setMessage(erreur);
      if (!erreur) apres?.();
    });
  }

  return (
    <section
      aria-label={t("titre")}
      className="animate-fade-in-up relative rotate-[-0.6deg] rounded-sm p-5 text-amber-950 shadow-[0_14px_30px_-12px_rgba(0,0,0,0.55)]"
      style={{ background: "linear-gradient(180deg, #fff59d 0%, #fde68a 100%)" }}
    >
      <span
        aria-hidden="true"
        className="absolute -top-3 left-1/2 h-6 w-24 -translate-x-1/2 rotate-2 bg-white/50 shadow-sm"
      />
      <div className="mb-3 flex items-baseline justify-between gap-2">
        <h2 className="font-heading text-lg font-bold">{t("titre")}</h2>
        {urgents > 0 && (
          <span className="text-xs font-bold text-red-700">
            {t("urgents", { n: urgents })}
          </span>
        )}
      </div>

      {rappels.length === 0 ? (
        <p className="mb-3 text-sm text-amber-900/80">
          {t("vide")}
        </p>
      ) : (
        <ul className="mb-3 flex flex-col gap-1.5">
          {rappels.map((r) => {
            const lienAgenda = agendaGoogle ? lienAjoutAgendaGoogle(r) : null;
            return (
              <li key={r.id} className="flex items-start gap-2 border-b border-amber-900/10 pb-1.5 last:border-0">
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => lancer(() => supprimerRappelAction(r.id))}
                  className="mt-0.5 h-5 w-5 shrink-0 rounded border-2 border-amber-900/50 text-xs font-bold leading-none hover:bg-amber-900/10"
                  aria-label={t("fait", { texte: r.texte })}
                  title={t("faitTitre")}
                >
                  <Icon name="valider" size={14} />
                </button>
                <span className="min-w-0 flex-1 break-words text-sm font-medium" dir="auto">{r.texte}</span>
                {lienAgenda && (
                  <a
                    href={lienAgenda}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="shrink-0 text-xs font-bold underline decoration-dotted hover:decoration-solid"
                    title={t("agendaTitre")}
                  >
                    {t("agenda")}
                  </a>
                )}
                {r.date && <Echeance date={r.date} heure={r.heure} />}
              </li>
            );
          })}
        </ul>
      )}

      <form
        className="flex flex-wrap items-center gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          lancer(
            () => ajouterRappelAction(texte, date, heure),
            () => {
              setTexte("");
              setDate("");
              setHeure("");
            }
          );
        }}
      >
        <input
          value={texte}
          onChange={(e) => setTexte(e.target.value)}
          maxLength={TEXTE_MAX}
          placeholder={t("nouveauExemple")}
          aria-label={t("nouveau")}
          className="min-w-0 flex-1 basis-48 rounded border border-amber-900/25 bg-white/60 px-2.5 py-1.5 text-sm text-amber-950 placeholder:text-amber-900/50 focus:border-amber-900/60 focus:outline-none"
        />
        <input
          type="date"
          value={date}
          onChange={(e) => {
            setDate(e.target.value);
            if (!e.target.value) setHeure("");
          }}
          aria-label={t("date")}
          className="rounded border border-amber-900/25 bg-white/60 px-2 py-1.5 text-sm text-amber-950 [color-scheme:light]"
        />
        {date && (
          <input
            type="time"
            value={heure}
            onChange={(e) => setHeure(e.target.value)}
            aria-label={t("heure")}
            className="rounded border border-amber-900/25 bg-white/60 px-2 py-1.5 text-sm text-amber-950 [color-scheme:light]"
          />
        )}
        <button
          type="submit"
          disabled={pending || !texte.trim()}
          className="rounded bg-amber-900 px-3 py-1.5 text-sm font-bold text-amber-50 hover:bg-amber-800 disabled:opacity-50"
        >
          {t("ajouter")}
        </button>
      </form>

      {message && (
        <p className="mt-2 text-sm font-medium text-red-700" role="alert">
          {message}
        </p>
      )}
    </section>
  );
}
