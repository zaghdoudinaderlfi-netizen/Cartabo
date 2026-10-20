"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { FileText, FileUp, Film, ImageIcon, Link2, Loader2, Lock, ScanText, Sparkles, Trash2, type LucideIcon } from "lucide-react";
import { ajouterBlocsImportesAction, confirmerMediaAction, convertirCoursAction, creerCoursImporteAction, preparerImportAction, preparerMediaAction } from "@/app/(espace)/enseignant/studio/actions";
import { envoyerAvecProgression, nombreDePages, pageDeLImage, pagesDuPdf } from "@/lib/pages-de-document";
import { ACCEPTES, ELEMENTS_MAX, OCTETS_MAX, PAGES_PDF_MAX, blocsImportes, lireLien, refusDuFichier, sorteDuFichier, titrePropose, type ElementImporte, type LienLu, type RefusFichier, type SorteFichier } from "@/lib/studio/import-regles";
import { IMPORTS_PAR_JOUR, TEXTE_MAX_IMPORT } from "@/lib/studio/import-ia-regles";
import type { SorteMedia } from "@/lib/studio/medias";
import { IconeOutil } from "@/components/ui/icones-outils";
import { IconeModule } from "@/components/ui/icone-module";

type Choix = { id: string; nom: string };
type Etat = "pret" | "encours" | "fait" | "erreur" | "ignore";
type Element = {
  id: number;
  nom: string;
  sorte: SorteFichier | "lien-video" | "lien";
  fichier?: File;
  lien?: LienLu;
  refus: RefusFichier | null;
  /** PDF : nombre de pages (compté à l'ajout). */
  pages?: number;
  etat: Etat;
  progression: number;
};

const ICONES: Record<Element["sorte"], LucideIcon> = { pdf: FileText, docx: FileText, image: ImageIcon, video: Film, "lien-video": Film, lien: Link2 };
const mo = (octets: number) => (octets < 1024 * 1024 ? `${Math.max(1, Math.round(octets / 1024))} Ko` : `${(octets / 1024 / 1024).toLocaleString("fr-FR", { maximumFractionDigits: 1 })} Mo`);
const estDocument = (e: Element) => e.sorte === "pdf" || e.sorte === "docx" || e.sorte === "image";

/**
 * « Importer mes documents » (Nouveau cours) : un seul dépôt pour des PDF, des
 * Word, des photos, des vidéos et des liens, chacun avec sa barre de
 * progression ; puis deux grandes cartes :
 *  - « Document simple » (sans IA) : chaque PDF ou photo devient un document à
 *    compléter (pages rendues dans le navigateur, envoyées directement au
 *    stockage), un Word un texte, puis les vidéos et les liens ;
 *  - « Tout convertir en cours interactif » (IA, formule 2).
 * Le cours s'ouvre ensuite dans le studio : rien n'est publié.
 */
