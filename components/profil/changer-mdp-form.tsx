"use client";

import { useActionState, useEffect, useRef } from "react";
import { useSession } from "next-auth/react";
import { ChampMotDePasse } from "@/components/ui/champ-mot-de-passe";
import { useToast } from "@/components/ui/toast";

type Action = (
  prev: string | undefined,
  formData: FormData,
) => Promise<string | undefined>;

export function ChangerMdpForm({
  action,
  forcé = false,
  onSuccess,
}: {
  action: Action;
  forcé?: boolean;
  onSuccess?: () => void;
}) {
  const [message, formAction, isPending] = useActionState(action, undefined);
  const { update } = useSession();
  const { addToast } = useToast();
  const reussi = message === "ok";

  // `update` (next-auth) change de référence à chaque appel (il déclenche
  // lui-même un re-render du SessionProvider) : le mettre en dépendance
  // sans garde faisait retomber cet effet en boucle après le premier appel
  // — d'où le toast "mot de passe modifié" qui se répétait sans fin. Le ref
  // ne retient que le dernier message déjà traité, donc l'effet ne fait
  // plus rien tant qu'un nouveau message (nouvelle soumission) n'arrive pas.
  const dernierMessageTraite = useRef<string | undefined>(undefined);

  useEffect(() => {
    if (!message || dernierMessageTraite.current === message) return;
    dernierMessageTraite.current = message;
    if (reussi) {
      // Rafraîchit le JWT sans déconnecter l'utilisateur
      update({ doitChangerMdp: false });
      addToast({ type: "success", message: "Mot de passe modifié avec succès." });
      onSuccess?.();
    } else {
      addToast({ type: "error", message });
    }
  }, [message, reussi, addToast, update, onSuccess]);

  return (
    <form action={formAction} className="flex flex-col gap-3">
      {forcé && !reussi && (
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3">
          <p className="text-sm font-medium text-amber-400">
            Ton professeur a réinitialisé ton mot de passe. Tu dois en choisir un nouveau
            pour accéder à la plateforme.
          </p>
        </div>
      )}
      {!forcé && (
        <ChampMotDePasse
          id="ancien"
          name="ancien"
          label="Mot de passe actuel"
          autoComplete="current-password"
        />
      )}

      <ChampMotDePasse
        id="nouveau"
        name="nouveau"
        label="Nouveau mot de passe"
        minLength={8}
        autoComplete="new-password"
        aide="8 caractères minimum."
      />

      <ChampMotDePasse
        id="confirmation"
        name="confirmation"
        label="Confirmer le nouveau mot de passe"
        minLength={8}
        autoComplete="new-password"
      />

      {message && message !== "ok" && (
        <p className="text-sm text-red-400" role="alert">
          {message}
        </p>
      )}

      <button type="submit" disabled={isPending} className="btn-primary self-start">
        {isPending ? "Enregistrement…" : "Changer le mot de passe"}
      </button>
    </form>
  );
}
