import { getLocale, getTranslations } from "next-intl/server";
import { exigerRole } from "@/lib/acces";
import { accesParPage } from "@/lib/cours-html/bibliotheque";
import { catalogue } from "@/lib/cours-html/catalogue";
import { adresseDePage, titreDeLaPage } from "@/lib/cours-html/catalogue-regles";
import { listerEtablissementsPlateforme } from "@/lib/plateforme";
import { PagesBibliotheque } from "@/components/plateforme/bibliotheque";

/** Bibliothèque officielle : les pages du code (contenu/cours/) et les établissements qui les voient. */
export default async function BibliothequePage() {
  const acces = await exigerRole("SUPER_ADMIN");
  const [t, langue, pages, ouvertes, etablissements] = await Promise.all([
    getTranslations("plateforme.bibliotheque"),
    getLocale(),
    catalogue(),
    accesParPage(acces.id),
    listerEtablissementsPlateforme(acces.id),
  ]);
  const l = langue === "ar" ? "ar" : "fr";

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-6">
      <div className="animate-fade-in-up">
        <h1 className="page-title">{t("titre")}</h1>
        <p className="mt-1 text-sm text-ink-secondary">{t("intro")}</p>
      </div>
      {pages.length === 0 ? (
        <p className="card p-6 text-sm text-ink-secondary">{t("vide")}</p>
      ) : (
        <PagesBibliotheque
          pages={pages.map((p) => ({
            id: p.id,
            titre: titreDeLaPage(p, l),
            apercuFr: p.fr ? adresseDePage(p.id, "fr", {}) : null,
            apercuAr: p.ar ? adresseDePage(p.id, "ar", {}) : null,
            ouverteA: Array.from(ouvertes.get(p.id) ?? []),
          }))}
          etablissements={etablissements.map((e) => ({ id: e.id, nom: l === "ar" && e.nomAr ? e.nomAr : e.nom }))}
        />
      )}
    </div>
  );
}
