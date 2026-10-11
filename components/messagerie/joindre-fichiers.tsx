"use client";

import { useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Paperclip } from "lucide-react";
import { Icon } from "@/components/ui/Icon";
import { EXTENSIONS_ACCEPTEES, TAILLE_MAX_FICHIER } from "@/lib/cours-regles";
import { FICHIERS_MAX_MESSAGE } from "@/lib/messagerie-regles";
import { preparerFichierMessageAction } from "@/app/(espace)/messages/actions";

export type FichierPret = { chemin: string; nom: string };

/**
 * Pièces jointes d'un message, pour les enseignants et la direction : chaque
 * fichier part directement vers le stockage privé (adresse signée donnée par
 * le serveur), puis accompagne le message par deux champs cachés. Le serveur
 * relit tout à l'envoi du message.
 */
export function JoindreFichiers({ fichiers, onChange }: { fichiers: FichierPret[]; onChange: (fichiers: FichierPret[]) => void }) {
  const t = useTranslations("messagerie.fichiers");
  const champ = useRef<HTMLInputElement>(null);
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const plein = fichiers.length >= FICHIERS_MAX_MESSAGE;

  async function envoyer(fichier: File) {
    setErreur(null);
    if (fichier.size > TAILLE_MAX_FICHIER) return setErreur(t("tropGros", { taille: TAILLE_MAX_FICHIER / (1024 * 1024) }));
    setEnvoi(true);
    try {
      const prepare = await preparerFichierMessageAction(fichier.name, fichier.size);
      if (!prepare.ok) return setErreur(prepare.message);
      const depot = await fetch(prepare.adresse, { method: "PUT", headers: { "content-type": prepare.type, "x-upsert": "false" }, body: fichier }).catch(() => null);
      if (!depot?.ok) return setErreur(t("echec"));
      onChange([...fichiers, { chemin: prepare.chemin, nom: prepare.nom }]);
    } finally {
      setEnvoi(false);
      if (champ.current) champ.current.value = "";
    }
  }

  return (
    <div className="flex flex-col gap-2">
      {fichiers.length > 0 && (
        <ul className="flex flex-wrap gap-2">
          {fichiers.map((f) => (
            <li key={f.chemin} className="flex items-center gap-1 rounded-full bg-mod-cahier-fond py-1 pe-1 ps-3 text-sm font-semibold text-mod-cahier">
              <input type="hidden" name="fichierChemin" value={f.chemin} />
              <input type="hidden" name="fichierNom" value={f.nom} />
              <Paperclip className="h-3.5 w-3.5" aria-hidden />
              <span className="max-w-48 truncate" dir="auto">{f.nom}</span>
              <button type="button" onClick={() => onChange(fichiers.filter((x) => x.chemin !== f.chemin))} aria-label={t("retirer", { nom: f.nom })} className="flex h-6 w-6 items-center justify-center rounded-full hover:bg-mod-cahier/15">
                <Icon name="fermer" className="h-3.5 w-3.5" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      )}
      <label className="btn-secondary w-fit cursor-pointer aria-disabled:pointer-events-none aria-disabled:opacity-50" aria-disabled={envoi || plein}>
        <Paperclip className="h-4 w-4" aria-hidden />
        {t(envoi ? "envoiEnCours" : "joindre")}
        <input
          ref={champ}
          type="file"
          accept={EXTENSIONS_ACCEPTEES}
          disabled={envoi || plein}
          className="sr-only"
          onChange={(e) => {
            const fichier = e.target.files?.[0];
            if (fichier) void envoyer(fichier);
          }}
        />
      </label>
      {erreur && <p role="alert" className="text-sm text-red-500">{erreur}</p>}
    </div>
  );
}
