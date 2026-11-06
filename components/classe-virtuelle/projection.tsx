"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { RoomEvent, type Room } from "livekit-client";
import { ArrowLeft, ArrowRight, BarChart3, CheckCircle2, Eye, Lock, PencilRuler, Square, X } from "lucide-react";
import { estProf } from "@/lib/livekit-regles";
import {
  blocA, estQuestionEnDirect, lireMessage, messageDeLEleve, messageDuProf, resultatsQuestion, SUJET_PROJECTION, type MessageDeLEleve, type MessageDuProf,
} from "@/lib/direct-projection";
import type { BlocCours, ContenuCours } from "@/lib/studio/types";
import { ContenuLecture } from "@/components/studio/lecture/contenu";
import { enregistrerReponsesAction, projeterCoursAction } from "@/app/(espace)/enseignant/direct-actions";

// Classe virtuelle, phase 3 : le prof projette un cours du studio bloc par
// bloc ; l'écran des élèves suit. Il lance une question (QCM, vrai / faux) :
// chaque élève répond sur son appareil, sa réponse part vers le prof seul, les
// résultats s'affichent en direct chez le prof, qui peut ensuite montrer la
// bonne réponse à la classe. Tout passe par la salle (rien n'est enregistré).

export type CoursProjetable = { id: string; titre: string; matiere: string };
type Question = { blocId: string; ouverte: boolean };
type Projete = { titre: string; contenu: ContenuCours; medias: Record<string, string> };

