import { getTranslations } from "next-intl/server";
import { FORMULES, STATUTS_ABONNEMENT, type StatutAbonnement } from "@/lib/abonnement-regles";
import { dateIso } from "@/lib/structure-regles";

const COULEUR: Record<StatutAbonnement, string> = {
  ESSAI: "bg-sky-500/15 text-sky-600 dark:text-sky-300",
  ACTIF: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-300",
  EXPIRE: "bg-amber-500/15 text-amber-600 dark:text-amber-300",
  SUSPENDU: "bg-red-500/15 text-red-500 dark:text-red-300",
};

/** Pastille de l'état RÉEL de l'abonnement (un abonnement à la date passée est « expiré »). */
export async function EtatAbonnement({ etat }: { etat: StatutAbonnement }) {
  const t = await getTranslations("plateforme.abonnement");
  return <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${COULEUR[etat]}`}>{t(`statuts.${etat}`)}</span>;
}

/** Champs de la formule et de l'abonnement, communs à la création et à la fiche. */
export async function ChampsAbonnement({
  valeurs,
}: {
  valeurs?: { formule: string; abonnementStatut: string; abonnementFinLe: Date | null; nbElevesPrevu: number | null };
}) {
  const t = await getTranslations("plateforme.abonnement");
  return (
    <>
      <label className="flex flex-col gap-1">
        <span className="field-label">{t("formule")}</span>
        <select name="formule" required defaultValue={valeurs?.formule ?? "GESTION"} className="input">
          {FORMULES.map((f) => (
            <option key={f} value={f}>{t(`formules.${f}`)}</option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1">
        <span className="field-label">{t("statut")}</span>
        <select name="abonnementStatut" required defaultValue={valeurs?.abonnementStatut ?? "ESSAI"} className="input">
          {STATUTS_ABONNEMENT.map((s) => (
            <option key={s} value={s}>{t(`statuts.${s}`)}</option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1">
        <span className="field-label">{t("finLe")}</span>
        <input
          name="abonnementFinLe"
          type="date"
          defaultValue={valeurs?.abonnementFinLe ? dateIso(valeurs.abonnementFinLe) : ""}
          className="input"
          dir="ltr"
        />
        <span className="text-xs text-ink-muted">{t("finLeAide")}</span>
      </label>
      <label className="flex flex-col gap-1">
        <span className="field-label">{t("nbElevesPrevu")}</span>
        <input name="nbElevesPrevu" type="number" min={1} max={20000} defaultValue={valeurs?.nbElevesPrevu ?? ""} className="input" dir="ltr" />
      </label>
    </>
  );
}

/** Champs de la fiche d'un établissement (sans son type, fixé à la création). */
export async function ChampsFiche({
  valeurs,
}: {
  valeurs?: { nom: string; nomAr: string | null; ville: string; pays: string; langueDefaut: string };
}) {
  const t = await getTranslations("plateforme.fiche");
  return (
    <>
      <label className="flex flex-col gap-1">
        <span className="field-label">{t("nom")}</span>
        <input name="nom" required maxLength={80} defaultValue={valeurs?.nom ?? ""} className="input" dir="auto" />
      </label>
      <label className="flex flex-col gap-1">
        <span className="field-label">{t("nomAr")}</span>
        <input name="nomAr" maxLength={80} defaultValue={valeurs?.nomAr ?? ""} className="input" dir="rtl" lang="ar" />
      </label>
      <label className="flex flex-col gap-1">
        <span className="field-label">{t("ville")}</span>
        <input name="ville" required maxLength={80} defaultValue={valeurs?.ville ?? ""} className="input" dir="auto" />
      </label>
      <label className="flex flex-col gap-1">
        <span className="field-label">{t("pays")}</span>
        <input name="pays" required maxLength={80} defaultValue={valeurs?.pays ?? "Tunisie"} className="input" dir="auto" />
      </label>
      <label className="flex flex-col gap-1">
        <span className="field-label">{t("langueDefaut")}</span>
        <select name="langueDefaut" required defaultValue={valeurs?.langueDefaut ?? "FR"} className="input">
          <option value="FR">Français</option>
          <option value="AR">العربية</option>
        </select>
      </label>
      <label className="flex flex-col gap-1">
        <span className="field-label">{t("logo")}</span>
        <input name="logo" type="file" accept=".png,.jpg,.jpeg,.webp" className="input" />
        <span className="text-xs text-ink-muted">{t("logoAide")}</span>
      </label>
    </>
  );
}
