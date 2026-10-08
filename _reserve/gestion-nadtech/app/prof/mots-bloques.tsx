"use client";

import { useState, useTransition } from "react";
import { ajouterMotBloqueAction, retirerMotBloqueAction } from "./validation-actions";

export function MotsBloques({ mots }: { mots: { id: string; mot: string }[] }) {
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<string>();
  const [saisie, setSaisie] = useState("");

  function lancer(action: () => Promise<string | undefined>) {
    startTransition(async () => setMessage(await action()));
  }

  return (
    <details className="card-hard card-hard-techno animate-fade-in-up p-6">
      <summary className="section-title cursor-pointer">
        Mots bloqués à l&apos;inscription ({mots.length})
      </summary>
      <p className="mt-2 text-sm text-ink-secondary">
        Si le nom ou le prénom saisi contient l&apos;un de ces mots, l&apos;inscription est refusée
        avec un message neutre. La liste est vide au départ : c&apos;est à toi de la remplir. Attention,
        un mot court peut se retrouver dans de vrais noms.
      </p>

      <form
        className="mt-3 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          const mot = saisie;
          setSaisie("");
          lancer(() => ajouterMotBloqueAction(mot));
        }}
      >
        <input
          value={saisie}
          onChange={(e) => setSaisie(e.target.value)}
          className="input"
          placeholder="Mot à bloquer"
          aria-label="Mot à bloquer"
        />
        <button type="submit" disabled={pending || !saisie.trim()} className="btn-secondary">
          Ajouter
        </button>
      </form>

      {mots.length > 0 && (
        <ul className="mt-3 flex flex-wrap gap-2">
          {mots.map((m) => (
            <li key={m.id} className="flex items-center gap-1 rounded-full border border-white/10 px-3 py-1 text-sm">
              {m.mot}
              <button
                type="button"
                disabled={pending}
                onClick={() => lancer(() => retirerMotBloqueAction(m.id))}
                aria-label={`Retirer ${m.mot}`}
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      )}

      {message && (
        <p className="mt-3 text-sm text-red-400" role="alert">
          {message}
        </p>
      )}
    </details>
  );
}
