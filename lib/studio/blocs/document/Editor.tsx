"use client";

import { useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Brush, CheckSquare, Code2, Copy, FileUp, Hash, ListChecks, ListTodo, Loader2, MousePointer2, PenLine, TextCursorInput, Trash2 } from "lucide-react";
import type { EditorProps } from "../types";
import { useMedias } from "../medias-contexte";
import { Champ } from "../commun";
import { Feuille, versUnites } from "@/components/fiches/feuille";
import { pageDeLImage, pagesDuPdf } from "@/lib/pages-de-document";
import { PAGES_MAX, ZONES_MAX, lireNombre, type PropsDocument, type TypeZone, type ZoneDocument } from "./schema";

const TAILLES: Record<TypeZone, { l: number; h: number }> = { champ: { l: 180, h: 40 }, nombre: { l: 110, h: 40 }, texte: { l: 420, h: 120 }, case: { l: 40, h: 40 }, liste: { l: 200, h: 40 }, choix: { l: 260, h: 120 }, dessin: { l: 400, h: 260 }, code: { l: 560, h: 220 } };
const ICONES: Record<TypeZone, typeof TextCursorInput> = { champ: TextCursorInput, nombre: Hash, texte: PenLine, case: CheckSquare, liste: ListChecks, choix: ListTodo, dessin: Brush, code: Code2 };
// Ordre de la barre d'outils : Réponse courte, Réponse longue, Nombre, Choix multiple, Case, Liste, Dessin, Code Python.
const OUTILS_ZONE: TypeZone[] = ["champ", "texte", "nombre", "choix", "case", "liste", "dessin", "code"];
/** En dessous de ce déplacement, un toucher pose la zone à sa taille habituelle. */
const TRACE_MIN = 12;
const borne = (v: number, min: number, max: number) => Math.round(Math.min(max, Math.max(min, v)));

function idLibre(zones: ZoneDocument[]): string {
  const pris = new Set(zones.map((z) => z.id));
  for (let i = 1; ; i++) if (!pris.has(`z${i}`)) return `z${i}`;
}

/**
 * Document à compléter : importer un PDF ou des photos (rendus en images dans
 * le navigateur, envoyés directement vers le stockage), puis poser des zones :
 * choisir une sorte de zone et toucher la page. Une zone choisie se déplace au
 * doigt ou au clavier (flèches ; Maj + flèches pour la taille ; Suppr).
 */
