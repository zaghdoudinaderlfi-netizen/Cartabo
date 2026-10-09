"use client";

import { useTranslations } from "next-intl";
import Link from "next/link";
import { useActionState } from "react";
import { ChampMotDePasse } from "@/components/ui/champ-mot-de-passe";
import { demanderReinitMdpAction, reinitialiserMdpAction } from "./actions";

export function ReinitMdpWizard() {
  const t = useTranslations("oubli");
  const [etapeDemande, formActionDemande, pendingDemande] = useActionState(
    demanderReinitMdpAction,
    undefined
  );
  const [etapeFinale, formActionFinale, pendingFinale] = useActionState(
    reinitialiserMdpAction,
    undefined
  );

  if (etapeFinale?.ok) {
    return (
      <div className="flex flex-col gap-4">
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3">
          <p className="text-sm font-medium text-emerald-400">{etapeFinale.message}</p>
        </div>
        <Link href="/connexion" className="btn-primary self-start">
          {t("seConnecter")}
        </Link>
      </div>
    );
  }

  if (etapeDemande?.etape === "token") {
    return (
      <form action={formActionFinale} className="flex flex-col gap-4">
        <p className="text-sm text-ink-secondary">
          {t("verifie")}
        </p>

        <input type="hidden" name="token" value={etapeDemande.token} />

        <ChampMotDePasse
          id="nouveau"
          name="nouveau"
          label={t("nouveau")}
          minLength={8}
          autoComplete="new-password"
          aide={t("nouveauAide")}
        />

        <ChampMotDePasse
          id="confirmation"
          name="confirmation"
          label={t("confirmation")}
          minLength={8}
          autoComplete="new-password"
        />

        {etapeFinale && !etapeFinale.ok && (
          <p className="text-sm text-red-400" role="alert">
            {etapeFinale.message}
          </p>
        )}

        <button type="submit" disabled={pendingFinale} className="btn-arcade-primary">
          {pendingFinale ? t("envoi") : t("changer")}
        </button>
      </form>
    );
  }

  return (
    <form action={formActionDemande} className="flex flex-col gap-4">
      <p className="text-sm text-ink-secondary">
        {t("consigne")}
      </p>

      <div className="flex flex-col gap-1">
        <label htmlFor="email" className="field-label">
          {t("email")}
        </label>
        <input
          id="email"
          name="email"
          type="email"
          required
          autoComplete="email"
          className="input"
        />
      </div>

      <div className="flex flex-col gap-1">
        <label htmlFor="dateNaissance" className="field-label">
          {t("naissance")}
        </label>
        <input
          id="dateNaissance"
          name="dateNaissance"
          type="date"
          required
          autoComplete="bday"
          className="input"
        />
      </div>

      {etapeDemande?.etape === "erreur" && (
        <p className="text-sm text-red-400" role="alert">
          {etapeDemande.message}
        </p>
      )}

      <button type="submit" disabled={pendingDemande} className="btn-arcade-primary">
        {pendingDemande ? t("verification") : t("continuer")}
      </button>

      <p className="text-xs text-ink-muted">
        {t("aide")}
      </p>
    </form>
  );
}
