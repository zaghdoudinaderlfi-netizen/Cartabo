"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { RoomEvent, type Room } from "livekit-client";
import {
  ArrowUpRight, ChevronLeft, ChevronRight, Circle, Download, Eraser, Hand, Highlighter, ImagePlus, Minus, PenLine, Plus, Square, StickyNote, Trash2, Undo2, X,
} from "lucide-react";
import { estProf } from "@/lib/livekit-regles";
import {
  appliquer, COULEURS, COULEURS_POSTIT, dessinerFond, dessinerTrait, ECHELLE, EPAISSEURS, estForme, FONDS, IMAGE_MAX, lireMessageTableau, messagePermis, PAGES_MAX, POINTS_MAX,
  RAPPORT, SUJET_TABLEAU, tableauVide, type EtatTableau, type Fond, type MessageTableau, type Point, type Postit, type Trait,
} from "@/lib/tableau-blanc";

// Tableau blanc : le prof écrit au stylet (ou au doigt, à la souris) ; dans la
// classe virtuelle, chaque trait part aux élèves pendant qu'il se dessine. Le
// prof peut donner le stylo à un élève, ouvrir les post-it de la classe, poser
// une photo ou un PDF sur une page pour écrire dessus. Un élève qui arrive
// reçoit tout le tableau. Hors salle (outil de classe), le même tableau sert
// au vidéoprojecteur. Rien n'est enregistré, sauf en image si le prof le demande.

export function useTableau({ prof }: { prof: boolean }) {
  const roomRef = useRef<Room | null>(null);
  const [ouvert, setOuvert] = useState(false);
  const [etat, setEtat] = useState<EtatTableau>(tableauVide);
  const [moi, setMoi] = useState<string>(prof ? "prof" : "");
  const ref = useRef({ ouvert, etat });
  useEffect(() => {
    ref.current = { ouvert, etat };
  }, [ouvert, etat]);

  const envoyer = useCallback(async (m: MessageTableau, a?: string[]) => {
    const room = roomRef.current;
    if (!room || room.state !== "connected") return;
    await room.localParticipant.sendText(JSON.stringify(m), { topic: SUJET_TABLEAU, ...(a ? { destinationIdentities: a } : {}) }).catch(() => undefined);
  }, []);

  const toutLeTableau = useCallback((ouvertAussi: boolean): Extract<MessageTableau, { t: "tout" }> => {
    const e = ref.current.etat;
    return { t: "tout", ouvert: ouvertAussi, page: e.page, fond: e.fond, pages: e.pages, notes: e.notes, images: e.images, stylo: e.stylo, postitsOuverts: e.postitsOuverts };
  }, []);

  const brancher = useCallback(
    (room: Room) => {
      roomRef.current = room;
      room.on(RoomEvent.Connected, () => setMoi(room.localParticipant.identity));
      room.registerTextStreamHandler(SUJET_TABLEAU, async (lecteur, info) => {
        const m = lireMessageTableau(await lecteur.readAll().catch(() => ""));
        if (!m) return;
        const duProf = estProf(info.identity);
        // Seul le prof ouvre, ferme et règle le tableau ; un élève n'envoie que ce que le prof lui a permis.
        if (!duProf && !messagePermis(m, { prof: false, identite: info.identity }, ref.current.etat)) return;
        if (m.t === "tout") {
          if (prof) return;
          setOuvert(m.ouvert);
        }
        setEtat((e) => appliquer(e, m));
      });
      if (prof) {
        room.on(RoomEvent.ParticipantConnected, (p) => {
          if (ref.current.ouvert) void envoyer(toutLeTableau(true), [p.identity]);
        });
        // Un élève qui a le stylo s'en va : le prof le reprend.
        room.on(RoomEvent.ParticipantDisconnected, (p) => {
          if (ref.current.etat.stylo === p.identity) {
            const m: MessageTableau = { t: "stylo", identite: null };
            setEtat((e) => appliquer(e, m));
            void envoyer(m);
          }
        });
      }
    },
    [prof, envoyer, toutLeTableau]
  );

  function ouvrir(valeur: boolean) {
    setOuvert(valeur);
    const tout = toutLeTableau(valeur);
    void envoyer(valeur ? tout : { ...tout, pages: [[]], notes: [[]], images: [null], stylo: null });
    if (!valeur && ref.current.etat.stylo) setEtat((e) => ({ ...e, stylo: null }));
  }
  /** Applique localement un changement et le transmet à la salle (si on en a le droit). */
  const agir = useCallback(
    (m: MessageTableau) => {
      if (!prof && !messagePermis(m, { prof: false, identite: roomRef.current?.localParticipant.identity ?? "" }, ref.current.etat)) return;
      setEtat((e) => appliquer(e, m));
      void envoyer(m);
    },
    [prof, envoyer]
  );

  const peutDessiner = prof || (!!moi && etat.stylo === moi);
  return { ouvert, etat, moi, peutDessiner, brancher, ouvrir, agir };
}

