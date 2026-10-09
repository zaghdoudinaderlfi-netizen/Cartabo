"use client";

import { useActionState } from "react";
import { useToast } from "@/components/ui/toast";

export type EtatAction =
  | {
      ok: boolean;
      message: string;
      /** Information à recopier (mot de passe provisoire) : reste affichée sous le formulaire. */
      secret?: string;
    }
  | undefined;

export type ActionFormulaire = (precedent: EtatAction, formData: FormData) => Promise<EtatAction>;

/**
 * Formulaire relié à une Server Action : le résultat s'affiche dans une
 * notification, les champs sont gelés pendant l'envoi. Les champs et le bouton
 * sont fournis par la page (rendue côté serveur, donc déjà traduite).
 */
export function FormulaireAction({
  action,
  confirmation,
  className,
  children,
}: {
  action: ActionFormulaire;
  /** Question posée avant l'envoi (suppression). */
  confirmation?: string;
  className?: string;
  children: React.ReactNode;
}) {
  const { addToast } = useToast();
  // La notification part dès la réponse de l'action, et non dans un effet : une
  // suppression réussie retire ce formulaire de la page avant tout effet.
  const [etat, formAction, enCours] = useActionState(async (precedent: EtatAction, formData: FormData) => {
    const suivant = await action(precedent, formData);
    if (suivant) addToast({ type: suivant.ok ? "success" : "error", message: suivant.message });
    return suivant;
  }, undefined);

  return (
    <form
      action={formAction}
      onSubmit={(e) => {
        if (confirmation && !window.confirm(confirmation)) e.preventDefault();
      }}
      className={className}
    >
      <fieldset disabled={enCours} className="contents">
        {children}
      </fieldset>
      {etat?.secret && (
        <p
          role="status"
          className="basis-full rounded-lg border border-emerald-500/40 bg-emerald-500/10 p-3 text-sm text-ink-primary"
        >
          {etat.message}{" "}
          <code dir="ltr" className="select-all font-mono text-base font-bold">
            {etat.secret}
          </code>
        </p>
      )}
    </form>
  );
}
