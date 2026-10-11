"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { useTranslations } from "next-intl";
import { Monitor, Smartphone, type LucideIcon } from "lucide-react";
import { ChampMotDePasse } from "@/components/ui/champ-mot-de-passe";
import type { Appareil } from "@/lib/appareil";
import { authenticate } from "./actions";

const CHOIX_APPAREIL: { valeur: Appareil; icone: LucideIcon; cle: "personnel" | "partage" }[] = [
  { valeur: "PERSONNEL", icone: Smartphone, cle: "personnel" },
  { valeur: "PARTAGE", icone: Monitor, cle: "partage" },
];

export function LoginForm() {
  const t = useTranslations("connexion");
  const [errorMessage, formAction, isPending] = useActionState(
    authenticate,
    undefined
  );
  // Contrôlé (plutôt que défini par le DOM) : React réinitialise les champs
  // non contrôlés du formulaire une fois l'action terminée, même en cas
  // d'échec — sans ça, un mot de passe incorrect faisait aussi disparaître
  // l'email déjà saisi, à retaper à chaque tentative.
  const [email, setEmail] = useState("");
  // Aucune valeur par défaut : le choix est volontairement obligatoire.
  const [appareil, setAppareil] = useState<Appareil | null>(null);

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <label htmlFor="email" className="field-label">
          {t("identifiant")}
        </label>
        <input
          id="email"
          name="email"
          type="text"
          dir="ltr"
          required
          autoComplete="username"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="input"
        />
      </div>

      <ChampMotDePasse
        id="password"
        name="password"
        label={t("motDePasse")}
        autoComplete="current-password"
        labelRight={
          <Link
            href="/mot-de-passe-oublie"
            className="text-xs text-neon-cyan hover:underline"
          >
            {t("motDePasseOublie")}
          </Link>
        }
      />

      <fieldset className="flex flex-col gap-2">
        <legend className="field-label mb-1">{t("appareil.question")}</legend>
        {CHOIX_APPAREIL.map((c) => (
          <label
            key={c.valeur}
            className={`flex cursor-pointer items-center gap-3 rounded-lg border p-3 text-sm ${
              appareil === c.valeur ? "border-neon-cyan bg-space-surface/50" : "border-space-border"
            }`}
          >
            <input
              type="radio"
              name="appareil"
              value={c.valeur}
              required
              checked={appareil === c.valeur}
              onChange={() => setAppareil(c.valeur)}
            />
            <span className="text-xl" aria-hidden>
              <c.icone className="h-5 w-5 text-ink-secondary" strokeWidth={1.75} aria-hidden />
            </span>
            <span>
              <span className="font-medium text-ink-primary">{t(`appareil.${c.cle}.titre`)}</span>
              <span className="block text-ink-secondary">{t(`appareil.${c.cle}.detail`)}</span>
            </span>
          </label>
        ))}
      </fieldset>

      {errorMessage && (
        <p className="text-sm text-red-400" role="alert">
          {errorMessage}
        </p>
      )}

      <button type="submit" disabled={isPending || !appareil} className="btn-arcade-primary mt-2">
        {isPending ? t("envoiEnCours") : t("bouton")}
      </button>
    </form>
  );
}
