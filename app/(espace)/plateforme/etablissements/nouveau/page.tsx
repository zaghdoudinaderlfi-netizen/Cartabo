import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { exigerRole } from "@/lib/acces";
import { lireDemande } from "@/lib/plateforme";
import { TYPES_ETABLISSEMENT } from "@/lib/plateforme-regles";
import { FormulaireAction } from "@/components/structure/formulaire-action";
import { ChampsAbonnement, ChampsFiche } from "@/components/plateforme/abonnement";
import { creerEtablissementAction } from "../../actions";

// Assistant en une page : fiche, abonnement, première année scolaire et premier
// compte de direction. Ouvert depuis une demande (?demande=…), il est prérempli.
export default async function NouvelEtablissementPage({ searchParams }: { searchParams: Promise<{ demande?: string }> }) {
  const acces = await exigerRole("SUPER_ADMIN");
  const { demande: demandeId } = await searchParams;

  const [t, ta, tt, demande] = await Promise.all([
    getTranslations("plateforme.creation"),
    getTranslations("admin"),
    getTranslations("types"),
    demandeId ? lireDemande(acces.id, demandeId) : null,
  ]);

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <div className="animate-fade-in-up">
        <Link href="/plateforme/etablissements" className="link-muted text-sm">← {ta("titre")}</Link>
        <h1 className="page-title mt-1">{t("titre")}</h1>
        <p className="mt-1 text-sm text-ink-secondary">{t("intro")}</p>
        {demande && <p className="mt-2 text-sm text-neon-cyan">{t("depuisDemande", { nom: demande.nomEtablissement })}</p>}
      </div>

      <section className="card animate-fade-in-up p-6">
        <FormulaireAction action={creerEtablissementAction} className="grid gap-3 sm:grid-cols-2">
          {demande && <input type="hidden" name="demandeId" value={demande.id} />}
          {demande && <input type="hidden" name="demandeNotes" value={demande.notes ?? ""} />}

          <h2 className="eyebrow sm:col-span-2">{t("etape1")}</h2>
          <ChampsFiche
            valeurs={demande ? { nom: demande.nomEtablissement, nomAr: null, ville: demande.ville, pays: "Tunisie", langueDefaut: demande.langue } : undefined}
          />
          <label className="flex flex-col gap-1 sm:col-span-2">
            <span className="field-label">{ta("type")}</span>
            <select name="type" required defaultValue={demande?.type ?? "ECOLE"} className="input">
              {TYPES_ETABLISSEMENT.map((type) => (
                <option key={type} value={type}>{tt(type)}</option>
              ))}
            </select>
            <span className="text-xs text-ink-muted">{t("typeAide")}</span>
          </label>

          <h2 className="eyebrow mt-4 sm:col-span-2">{t("etape2")}</h2>
          <label className="flex flex-col gap-1">
            <span className="field-label">{t("anneeDebut")}</span>
            <input name="anneeDebut" type="date" className="input" dir="ltr" />
          </label>
          <label className="flex flex-col gap-1">
            <span className="field-label">{t("anneeFin")}</span>
            <input name="anneeFin" type="date" className="input" dir="ltr" />
          </label>
          <p className="text-xs text-ink-muted sm:col-span-2">{t("anneeAide")}</p>

          <h2 className="eyebrow mt-4 sm:col-span-2">{t("etape3")}</h2>
          <ChampsAbonnement
            valeurs={demande ? { formule: "GESTION", abonnementStatut: "ESSAI", abonnementFinLe: null, nbElevesPrevu: demande.nbEleves } : undefined}
          />

          <h2 className="eyebrow mt-4 sm:col-span-2">{t("etape4")}</h2>
          <label className="flex flex-col gap-1">
            <span className="field-label">{ta("prenomDirection")}</span>
            <input name="prenomDirection" maxLength={80} className="input" dir="auto" />
          </label>
          <label className="flex flex-col gap-1">
            <span className="field-label">{ta("nomDirection")}</span>
            <input name="nomDirection" required maxLength={80} defaultValue={demande?.contactNom ?? ""} className="input" dir="auto" />
          </label>
          <label className="flex flex-col gap-1 sm:col-span-2">
            <span className="field-label">{ta("email")}</span>
            <input name="email" type="email" required autoComplete="off" defaultValue={demande?.email ?? ""} className="input" dir="ltr" />
          </label>
          <div className="sm:col-span-2">
            <button type="submit" className="btn-primary">{ta("creer")}</button>
          </div>
          <p className="text-xs text-ink-muted sm:col-span-2">{ta("aideMotDePasse")}</p>
        </FormulaireAction>
      </section>
    </div>
  );
}
