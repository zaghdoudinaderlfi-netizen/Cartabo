"use client";

import { useState, useTransition } from "react";
import { Check, X, UserCheck } from "lucide-react";
import { refuserEleveAction, toutValiderAction, validerEleveAction } from "./validation-actions";

type Eleve = {
  id: string;
  nom: string;
  prenom: string | null;
  createdAt: string;
  classe: string | null;
};

export function ValidationInscriptions({ eleves }: { eleves: Eleve[] }) {
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<string>();

  if (eleves.length === 0) return null;

  function lancer(action: () => Promise<string | undefined>) {
    startTransition(async () => setMessage(await action()));
  }

  return (
    <section className="card-hard card-hard-violet animate-fade-in-up p-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h2 className="section-title flex items-center gap-2">
          <UserCheck className="h-5 w-5" />
          Nouvelles inscriptions à valider ({eleves.length})
        </h2>
        <button
          type="button"
          disabled={pending}
          onClick={() => {
            if (window.confirm(`Valider les ${eleves.length} inscriptions en attente ?`)) {
              lancer(() => toutValiderAction());
            }
          }}
          className="btn-secondary"
        >
          <Check className="h-4 w-4" />
          Tout valider
        </button>
      </div>

      <ul className="flex flex-col gap-2">
        {eleves.map((e) => (
          <li
            key={e.id}
            className="item-arcade flex flex-col gap-2 p-3 sm:flex-row sm:items-center sm:justify-between"
          >
            <div>
              <p className="font-medium text-ink-primary">
                {e.prenom} {e.nom}
              </p>
              <p className="text-sm text-ink-secondary">
                {e.classe ?? "Sans classe"} · inscrit le{" "}
                {new Date(e.createdAt).toLocaleString("fr-FR", {
                  day: "2-digit",
                  month: "2-digit",
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </p>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={pending}
                onClick={() => lancer(() => validerEleveAction(e.id))}
                className="btn-secondary"
              >
                ✅ Valider
              </button>
              <button
                type="button"
                disabled={pending}
                onClick={() => {
                  if (
                    window.confirm(
                      `Refuser l'inscription de ${e.prenom} ${e.nom} ? Le compte sera supprimé.`
                    )
                  ) {
                    lancer(() => refuserEleveAction(e.id));
                  }
                }}
                className="btn-secondary"
              >
                <X className="h-4 w-4" />
                ❌ Refuser
              </button>
            </div>
          </li>
        ))}
      </ul>

      {message && (
        <p className="mt-3 text-sm text-red-400" role="alert">
          {message}
        </p>
      )}
    </section>
  );
}