export type Tableau = ReturnType<typeof useTableau>;

type Outil = Trait["outil"];

/** Une image (photo, page de PDF) réduite pour voyager dans la salle : 1600 px de large au plus. */
async function versDataUrl(source: Blob): Promise<string | null> {
  const bitmap = await createImageBitmap(source).catch(() => null);
  if (!bitmap) return null;
  const k = Math.min(1, 1600 / bitmap.width);
  const c = document.createElement("canvas");
  c.width = Math.round(bitmap.width * k);
  c.height = Math.round(bitmap.height * k);
  c.getContext("2d")!.drawImage(bitmap, 0, 0, c.width, c.height);
  for (const qualite of [0.82, 0.65, 0.5]) {
    const url = c.toDataURL("image/jpeg", qualite);
    if (url.length <= IMAGE_MAX) return url;
  }
  return null;
}

/** Le tableau : la surface de dessin (16:9), les post-it et la barre d'outils. */
export function TableauBlanc({ tableau, prof, eleves = [], monNom = "", onFermer }: {
  tableau: Tableau;
  prof: boolean;
  /** Prof dans la salle : les élèves à qui donner le stylo. */
  eleves?: { identite: string; nom: string }[];
  /** Nom affiché sous les post-it de cet appareil. */
  monNom?: string;
  onFermer?: () => void;
}) {
  const t = useTranslations("classe.tableauBlanc");
  const { etat, agir, peutDessiner, moi } = tableau;
  const traits = useMemo(() => etat.pages[etat.page] ?? [], [etat.pages, etat.page]);
  const notes = useMemo(() => etat.notes[etat.page] ?? [], [etat.notes, etat.page]);
  const imageDeLaPage = etat.images[etat.page] ?? null;
  const cadre = useRef<HTMLDivElement>(null);
  const fondRef = useRef<HTMLCanvasElement>(null);
  const encreRef = useRef<HTMLCanvasElement>(null);
  const directRef = useRef<HTMLCanvasElement>(null);
  const fichierRef = useRef<HTMLInputElement>(null);
  const [largeurPx, setLargeurPx] = useState(0);
  const [outil, setOutil] = useState<Outil>("stylo");
  const [couleur, setCouleur] = useState<string>(COULEURS[0]);
  const [epaisseur, setEpaisseur] = useState<number>(EPAISSEURS[1]);
  const [image, setImage] = useState<HTMLImageElement | null>(null);
  const [chargement, setChargement] = useState(false);
  const [saisiePostit, setSaisiePostit] = useState<string | null>(null);
  const [glisse, setGlisse] = useState<{ id: string; x: number; y: number } | null>(null);
  const enCours = useRef<{ trait: Trait; envoyes: number; pointer: number } | null>(null);
  const styletVu = useRef(false);
  const mesTraits = useRef<string[]>([]);
  const limite = !prof;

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

  // L'image de la page, chargée une fois.
  useEffect(() => {
    if (!imageDeLaPage) return setImage(null);
    const img = new Image();
    img.onload = () => setImage(img);
    img.src = imageDeLaPage;
  }, [imageDeLaPage]);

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

  // Fond (et image), puis encre : tout est redessiné quand le tableau change.
  useEffect(() => {
    const f = preparer(fondRef.current);
    if (f) dessinerFond(f.ctx, etat.fond, f.l, imageDeLaPage ? image ?? undefined : undefined);
    const e = preparer(encreRef.current);
    if (!e) return;
    e.ctx.clearRect(0, 0, e.l, e.h);
    for (const tr of traits) dessinerTrait(e.ctx, tr, e.l);
    preparer(directRef.current);
  }, [traits, etat.fond, preparer, image, imageDeLaPage]);

  // Envoi régulier des points du trait en cours (la classe le voit se dessiner).
  useEffect(() => {
    if (!peutDessiner) return;
    const id = window.setInterval(() => {
      const c = enCours.current;
      if (!c || estForme(c.trait.outil) || c.trait.points.length <= c.envoyes) return;
      const nouveaux = c.trait.points.slice(c.envoyes, c.envoyes + 400);
      c.envoyes += nouveaux.length;
      agir({ t: "points", page: etat.page, id: c.trait.id, points: nouveaux });
    }, 60);
    return () => window.clearInterval(id);
  }, [peutDessiner, agir, etat.page]);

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
    if (!peutDessiner) return;
    if (e.pointerType === "pen") styletVu.current = true;
    // Le stylet est là : la paume posée sur l'écran ne dessine pas.
    if (styletVu.current && e.pointerType === "touch") return;
    if (e.button > 0 || enCours.current) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const tr: Trait = { id: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`, outil, couleur, epaisseur, points: [point(e)], ...(prof ? {} : { par: moi }) };
    enCours.current = { trait: tr, envoyes: 1, pointer: e.pointerId };
    if (!estForme(outil)) agir({ t: "trait", page: etat.page, trait: { ...tr, points: [...tr.points] } });
    dessinerEnDirect();
  }
  function bouger(e: React.PointerEvent<HTMLCanvasElement>) {
    const c = enCours.current;
    if (!c || c.pointer !== e.pointerId) return;
    if (estForme(c.trait.outil)) {
      // Une forme : seul le point d'arrivée change.
      c.trait.points = [c.trait.points[0], point(e)];
    } else {
      const evts = typeof e.nativeEvent.getCoalescedEvents === "function" ? e.nativeEvent.getCoalescedEvents() : [];
      for (const ev of evts.length ? evts : [e.nativeEvent]) if (c.trait.points.length < POINTS_MAX) c.trait.points.push(point(ev));
    }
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
    const id = [...traits].reverse().find((x) => mesTraits.current.includes(x.id))?.id ?? (prof ? traits[traits.length - 1]?.id : undefined);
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
    // Les post-it, dessinés sur l'image.
    for (const n of notes) {
      const x = (n.x / ECHELLE) * c.width;
      const y = (n.y / ECHELLE) * c.height;
      const w = c.width * 0.14;
      ctx.fillStyle = n.couleur;
      ctx.fillRect(x, y, w, w * 0.7);
      ctx.fillStyle = "#1b2a23";
      ctx.font = `${Math.round(w / 10)}px sans-serif`;
      ctx.fillText(n.texte.slice(0, 40), x + w * 0.06, y + w * 0.2, w * 0.88);
    }
    const a = document.createElement("a");
    a.download = `tableau-${new Date().toISOString().slice(0, 16).replace(/[:T]/g, "-")}-p${etat.page + 1}.png`;
    a.href = c.toDataURL("image/png");
    a.click();
  }

  /** Une photo sur la page ouverte, ou chaque page d'un PDF sur une page du tableau (10 au plus). */
  async function poserFichier(fichier: File) {
    setChargement(true);
    try {
      if (fichier.type === "application/pdf") {
        const { pagesDuPdf } = await import("@/lib/pages-de-document");
        const pages = await pagesDuPdf(fichier, Math.min(10, PAGES_MAX - etat.page));
        for (let i = 0; i < pages.length; i++) {
          const url = await versDataUrl(pages[i].blob);
          if (url) agir({ t: "image", page: etat.page + i, image: url });
        }
      } else {
        const url = await versDataUrl(fichier);
        if (url) agir({ t: "image", page: etat.page, image: url });
      }
    } finally {
      setChargement(false);
    }
  }

  function ajouterPostit(texte: string) {
    const propre = texte.trim().slice(0, 140);
    if (!propre) return;
    // Posés en grille, de gauche à droite, pour ne pas se recouvrir.
    const n = notes.length;
    const p: Postit = {
      id: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
      x: 300 + (n % 6) * 1550,
      y: 500 + (Math.floor(n / 6) % 6) * 1500,
      texte: propre,
      couleur: COULEURS_POSTIT[n % COULEURS_POSTIT.length],
      auteur: (monNom || t("vous")).slice(0, 80),
      par: moi || "prof",
    };
    agir({ t: "postit", page: etat.page, postit: p });
    setSaisiePostit(null);
  }

  // Prof : déplacer un post-it au doigt ou à la souris.
  function debutGlisse(e: React.PointerEvent<HTMLDivElement>, n: Postit) {
    if (!prof) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setGlisse({ id: n.id, x: n.x, y: n.y });
  }
  function bougerGlisse(e: React.PointerEvent<HTMLDivElement>) {
    if (!glisse || !encreRef.current) return;
    const r = encreRef.current.getBoundingClientRect();
    setGlisse({ ...glisse, x: Math.round(Math.min(0.88, Math.max(0, (e.clientX - r.left) / r.width - 0.05)) * ECHELLE), y: Math.round(Math.min(0.85, Math.max(0, (e.clientY - r.top) / r.height - 0.05)) * ECHELLE) });
  }
  function finGlisse() {
    if (!glisse) return;
    const n = notes.find((x) => x.id === glisse.id);
    if (n) agir({ t: "postit", page: etat.page, postit: { ...n, x: glisse.x, y: glisse.y } });
    setGlisse(null);
  }

  const bouton = (actif: boolean) => `flex h-11 min-w-11 items-center justify-center rounded-xl px-2 text-sm font-bold transition-colors ${actif ? "bg-vert text-craie" : "bg-white/10 text-white hover:bg-white/20"}`;
  const sep = <span className="mx-1 h-7 w-px bg-white/20" aria-hidden />;
  const OUTILS_AFFICHES: { o: Outil; icone: typeof PenLine }[] = [
    { o: "stylo", icone: PenLine },
    { o: "surligneur", icone: Highlighter },
    ...(prof ? [{ o: "gomme" as Outil, icone: Eraser }] : []),
    { o: "ligne", icone: Minus },
    { o: "fleche", icone: ArrowUpRight },
    { o: "rectangle", icone: Square },
    { o: "cercle", icone: Circle },
  ];
  const nomDuStylo = etat.stylo ? eleves.find((e) => e.identite === etat.stylo)?.nom : null;

  return (
    <div className="flex h-full min-h-0 w-full flex-col gap-2">
      {peutDessiner && (
        <div role="toolbar" aria-label={t("outils")} className="flex shrink-0 flex-wrap items-center gap-1.5 rounded-2xl bg-black/30 p-1.5">
          {OUTILS_AFFICHES.map(({ o, icone: Icone }) => (
            <button key={o} type="button" aria-pressed={outil === o} aria-label={t(o)} title={t(o)} onClick={() => setOutil(o)} className={bouton(outil === o)}><Icone className="h-5 w-5" aria-hidden /></button>
          ))}
          {sep}
          {COULEURS.map((c, i) => (
            <button key={c} type="button" aria-pressed={couleur === c} aria-label={t(`couleurs.${i}`)} title={t(`couleurs.${i}`)} onClick={() => { setCouleur(c); if (outil === "gomme") setOutil("stylo"); }} className={`flex h-11 w-11 items-center justify-center rounded-xl ${couleur === c ? "bg-white/25" : "hover:bg-white/10"}`}>
              <span className={`h-6 w-6 rounded-full ring-2 ${couleur === c ? "ring-white" : "ring-white/30"}`} style={{ background: c }} />
            </button>
          ))}
          {sep}
          {EPAISSEURS.map((ep, i) => (
            <button key={ep} type="button" aria-pressed={epaisseur === ep} aria-label={t(`epaisseurs.${i}`)} title={t(`epaisseurs.${i}`)} onClick={() => setEpaisseur(ep)} className={bouton(epaisseur === ep)}>
              <span className="rounded-full bg-current" style={{ width: 6 + i * 6, height: 2 + i * 3 }} />
            </button>
          ))}
          {sep}
          <button type="button" aria-label={t("annuler")} title={t("annuler")} onClick={annuler} disabled={traits.length === 0} className={`${bouton(false)} disabled:opacity-40`}><Undo2 className="h-5 w-5 rtl:-scale-x-100" aria-hidden /></button>
          {!limite && (
            <>
              <button type="button" aria-label={t("effacer")} title={t("effacer")} onClick={() => (traits.length > 0 || notes.length > 0 || imageDeLaPage) && window.confirm(t("confirmerEffacer")) && (agir({ t: "effacer", page: etat.page }), notes.forEach((n) => agir({ t: "retirerPostit", page: etat.page, id: n.id })), imageDeLaPage && agir({ t: "image", page: etat.page, image: null }))} className={bouton(false)}><Trash2 className="h-5 w-5" aria-hidden /></button>
              <select aria-label={t("fond")} value={etat.fond} onChange={(e) => allerA(etat.page, e.target.value as Fond)} className="h-11 rounded-xl bg-white/10 px-2 text-sm font-bold text-white [&>option]:text-encre">
                {FONDS.map((f) => <option key={f} value={f}>{t(`fonds.${f}`)}</option>)}
              </select>
              <button type="button" aria-label={t("poserDocument")} title={t("poserDocument")} onClick={() => fichierRef.current?.click()} disabled={chargement} className={`${bouton(false)} disabled:opacity-50`}><ImagePlus className="h-5 w-5" aria-hidden />{chargement && <span className="ms-1 text-xs">{t("chargement")}</span>}</button>
              <input ref={fichierRef} type="file" accept="image/*,application/pdf" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void poserFichier(f); }} />
              <button type="button" aria-pressed={etat.postitsOuverts} aria-label={t("postitsClasse")} title={t("postitsClasse")} onClick={() => agir({ t: "postits", ouverts: !etat.postitsOuverts })} className={bouton(etat.postitsOuverts)}><StickyNote className="h-5 w-5" aria-hidden /></button>
              {eleves.length > 0 && (
                <label className="flex h-11 items-center gap-1 rounded-xl bg-white/10 ps-2 text-sm font-bold text-white">
                  <Hand className="h-4 w-4" aria-hidden />
                  <span className="sr-only">{t("donnerStylo")}</span>
                  <select value={etat.stylo ?? ""} onChange={(e) => agir({ t: "stylo", identite: e.target.value || null })} className="h-11 max-w-40 rounded-xl bg-transparent pe-2 text-sm font-bold [&>option]:text-encre">
                    <option value="">{t("styloAuProf")}</option>
                    {eleves.map((e) => <option key={e.identite} value={e.identite}>{e.nom}</option>)}
                  </select>
                </label>
              )}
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
            </>
          )}
        </div>
      )}
      {/* Bandeaux : l'élève qui a le stylo, les post-it ouverts, qui écrit au tableau. */}
      <div className="flex shrink-0 flex-wrap items-center gap-2 text-sm">
        {!prof && <span className="text-xs font-semibold text-white/65">{t("vueEleve", { n: etat.page + 1, total: etat.pages.length })}</span>}
        {!prof && peutDessiner && <span role="status" className="rounded-xl bg-[#f4b93a] px-3 py-1.5 font-bold text-encre">{t("tuAsLeStylo")}</span>}
        {prof && nomDuStylo && <span role="status" className="rounded-xl bg-[#f4b93a] px-3 py-1.5 font-bold text-encre">{t("ecritAuTableau", { nom: nomDuStylo })}</span>}
        {etat.postitsOuverts && (
          saisiePostit === null ? (
            <button type="button" onClick={() => setSaisiePostit("")} className="flex min-h-10 items-center gap-1.5 rounded-xl bg-[#fde68a] px-3 font-bold text-encre"><StickyNote className="h-4 w-4" aria-hidden />{t("ajouterPostit")}</button>
          ) : (
            <form onSubmit={(e) => { e.preventDefault(); ajouterPostit(saisiePostit); }} className="flex flex-wrap items-center gap-2">
              <input autoFocus value={saisiePostit} onChange={(e) => setSaisiePostit(e.target.value)} maxLength={140} placeholder={t("textePostit")} aria-label={t("textePostit")} className="input min-h-10 w-64 max-w-full" dir="auto" />
              <button type="submit" className="min-h-10 rounded-xl bg-vert px-3 font-bold text-craie">{t("coller")}</button>
              <button type="button" onClick={() => setSaisiePostit(null)} className="min-h-10 rounded-xl bg-white/10 px-3 font-bold text-white">{t("annulerSaisie")}</button>
            </form>
          )
        )}
      </div>
      <div ref={cadre} className="flex min-h-0 flex-1 items-center justify-center">
        <div className="relative overflow-hidden rounded-xl shadow-flottante" style={{ width: largeurPx, height: largeurPx / RAPPORT }}>
          <canvas ref={fondRef} aria-hidden className="absolute inset-0 h-full w-full" />
          <canvas
            ref={encreRef}
            role="img"
            aria-label={t("surface")}
            className={`absolute inset-0 h-full w-full ${peutDessiner ? (outil === "gomme" ? "cursor-cell" : "cursor-crosshair") : ""}`}
            style={{ touchAction: peutDessiner ? "none" : "auto" }}
            onPointerDown={debut}
            onPointerMove={bouger}
            onPointerUp={fin}
            onPointerCancel={fin}
          />
          <canvas ref={directRef} aria-hidden className="pointer-events-none absolute inset-0 h-full w-full" />
          {notes.map((n) => {
            const pos = glisse?.id === n.id ? glisse : n;
            return (
              <div
                key={n.id}
                onPointerDown={(e) => debutGlisse(e, n)}
                onPointerMove={bougerGlisse}
                onPointerUp={finGlisse}
                className={`absolute flex w-[13%] flex-col gap-0.5 rounded-md p-1.5 text-encre shadow-md ${prof ? "cursor-grab touch-none" : ""}`}
                style={{ left: `${(pos.x / ECHELLE) * 100}%`, top: `${(pos.y / ECHELLE) * 100}%`, background: n.couleur, fontSize: Math.max(10, largeurPx / 95) }}
              >
                <span className="whitespace-pre-wrap break-words font-semibold leading-snug" dir="auto">{n.texte}</span>
                <span className="truncate text-[0.75em] opacity-70" dir="auto">{n.auteur}</span>
                {prof && (
                  <button type="button" onPointerDown={(e) => e.stopPropagation()} onClick={() => agir({ t: "retirerPostit", page: etat.page, id: n.id })} aria-label={t("retirerPostit", { auteur: n.auteur })} className="absolute -end-1.5 -top-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-encre text-xs text-white">✕</button>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
