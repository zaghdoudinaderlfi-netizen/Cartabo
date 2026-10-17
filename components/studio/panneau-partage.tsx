"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { UserMinus, UserPlus } from "lucide-react";
import { reglerCoEditeurAction, reglerPartageAction } from "@/app/(espace)/enseignant/studio/actions";
import { useToast } from "@/components/ui/toast";

export type InfosPartage = {
  proprietaire: boolean;
  /** Nom de l'auteur du cours (montré à un co-éditeur). */
  auteur: string;
  partage: "PRIVE" | "ETABLISSEMENT";
  estModele: boolean;
  coEditeurs: { id: string; nom: string }[];
  /** Collègues de l'établissement qu'on peut inviter (propriétaire seulement). */
  collegues: { id: string; nom: string }[];
};

/**
 * Partage d'un cours (panneau « Le cours » du studio) : modèle, visible des
 * collègues de l'établissement, collègues invités à le modifier. Un co-éditeur
 * voit seulement à qui appartient le cours.
 */
export function PanneauPartage({ coursId, infos }: { coursId: string; infos: InfosPartage }) {
  const t = useTranslations("studio.partage");
  const { addToast } = useToast();
  const [partage, setPartage] = useState(infos.partage);
  const [estModele, setEstModele] = useState(infos.estModele);
  const [coEditeurs, setCoEditeurs] = useState(infos.coEditeurs);
  const [choisi, setChoisi] = useState("");

  if (!infos.proprietaire) return <p className="rounded-xl bg-info-fond p-3 text-sm text-info-texte">{t("coEdition", { auteur: infos.auteur })}</p>;

  const enregistrer = async (r: { partage: typeof partage; estModele: boolean }) => {
    const avant = { partage, estModele };
    setPartage(r.partage);
    setEstModele(r.estModele);
    const res = await reglerPartageAction({ coursId, ...r }).catch(() => null);
    if (!res?.ok) {
      setPartage(avant.partage);
      setEstModele(avant.estModele);
      addToast({ type: "error", message: t("erreur") });
    }
  };
  const inviter = async (collegueId: string, oui: boolean) => {
    const res = await reglerCoEditeurAction({ coursId, collegueId, inviter: oui }).catch(() => null);
    if (!res?.ok) return addToast({ type: "error", message: t("erreur") });
    const collegue = infos.collegues.find((c) => c.id === collegueId) ?? coEditeurs.find((c) => c.id === collegueId);
    setCoEditeurs((l) => (oui ? (collegue && !l.some((c) => c.id === collegueId) ? [...l, collegue] : l) : l.filter((c) => c.id !== collegueId)));
    setChoisi("");
  };
  const invitables = infos.collegues.filter((c) => !coEditeurs.some((e) => e.id === c.id));

  return (
    <div className="flex flex-col gap-2">
      <label className="flex min-h-11 items-start gap-2 text-sm text-ink-primary">
        <input type="checkbox" checked={estModele} onChange={(e) => void enregistrer({ partage, estModele: e.target.checked })} className="mt-0.5 h-5 w-5 accent-[rgb(var(--vert))]" />
        <span>{t("modele")}<span className="block text-xs text-ink-muted">{t("modeleAide")}</span></span>
      </label>
      <label className="flex min-h-11 items-start gap-2 text-sm text-ink-primary">
        <input type="checkbox" checked={partage === "ETABLISSEMENT"} onChange={(e) => void enregistrer({ partage: e.target.checked ? "ETABLISSEMENT" : "PRIVE", estModele })} className="mt-0.5 h-5 w-5 accent-[rgb(var(--vert))]" />
        <span>{t("etablissement")}<span className="block text-xs text-ink-muted">{t("etablissementAide")}</span></span>
      </label>
      <p className="field-label mt-1">{t("coEditeurs")}</p>
      {coEditeurs.length === 0 && <p className="text-xs text-ink-muted">{t("aucunCoEditeur")}</p>}
      <ul className="flex flex-col gap-1">
        {coEditeurs.map((c) => (
          <li key={c.id} className="flex items-center gap-2 text-sm">
            <span className="min-w-0 flex-1 truncate text-ink-primary">{c.nom}</span>
            <button type="button" onClick={() => void inviter(c.id, false)} aria-label={t("retirer", { nom: c.nom })} title={t("retirer", { nom: c.nom })} className="flex h-9 w-9 items-center justify-center rounded-lg text-ink-secondary hover:bg-sauge hover:text-erreur-texte"><UserMinus className="h-4 w-4" aria-hidden /></button>
          </li>
        ))}
      </ul>
      {invitables.length > 0 && (
        <div className="flex gap-1">
          <select value={choisi} onChange={(e) => setChoisi(e.target.value)} aria-label={t("choisirCollegue")} className="input min-h-11 min-w-0 flex-1">
            <option value="">{t("choisirCollegue")}</option>
            {invitables.map((c) => <option key={c.id} value={c.id}>{c.nom}</option>)}
          </select>
          <button type="button" disabled={!choisi} onClick={() => void inviter(choisi, true)} aria-label={t("inviter")} title={t("inviter")} className="btn-secondary min-h-11"><UserPlus className="h-4 w-4" aria-hidden /></button>
        </div>
      )}
      <p className="text-xs text-ink-muted">{t("coEditeursAide")}</p>
    </div>
  );
}