export function ImporterDocuments({ matieres, niveaux, langueParDefaut, ia }: {
  matieres: Choix[];
  niveaux: Choix[];
  langueParDefaut: "FR" | "AR";
  ia: { offre: boolean; disponible: boolean; restantes: number };
}) {
  const t = useTranslations("studio.importer");
  const router = useRouter();
  const [elements, setElements] = useState<Element[]>([]);
  const [lien, setLien] = useState("");
  const [erreurLien, setErreurLien] = useState<string | null>(null);
  const [glisse, setGlisse] = useState(false);
  const [enCours, setEnCours] = useState<"simple" | "ia" | null>(null);
  const [erreur, setErreur] = useState<{ message: string; coursId?: string } | null>(null);
  const formulaire = useRef<HTMLFormElement>(null);
  const suivant = useRef(1);

  const maj = (id: number, modif: Partial<Element>) => setElements((es) => es.map((e) => (e.id === id ? { ...e, ...modif } : e)));
  const valables = elements.filter((e) => !e.refus);
  const documents = valables.filter(estDocument);

  async function ajouterFichiers(liste: FileList | File[]) {
    const fichiers = Array.from(liste).slice(0, Math.max(0, ELEMENTS_MAX - elements.length));
    const nouveaux: Element[] = fichiers.map((f) => ({ id: suivant.current++, nom: f.name, sorte: sorteDuFichier(f.name) ?? "pdf", fichier: f, refus: refusDuFichier(f.name, f.size), etat: "pret", progression: 0 }));
    setElements((es) => [...es, ...nouveaux]);
    // Un PDF trop long est refusé tout de suite, avant tout envoi.
    for (const e of nouveaux) {
      if (e.sorte !== "pdf" || e.refus) continue;
      const pages = await nombreDePages(e.fichier!).catch(() => null);
      maj(e.id, pages === null ? { refus: "vide" } : { pages, refus: refusDuFichier(e.nom, e.fichier!.size, pages) });
    }
  }

  function ajouterLien() {
    setErreurLien(null);
    const lu = lireLien(lien);
    if (!lu) return setErreurLien(t("erreurs.lien"));
    if (elements.length >= ELEMENTS_MAX) return setErreurLien(t("erreurs.trop", { n: ELEMENTS_MAX }));
    setElements((es) => [...es, { id: suivant.current++, nom: lu.url, sorte: lu.sorte === "video" ? "lien-video" : "lien", lien: lu, refus: null, etat: "pret", progression: 0 }]);
    setLien("");
  }

  const reglages = () => {
    const f = new FormData(formulaire.current!);
    const titre = String(f.get("titre") ?? "").trim() || titrePropose(valables.map((e) => e.nom)) || t("titreParDefaut");
    return { titre: titre.slice(0, 120), matiereId: String(f.get("matiereId") ?? ""), niveauId: String(f.get("niveauId") ?? "") || null, langue: f.get("langue") === "AR" ? ("AR" as const) : ("FR" as const) };
  };

  /** Un fichier du cours (image de page, vidéo) : adresse signée, envoi direct, puis vérification. */
  async function envoyerMedia(coursId: string, sorte: SorteMedia, fichier: File, progression: (p: number) => void): Promise<string> {
    const prepare = await preparerMediaAction({ coursId, sorte, nom: fichier.name, taille: fichier.size });
    if (!prepare.ok) throw new Error(prepare.erreur);
    if (!(await envoyerAvecProgression(prepare.adresse, prepare.type, fichier, progression))) throw new Error("envoi");
    const confirme = await confirmerMediaAction(coursId, sorte, prepare.chemin);
    if (!confirme.ok) throw new Error(confirme.erreur);
    return confirme.chemin;
  }

  /** Les éléments → prêts à devenir des blocs (fichiers envoyés dans le dossier du cours). */
  async function preparer(coursId: string, aTraiter: Element[]): Promise<ElementImporte[]> {
    const prets: ElementImporte[] = [];
    let photos: Extract<ElementImporte, { sorte: "document" }> | null = null;
    for (const e of aTraiter) {
      maj(e.id, { etat: "encours", progression: 0.02 });
      try {
        if (e.sorte === "pdf") {
          const images = await pagesDuPdf(e.fichier!, PAGES_PDF_MAX, (n, total) => maj(e.id, { progression: (0.4 * n) / total }));
          const pages = [];
          for (const [i, image] of images.entries()) {
            const chemin = await envoyerMedia(coursId, "image", new File([image.blob], `page-${i + 1}.webp`, { type: "image/webp" }), (p) => maj(e.id, { progression: 0.4 + (0.6 * (i + p)) / images.length }));
            pages.push({ chemin, largeur: image.largeur, hauteur: image.hauteur, texte: image.texte ?? "" });
          }
          prets.push({ sorte: "document", nom: e.nom, pages });
          photos = null;
        } else if (e.sorte === "image") {
          const image = await pageDeLImage(e.fichier!);
          const chemin = await envoyerMedia(coursId, "image", new File([image.blob], "photo.webp", { type: "image/webp" }), (p) => maj(e.id, { progression: p }));
          // Des photos qui se suivent forment un seul document.
          const page = { chemin, largeur: image.largeur, hauteur: image.hauteur, texte: "" };
          if (photos) photos.pages.push(page);
          else prets.push((photos = { sorte: "document", nom: e.nom, pages: [page] }));
        } else if (e.sorte === "docx") {
          const mammoth = await import("mammoth");
          const texte = (await mammoth.extractRawText({ arrayBuffer: await e.fichier!.arrayBuffer() })).value.slice(0, TEXTE_MAX_IMPORT);
          prets.push({ sorte: "texte", nom: e.nom, paragraphes: texte.split(/\n+/) });
          photos = null;
        } else if (e.sorte === "video") {
          const chemin = await envoyerMedia(coursId, "video", e.fichier!, (p) => maj(e.id, { progression: p }));
          prets.push({ sorte: "video-fichier", nom: e.nom, chemin });
        } else if (e.lien?.sorte === "video") {
          prets.push({ sorte: "video-lien", nom: e.nom, source: e.lien.source, idVideo: e.lien.idVideo });
        } else if (e.lien) {
          prets.push({ sorte: "lien", nom: e.nom, url: e.lien.url });
        }
        maj(e.id, { etat: "fait", progression: 1 });
      } catch (err) {
        maj(e.id, { etat: "erreur" });
        throw err;
      }
    }
    return prets;
  }

  async function documentSimple() {
    if (!formulaire.current?.reportValidity() || valables.length === 0) return;
    setErreur(null);
    setEnCours("simple");
    let coursId: string | undefined;
    try {
      const cree = await creerCoursImporteAction(reglages());
      if (!cree.ok) return setErreur({ message: t(`erreurs.cours.${cree.erreur}`) });
      coursId = cree.id;
      const prets = await preparer(cree.id, valables);
      const ajoute = await ajouterBlocsImportesAction(cree.id, blocsImportes(prets));
      if (!ajoute.ok) return setErreur({ message: t("erreurs.blocs"), coursId });
      router.push(`/enseignant/studio/${cree.id}`);
    } catch {
      setErreur({ message: t("erreurs.envoi"), coursId });
    } finally {
      setEnCours(null);
    }
  }

  /** Conversion par l'IA (premier document pour l'instant), puis les vidéos et les liens à la suite. */
  async function toutConvertir() {
    if (!formulaire.current?.reportValidity() || documents.length === 0) return;
    setErreur(null);
    setEnCours("ia");
    const premier = documents[0];
    const r = reglages();
    let coursId: string | undefined;
    try {
      maj(premier.id, { etat: "encours", progression: 0.1 });
      let fichier = premier.fichier!;
      if (premier.sorte === "docx") {
        const mammoth = await import("mammoth");
        const texte = (await mammoth.extractRawText({ arrayBuffer: await fichier.arrayBuffer() })).value.slice(0, TEXTE_MAX_IMPORT);
        fichier = new File([texte], "cours.txt", { type: "text/plain" });
      }
      const prepare = await preparerImportAction({ matiereId: r.matiereId, nom: fichier.name, taille: fichier.size });
      if (!prepare.ok) {
        maj(premier.id, { etat: "erreur" });
        return setErreur({ message: t(`erreurs.ia.${prepare.erreur}`, { n: IMPORTS_PAR_JOUR }) });
      }
      if (!(await envoyerAvecProgression(prepare.adresse, prepare.type, fichier, (p) => maj(premier.id, { progression: 0.1 + 0.4 * p })))) throw new Error("envoi");
      maj(premier.id, { progression: 0.6 });
      const converti = await convertirCoursAction({ matiereId: r.matiereId, niveauId: r.niveauId, langue: r.langue, chemin: prepare.chemin });
      if (!converti.ok) {
        maj(premier.id, { etat: "erreur" });
        return setErreur({ message: t(`erreurs.ia.${converti.erreur}`, { n: IMPORTS_PAR_JOUR }) });
      }
      coursId = converti.id;
      maj(premier.id, { etat: "fait", progression: 1 });
      // Les autres documents attendent la conversion de plusieurs fichiers (phase D).
      for (const e of documents.slice(1)) maj(e.id, { etat: "ignore" });
      const medias = valables.filter((e) => !estDocument(e));
      if (medias.length) {
        const ajoute = await ajouterBlocsImportesAction(converti.id, blocsImportes(await preparer(converti.id, medias)));
        if (!ajoute.ok) return setErreur({ message: t("erreurs.blocs"), coursId });
      }
      router.push(`/enseignant/studio/${converti.id}`);
    } catch {
      setErreur({ message: t("erreurs.envoi"), coursId });
    } finally {
      setEnCours(null);
    }
  }

  const refusTexte = (e: Element) =>
    e.refus === "pages" ? t("refus.pages", { n: e.pages ?? 0, max: PAGES_PDF_MAX }) : e.refus === "taille" ? t("refus.taille", { taille: mo(e.fichier?.size ?? 0), max: mo(OCTETS_MAX) }) : e.refus ? t(`refus.${e.refus}`) : null;
  const iaBloquee = !ia.offre ? t("ia.offre") : !ia.disponible ? t("ia.indisponible") : ia.restantes === 0 ? t("ia.quota", { n: IMPORTS_PAR_JOUR }) : null;
  const occupe = enCours !== null;

  return (
    <div className="flex flex-col gap-5">
      <form ref={formulaire} onSubmit={(e) => e.preventDefault()} className="grid gap-4 sm:grid-cols-2">
        <fieldset disabled={occupe} className="contents">
          <label className="flex flex-col gap-1 sm:col-span-2">
            <span className="field-label">{t("titre")}</span>
            <input name="titre" maxLength={120} placeholder={titrePropose(valables.map((e) => e.nom)) || t("titreExemple")} className="input min-h-11" dir="auto" />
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
        </fieldset>
      </form>

      {/* Un seul dépôt : fichiers (glisser ou choisir) et liens. */}
      <div
        onDragOver={(e) => { e.preventDefault(); setGlisse(true); }}
        onDragLeave={() => setGlisse(false)}
        onDrop={(e) => { e.preventDefault(); setGlisse(false); if (!occupe) void ajouterFichiers(e.dataTransfer.files); }}
        className={`flex flex-col items-center gap-3 rounded-2xl border-2 border-dashed p-6 text-center transition-colors ${glisse ? "border-vert bg-sauge/50" : "border-space-border bg-space-surface"}`}
      >
        <FileUp className="h-10 w-10 text-vert" aria-hidden />
        <p className="font-heading text-lg font-extrabold text-ink-primary">{t("depot.titre")}</p>
        <p className="max-w-xl text-sm text-ink-secondary">{t("depot.aide", { pages: PAGES_PDF_MAX, taille: mo(OCTETS_MAX) })}</p>
        <label className="btn-primary min-h-11 cursor-pointer aria-disabled:pointer-events-none aria-disabled:opacity-60" aria-disabled={occupe}>
          <FileUp className="h-4 w-4" aria-hidden />
          {t("depot.choisir")}
          <input type="file" multiple accept={ACCEPTES} disabled={occupe} className="sr-only" onChange={(e) => { if (e.target.files) void ajouterFichiers(e.target.files); e.target.value = ""; }} />
        </label>
        <div className="flex w-full max-w-xl flex-wrap items-start gap-2">
          <label className="flex min-w-0 flex-1 flex-col gap-1 text-start">
            <span className="sr-only">{t("depot.lien")}</span>
            <input value={lien} onChange={(e) => setLien(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); ajouterLien(); } }} disabled={occupe} placeholder={t("depot.lien")} inputMode="url" className="input min-h-11" dir="ltr" />
            {erreurLien && <span role="alert" className="text-xs text-erreur-texte">{erreurLien}</span>}
          </label>
          <button type="button" onClick={ajouterLien} disabled={occupe || !lien.trim()} className="btn-secondary min-h-11">
            <Link2 className="h-4 w-4" aria-hidden />
            {t("depot.ajouterLien")}
          </button>
        </div>
      </div>

      {elements.length > 0 && (
        <ul className="flex flex-col gap-2" aria-label={t("liste")}>
          {elements.map((e) => {
            const Icone = ICONES[e.sorte];
            const refus = refusTexte(e);
            return (
              <li key={e.id} className={`flex flex-col gap-2 rounded-xl border p-3 ${refus || e.etat === "erreur" ? "border-erreur-texte/40 bg-erreur-fond/40" : "border-space-border bg-space-surface"}`}>
                <div className="flex items-center gap-3">
                  <Icone className="h-5 w-5 shrink-0 text-vert" aria-hidden />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-ink-primary" dir="auto">{e.nom}</p>
                    <p className="text-xs text-ink-muted">
                      {t(`sortes.${e.sorte}`)}
                      {e.fichier ? ` · ${mo(e.fichier.size)}` : ""}
                      {e.pages ? ` · ${t("pages", { n: e.pages })}` : ""}
                      {e.etat === "fait" ? ` · ${t("etats.fait")}` : e.etat === "erreur" ? ` · ${t("etats.erreur")}` : e.etat === "ignore" ? ` · ${t("etats.ignore")}` : ""}
                    </p>
                  </div>
                  {!occupe && e.etat !== "fait" && (
                    <button type="button" onClick={() => setElements((es) => es.filter((x) => x.id !== e.id))} aria-label={t("retirer", { nom: e.nom })} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-ink-secondary hover:bg-erreur-fond hover:text-erreur-texte">
                      <Trash2 className="h-4 w-4" aria-hidden />
                    </button>
                  )}
                </div>
                {refus && <p role="alert" className="text-sm text-erreur-texte">{refus}</p>}
                {!refus && (e.etat === "encours" || e.etat === "fait") && (
                  <div className="h-2 overflow-hidden rounded-full bg-space-surface2" role="progressbar" aria-label={t("progression", { nom: e.nom })} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(e.progression * 100)}>
                    <div className="h-full rounded-full bg-vert transition-all" style={{ width: `${Math.round(e.progression * 100)}%` }} />
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {/* Deux grandes cartes : le mode simple (toutes formules) et la conversion par l'IA (formule 2). */}
      <div className="grid gap-4 md:grid-cols-2">
        <button type="button" onClick={() => void documentSimple()} disabled={occupe || valables.length === 0} className="card flex min-h-44 flex-col items-start gap-2 p-5 text-start transition-colors hover:border-vert disabled:cursor-not-allowed disabled:opacity-60">
          <span className="flex items-center gap-2">
            {enCours === "simple" ? <Loader2 className="h-9 w-9 animate-spin text-vert" aria-hidden /> : <IconeOutil type="document" icone={ScanText} taille={40} />}
            <span className="font-heading text-lg font-extrabold text-ink-primary">{t("simple.titre")}</span>
          </span>
          <span className="text-sm text-ink-secondary">{t("simple.texte")}</span>
          <span className="mt-auto text-xs font-semibold text-vert">{t("simple.pour")}</span>
        </button>
        <button type="button" onClick={() => void toutConvertir()} disabled={occupe || !!iaBloquee || documents.length === 0} aria-describedby="ia-etat" className="card flex min-h-44 flex-col items-start gap-2 p-5 text-start transition-colors hover:border-vert disabled:cursor-not-allowed disabled:opacity-60">
          <span className="flex items-center gap-2">
            {enCours === "ia" ? <Loader2 className="h-9 w-9 animate-spin text-vert" aria-hidden /> : iaBloquee ? <Lock className="h-9 w-9 text-ink-muted" aria-hidden /> : <IconeModule icone={Sparkles} taille={36} />}
            <span className="font-heading text-lg font-extrabold text-ink-primary">{t("ia.titre")}</span>
          </span>
          <span className="text-sm text-ink-secondary">{t("ia.texte")}</span>
          <span id="ia-etat" className={`mt-auto text-xs font-semibold ${iaBloquee ? "text-attention-texte" : "text-vert"}`}>
            {iaBloquee ?? t("ia.restantes", { n: ia.restantes })}
          </span>
        </button>
      </div>
      {!iaBloquee && (
        <p className="rounded-xl bg-info-fond px-4 py-2 text-sm text-info-texte">
          {t("ia.rappel")}
          {documents.length > 1 ? ` ${t("ia.premierSeulement")}` : ""}
        </p>
      )}
      {enCours === "ia" && <p role="status" className="text-sm font-semibold text-ink-secondary">{t("ia.enCours")}</p>}
      {erreur && (
        <p role="alert" className="rounded-xl bg-erreur-fond p-3 text-sm text-erreur-texte">
          {erreur.message}{" "}
          {erreur.coursId && <a href={`/enseignant/studio/${erreur.coursId}`} className="font-bold underline">{t("ouvrirQuandMeme")}</a>}
        </p>
      )}
      <p className="text-xs text-ink-muted">{t("aRelire")}</p>
    </div>
  );
}