export function Editor({ props, onChange }: EditorProps<PropsDocument>) {
  const t = useTranslations("studio.blocs.document");
  const { envoyer, adresse } = useMedias();
  const [pose, setPose] = useState<TypeZone | null>(null);
  const [choisie, setChoisie] = useState<string | null>(null);
  const [etape, setEtape] = useState<string | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const champFichier = useRef<HTMLInputElement>(null);
  const glisse = useRef<{ id: string; dx: number; dy: number; redim: boolean } | null>(null);
  // Zone en train d'être tracée (rectangle du doigt ou de la souris).
  const [trace, setTrace] = useState<{ page: number; x0: number; y0: number; x: number; y: number } | null>(null);
  const zone = props.zones.find((z) => z.id === choisie) ?? null;
  const hauteurPage = (page: number) => {
    const p = props.pages[page];
    return p ? (1000 * p.hauteur) / p.largeur : 1000;
  };

  const majZone = (id: string, modif: Partial<ZoneDocument>) => onChange({ ...props, zones: props.zones.map((z) => (z.id === id ? { ...z, ...modif } : z)) });

  async function importer(fichiers: FileList | null) {
    setErreur(null);
    const liste = Array.from(fichiers ?? []);
    if (!liste.length || !envoyer) return;
    try {
      setEtape(t("lecture"));
      const pdf = liste.find((f) => f.name.toLowerCase().endsWith(".pdf"));
      const images = pdf ? await pagesDuPdf(pdf, PAGES_MAX) : await Promise.all(liste.slice(0, PAGES_MAX).map(pageDeLImage));
      const pages: PropsDocument["pages"] = [];
      for (const [i, image] of images.entries()) {
        setEtape(t("envoi", { n: i + 1, total: images.length }));
        const r = await envoyer(new File([image.blob], `page-${i + 1}.webp`, { type: "image/webp" }), "image");
        if (!r.ok) throw new Error(r.erreur);
        pages.push({ chemin: r.chemin, largeur: image.largeur, hauteur: image.hauteur, texte: image.texte ?? "" });
      }
      // Un nouveau document remplace l'ancien : ses zones n'ont plus de sens.
      onChange({ ...props, pages, zones: [] });
    } catch {
      setErreur(t("illisible"));
    } finally {
      setEtape(null);
      if (champFichier.current) champFichier.current.value = "";
    }
  }

  const clavier = (e: React.KeyboardEvent, z: ZoneDocument) => {
    const pas = e.altKey ? 1 : 10;
    const d = { ArrowLeft: [-pas, 0], ArrowRight: [pas, 0], ArrowUp: [0, -pas], ArrowDown: [0, pas] }[e.key];
    if (e.key === "Delete" || e.key === "Backspace") {
      e.preventDefault();
      onChange({ ...props, zones: props.zones.filter((x) => x.id !== z.id) });
      setChoisie(null);
    } else if (d) {
      e.preventDefault();
      if (e.shiftKey) majZone(z.id, { l: borne(z.l + d[0], 10, 1000 - z.x), h: borne(z.h + d[1], 10, 2000) });
      else majZone(z.id, { x: borne(z.x + d[0], 0, 1000 - z.l), y: borne(z.y + d[1], 0, hauteurPage(z.page) - z.h) });
    }
  };

  return (
    <div className="flex flex-col gap-3">
      <textarea value={props.consigne} maxLength={1000} rows={2} onChange={(e) => onChange({ ...props, consigne: e.target.value })} placeholder={t("consigneExemple")} aria-label={t("consigne")} className="w-full resize-y bg-transparent font-heading text-lg font-bold text-ink-primary outline-none placeholder:text-ink-muted/60" dir="auto" />
      <div className="flex flex-wrap items-center gap-2">
        {envoyer && (
          <label className="btn-secondary min-h-11 cursor-pointer aria-disabled:pointer-events-none aria-disabled:opacity-60" aria-disabled={!!etape}>
            {etape ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <FileUp className="h-4 w-4" aria-hidden />}
            {etape ?? t(props.pages.length ? "remplacer" : "importer")}
            <input ref={champFichier} type="file" accept=".pdf,.jpg,.jpeg,.png,.webp" multiple disabled={!!etape} className="sr-only" onChange={(e) => void importer(e.target.files)} />
          </label>
        )}
      </div>
      {props.pages.length > 0 && (
        // Palette des zones : collée en haut pendant qu'on parcourt les pages.
        <div role="radiogroup" aria-label={t("ajouterZone")} className="sticky top-0 z-20 flex flex-wrap items-center gap-1 rounded-2xl border border-space-border bg-space-surface/95 p-1.5 shadow-flottante backdrop-blur">
          <button type="button" role="radio" aria-checked={pose === null} onClick={() => setPose(null)} title={t("selection")} className={`flex min-h-11 items-center gap-1.5 rounded-xl px-3 text-sm font-semibold ${pose === null ? "bg-vert text-craie" : "text-ink-secondary hover:bg-sauge"}`}>
            <MousePointer2 className="h-4 w-4" aria-hidden />
            <span className="hidden sm:inline">{t("selection")}</span>
          </button>
          <span aria-hidden className="mx-1 h-6 w-px bg-space-border" />
          {OUTILS_ZONE.map((type) => {
            const Icone = ICONES[type];
            return (
              <button key={type} type="button" role="radio" aria-checked={pose === type} disabled={props.zones.length >= ZONES_MAX} onClick={() => setPose(pose === type ? null : type)} title={t(`aides.${type}`)} className={`flex min-h-11 items-center gap-1.5 rounded-xl px-3 text-sm font-semibold disabled:opacity-40 ${pose === type ? "bg-vert text-craie" : "text-ink-secondary hover:bg-sauge"}`}>
                <Icone className="h-4 w-4" aria-hidden />
                {t(`types.${type}`)}
              </button>
            );
          })}
          <span className="ms-auto px-2 text-xs text-ink-muted">{t("compteZones", { n: props.zones.length })}</span>
        </div>
      )}
      <p className="text-xs text-ink-muted">{t(pose ? "aideToucher" : props.pages.length ? "aideZones" : "aideImport", { n: PAGES_MAX })}</p>
      {erreur && <p role="alert" className="text-sm text-erreur-texte">{erreur}</p>}

      {props.pages.length > 0 && (
        <Feuille
          source="PAGES"
          html=""
          texteImageAbsente={t("pageAbsente")}
          pages={props.pages.map((p) => ({ adresse: adresse(p.chemin), largeur: p.largeur, hauteur: p.hauteur }))}
          calque={(page, hauteur) => (
            <>
              <div
                className={`absolute left-0 top-0 ${pose ? "cursor-crosshair touch-none" : ""}`}
                style={{ width: 1000, height: hauteur }}
                onPointerDown={(e) => {
                  if (!pose) return setChoisie(null);
                  const p = versUnites(e, e.currentTarget);
                  e.currentTarget.setPointerCapture(e.pointerId);
                  setTrace({ page, x0: p.x, y0: p.y, x: p.x, y: p.y });
                }}
                onPointerMove={(e) => {
                  if (!trace || trace.page !== page) return;
                  const p = versUnites(e, e.currentTarget);
                  setTrace({ ...trace, x: p.x, y: p.y });
                }}
                onPointerUp={() => {
                  if (!pose || !trace || trace.page !== page) return;
                  setTrace(null);
                  const taille = TAILLES[pose];
                  const trace_ = Math.abs(trace.x - trace.x0) >= TRACE_MIN && Math.abs(trace.y - trace.y0) >= TRACE_MIN;
                  // Rectangle tracé, ou simple toucher : la zone à sa taille habituelle, centrée sur le doigt.
                  const x = trace_ ? Math.min(trace.x, trace.x0) : trace.x0 - taille.l / 2;
                  const y = trace_ ? Math.min(trace.y, trace.y0) : trace.y0 - taille.h / 2;
                  const l = trace_ ? borne(Math.abs(trace.x - trace.x0), 10, 1000) : taille.l;
                  const h = trace_ ? borne(Math.abs(trace.y - trace.y0), 10, 2000) : taille.h;
                  const nouvelle: ZoneDocument = { id: idLibre(props.zones), page, type: pose, x: borne(x, 0, 1000 - l), y: borne(y, 0, hauteur - h), l, h, attendu: "", options: pose === "liste" || pose === "choix" ? ["", ""] : [], tolerance: 0 };
                  onChange({ ...props, zones: [...props.zones, nouvelle] });
                  setChoisie(nouvelle.id);
                  // On garde l'outil : plusieurs zones de suite se posent d'un geste chacune.
                }}
                onPointerCancel={() => setTrace(null)}
              />
              {trace && trace.page === page && (
                <div aria-hidden className="pointer-events-none absolute rounded-md border-2 border-dashed border-cuir bg-cuir/15" style={{ left: Math.min(trace.x, trace.x0), top: Math.min(trace.y, trace.y0), width: Math.abs(trace.x - trace.x0), height: Math.abs(trace.y - trace.y0) }} />
              )}
              {props.zones.filter((z) => z.page === page).map((z) => {
                const Icone = ICONES[z.type];
                return (
                  <div
                    key={z.id}
                    role="button"
                    tabIndex={0}
                    aria-label={t("zone", { type: t(`types.${z.type}`), attendu: z.attendu || "—" })}
                    aria-pressed={choisie === z.id}
                    onKeyDown={(e) => clavier(e, z)}
                    onFocus={() => setChoisie(z.id)}
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      setChoisie(z.id);
                      const calque = e.currentTarget.parentElement!;
                      const p = versUnites(e, calque);
                      glisse.current = { id: z.id, dx: p.x - z.x, dy: p.y - z.y, redim: false };
                      e.currentTarget.setPointerCapture(e.pointerId);
                    }}
                    onPointerMove={(e) => {
                      const g = glisse.current;
                      if (!g || g.id !== z.id) return;
                      const p = versUnites(e, e.currentTarget.parentElement!);
                      if (g.redim) majZone(z.id, { l: borne(p.x - z.x, 10, 1000 - z.x), h: borne(p.y - z.y, 10, 2000) });
                      else majZone(z.id, { x: borne(p.x - g.dx, 0, 1000 - z.l), y: borne(p.y - g.dy, 0, hauteur - z.h) });
                    }}
                    onPointerUp={() => (glisse.current = null)}
                    className={`absolute flex touch-none items-center justify-center rounded-md border-2 ${choisie === z.id ? "border-cuir bg-cuir/25" : "border-vert bg-vert/15"} cursor-move`}
                    style={{ left: z.x, top: z.y, width: z.l, height: z.h }}
                  >
                    <Icone className="h-5 w-5 text-vert" aria-hidden />
                    {choisie === z.id && (
                      <span
                        aria-hidden
                        className="absolute -bottom-2 -right-2 h-5 w-5 cursor-nwse-resize rounded-full border-2 border-white bg-cuir"
                        onPointerDown={(e) => {
                          e.stopPropagation();
                          glisse.current = { id: z.id, dx: 0, dy: 0, redim: true };
                          e.currentTarget.parentElement!.setPointerCapture(e.pointerId);
                        }}
                      />
                    )}
                  </div>
                );
              })}
            </>
          )}
        />
      )}

      {zone && (
        <div className="flex flex-col gap-3 rounded-xl border border-cuir/60 bg-cuir/10 p-3">
          <p className="flex items-center gap-2 text-sm font-bold text-ink-primary">
            {(() => { const Icone = ICONES[zone.type]; return <Icone className="h-4 w-4 text-vert" aria-hidden />; })()}
            {t(`types.${zone.type}`)}
          </p>
          {(zone.type === "liste" || zone.type === "choix") && (
            <Champ libelle={t("options")} aide={t("optionsAide")}>
              <textarea
                value={zone.options.join("\n")}
                rows={3}
                onChange={(e) => {
                  const options = e.target.value.split("\n").map((o) => o.slice(0, 80)).slice(0, 12);
                  const attendu = zone.type === "choix" ? zone.attendu.split("|").filter((c) => options.includes(c)).join("|") : options.includes(zone.attendu) ? zone.attendu : "";
                  majZone(zone.id, { options, attendu });
                }}
                className="input"
                dir="auto"
              />
            </Champ>
          )}
          {zone.type === "dessin" || zone.type === "code" ? (
            <p className="text-sm text-ink-secondary">{t(zone.type === "dessin" ? "aideDessin" : "aideCode")}</p>
          ) : zone.type === "choix" ? (
            <fieldset className="flex flex-col gap-1">
              <legend className="field-label">{t("choixJustes")}</legend>
              {zone.options.filter((o) => o.trim()).length === 0 && <p className="text-xs text-ink-muted">{t("optionsAide")}</p>}
              {zone.options.filter((o) => o.trim()).map((o) => {
                const justes = zone.attendu.split("|").filter(Boolean);
                return (
                  <label key={o} className="flex min-h-11 items-center gap-2 text-sm text-ink-primary" dir="auto">
                    <input type="checkbox" checked={justes.includes(o)} onChange={(e) => majZone(zone.id, { attendu: (e.target.checked ? [...justes, o] : justes.filter((x) => x !== o)).join("|") })} className="h-5 w-5 accent-[rgb(var(--vert))]" />
                    {o}
                  </label>
                );
              })}
              <p className="text-xs text-ink-muted">{t("choixJustesAide")}</p>
            </fieldset>
          ) : (
          <div className="flex flex-wrap items-end gap-2">
              <Champ libelle={t(zone.type === "case" ? "attenduCase" : "attendu")} aide={zone.type === "champ" || zone.type === "texte" ? t("attenduAide") : undefined}>
                {zone.type === "case" ? (
                  <select value={zone.attendu} onChange={(e) => majZone(zone.id, { attendu: e.target.value })} className="input">
                    <option value="">{t("sansCorrection")}</option>
                    <option value="oui">{t("aCocher")}</option>
                    <option value="non">{t("aLaisser")}</option>
                  </select>
                ) : zone.type === "liste" ? (
                  <select value={zone.attendu} onChange={(e) => majZone(zone.id, { attendu: e.target.value })} className="input">
                    <option value="">{t("sansCorrection")}</option>
                    {zone.options.filter((o) => o.trim()).map((o) => <option key={o} value={o}>{o}</option>)}
                  </select>
                ) : (
                  <input value={zone.attendu} maxLength={200} inputMode={zone.type === "nombre" ? "decimal" : undefined} onChange={(e) => majZone(zone.id, { attendu: e.target.value })} className={`input ${zone.type === "nombre" && zone.attendu && lireNombre(zone.attendu) === null ? "border-erreur-texte" : ""}`} dir="auto" />
                )}
              </Champ>
              {zone.type === "nombre" && (
                <Champ libelle={t("tolerance")}>
                  <input type="number" min={0} step="any" value={zone.tolerance} onChange={(e) => majZone(zone.id, { tolerance: Math.max(0, Number(e.target.value) || 0) })} className="input w-28" />
                </Champ>
              )}
            </div>
          )}
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={props.zones.length >= ZONES_MAX}
              onClick={() => {
                const copie = { ...zone, id: idLibre(props.zones), y: borne(zone.y + zone.h + 12, 0, hauteurPage(zone.page) - zone.h) };
                onChange({ ...props, zones: [...props.zones, copie] });
                setChoisie(copie.id);
              }}
              className="btn-secondary min-h-11"
            >
              <Copy className="h-4 w-4" aria-hidden />
              {t("dupliquerZone")}
            </button>
            <button type="button" onClick={() => { onChange({ ...props, zones: props.zones.filter((x) => x.id !== zone.id) }); setChoisie(null); }} className="btn-ghost min-h-11 text-erreur-texte">
              <Trash2 className="h-4 w-4" aria-hidden />
              {t("retirerZone")}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

/** Réglages : tolérances et barème. */
export function Reglages({ props, onChange }: EditorProps<PropsDocument>) {
  const t = useTranslations("studio.blocs.document");
  const tt = useTranslations("studio.blocs.trous");
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <span className="field-label">{tt("tolerances")}</span>
        <label className="flex min-h-11 items-center gap-2 text-sm text-ink-primary">
          <input type="checkbox" checked={props.majuscules} onChange={(e) => onChange({ ...props, majuscules: e.target.checked })} className="h-5 w-5 accent-[rgb(var(--vert))]" />
          {tt("respecterMajuscules")}
        </label>
        <label className="flex min-h-11 items-center gap-2 text-sm text-ink-primary">
          <input type="checkbox" checked={props.accents} onChange={(e) => onChange({ ...props, accents: e.target.checked })} className="h-5 w-5 accent-[rgb(var(--vert))]" />
          {tt("respecterAccents")}
        </label>
      </div>
      <label className="flex min-h-11 items-center gap-2 text-sm text-ink-primary">
        <input type="checkbox" checked={props.dessin} onChange={(e) => onChange({ ...props, dessin: e.target.checked })} className="h-5 w-5 accent-[rgb(var(--vert))]" />
        {t("autoriserDessin")}
      </label>
      <Champ libelle={t("bareme")} aide={t("baremeAide")}>
        <input type="number" min={0} max={100} value={props.bareme} onChange={(e) => onChange({ ...props, bareme: Math.max(0, Math.min(100, Math.round(Number(e.target.value) || 0))) })} className="input" />
      </Champ>
    </div>
  );
}