export function useProjection({ prof, coursEnDirectId }: { prof: boolean; coursEnDirectId: string }) {
  const roomRef = useRef<Room | null>(null);
  // Prof : version complète (son écran) et version élèves (envoyée dans la salle).
  const [cours, setCours] = useState<Projete | null>(null);
  const [coursEleves, setCoursEleves] = useState<Projete | null>(null);
  const [bloc, setBloc] = useState(0);
  const [question, setQuestion] = useState<Question | null>(null);
  const [reponses, setReponses] = useState<Record<string, unknown>>({});
  const [corriges, setCorriges] = useState<Record<string, BlocCours>>({});
  const [mesReponses, setMesReponses] = useState<Record<string, unknown>>({});
  const [envoyee, setEnvoyee] = useState<string | null>(null);
  const [coursStudioId, setCoursStudioId] = useState<string | null>(null);
  const etat = useRef({ coursEleves, bloc, question, corriges });
  useEffect(() => {
    etat.current = { coursEleves, bloc, question, corriges };
  }, [coursEleves, bloc, question, corriges]);

  const envoyer = useCallback(async (message: MessageDuProf | MessageDeLEleve, destinataires?: string[]) => {
    const room = roomRef.current;
    if (!room || room.state !== "connected") return;
    await room.localParticipant.sendText(JSON.stringify(message), { topic: SUJET_PROJECTION, ...(destinataires ? { destinationIdentities: destinataires } : {}) }).catch(() => undefined);
  }, []);

  /** Prof : tout ce qu'un élève doit savoir pour rattraper la classe (arrivée en retard, reconnexion). */
  const rattraper = useCallback(
    async (identite?: string) => {
      const { coursEleves: c, bloc: b, question: q, corriges: k } = etat.current;
      if (!c) return;
      const a = identite ? [identite] : undefined;
      await envoyer({ t: "cours", titre: c.titre, contenu: c.contenu, medias: c.medias }, a);
      for (const corrige of Object.values(k)) await envoyer({ t: "corrige", bloc: corrige }, a);
      await envoyer({ t: "etat", bloc: b, question: q }, a);
    },
    [envoyer]
  );

  /** À appeler une fois la salle créée (avant la connexion). */
  const brancher = useCallback(
    (room: Room) => {
      roomRef.current = room;
      room.registerTextStreamHandler(SUJET_PROJECTION, async (lecteur, info) => {
        const texte = await lecteur.readAll().catch(() => "");
        if (prof) {
          const m = lireMessage(messageDeLEleve, texte);
          const q = etat.current.question;
          // Seule compte la dernière réponse de chaque élève, à la question ouverte.
          if (m && q?.ouverte && m.blocId === q.blocId && !estProf(info.identity)) setReponses((r) => ({ ...r, [info.identity]: m.reponse }));
          return;
        }
        // L'élève n'écoute que le prof.
        if (!estProf(info.identity)) return;
        const m = lireMessage(messageDuProf, texte);
        if (!m) return;
        if (m.t === "cours") {
          setCours({ titre: m.titre, contenu: m.contenu as ContenuCours, medias: m.medias });
          setCorriges({});
          setMesReponses({});
        } else if (m.t === "etat") {
          setBloc(m.bloc);
          setQuestion(m.question);
        } else if (m.t === "corrige") {
          setCorriges((k) => ({ ...k, [m.bloc.id]: m.bloc as BlocCours }));
        } else {
          setCours(null);
          setQuestion(null);
        }
      });
      if (prof) room.on(RoomEvent.ParticipantConnected, (p) => void rattraper(p.identity));
    },
    [prof, rattraper]
  );

  const diffuser = useCallback((b: number, q: Question | null) => void envoyer({ t: "etat", bloc: b, question: q }), [envoyer]);

  // ── Actions du prof ──
  async function projeter(coursStudioId: string): Promise<boolean> {
    const c = await projeterCoursAction(coursEnDirectId, coursStudioId);
    if (!c || c.contenu.length === 0) return false;
    const titre = c.titre;
    setCoursStudioId(c.id);
    setCours({ titre, contenu: c.contenu, medias: c.medias });
    const eleves = { titre, contenu: c.contenuEleves, medias: c.medias };
    setCoursEleves(eleves);
    setBloc(0);
    setQuestion(null);
    setReponses({});
    setCorriges({});
    etat.current = { coursEleves: eleves, bloc: 0, question: null, corriges: {} };
    await rattraper();
    return true;
  }
  function aller(indice: number) {
    if (!cours) return;
    const b = Math.min(Math.max(0, indice), cours.contenu.length - 1);
    setBloc(b);
    setQuestion(null);
    setReponses({});
    diffuser(b, null);
  }
  function lancer() {
    const courant = cours && blocA(cours.contenu, bloc);
    if (!courant) return;
    const q = { blocId: courant.id, ouverte: true };
    setQuestion(q);
    setReponses({});
    diffuser(bloc, q);
  }
  function fermer() {
    if (!question) return;
    const q = { ...question, ouverte: false };
    setQuestion(q);
    diffuser(bloc, q);
    // La dernière réponse de chaque élève est conservée (bilan du cours, suivi de la classe).
    if (coursStudioId && Object.keys(reponses).length > 0) void enregistrerReponsesAction(coursEnDirectId, coursStudioId, q.blocId, reponses);
  }
  function montrerReponse() {
    const courant = cours && blocA(cours.contenu, bloc);
    if (!courant) return;
    setCorriges((k) => ({ ...k, [courant.id]: courant }));
    void envoyer({ t: "corrige", bloc: courant });
  }
  function arreter() {
    setCours(null);
    setCoursEleves(null);
    setQuestion(null);
    void envoyer({ t: "fin" });
  }

  // ── Élève : sa réponse part vers le prof seul, la dernière remplace les précédentes ──
  const minuterie = useRef<number | null>(null);
  function repondre(blocId: string, reponse: unknown) {
    setMesReponses((r) => ({ ...r, [blocId]: reponse }));
    setEnvoyee(null);
    if (minuterie.current) window.clearTimeout(minuterie.current);
    minuterie.current = window.setTimeout(async () => {
      const leProf = [...(roomRef.current?.remoteParticipants.values() ?? [])].find((p) => estProf(p.identity));
      if (!leProf) return;
      await envoyer({ t: "reponse", blocId, reponse }, [leProf.identity]);
      setEnvoyee(blocId);
    }, 400);
  }

  return { cours, bloc, question, reponses, corriges, mesReponses, envoyee, brancher, projeter, aller, lancer, fermer, montrerReponse, arreter, repondre };
}

export type Projection = ReturnType<typeof useProjection>;

