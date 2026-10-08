"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { ChampMotDePasse } from "@/components/ui/champ-mot-de-passe";
import type { Appareil } from "@/lib/appareil";
import { authenticate } from "./actions";

const CHOIX_APPAREIL: { valeur: Appareil; icone: string; titre: string; detail: string }[] = [
  { valeur: "PERSONNEL", icone: "📱", titre: "Mon appareil personnel", detail: "je reste connecté" },
  { valeur: "PARTAGE", icone: "💻", titre: "Ordinateur partagé (salle info)", detail: "déconnexion automatique" },
];

export function LoginForm() {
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
          Email ou identifiant
        </label>
        <input
          id="email"
          name="email"
          type="text"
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
        label="Mot de passe"
        autoComplete="current-password"
        labelRight={
          <Link
            href="/mot-de-passe-oublie"
            className="text-xs text-neon-cyan hover:underline"
          >
            Mot de passe oublié ?
          </Link>
        }
      />

      <fieldset className="flex flex-col gap-2">
        <legend className="field-label mb-1">Sur quel appareil es-tu ?</legend>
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
              {c.icone}
            </span>
            <span>
              <span className="font-medium text-ink-primary">{c.titre}</span>
              <span className="block text-ink-secondary">{c.detail}</span>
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
        {isPending ? "Connexion…" : "▶ Se connecter"}
      </button>
    </form>
  );
}
