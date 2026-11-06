"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { RoomEvent, type Room } from "livekit-client";
import { ChevronLeft, ChevronRight, Download, Eraser, Highlighter, PenLine, Plus, Trash2, Undo2, X } from "lucide-react";
import { estProf } from "@/lib/livekit-regles";
import {
  appliquer, COULEURS, dessinerFond, dessinerTrait, ECHELLE, EPAISSEURS, FONDS, lireMessageTableau, PAGES_MAX, POINTS_MAX, RAPPORT, SUJET_TABLEAU, tableauVide,
  type EtatTableau, type Fond, type MessageTableau, type Point, type Trait,
} from "@/lib/tableau-blanc";

// Tableau blanc : le prof écrit au stylet (ou au doigt, à la souris) ; dans la
// classe virtuelle, chaque trait part aux élèves pendant qu'il se dessine. Un
// élève qui arrive reçoit tout le tableau. Hors salle (outil de classe), le
// même tableau sert au vidéoprojecteur. Rien n'est enregistré, sauf en image
// si le prof le demande.

export function useTableau({ prof }: { prof: boolean }) {
  const roomRef = useRef<Room | null>(null);
  const [ouvert, setOuvert] = useState(false);
  const [etat, setEtat] = useState<EtatTableau>(tableauVide);
  const ref = useRef({ ouvert, etat });
  useEffect(() => {
    ref.current = { ouvert, etat };
  }, [ouvert, etat]);

  const envoyer = useCallback(async (m: MessageTableau, a?: string[]) => {
    const room = roomRef.current;
    if (!prof || !room || room.state !== "connected") return;
    await room.localParticipant.sendText(JSON.stringify(m), { topic: SUJET_TABLEAU, ...(a ? { destinationIdentities: a } : {}) }).catch(() => undefined);
  }, [prof]);

  const brancher = useCallback(
    (room: Room) => {
      roomRef.current = room;
      room.registerTextStreamHandler(SUJET_TABLEAU, async (lecteur, info) => {
        if (prof || !estProf(info.identity)) return;
        const m = lireMessageTableau(await lecteur.readAll().catch(() => ""));
        if (!m) return;
        if (m.t === "tout") setOuvert(m.ouvert);
        setEtat((e) => appliquer(e, m));
      });
      if (prof) {
        room.on(RoomEvent.ParticipantConnected, (p) => {
          const { ouvert: o, etat: e } = ref.current;
          if (o) void envoyer({ t: "tout", ouvert: true, page: e.page, fond: e.fond, pages: e.pages }, [p.identity]);
        });
      }
    },
    [prof, envoyer]
  );

  function ouvrir(valeur: boolean) {
    setOuvert(valeur);
    const e = ref.current.etat;
    void envoyer({ t: "tout", ouvert: valeur, page: e.page, fond: e.fond, pages: valeur ? e.pages : [[]] });
  }
  /** Applique localement un changement du prof et le transmet à la salle. */
  const agir = useCallback(
    (m: MessageTableau) => {
      setEtat((e) => appliquer(e, m));
      void envoyer(m);
    },
    [envoyer]
  );

  return { ouvert, etat, brancher, ouvrir, agir };
}

export type Tableau = ReturnType<typeof useTableau>;

type Outil = Trait["outil"];