/** Le bloc projeté, au centre de la salle ; chez le prof, la navigation, la question et ses résultats. */
export function SceneProjection({ projection: p, prof, langue, presents }: { projection: Projection; prof: boolean; langue: "fr" | "ar"; presents: number }) {
  const t = useTranslations("classe");
  const cours = p.cours!;
  const courant = blocA(cours.contenu, p.bloc);
  const visibles = useMemo(() => new Set(courant ? [courant.id] : []), [courant]);
  // Chez l'élève, un bloc corrigé par le prof remplace sa version sans réponse.
  const contenu = useMemo(() => (prof ? cours.contenu : cours.contenu.map((b) => p.corriges[b.id] ?? b)), [prof, cours.contenu, p.corriges]);
  const questionIci = p.question && courant && p.question.blocId === courant.id ? p.question : null;
  const resultats = prof && questionIci && courant ? resultatsQuestion(courant, p.reponses) : null;
  const peutRepondre = !prof && !!questionIci?.ouverte && !p.corriges[courant?.id ?? ""];

  if (!courant) return null;
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-white/65">
        <span className="truncate" dir="auto">{cours.titre}</span>
        <span aria-hidden>·</span>
        <span>{t("blocN", { n: p.bloc + 1, total: cours.contenu.length })}</span>
        {!prof && <span className="rounded-full bg-white/10 px-2 py-0.5">{t("suitLeProf")}</span>}
      </div>
      {peutRepondre && <p role="status" className="rounded-xl bg-[#f4b93a] px-4 py-2 text-sm font-bold text-encre">{t("repondsMaintenant")}</p>}
      {!prof && questionIci && !questionIci.ouverte && !p.corriges[courant.id] && <p role="status" className="rounded-xl bg-white/10 px-4 py-2 text-sm font-bold">{t("projection.questionFermee")}</p>}
      <article className="rounded-2xl bg-space-surface p-5 text-ink-primary shadow-flottante sm:p-8" lang={langue} aria-live={prof ? undefined : "polite"}>
        <ContenuLecture
          contenu={contenu}
          langue={langue}
          medias={cours.medias}
          reponses={prof ? {} : p.mesReponses}
          onReponse={peutRepondre ? p.repondre : undefined}
          corrige={!prof && !!p.corriges[courant.id]}
          visibles={visibles}
        />
      </article>
      {!prof && p.envoyee === courant.id && <p role="status" className="flex items-center gap-1.5 text-sm font-bold text-[#7fd1a8]"><CheckCircle2 className="h-4 w-4" aria-hidden />{t("projection.envoyee")}</p>}

      {prof && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <button type="button" onClick={() => p.aller(p.bloc - 1)} disabled={p.bloc === 0} className="flex min-h-11 items-center gap-1.5 rounded-xl bg-white/10 px-4 text-sm font-bold hover:bg-white/20 disabled:opacity-40"><ArrowLeft className="h-4 w-4 rtl:-scale-x-100" aria-hidden />{t("precedent")}</button>
            <div className="flex flex-wrap gap-2">
              {estQuestionEnDirect(courant) && !questionIci && (
                <button type="button" onClick={p.lancer} className="flex min-h-11 items-center gap-1.5 rounded-xl bg-[#f4b93a] px-4 text-sm font-bold text-encre hover:bg-[#e8ac27]"><BarChart3 className="h-4 w-4" aria-hidden />{t("lancerQuestion")}</button>
              )}
              {questionIci?.ouverte && (
                <button type="button" onClick={p.fermer} className="flex min-h-11 items-center gap-1.5 rounded-xl bg-white/15 px-4 text-sm font-bold hover:bg-white/25"><Lock className="h-4 w-4" aria-hidden />{t("projection.fermer")}</button>
              )}
              {questionIci && !questionIci.ouverte && !p.corriges[courant.id] && (
                <button type="button" onClick={p.montrerReponse} className="flex min-h-11 items-center gap-1.5 rounded-xl bg-white/15 px-4 text-sm font-bold hover:bg-white/25"><Eye className="h-4 w-4" aria-hidden />{t("projection.montrer")}</button>
              )}
            </div>
            <button type="button" onClick={() => p.aller(p.bloc + 1)} disabled={p.bloc === cours.contenu.length - 1} className="flex min-h-11 items-center gap-1.5 rounded-xl bg-vert px-4 text-sm font-bold text-craie hover:bg-vert/90 disabled:opacity-40">{t("suivant")}<ArrowRight className="h-4 w-4 rtl:-scale-x-100" aria-hidden /></button>
          </div>
          {resultats && (
            <section aria-label={t("onglets.question")} aria-live="polite" className="flex flex-col gap-3 rounded-2xl bg-space-surface p-4 text-ink-primary">
              <p className="text-sm font-bold">{t("reponsesRecues", { n: resultats.recues, total: presents })} · {t("projection.justes", { n: resultats.justes })}</p>
              <div className="h-2 overflow-hidden rounded-full bg-space-surface2"><div className="h-full bg-vert transition-all" style={{ width: `${(resultats.recues / Math.max(1, presents)) * 100}%` }} /></div>
              {resultats.choix.map((c) => (
                <div key={c.id} className="flex flex-col gap-1">
                  <div className="flex items-center justify-between text-sm"><span className={`font-semibold ${c.correct ? "text-vert" : ""}`} dir="auto">{c.id === "vrai" || c.id === "faux" ? t(`projection.${c.id}`) : c.texte}{c.correct ? " ✓" : ""}</span><span className="text-ink-muted">{c.n}</span></div>
                  <div className="h-3 overflow-hidden rounded-full bg-space-surface2"><div className={`h-full rounded-full transition-all ${c.correct ? "bg-vert" : "bg-[#f4b93a]"}`} style={{ width: `${(c.n / Math.max(1, resultats.recues)) * 100}%` }} /></div>
                </div>
              ))}
            </section>
          )}
        </>
      )}
    </div>
  );
}

