"use client";

import { useId, useState, type ReactNode } from "react";
import { Eye, EyeOff } from "lucide-react";

/**
 * Champ mot de passe avec bouton "œil" pour vérifier sa saisie avant
 * d'envoyer le formulaire — surtout utile sur mobile, où une faute de frappe
 * invisible dans un champ masqué est la cause la plus fréquente d'échec de
 * connexion.
 */
export function ChampMotDePasse({
  id,
  name,
  label,
  labelRight,
  required = true,
  minLength,
  autoComplete,
  aide,
}: {
  id?: string;
  name: string;
  label: string;
  /** Contenu affiché à droite du label, sur la même ligne (ex: lien "mot de passe oublié"). */
  labelRight?: ReactNode;
  required?: boolean;
  minLength?: number;
  autoComplete?: string;
  aide?: string;
}) {
  const idGenere = useId();
  const inputId = id ?? idGenere;
  const [visible, setVisible] = useState(false);

  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center justify-between">
        <label htmlFor={inputId} className="field-label">
          {label}
        </label>
        {labelRight}
      </div>
      <div className="relative">
        <input
          id={inputId}
          name={name}
          type={visible ? "text" : "password"}
          required={required}
          minLength={minLength}
          autoComplete={autoComplete}
          className="input pr-10"
        />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          tabIndex={-1}
          aria-label={visible ? "Masquer le mot de passe" : "Afficher le mot de passe"}
          className="absolute inset-y-0 right-0 flex items-center px-3 text-ink-muted transition-colors hover:text-ink-primary"
        >
          {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
        </button>
      </div>
      {aide && <p className="text-xs text-ink-muted">{aide}</p>}
    </div>
  );
}
