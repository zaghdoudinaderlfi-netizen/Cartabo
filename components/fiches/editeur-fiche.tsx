"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { CheckSquare, CircleDot, MousePointer2, PaintBucket, RectangleEllipsis, Save, TextCursorInput, Trash2, type LucideIcon } from "lucide-react";
import { useToast } from "@/components/ui/toast";
import { COULEURS, LARGEUR, LONGUEUR_MAX_CHAMP, TEINTES, ZONES_MAX, type TypeDeZone, type Zone } from "@/lib/fiches-interactives-regles";
import { enregistrerZonesAction } from "@/app/(espace)/enseignant/fiches-actions";
import { Feuille, versUnites, type PageDeFeuille } from "./feuille";
import { Liens } from "./remplir-fiche";

const OUTILS: { type: TypeDeZone; icone: LucideIcon; taille: [number, number] }[] = [
  { type: "texte", icone: TextCursorInput, taille: [420, 130] },
  { type: "champ", icone: RectangleEllipsis, taille: [200, 46] },
  { type: "case", icone: CheckSquare, taille: [40, 40] },
  { type: "couleur", icone: PaintBucket, taille: [140, 140] },
  { type: "point", icone: CircleDot, taille: [34, 34] },
];
const TEINTE_DU_TYPE: Record<TypeDeZone, string> = { texte: "#2f6fd0", champ: "#7c4dc9", case: "#2f9e5b", couleur: "#ee8a1d", point: "#d93a2b" };
const nouvelId = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), (n) => "abcdefghijklmnopqrstuvwxyz0123456789"[n % 36]).join("");
const borner = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

type Geste =
  | { quoi: "tracer"; page: number; x0: number; y0: number; x: number; y: number }
  | { quoi: "deplacer"; id: string; dx: number; dy: number }
  | { quoi: "etirer"; id: string };

/**
 * Éditeur d'un document interactif : l'enseignant choisit un type de zone et la
 * trace sur le document (ou clique, pour une zone de taille courante), puis la
 * déplace, l'étire, lui donne une réponse attendue ou la supprime. Rien n'est
 * enregistré avant « Enregistrer les zones ».
 */