/** Choisir le cours du studio à projeter (ou arrêter la projection). */
export function ChoixDuCours({ cours, projection, onFermer }: { cours: CoursProjetable[]; projection: Projection; onFermer: () => void }) {
  const t = useTranslations("classe.projection");
  const [enCours, setEnCours] = useState<string | null>(null);
  const [erreur, setErreur] = useState(false);
  const fermer = useRef<HTMLButtonElement>(null);
  useEffect(() => fermer.current?.focus(), []);
  useEffect(() => {
    const echap = (e: KeyboardEvent) => e.key === "Escape" && onFermer();
    window.addEventListener("keydown", echap);
    return () => window.removeEventListener("keydown", echap);
  }, [onFermer]);
  async function choisir(id: string) {
    setEnCours(id);
    setErreur(false);
    const ok = await projection.projeter(id);
    setEnCours(null);
    if (ok) onFermer();
    else setErreur(true);
  }
  return (
    <div className="fixed inset-0 z-30 flex items-end justify-center bg-black/60 p-0 sm:items-center sm:p-4" onClick={onFermer}>
      <div role="dialog" aria-modal="true" aria-labelledby="choix-cours-titre" onClick={(e) => e.stopPropagation()} className="flex max-h-[85vh] w-full max-w-lg flex-col rounded-t-3xl bg-space-surface text-ink-primary shadow-flottante sm:rounded-3xl">
        <div className="flex items-center gap-2 border-b border-space-border p-4">
          <PencilRuler className="h-5 w-5 text-vert" aria-hidden />
          <h2 id="choix-cours-titre" className="flex-1 font-heading text-lg font-extrabold">{t("choisir")}</h2>
          <button ref={fermer} type="button" onClick={onFermer} aria-label={t("fermerFenetre")} className="flex h-10 w-10 items-center justify-center rounded-lg hover:bg-space-surface2"><X className="h-5 w-5" aria-hidden /></button>
        </div>
        <p className="px-4 pt-3 text-sm text-ink-secondary">{t("aide")}</p>
        {erreur && <p role="alert" className="px-4 pt-2 text-sm font-bold text-erreur-texte">{t("erreur")}</p>}
        <ul className="flex min-h-0 flex-1 flex-col overflow-y-auto p-2">
          {cours.length === 0 && <li className="p-3 text-sm text-ink-secondary">{t("aucun")}</li>}
          {cours.map((c) => (
            <li key={c.id}>
              <button type="button" disabled={!!enCours} onClick={() => choisir(c.id)} className="flex min-h-14 w-full flex-col items-start justify-center rounded-xl px-3 py-2 text-start hover:bg-sauge/60 disabled:opacity-60">
                <span className="font-bold" dir="auto">{c.titre}</span>
                <span className="text-xs text-ink-secondary">{enCours === c.id ? t("chargement") : c.matiere}</span>
              </button>
            </li>
          ))}
        </ul>
        {projection.cours && (
          <div className="border-t border-space-border p-3">
            <button type="button" onClick={() => { projection.arreter(); onFermer(); }} className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-space-surface2 px-4 text-sm font-bold hover:bg-sauge/60"><Square className="h-4 w-4" aria-hidden />{t("arreter")}</button>
          </div>
        )}
      </div>
    </div>
  );
}
