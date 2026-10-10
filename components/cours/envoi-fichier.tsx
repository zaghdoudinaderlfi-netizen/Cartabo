"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Upload } from "lucide-react";
import { EXTENSIONS_ACCEPTEES, TAILLE_MAX_FICHIER } from "@/lib/cours-regles";
import { useToast } from "@/components/ui/toast";
import { enregistrerFichierAction, preparerEnvoiFichierAction } from "@/app/(espace)/enseignant/cours-actions";
import { enregistrerPieceJointeAction, preparerPieceJointeAction } from "@/app/(espace)/cahier-actions";
import { enregistrerDepotAction, preparerDepotAction } from "@/app/(espace)/casier-actions";

/**
 * Envoi d'un fichier pour une leçon : le serveur vérifie le fichier annoncé et
 * rend une adresse signée ; le fichier part directement vers le stockage, sans
 * passer par l'application ; le serveur le relit puis l'enregistre.
 */
export function EnvoiFichier({ leconId, seanceId, casierId, max = TAILLE_MAX_FICHIER }: { /** Leçon à laquelle joindre le fichier… */ leconId?: string; /** … ou séance du cahier de textes. */ seanceId?: string; /** … ou casier où l'élève dépose son travail. */ casierId?: string; max?: number }) {
  const t = useTranslations("cours.fichiers");
  const { addToast } = useToast();
  const router = useRouter();
  const champ = useRef<HTMLInputElement>(null);
  const [envoi, setEnvoi] = useState(false);

  async function envoyer(fichier: File) {
    if (fichier.size > max) return addToast({ type: "error", message: t("tropGros") });
    setEnvoi(true);
    try {
      const cible = casierId ?? seanceId ?? leconId ?? "";
      const [preparer, enregistrer] = casierId ? [preparerDepotAction, enregistrerDepotAction] : seanceId ? [preparerPieceJointeAction, enregistrerPieceJointeAction] : [preparerEnvoiFichierAction, enregistrerFichierAction];
      const prepare = await preparer(cible, fichier.name, fichier.size);
      if (!prepare.ok) return addToast({ type: "error", message: prepare.message });
      const depot = await fetch(prepare.adresse, { method: "PUT", headers: { "content-type": prepare.type, "x-upsert": "false" }, body: fichier }).catch(() => null);
      if (!depot?.ok) return addToast({ type: "error", message: t("echec") });
      const resultat = await enregistrer(cible, prepare.chemin, fichier.name);
      addToast({ type: resultat.ok ? "success" : "error", message: resultat.message });
      if (resultat.ok) router.refresh();
    } finally {
      setEnvoi(false);
      if (champ.current) champ.current.value = "";
    }
  }

  return (
    <div className="flex flex-col gap-1">
      <label className="btn-secondary w-fit cursor-pointer aria-disabled:pointer-events-none aria-disabled:opacity-50" aria-disabled={envoi}>
        <Upload className="h-4 w-4" aria-hidden />
        {t(envoi ? "envoiEnCours" : "ajouter")}
        <input
          ref={champ}
          type="file"
          accept={EXTENSIONS_ACCEPTEES}
          disabled={envoi}
          className="sr-only"
          onChange={(e) => {
            const fichier = e.target.files?.[0];
            if (fichier) void envoyer(fichier);
          }}
        />
      </label>
      <p className="text-xs text-ink-muted" role="status">{t("aide", { taille: TAILLE_MAX_FICHIER / (1024 * 1024) })}</p>
    </div>
  );
}