/** Le tableau : la surface de dessin (16:9) et, pour le prof, la barre d'outils. */
export function TableauBlanc({ tableau, editable, onFermer }: { tableau: Tableau; editable: boolean; onFermer?: () => void }) {
  const t = useTranslations("classe.tableauBlanc");
  const { etat, agir } = tableau;
  const traits = useMemo(() => etat.pages[etat.page] ?? [], [etat.pages, etat.page]);
  const cadre = useRef<HTMLDivElement>(null);
  const fondRef = useRef<HTMLCanvasElement>(null);
  const encreRef = useRef<HTMLCanvasElement>(null);
  const directRef = useRef<HTMLCanvasElement>(null);
  const [largeurPx, setLargeurPx] = useState(0);
  const [outil, setOutil] = useState<Outil>("stylo");
  const [couleur, setCouleur] = useState<string>(COULEURS[0]);
  const [epaisseur, setEpaisseur] = useState<number>(EPAISSEURS[1]);
  const enCours = useRef<{ trait: Trait; envoyes: number; pointer: number } | null>(null);
  const styletVu = useRef(false);
  const mesTraits = useRef<string[]>([]);

  // Le tableau occupe la plus grande surface 16:9 possible dans son cadre.
  useLayoutEffect(() => {
    const el = cadre.current;
    if (!el) return;
    const mesurer = () => setLargeurPx(Math.floor(Math.min(el.clientWidth, el.clientHeight * RAPPORT)));
    mesurer();
    const obs = new ResizeObserver(mesurer);
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  const preparer = useCallback((c: HTMLCanvasElement | null) => {
    if (!c || !largeurPx) return null;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const l = Math.round(largeurPx * dpr);
    const h = Math.round(l / RAPPORT);
    if (c.width !== l || c.height !== h) {
      c.width = l;
      c.height = h;
    }
    const ctx = c.getContext("2d");
    return ctx ? { ctx, l, h } : null;
  }, [largeurPx]);

  // Fond, puis encre : tout est redessiné quand le tableau change.
  useEffect(() => {
    const f = preparer(fondRef.current);
    if (f) dessinerFond(f.ctx, etat.fond, f.l);
    const e = preparer(encreRef.current);
    if (!e) return;
    e.ctx.clearRect(0, 0, e.l, e.h);
    for (const tr of traits) dessinerTrait(e.ctx, tr, e.l);
    preparer(directRef.current);
  }, [traits, etat.fond, preparer]);

  // Envoi régulier des points du trait en cours (les élèves le voient se dessiner).
  useEffect(() => {
    if (!editable) return;
    const id = window.setInterval(() => {
      const c = enCours.current;
      if (!c || c.trait.points.length <= c.envoyes) return;
      const nouveaux = c.trait.points.slice(c.envoyes, c.envoyes + 400);
      c.envoyes += nouveaux.length;
      agir({ t: "points", page: etat.page, id: c.trait.id, points: nouveaux });
    }, 60);
    return () => window.clearInterval(id);
  }, [editable, agir, etat.page]);

  function point(e: React.PointerEvent | PointerEvent): Point {
    const r = encreRef.current!.getBoundingClientRect();
    const x = Math.round(Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)) * ECHELLE);
    const y = Math.round(Math.min(1, Math.max(0, (e.clientY - r.top) / r.height)) * ECHELLE);
    return [x, y, e.pointerType === "pen" ? Math.round((e.pressure || 0.5) * 100) : 0];
  }

  function dessinerEnDirect() {
    const c = enCours.current;
    if (!c) return;
    if (c.trait.outil === "gomme") {
      // La gomme agit tout de suite sur l'encre.
      const e = preparer(encreRef.current);
      if (e) dessinerTrait(e.ctx, { ...c.trait, points: c.trait.points.slice(-3) }, e.l);
      return;
    }
    const d = preparer(directRef.current);
    if (!d) return;
    d.ctx.clearRect(0, 0, d.l, d.h);
    dessinerTrait(d.ctx, c.trait, d.l);
  }

  function debut(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!editable) return;
    if (e.pointerType === "pen") styletVu.current = true;
    // Le stylet est là : la paume posée sur l'écran ne dessine pas.
    if (styletVu.current && e.pointerType === "touch") return;
    if (e.button > 0 || enCours.current) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const tr: Trait = { id: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`, outil, couleur, epaisseur, points: [point(e)] };
    enCours.current = { trait: tr, envoyes: 1, pointer: e.pointerId };
    agir({ t: "trait", page: etat.page, trait: { ...tr, points: [...tr.points] } });
    dessinerEnDirect();
  }
  function bouger(e: React.PointerEvent<HTMLCanvasElement>) {
    const c = enCours.current;
    if (!c || c.pointer !== e.pointerId) return;
    const evts = typeof e.nativeEvent.getCoalescedEvents === "function" ? e.nativeEvent.getCoalescedEvents() : [];
    for (const ev of evts.length ? evts : [e.nativeEvent]) if (c.trait.points.length < POINTS_MAX) c.trait.points.push(point(ev));
    dessinerEnDirect();
  }
  function fin(e: React.PointerEvent<HTMLCanvasElement>) {
    const c = enCours.current;
    if (!c || c.pointer !== e.pointerId) return;
    enCours.current = null;
    mesTraits.current.push(c.trait.id);
    // Le trait complet remplace la version envoyée morceau par morceau.
    agir({ t: "trait", page: etat.page, trait: c.trait });
    const d = preparer(directRef.current);
    d?.ctx.clearRect(0, 0, d.l, d.h);
  }

  function annuler() {
    const id = [...traits].reverse().find((x) => mesTraits.current.includes(x.id))?.id ?? traits[traits.length - 1]?.id;
    if (id) agir({ t: "retirer", page: etat.page, id });
  }
  function allerA(page: number, fond: Fond = etat.fond) {
    agir({ t: "page", page, fond });
  }
  function enregistrer() {
    const f = fondRef.current;
    const e = encreRef.current;
    if (!f || !e) return;
    const c = document.createElement("canvas");
    c.width = f.width;
    c.height = f.height;
    const ctx = c.getContext("2d")!;
    ctx.drawImage(f, 0, 0);
    ctx.drawImage(e, 0, 0);
    const a = document.createElement("a");
    a.download = `tableau-${new Date().toISOString().slice(0, 16).replace(/[:T]/g, "-")}-p${etat.page + 1}.png`;
    a.href = c.toDataURL("image/png");
    a.click();
  }

  const bouton = (actif: boolean) => `flex h-11 min-w-11 items-center justify-center rounded-xl px-2 text-sm font-bold transition-colors ${actif ? "bg-vert text-craie" : "bg-white/10 text-white hover:bg-white/20"}`;

  return (
    <div className="flex h-full min-h-0 w-full flex-col gap-2">
      {editable && (
        <div role="toolbar" aria-label={t("outils")} className="flex shrink-0 flex-wrap items-center gap-1.5 rounded-2xl bg-black/30 p-1.5">
          <button type="button" aria-pressed={outil === "stylo"} aria-label={t("stylo")} title={t("stylo")} onClick={() => setOutil("stylo")} className={bouton(outil === "stylo")}><PenLine className="h-5 w-5" aria-hidden /></button>
          <button type="button" aria-pressed={outil === "surligneur"} aria-label={t("surligneur")} title={t("surligneur")} onClick={() => setOutil("surligneur")} className={bouton(outil === "surligneur")}><Highlighter className="h-5 w-5" aria-hidden /></button>
          <button type="button" aria-pressed={outil === "gomme"} aria-label={t("gomme")} title={t("gomme")} onClick={() => setOutil("gomme")} className={bouton(outil === "gomme")}><Eraser className="h-5 w-5" aria-hidden /></button>
          <span className="mx-1 h-7 w-px bg-white/20" aria-hidden />
          {COULEURS.map((c, i) => (
            <button key={c} type="button" aria-pressed={couleur === c} aria-label={t(`couleurs.${i}`)} title={t(`couleurs.${i}`)} onClick={() => { setCouleur(c); if (outil === "gomme") setOutil("stylo"); }} className={`flex h-11 w-11 items-center justify-center rounded-xl ${couleur === c ? "bg-white/25" : "hover:bg-white/10"}`}>
              <span className={`h-6 w-6 rounded-full ring-2 ${couleur === c ? "ring-white" : "ring-white/30"}`} style={{ background: c }} />
            </button>
          ))}
          <span className="mx-1 h-7 w-px bg-white/20" aria-hidden />
          {EPAISSEURS.map((ep, i) => (
            <button key={ep} type="button" aria-pressed={epaisseur === ep} aria-label={t(`epaisseurs.${i}`)} title={t(`epaisseurs.${i}`)} onClick={() => setEpaisseur(ep)} className={bouton(epaisseur === ep)}>
              <span className="rounded-full bg-current" style={{ width: 6 + i * 6, height: 2 + i * 3 }} />
            </button>
          ))}
          <span className="mx-1 h-7 w-px bg-white/20" aria-hidden />
          <button type="button" aria-label={t("annuler")} title={t("annuler")} onClick={annuler} disabled={traits.length === 0} className={`${bouton(false)} disabled:opacity-40`}><Undo2 className="h-5 w-5 rtl:-scale-x-100" aria-hidden /></button>
          <button type="button" aria-label={t("effacer")} title={t("effacer")} onClick={() => traits.length > 0 && window.confirm(t("confirmerEffacer")) && agir({ t: "effacer", page: etat.page })} className={bouton(false)}><Trash2 className="h-5 w-5" aria-hidden /></button>
          <select aria-label={t("fond")} value={etat.fond} onChange={(e) => allerA(etat.page, e.target.value as Fond)} className="h-11 rounded-xl bg-white/10 px-2 text-sm font-bold text-white [&>option]:text-encre">
            {FONDS.map((f) => <option key={f} value={f}>{t(`fonds.${f}`)}</option>)}
          </select>
          <span className="flex-1" />
          <button type="button" aria-label={t("pagePrecedente")} title={t("pagePrecedente")} onClick={() => allerA(etat.page - 1)} disabled={etat.page === 0} className={`${bouton(false)} disabled:opacity-40`}><ChevronLeft className="h-5 w-5 rtl:-scale-x-100" aria-hidden /></button>
          <span className="px-1 text-sm font-bold text-white" aria-live="polite">{t("page", { n: etat.page + 1, total: etat.pages.length })}</span>
          {etat.page < etat.pages.length - 1 ? (
            <button type="button" aria-label={t("pageSuivante")} title={t("pageSuivante")} onClick={() => allerA(etat.page + 1)} className={bouton(false)}><ChevronRight className="h-5 w-5 rtl:-scale-x-100" aria-hidden /></button>
          ) : (
            <button type="button" aria-label={t("nouvellePage")} title={t("nouvellePage")} onClick={() => allerA(etat.pages.length)} disabled={etat.pages.length >= PAGES_MAX} className={`${bouton(false)} disabled:opacity-40`}><Plus className="h-5 w-5" aria-hidden /></button>
          )}
          <button type="button" aria-label={t("enregistrer")} title={t("enregistrer")} onClick={enregistrer} className={bouton(false)}><Download className="h-5 w-5" aria-hidden /></button>
          {onFermer && <button type="button" onClick={onFermer} className="flex h-11 items-center gap-1.5 rounded-xl bg-white/10 px-3 text-sm font-bold text-white hover:bg-white/20"><X className="h-4 w-4" aria-hidden />{t("fermer")}</button>}
        </div>
      )}
      {!editable && <p className="shrink-0 text-xs font-semibold text-white/65">{t("vueEleve", { n: etat.page + 1, total: etat.pages.length })}</p>}
      <div ref={cadre} className="flex min-h-0 flex-1 items-center justify-center">
        <div className="relative overflow-hidden rounded-xl shadow-flottante" style={{ width: largeurPx, height: largeurPx / RAPPORT }}>
          <canvas ref={fondRef} aria-hidden className="absolute inset-0 h-full w-full" />
          <canvas
            ref={encreRef}
            role="img"
            aria-label={t("surface")}
            className={`absolute inset-0 h-full w-full ${editable ? (outil === "gomme" ? "cursor-cell" : "cursor-crosshair") : ""}`}
            style={{ touchAction: editable ? "none" : "auto" }}
            onPointerDown={debut}
            onPointerMove={bouger}
            onPointerUp={fin}
            onPointerCancel={fin}
          />
          <canvas ref={directRef} aria-hidden className="pointer-events-none absolute inset-0 h-full w-full" />
        </div>
      </div>
    </div>
  );
}
