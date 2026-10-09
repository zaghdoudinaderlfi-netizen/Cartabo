import { useTranslations } from "next-intl";
import { FormulaireAction } from "@/components/structure/formulaire-action";
import { envoyerDemandeAction } from "@/app/demande-actions";
import { CHAMP_PIEGE, LONGUEUR_MAX_CHAMP, LONGUEUR_MAX_MESSAGE, NB_ELEVES_MAX, TYPES_DEMANDE } from "@/lib/demandes-regles";

/** Formulaire public de demande de démonstration ou de devis (page d'accueil). */
export function FormulaireDemande() {
  const t = useTranslations("demande");
  const tt = useTranslations("types");
  const facultatif = <span className="font-normal text-ink-muted"> {t("facultatif")}</span>;

  return (
    <FormulaireAction action={envoyerDemandeAction} className="grid gap-3 sm:grid-cols-2">
      <label className="flex flex-col gap-1 sm:col-span-2">
        <span className="field-label">{t("nomEtablissement")}</span>
        <input name="nomEtablissement" required maxLength={LONGUEUR_MAX_CHAMP} className="input" dir="auto" autoComplete="organization" />
      </label>
      <label className="flex flex-col gap-1">
        <span className="field-label">{t("type")}</span>
        <select name="type" required className="input">
          {TYPES_DEMANDE.map((type) => (
            <option key={type} value={type}>{tt(type)}</option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1">
        <span className="field-label">{t("ville")}</span>
        <input name="ville" required maxLength={LONGUEUR_MAX_CHAMP} className="input" dir="auto" autoComplete="address-level2" />
      </label>
      <label className="flex flex-col gap-1 sm:col-span-2">
        <span className="field-label">{t("nbEleves")}{facultatif}</span>
        <input name="nbEleves" type="number" min={1} max={NB_ELEVES_MAX} inputMode="numeric" className="input" dir="ltr" />
      </label>
      <label className="flex flex-col gap-1">
        <span className="field-label">{t("contactNom")}</span>
        <input name="contactNom" required maxLength={LONGUEUR_MAX_CHAMP} className="input" dir="auto" autoComplete="name" />
      </label>
      <label className="flex flex-col gap-1">
        <span className="field-label">{t("contactFonction")}{facultatif}</span>
        <input name="contactFonction" maxLength={LONGUEUR_MAX_CHAMP} placeholder={t("fonctionExemple")} className="input" dir="auto" autoComplete="organization-title" />
      </label>
      <label className="flex flex-col gap-1">
        <span className="field-label">{t("telephone")}</span>
        <input name="telephone" type="tel" required maxLength={30} className="input" dir="ltr" autoComplete="tel" />
      </label>
      <label className="flex flex-col gap-1">
        <span className="field-label">{t("email")}</span>
        <input name="email" type="email" required maxLength={LONGUEUR_MAX_CHAMP} className="input" dir="ltr" autoComplete="email" />
      </label>
      <label className="flex flex-col gap-1 sm:col-span-2">
        <span className="field-label">{t("message")}{facultatif}</span>
        <textarea name="message" rows={4} maxLength={LONGUEUR_MAX_MESSAGE} className="input" dir="auto" />
      </label>
      {/* Champ piège : hors de l'écran et hors de la tabulation, ignoré des lecteurs d'écran. */}
      <div aria-hidden className="absolute -start-[9999px] h-0 w-0 overflow-hidden">
        <label>
          {t("piege")}
          <input name={CHAMP_PIEGE} type="text" tabIndex={-1} autoComplete="off" />
        </label>
      </div>
      <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
        <button type="submit" className="btn-primary">{t("envoyer")}</button>
        <span className="text-xs text-ink-muted">{t("confidentialite")}</span>
      </div>
    </FormulaireAction>
  );
}
