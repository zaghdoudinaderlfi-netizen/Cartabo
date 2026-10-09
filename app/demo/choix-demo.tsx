"use client";

import { useActionState } from "react";
import { demarrerDemoAction } from "./actions";

/** Un bouton par rôle : ouvre la session du compte de démonstration correspondant. */
export function ChoixDemo({ roles }: { roles: { role: string; titre: string; texte: string }[] }) {
  const [erreur, action, enCours] = useActionState(demarrerDemoAction, undefined);

  return (
    <form action={action} className="flex flex-col gap-3">
      {roles.map((r) => (
        <button
          key={r.role}
          type="submit"
          name="role"
          value={r.role}
          disabled={enCours}
          className="card-interactive flex flex-col gap-1 p-4 text-start disabled:opacity-60"
        >
          <span className="font-heading text-lg font-semibold text-ink-primary">{r.titre}</span>
          <span className="text-sm text-ink-secondary">{r.texte}</span>
        </button>
      ))}
      {erreur && (
        <p className="text-sm text-red-400" role="alert">
          {erreur}
        </p>
      )}
    </form>
  );
}