export function EditeurFiche({ ficheId, source, html, pages, zonesInitiales, gele }: { ficheId: string; source: string; html: string; pages: PageDeFeuille[]; zonesInitiales: Zone[]; gele: boolean }) {
  const t = useTranslations("fiches.editeur");
  const { addToast } = useToast();
  const [zones, setZones] = useState<Zone[]>(zonesInitiales);
  const [outil, setOutil] = useState<TypeDeZone | "choisir">("choisir");
  const [choisie, setChoisie] = useState<string | null>(null);
  const [geste, setGeste] = useState<Geste | null>(null);
  /** Point dont on choisit le partenaire attendu. */
  const [liaison, setLiaison] = useState<string | null>(null);
  const [modifie, setModifie] = useState(false);
  const [envoi, setEnvoi] = useState(false);
  const hauteurs = useRef<Record<number, number>>({});
  const selection = zones.find((z) => z.id === choisie) ?? null;

  useEffect(() => {
    if (!modifie) return;
    const prevenir = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", prevenir);
    return () => window.removeEventListener("beforeunload", prevenir);
  }, [modifie]);

  const changer = (id: string, f: (z: Zone) => Zone) => {
    setZones((liste) => liste.map((z) => (z.id === id ? f(z) : z)));
    setModifie(true);
  };
  const dansLaPage = (z: Zone): Zone => {
    const hauteur = hauteurs.current[z.page] ?? 100_000;
    const l = borner(z.l, 12, LARGEUR);
    const h = borner(z.h, 12, hauteur);
    return { ...z, l, h, x: borner(z.x, 0, LARGEUR - l), y: borner(z.y, 0, Math.max(0, hauteur - h)) };
  };

  function terminerTrace(g: Extract<Geste, { quoi: "tracer" }>) {
    if (outil === "choisir") return;
    if (zones.length >= ZONES_MAX) return addToast({ type: "error", message: t("plein", { n: ZONES_MAX }) });
    const [lDefaut, hDefaut] = OUTILS.find((o) => o.type === outil)!.taille;
    const trace = Math.abs(g.x - g.x0) > 14 && Math.abs(g.y - g.y0) > 14;
    const carre = outil === "case" || outil === "point";
    let zone: Zone = { id: nouvelId(), page: g.page, type: outil, x: Math.min(g.x0, g.x), y: Math.min(g.y0, g.y), l: Math.abs(g.x - g.x0), h: Math.abs(g.y - g.y0), attendu: "" };
    // Un simple clic, ou une case et un point (toujours carrés) : taille courante, centrée sur le clic.
    if (!trace || carre) zone = { ...zone, x: g.x0 - lDefaut / 2, y: g.y0 - hDefaut / 2, l: lDefaut, h: hDefaut };
    zone = dansLaPage(zone);
    setZones((liste) => [...liste, zone]);
    setChoisie(zone.id);
    setModifie(true);
    if (!carre) setOutil("choisir");
  }

  function bouger(e: React.PointerEvent, page: number) {
    if (!geste || geste.quoi === "tracer") return;
    const calque = (e.currentTarget as Element).closest("[data-calque]");
    if (!calque) return;
    const { x, y } = versUnites(e, calque);
    if (geste.quoi === "deplacer") changer(geste.id, (z) => dansLaPage({ ...z, page, x: x - geste.dx, y: y - geste.dy }));
    else changer(geste.id, (z) => (z.type === "case" || z.type === "point" ? dansLaPage({ ...z, l: Math.max(x - z.x, y - z.y), h: Math.max(x - z.x, y - z.y) }) : dansLaPage({ ...z, l: x - z.x, h: y - z.y })));
  }

  function cliquerZone(z: Zone) {
    // Choix du point à relier : un autre point du document.
    if (liaison && z.type === "point" && z.id !== liaison) {
      changer(liaison, (p) => ({ ...p, attendu: z.id }));
      // Un lien attendu se porte sur un seul des deux points.
      changer(z.id, (p) => (p.attendu === liaison ? { ...p, attendu: "" } : p));
      setLiaison(null);
      return;
    }
    setChoisie(z.id);
  }

  async function enregistrer() {
    setEnvoi(true);
    const resultat = await enregistrerZonesAction(ficheId, zones).catch(() => null);
    setEnvoi(false);
    if (!resultat) return addToast({ type: "error", message: t("echec") });
    addToast({ type: resultat.ok ? "success" : "error", message: resultat.message });
    if (resultat.ok) setModifie(false);
  }

  const supprimer = (id: string) => {
    setZones((liste) => liste.filter((z) => z.id !== id).map((z) => (z.attendu === id ? { ...z, attendu: "" } : z)));
    setChoisie(null);
    setModifie(true);
  };
  const liensAttendus = zones.filter((z) => z.type === "point" && z.attendu).map((z) => [z.id, z.attendu] as [string, string]);

  return (
    <div className="flex flex-col gap-4">
      <div className="card sticky top-16 z-20 flex flex-col gap-2 p-2 lg:top-2">
        <div className="flex flex-wrap items-center gap-2" role="toolbar" aria-label={t("outils")}>
          <button type="button" aria-pressed={outil === "choisir"} onClick={() => setOutil("choisir")} disabled={gele} className={outil === "choisir" ? "btn-primary" : "btn-secondary"}>
            <MousePointer2 className="h-4 w-4" aria-hidden />
            {t("choisir")}
          </button>
          {OUTILS.map(({ type, icone: Icone }) => (
            <button key={type} type="button" aria-pressed={outil === type} onClick={() => { setOutil(type); setLiaison(null); }} disabled={gele} className={outil === type ? "btn-primary" : "btn-secondary"}>
              <Icone className="h-4 w-4" style={outil === type ? undefined : { color: TEINTE_DU_TYPE[type] }} aria-hidden />
              {t(`type.${type}`)}
            </button>
          ))}
          <span className="ms-auto text-xs text-ink-secondary" role="status">{t(modifie ? "nonEnregistre" : "aJour", { n: zones.length })}</span>
          <button type="button" onClick={enregistrer} disabled={gele || envoi || !modifie} className="btn-primary">
            <Save className="h-4 w-4" aria-hidden />
            {t("enregistrer")}
          </button>
        </div>
        <p className="px-1 text-xs text-ink-secondary">{liaison ? t("aideLiaison") : outil === "choisir" ? t("aideChoisir") : t(`aide.${outil}`)}</p>

        {selection && (
          <div className="flex flex-wrap items-center gap-3 border-t border-space-border px-1 pt-2">
            <span className="text-sm font-bold text-ink-primary">{t(`type.${selection.type}`)}</span>
            {selection.type === "champ" && (
              <label className="flex min-w-0 flex-1 basis-64 items-center gap-2 text-sm text-ink-secondary">
                {t("attendu.champ")}
                <input value={selection.attendu} maxLength={LONGUEUR_MAX_CHAMP} onChange={(e) => changer(selection.id, (z) => ({ ...z, attendu: e.target.value }))} placeholder={t("attendu.champAide")} className="input min-w-0 flex-1" dir="auto" />
              </label>
            )}
            {selection.type === "case" && (
              <label className="flex items-center gap-2 text-sm text-ink-secondary">
                {t("attendu.case")}
                <select value={selection.attendu} onChange={(e) => changer(selection.id, (z) => ({ ...z, attendu: e.target.value }))} className="input w-auto">
                  <option value="">{t("attendu.libre")}</option>
                  <option value="oui">{t("attendu.cochee")}</option>
                  <option value="non">{t("attendu.vide")}</option>
                </select>
              </label>
            )}
            {selection.type === "couleur" && (
              <label className="flex items-center gap-2 text-sm text-ink-secondary">
                {t("attendu.couleur")}
                <select value={selection.attendu} onChange={(e) => changer(selection.id, (z) => ({ ...z, attendu: e.target.value }))} className="input w-auto">
                  <option value="">{t("attendu.libre")}</option>
                  {COULEURS.map((c) => (
                    <option key={c} value={c}>{t(`couleurs.${c}`)}</option>
                  ))}
                </select>
              </label>
            )}
            {selection.type === "point" && (
              <>
                <button type="button" onClick={() => setLiaison(liaison ? null : selection.id)} aria-pressed={liaison === selection.id} className="btn-secondary">{t(selection.attendu ? "attendu.changerLien" : "attendu.relier")}</button>
                {selection.attendu && <button type="button" onClick={() => changer(selection.id, (z) => ({ ...z, attendu: "" }))} className="btn-ghost">{t("attendu.retirerLien")}</button>}
              </>
            )}
            {selection.type === "texte" && <span className="text-sm text-ink-secondary">{t("attendu.texte")}</span>}
            <button type="button" onClick={() => supprimer(selection.id)} className="btn-danger ms-auto">
              <Trash2 className="h-4 w-4" aria-hidden />
              {t("supprimer")}
            </button>
          </div>
        )}
      </div>

      <Feuille
        source={source}
        html={html}
        pages={pages}
        texteImageAbsente={t("imageAbsente")}
        calque={(page, hauteur) => {
          hauteurs.current[page] = hauteur;
          const trace = geste?.quoi === "tracer" && geste.page === page ? geste : null;
          return (
            <>
              <Liens zones={zones} liens={liensAttendus} page={page} hauteur={hauteur} couleur="#d93a2b" />
              {zones.map((z) =>
                z.page !== page ? null : (
                  <div
                    key={z.id}
                    role="button"
                    tabIndex={0}
                    aria-label={t(`type.${z.type}`)}
                    aria-pressed={z.id === choisie}
                    onKeyDown={(e) => {
                      if (e.key === "Delete" || e.key === "Backspace") supprimer(z.id);
                      const pas = e.shiftKey ? 20 : 4;
                      const d = { ArrowLeft: [-pas, 0], ArrowRight: [pas, 0], ArrowUp: [0, -pas], ArrowDown: [0, pas] }[e.key];
                      if (d) {
                        e.preventDefault();
                        changer(z.id, (zz) => dansLaPage({ ...zz, x: zz.x + d[0], y: zz.y + d[1] }));
                      }
                    }}
                    onPointerDown={(e) => {
                      if (gele || outil !== "choisir") return;
                      e.stopPropagation();
                      cliquerZone(z);
                      if (liaison) return;
                      e.currentTarget.setPointerCapture(e.pointerId);
                      const calque = e.currentTarget.closest("[data-calque]")!;
                      const p = versUnites(e, calque);
                      setGeste({ quoi: "deplacer", id: z.id, dx: p.x - z.x, dy: p.y - z.y });
                    }}
                    onPointerMove={(e) => bouger(e, page)}
                    onPointerUp={() => setGeste(null)}
                    className={`absolute touch-none select-none border-2 ${z.type === "point" ? "rounded-full" : "rounded-md"} ${z.id === choisie ? "border-solid" : "border-dashed"} ${outil === "choisir" && !gele ? "cursor-move" : ""}`}
                    style={{ left: z.x, top: z.y, width: z.l, height: z.h, borderColor: TEINTE_DU_TYPE[z.type], background: `${z.type === "couleur" && z.attendu in TEINTES ? TEINTES[z.attendu as keyof typeof TEINTES] : TEINTE_DU_TYPE[z.type]}33`, outline: z.id === choisie ? `3px solid ${TEINTE_DU_TYPE[z.type]}55` : undefined }}
                  >
                    {z.type !== "point" && z.type !== "case" && <span className="pointer-events-none absolute start-1 top-0 truncate text-[15px] font-bold" style={{ color: TEINTE_DU_TYPE[z.type], maxWidth: z.l - 8 }}>{z.type === "champ" && z.attendu ? z.attendu : t(`type.${z.type}`)}</span>}
                    {z.type === "case" && z.attendu === "oui" && <span className="pointer-events-none absolute inset-0 flex items-center justify-center text-[26px] font-bold" style={{ color: TEINTE_DU_TYPE.case }}>✓</span>}
                    {z.id === choisie && !gele && outil === "choisir" && (
                      <span
                        aria-hidden
                        onPointerDown={(e) => {
                          e.stopPropagation();
                          e.currentTarget.setPointerCapture(e.pointerId);
                          setGeste({ quoi: "etirer", id: z.id });
                        }}
                        onPointerMove={(e) => bouger(e, page)}
                        onPointerUp={() => setGeste(null)}
                        className="absolute -bottom-3 -end-3 h-7 w-7 cursor-nwse-resize touch-none rounded-full border-2 border-white"
                        style={{ background: TEINTE_DU_TYPE[z.type] }}
                      />
                    )}
                  </div>
                )
              )}
              {trace && <div className="pointer-events-none absolute rounded-md border-2 border-dashed" style={{ left: Math.min(trace.x0, trace.x), top: Math.min(trace.y0, trace.y), width: Math.abs(trace.x - trace.x0), height: Math.abs(trace.y - trace.y0), borderColor: TEINTE_DU_TYPE[outil === "choisir" ? "texte" : outil] }} />}
              {/* Pose d'une zone : cette surface passe devant tout le reste tant qu'un type est choisi. */}
              {!gele && outil !== "choisir" && (
                <div
                  className="absolute left-0 top-0 cursor-crosshair touch-none"
                  style={{ width: LARGEUR, height: hauteur }}
                  onPointerDown={(e) => {
                    e.currentTarget.setPointerCapture(e.pointerId);
                    const p = versUnites(e, e.currentTarget);
                    setGeste({ quoi: "tracer", page, x0: p.x, y0: p.y, x: p.x, y: p.y });
                  }}
                  onPointerMove={(e) => {
                    if (geste?.quoi !== "tracer") return;
                    const p = versUnites(e, e.currentTarget);
                    setGeste({ ...geste, x: borner(p.x, 0, LARGEUR), y: borner(p.y, 0, hauteur) });
                  }}
                  onPointerUp={() => {
                    if (geste?.quoi === "tracer") terminerTrace(geste);
                    setGeste(null);
                  }}
                  onPointerCancel={() => setGeste(null)}
                />
              )}
              {/* Un clic dans le vide retire la sélection. */}
              {outil === "choisir" && <div className="absolute left-0 top-0 -z-10" style={{ width: LARGEUR, height: hauteur }} onPointerDown={() => { setChoisie(null); setLiaison(null); }} />}
            </>
          );
        }}
      />
    </div>
  );
}
