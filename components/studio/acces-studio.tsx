import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { FileUp, FolderOpen, PencilRuler, Plus } from "lucide-react";
import { outilsAvancesOuverts } from "@/lib/tableau-de-bord";

/**
 * Raccourci vers le studio de création de cours (accueil de l'enseignant, page
 * des cours) : « Nouveau cours » ouvre directement le studio et ses outils.
 * Rien hors formule « gestion + outils avancés ».
 */
export async function AccesStudio({ etablissementId, compact = false }: { etablissementId: string; compact?: boolean }) {
  if (!(await outilsAvancesOuverts(etablissementId))) return null;
  const t = await getTranslations("studio.acces");
  return (
    <section className={`card animate-fade-in-up flex flex-wrap items-center gap-4 ${compact ? "p-4" : "p-5"}`} aria-labelledby="acces-studio">
      <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-sauge text-vert">
        <PencilRuler className="h-6 w-6" aria-hidden />
      </span>
      <div className="min-w-0 flex-1">
        <h2 id="acces-studio" className="font-heading text-lg font-extrabold text-ink-primary">{t("titre")}</h2>
        <p className="text-sm text-ink-secondary">{t("texte")}</p>
      </div>
      <div className="flex flex-wrap gap-2">
        <Link href="/enseignant/studio/nouveau" className="btn-primary min-h-11">
          <Plus className="h-4 w-4" aria-hidden />
          {t("nouveau")}
        </Link>
        <Link href="/enseignant/studio/nouveau?depuis=importer" className="btn-secondary min-h-11">
          <FileUp className="h-4 w-4" aria-hidden />
          {t("convertir")}
        </Link>
        <Link href="/enseignant/studio" className="btn-secondary min-h-11">
          <FolderOpen className="h-4 w-4" aria-hidden />
          {t("mesCours")}
        </Link>
      </div>
    </section>
  );
}
