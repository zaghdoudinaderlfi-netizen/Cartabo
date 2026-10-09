import { getTranslations } from "next-intl/server";
import { exigerRole, etablissementDe } from "@/lib/acces";
import { etatDemarrage } from "@/lib/demarrage";
import { ListeDemarrage, Progression } from "@/components/demarrage/liste-demarrage";
import { masquerDemarrageAction } from "../import-actions";

export default async function DemarragePage() {
  const acces = await exigerRole("DIRECTION");
  const [t, etat] = await Promise.all([getTranslations("demarrage"), etatDemarrage(etablissementDe(acces))]);

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <div className="animate-fade-in-up">
        <h1 className="page-title">{t("titre")}</h1>
        <p className="mt-1 text-sm text-ink-secondary">{t(etat.termine ? "termine" : "intro")}</p>
      </div>

      <section className="card animate-fade-in-up flex flex-col gap-4 p-6">
        <Progression faites={etat.faites} total={etat.total} pourcent={etat.pourcent} />
        <ListeDemarrage etapes={etat.etapes} suivante={etat.suivante} />
      </section>

      {!acces.isDemo && (
        <form action={masquerDemarrageAction} className="flex flex-wrap items-center gap-3">
          <input type="hidden" name="masque" value={etat.masque ? "non" : "oui"} />
          <button type="submit" className="btn-secondary">{t(etat.masque ? "remontrer" : "masquer")}</button>
          <span className="text-xs text-ink-muted">{t("masquerAide")}</span>
        </form>
      )}
    </div>
  );
}
