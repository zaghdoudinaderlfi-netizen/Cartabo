import { getTranslations } from "next-intl/server";

/** Champs communs à la création et à la modification d'un compte. */
export async function ChampsIdentite({
  valeurs,
}: {
  valeurs?: { nom: string; prenom: string | null; nomAr: string | null; prenomAr: string | null; email: string | null };
}) {
  const t = await getTranslations("comptes.champs");
  return (
    <>
      <label className="flex flex-col gap-1">
        <span className="field-label">{t("prenom")}</span>
        <input name="prenom" maxLength={80} defaultValue={valeurs?.prenom ?? ""} className="input" dir="auto" />
      </label>
      <label className="flex flex-col gap-1">
        <span className="field-label">{t("nom")}</span>
        <input name="nom" required maxLength={80} defaultValue={valeurs?.nom ?? ""} className="input" dir="auto" />
      </label>
      <label className="flex flex-col gap-1">
        <span className="field-label">{t("prenomAr")}</span>
        <input name="prenomAr" maxLength={80} defaultValue={valeurs?.prenomAr ?? ""} className="input" dir="rtl" lang="ar" />
      </label>
      <label className="flex flex-col gap-1">
        <span className="field-label">{t("nomAr")}</span>
        <input name="nomAr" maxLength={80} defaultValue={valeurs?.nomAr ?? ""} className="input" dir="rtl" lang="ar" />
      </label>
      <label className="flex flex-col gap-1 sm:col-span-2">
        <span className="field-label">{t("email")}</span>
        <input name="email" type="email" maxLength={120} autoComplete="off" defaultValue={valeurs?.email ?? ""} className="input" dir="ltr" />
        <span className="text-xs text-ink-muted">{t("emailAide")}</span>
      </label>
    </>
  );
}

/** Pastille d'état d'un compte : suspendu, ou jamais connecté. */
export async function EtatCompte({ statut, derniereConnexionLe }: { statut: string; derniereConnexionLe: Date | null }) {
  const t = await getTranslations("comptes");
  if (statut === "SUSPENDU") {
    return <span className="rounded-full bg-red-500/15 px-2 py-0.5 text-xs font-bold text-red-500 dark:text-red-300">{t("suspendu")}</span>;
  }
  if (!derniereConnexionLe) {
    return <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-xs font-bold text-amber-600 dark:text-amber-300">{t("jamaisConnecte")}</span>;
  }
  return null;
}
