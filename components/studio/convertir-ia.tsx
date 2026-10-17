"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Loader2, Sparkles } from "lucide-react";
import { convertirCoursAction, preparerImportAction } from "@/app/(espace)/enseignant/studio/actions";
import { IMPORTS_PAR_JOUR, TAILLE_MAX_IMPORT, TEXTE_MAX_IMPORT } from "@/lib/studio/import-ia-regles";

type Choix = { id: string; nom: string };

/**
 * « Convertir avec l'IA » : l'enseignant choisit un PDF, un Word ou une photo
 * de son cours. Un Word est lu dans le navigateur (seul son texte part) ; le
 * fichier est déposé directement dans le stockage, puis Claude le transforme
 * en cours du studio (titres, encadrés, QCM, textes à trous…), qui s'ouvre
 * pour être relu.
 */
export function ConvertirIa({ matieres, niveaux, langueParDefaut, disponible }: { matieres: Choix[]; niveaux: Choix[]; langueParDefaut: "FR" | "AR"; disponible: boolean }) {
  const t = useTranslations("studio.ia");
  const router = useRouter();
  const [etape, setEtape] = useState<string | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);

  async function convertir(formData: FormData) {
    setErreur(null);
    const choisi = formData.get("fichier");
    if (!(choisi instanceof File) || choisi.size === 0) return setErreur(t("erreurs.sansFichier"));
    const matiereId = String(formData.get("matiereId") ?? "");
    const niveauId = String(formData.get("niveauId") ?? "") || null;
    const langue = formData.get("langue") === "AR" ? "AR" : "FR";
    try {
      let fichier = choisi;
      if (choisi.name.toLowerCase().endsWith(".docx")) {
        setEtape(t("etapes.lecture"));
        const mammoth = await import("mammoth");
        const texte = (await mammoth.extractRawText({ arrayBuffer: await choisi.arrayBuffer() })).value.slice(0, TEXTE_MAX_IMPORT);
        if (!texte.trim()) return setErreur(t("erreurs.vide"));
        fichier = new File([texte], "cours.txt", { type: "text/plain" });
      }
      if (fichier.size > TAILLE_MAX_IMPORT) return setErreur(t("erreurs.taille"));
      setEtape(t("etapes.envoi"));
      const prepare = await preparerImportAction({ matiereId, nom: fichier.name, taille: fichier.size });
      if (!prepare.ok) return setErreur(t(`erreurs.${prepare.erreur}`, { n: IMPORTS_PAR_JOUR }));
      const depot = await fetch(prepare.adresse, { method: "PUT", headers: { "content-type": prepare.type, "x-upsert": "false" }, body: fichier }).catch(() => null);
      if (!depot?.ok) return setErreur(t("erreurs.stockage"));
      setEtape(t("etapes.conversion"));
      const resultat = await convertirCoursAction({ matiereId, niveauId, langue, chemin: prepare.chemin });
      if (!resultat.ok) return setErreur(t(`erreurs.${resultat.erreur}`, { n: IMPORTS_PAR_JOUR }));
      router.push(`/enseignant/studio/${resultat.id}`);
    } catch {
      setErreur(t("erreurs.reseau"));
    } finally {
      setEtape(null);
    }
  }

  if (!disponible) return <p className="rounded-xl bg-attention-fond p-4 text-sm text-attention-texte">{t("indisponible")}</p>;

  return (
    <form action={convertir} className="grid gap-4 sm:grid-cols-2">
      <fieldset disabled={!!etape} className="contents">
        <label className="flex flex-col gap-1 sm:col-span-2">
          <span className="field-label">{t("fichier")}</span>
          <input name="fichier" type="file" required accept=".pdf,.docx,.jpg,.jpeg,.png,.webp" className="input h-auto py-2" />
          <span className="text-xs text-ink-muted">{t("fichierAide", { n: IMPORTS_PAR_JOUR })}</span>
        </label>
        <label className="flex flex-col gap-1">
          <span className="field-label">{t("matiere")}</span>
          <select name="matiereId" required className="input min-h-11">
            {matieres.map((m) => <option key={m.id} value={m.id}>{m.nom}</option>)}
          </select>
        </label>
        <label className="flex flex-col gap-1">
          <span className="field-label">{t("niveau")}</span>
          <select name="niveauId" className="input min-h-11">
            <option value="">{t("tousNiveaux")}</option>
            {niveaux.map((n) => <option key={n.id} value={n.id}>{n.nom}</option>)}
          </select>
        </label>
        <label className="flex flex-col gap-1">
          <span className="field-label">{t("langue")}</span>
          <select name="langue" defaultValue={langueParDefaut} className="input min-h-11">
            <option value="FR">Français</option>
            <option value="AR">العربية</option>
          </select>
        </label>
        <div className="flex items-end">
          <button type="submit" className="btn-primary min-h-11">
            {etape ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Sparkles className="h-4 w-4" aria-hidden />}
            {t("convertir")}
          </button>
        </div>
      </fieldset>
      {etape && <p role="status" className="text-sm font-semibold text-ink-secondary sm:col-span-2">{etape}</p>}
      {erreur && <p role="alert" className="rounded-xl bg-erreur-fond p-3 text-sm text-erreur-texte sm:col-span-2">{erreur}</p>}
      <p className="text-xs text-ink-muted sm:col-span-2">{t("aRelire")}</p>
    </form>
  );
}
