"use client";

import { useState, useTransition } from "react";
import { LogOut, RefreshCw, Lock, LockOpen } from "lucide-react";
import {
  basculerInscriptionsAction,
  definirExpirationAction,
  deconnecterElevesAction,
  regenererCodeAction,
} from "./actions";

// Valeur ISO (UTC) → format attendu par <input type="datetime-local"> (heure locale).
function versChampLocal(iso: string | null) {
  if (!iso) return "";
  const d = new Date(iso);
  const decalage = d.getTimezoneOffset() * 60000;
  return new Date(d.getTime() - decalage).toISOString().slice(0, 16);
}

export function ControleInscription({
  classeId,
  inscriptionsOuvertes,
  codeExpireLe,
}: {
  classeId: string;
  inscriptionsOuvertes: boolean;
  codeExpireLe: string | null;
}) {
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<string>();
  const [info, setInfo] = useState<string>();
  const [expiration, setExpiration] = useState(versChampLocal(codeExpireLe));

  function lancer(action: () => Promise<string | undefined>) {
    setInfo(undefined);
    startTransition(async () => setMessage(await action()));
  }

  function enregistrerExpiration() {
    const iso = expiration ? new Date(expiration).toISOString() : "";
    lancer(() => definirExpirationAction(classeId, iso));
  }

  return (
    <div className="mt-3 flex flex-col gap-3 border-t border-white/10 pt-3 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={pending}
          onClick={() => lancer(() => basculerInscriptionsAction(classeId, !inscriptionsOuvertes))}
          className="btn-secondary"
          aria-pressed={inscriptionsOuvertes}
        >
          {inscriptionsOuvertes ? <LockOpen className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
          {inscriptionsOuvertes ? "Inscriptions ouvertes" : "Inscriptions fermées"}
        </button>
        <button
          type="button"
          disabled={pending}
          onClick={() => {
            if (
              window.confirm(
                "Régénérer le code ? L'ancien code cessera immédiatement de fonctionner."
              )
            ) {
              lancer(() => regenererCodeAction(classeId));
            }
          }}
          className="btn-secondary"
        >
          <RefreshCw className="h-4 w-4" />
          Régénérer le code
        </button>
        <button
          type="button"
          disabled={pending}
          onClick={() => {
            if (
              window.confirm(
                "Déconnecter tous les élèves de cette classe ? Leurs sessions (PC partagés comme appareils personnels) seront fermées immédiatement."
              )
            ) {
              lancer(async () => {
                const erreur = await deconnecterElevesAction(classeId);
                if (!erreur) setInfo("Élèves déconnectés.");
                return erreur;
              });
            }
          }}
          className="btn-secondary"
        >
          <LogOut className="h-4 w-4" />
          Déconnecter tous les élèves
        </button>
      </div>

      <div className="flex flex-wrap items-end gap-2">
        <label className="flex flex-col gap-1">
          <span className="field-label">Le code expire le (optionnel)</span>
          <input
            type="datetime-local"
            value={expiration}
            onChange={(e) => setExpiration(e.target.value)}
            className="input"
          />
        </label>
        <button type="button" disabled={pending} onClick={enregistrerExpiration} className="btn-secondary">
          Enregistrer
        </button>
        {expiration && (
          <button
            type="button"
            disabled={pending}
            onClick={() => {
              setExpiration("");
              lancer(() => definirExpirationAction(classeId, ""));
            }}
            className="btn-secondary"
          >
            Retirer
          </button>
        )}
      </div>

      {info && <p className="text-green-400">{info}</p>}
      {message && (
        <p className="text-red-400" role="alert">
          {message}
        </p>
      )}
    </div>
  );
}
