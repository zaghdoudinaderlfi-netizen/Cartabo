"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import {
  ArrowLeft, ArrowRight, BarChart3, ChevronLeft, Hand, Headphones, LogOut, MessageSquare, Mic, MicOff, MonitorUp, PenLine, Radio, Send, Signal, Users, Video, VideoOff, X,
} from "lucide-react";
import type { ContenuCours } from "@/lib/studio/types";
import { ContenuLecture } from "@/components/studio/lecture/contenu";

// Classe virtuelle : un cours du studio fait en direct. Le prof avance bloc par
// bloc, l'écran des élèves suit ; la vidéo est un appoint (vignettes), le cours
// est au centre. PHASE 1 : interface seule, avec des élèves fictifs (`demo`) —
// la vidéo (LiveKit) arrive en phase 2, à la place des vignettes illustrées.

export type ParticipantClasse = { id: string; prenom: string; micro: boolean; camera: boolean; main: boolean; reseau: "bon" | "moyen" | "faible"; audioSeul?: boolean };
export type MessageClasse = { id: string; auteur: string; texte: string; prof?: boolean };
type Onglet = "eleves" | "discussion" | "question";

export const TEINTES = ["#2f8f6b", "#f4b93a", "#e3793b", "#2B5C9E", "#6B4FA0", "#B23A4F", "#1F7A7A", "#8C5A2B"];
export const teinte = (id: string) => TEINTES[[...id].reduce((s, c) => s + c.charCodeAt(0), 0) % TEINTES.length];

/** Vignette vidéo : la vraie vidéo en phase 2 ; ici, les initiales sur une couleur, et l'état du micro. */
function Vignette({ nom, micro, camera, parle = false, grande = false, moi = false, libelleMoi }: { nom: string; micro: boolean; camera: boolean; parle?: boolean; grande?: boolean; moi?: boolean; libelleMoi?: string }) {
  return (
    <div className={`relative flex aspect-video items-center justify-center overflow-hidden rounded-xl bg-encre ${parle ? "ring-[3px] ring-vert" : "ring-1 ring-white/10"} ${grande ? "w-full" : "w-36 shrink-0 sm:w-40"}`}>
      {camera ? (
        <div aria-hidden className="absolute inset-0" style={{ background: `linear-gradient(135deg, ${teinte(nom)}, #1b2a23)` }} />
      ) : null}
      <span className={`relative flex items-center justify-center rounded-full font-heading font-extrabold text-white ${grande ? "h-16 w-16 text-2xl" : "h-10 w-10 text-base"}`} style={{ background: teinte(nom) }}>
        {nom.slice(0, 1).toUpperCase()}
      </span>
      <span className="absolute bottom-1.5 start-1.5 flex items-center gap-1 rounded-md bg-black/55 px-1.5 py-0.5 text-[11px] font-semibold text-white">
        {micro ? <Mic className="h-3 w-3" aria-hidden /> : <MicOff className="h-3 w-3 text-[#f08a6c]" aria-hidden />}
        {moi ? libelleMoi : nom}
      </span>
      {!camera && <VideoOff aria-hidden className="absolute end-1.5 top-1.5 h-3.5 w-3.5 text-white/60" />}
    </div>
  );
}

/** Bouton rond de la barre de commandes : actif (vert) ou coupé (rouge), avec son libellé dessous. */
export function Commande({ icone: Icone, libelle, actif, coupe, onClick, danger, badge }: { icone: typeof Mic; libelle: string; actif?: boolean; coupe?: boolean; onClick?: () => void; danger?: boolean; badge?: number }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={actif ?? undefined} className="group flex min-w-[3.75rem] flex-col items-center gap-1 text-[11px] font-semibold text-white/85">
      <span className={`relative flex h-12 w-12 items-center justify-center rounded-full transition-colors ${danger ? "bg-[#c23b2f] hover:bg-[#a8322a]" : coupe ? "bg-[#4a2723] text-[#f08a6c] hover:bg-[#5a2f2a]" : actif ? "bg-vert text-craie hover:bg-vert/90" : "bg-white/10 hover:bg-white/20"}`}>
        <Icone className="h-5 w-5" aria-hidden />
        {!!badge && <span aria-hidden className="absolute -end-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#f4b93a] px-1 text-[11px] font-bold text-encre">{badge}</span>}
      </span>
      <span className="sr-only sm:not-sr-only">{libelle}</span>
    </button>
  );
}

/**
 * L'écran de la classe virtuelle, pour le prof ou pour l'élève.
 * Prof : le bloc du cours au centre, la navigation bloc par bloc, les vignettes
 * des élèves, le panneau Élèves / Discussion / Question, la barre de commandes.
 * Élève : le même bloc (suivi), le prof en vignette, la main levée, le mode « audio seul ».
 */
export function ClasseVirtuelle({ vue, titre, classe, contenu, langue, participants: participantsInitiaux, messages: messagesInitiaux, retour, demo = false }: {
  vue: "prof" | "eleve";
  titre: string;
  classe: string;
  contenu: ContenuCours;
  langue: "fr" | "ar";
  participants: ParticipantClasse[];
  messages: MessageClasse[];
  retour: string;
  demo?: boolean;
}) {
  const t = useTranslations("classe");
  const prof = vue === "prof";
  const [bloc, setBloc] = useState(0);
  const [micro, setMicro] = useState(prof);
  const [camera, setCamera] = useState(prof);
  const [ecran, setEcran] = useState(false);
  const [main, setMain] = useState(false);
  const [audioSeul, setAudioSeul] = useState(false);
  const [onglet, setOnglet] = useState<Onglet | null>(prof ? "eleves" : null);
  const [participants, setParticipants] = useState(participantsInitiaux);
  const [messages, setMessages] = useState(messagesInitiaux);
  const [saisie, setSaisie] = useState("");
  const [question, setQuestion] = useState<{ blocId: string; reponses: number } | null>(null);
  const [reponses, setReponses] = useState<Record<string, unknown>>({});
  const [debut] = useState(() => Date.now() - 12 * 60 * 1000);
  const [maintenant, setMaintenant] = useState(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => setMaintenant(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);
  const duree = Math.max(0, Math.floor((maintenant - debut) / 1000));
  const chrono = `${String(Math.floor(duree / 60)).padStart(2, "0")}:${String(duree % 60).padStart(2, "0")}`;

  const courant = contenu[bloc];
  const visibles = useMemo(() => new Set(courant ? [courant.id] : []), [courant]);
  const estQuestion = courant?.type === "qcm" || courant?.type === "vrai-faux";
  const mains = participants.filter((p) => p.main);
  const presents = participants.length;

  // Démo : les réponses des élèves arrivent peu à peu après « Lancer la question ».
  useEffect(() => {
    if (!demo || !question || question.reponses >= presents) return;
    const id = window.setTimeout(() => setQuestion((q) => (q ? { ...q, reponses: Math.min(presents, q.reponses + 1 + Math.floor(Math.random() * 3)) } : q)), 700);
    return () => window.clearTimeout(id);
  }, [demo, question, presents]);

  const envoyer = () => {
    const texte = saisie.trim();
    if (!texte) return;
    setMessages((m) => [...m, { id: String(m.length + 1), auteur: prof ? t("vous") : t("vous"), texte, prof }]);
    setSaisie("");
  };

  // Résultats fictifs de la démo : répartis entre les choix du QCM, la bonne réponse en tête.
  const resultats = useMemo(() => {
    if (!question || courant?.type !== "qcm") return [];
    const choix = (courant.props.choix as { id: string; texte: string; correct: boolean }[]) ?? [];
    const parts = choix.map((c, i) => (c.correct ? 0.6 : 0.4 / Math.max(1, choix.length - 1)) + (i % 2 ? 0.03 : 0));
    const somme = parts.reduce((a, b) => a + b, 0);
    return choix.map((c, i) => ({ ...c, n: Math.round((parts[i] / somme) * question.reponses) }));
  }, [question, courant]);

  const panneau = onglet && (
    <aside aria-label={t(`onglets.${onglet}`)} className="flex w-full flex-col border-space-border bg-space-surface lg:w-80 lg:shrink-0 lg:border-s">
      <div role="tablist" className="flex items-center gap-1 border-b border-space-border p-2">
        {(prof ? (["eleves", "discussion", "question"] as const) : (["discussion"] as const)).map((o) => (
          <button key={o} type="button" role="tab" aria-selected={onglet === o} onClick={() => setOnglet(o)} className={`flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-lg text-sm font-bold ${onglet === o ? "bg-sauge text-vert" : "text-ink-secondary hover:bg-space-surface2"}`}>
            {t(`onglets.${o}`)}
            {o === "eleves" && <span className="rounded-full bg-space-surface2 px-1.5 text-xs">{presents}</span>}
          </button>
        ))}
        <button type="button" onClick={() => setOnglet(null)} aria-label={t("fermer")} className="flex h-10 w-10 items-center justify-center rounded-lg text-ink-secondary hover:bg-space-surface2 lg:hidden"><X className="h-4 w-4" aria-hidden /></button>
      </div>

      {onglet === "eleves" && (
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
          {mains.length > 0 && (
            <div className="border-b border-space-border bg-[#fdf3dd] p-3">
              <p className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#8a5a00]"><Hand className="h-4 w-4" aria-hidden />{t("mainsLevees", { n: mains.length })}</p>
              {mains.map((p) => (
                <div key={p.id} className="flex items-center gap-2 py-1">
                  <span className="flex-1 text-sm font-semibold text-ink-primary">{p.prenom}</span>
                  <button type="button" onClick={() => setParticipants((ps) => ps.map((x) => (x.id === p.id ? { ...x, main: false, micro: true } : x)))} className="rounded-lg bg-vert px-2.5 py-1.5 text-xs font-bold text-craie">{t("donnerParole")}</button>
                  <button type="button" onClick={() => setParticipants((ps) => ps.map((x) => (x.id === p.id ? { ...x, main: false } : x)))} aria-label={t("baisserMain", { nom: p.prenom })} className="rounded-lg px-2 py-1.5 text-xs font-bold text-ink-secondary hover:bg-white">✕</button>
                </div>
              ))}
            </div>
          )}
          <ul className="divide-y divide-space-border">
            {participants.map((p) => (
              <li key={p.id} className="flex items-center gap-2.5 px-3 py-2">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-bold text-white" style={{ background: teinte(p.prenom) }}>{p.prenom.slice(0, 1)}</span>
                <span className="min-w-0 flex-1 truncate text-sm font-semibold text-ink-primary">{p.prenom}</span>
                {p.audioSeul && <Headphones className="h-4 w-4 text-ink-muted" aria-label={t("audioSeul")} />}
                <Signal className={`h-4 w-4 ${p.reseau === "bon" ? "text-vert" : p.reseau === "moyen" ? "text-[#c8901a]" : "text-[#c23b2f]"}`} aria-label={t(`reseau.${p.reseau}`)} />
                {p.micro ? <Mic className="h-4 w-4 text-vert" aria-label={t("microOuvert")} /> : <MicOff className="h-4 w-4 text-ink-muted" aria-label={t("microCoupe")} />}
              </li>
            ))}
          </ul>
        </div>
      )}

      {onglet === "discussion" && (
        <div className="flex min-h-0 flex-1 flex-col">
          <ul className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto p-3" aria-live="polite">
            {messages.map((m) => (
              <li key={m.id} className={`max-w-[85%] rounded-2xl px-3 py-2 text-sm ${m.prof ? "self-end rounded-ee-sm bg-vert text-craie" : "self-start rounded-es-sm bg-space-surface2 text-ink-primary"}`}>
                <span className={`block text-[11px] font-bold ${m.prof ? "text-craie/80" : "text-ink-muted"}`}>{m.auteur}</span>
                <span dir="auto">{m.texte}</span>
              </li>
            ))}
          </ul>
          <form onSubmit={(e) => { e.preventDefault(); envoyer(); }} className="flex gap-2 border-t border-space-border p-2">
            <input value={saisie} onChange={(e) => setSaisie(e.target.value)} placeholder={t("ecrire")} aria-label={t("ecrire")} className="input min-h-11 flex-1" dir="auto" />
            <button type="submit" aria-label={t("envoyer")} className="btn-primary min-h-11 px-3"><Send className="h-4 w-4 rtl:-scale-x-100" aria-hidden /></button>
          </form>
        </div>
      )}

      {onglet === "question" && (
        <div className="flex flex-col gap-3 overflow-y-auto p-4">
          {!question ? (
            <p className="text-sm text-ink-secondary">{t("questionAide")}</p>
          ) : (
            <>
              <p className="text-sm font-bold text-ink-primary">{t("reponsesRecues", { n: question.reponses, total: presents })}</p>
              <div className="h-2 overflow-hidden rounded-full bg-space-surface2"><div className="h-full bg-vert transition-all" style={{ width: `${(question.reponses / Math.max(1, presents)) * 100}%` }} /></div>
              {resultats.map((r) => (
                <div key={r.id} className="flex flex-col gap-1">
                  <div className="flex items-center justify-between text-sm"><span className={`font-semibold ${r.correct ? "text-vert" : "text-ink-primary"}`} dir="auto">{r.texte}{r.correct ? " ✓" : ""}</span><span className="text-ink-muted">{r.n}</span></div>
                  <div className="h-3 overflow-hidden rounded-full bg-space-surface2"><div className={`h-full rounded-full transition-all ${r.correct ? "bg-vert" : "bg-[#f4b93a]"}`} style={{ width: `${(r.n / Math.max(1, question.reponses)) * 100}%` }} /></div>
                </div>
              ))}
              <button type="button" onClick={() => setQuestion(null)} className="btn-secondary min-h-11">{t("terminerQuestion")}</button>
            </>
          )}
        </div>
      )}
    </aside>
  );

  return (
    <div className="fixed inset-0 z-[55] flex flex-col bg-[#0f1714] text-white" dir={langue === "ar" ? "rtl" : "ltr"}>
      {/* Barre du haut : en direct, chrono, classe, présents, quitter */}
      <header className="flex min-h-14 shrink-0 items-center gap-3 border-b border-white/10 px-3 sm:px-5">
        <Link href={retour} aria-label={t("retour")} className="flex h-10 w-10 items-center justify-center rounded-lg text-white/70 hover:bg-white/10"><ChevronLeft className="h-5 w-5 rtl:-scale-x-100" aria-hidden /></Link>
        <span className="flex items-center gap-1.5 rounded-full bg-[#c23b2f] px-2.5 py-1 text-xs font-bold uppercase tracking-wider"><Radio className="h-3.5 w-3.5 motion-safe:animate-pulse" aria-hidden />{t("enDirect")}</span>
        <span className="font-mono text-sm text-white/70">{chrono}</span>
        <div className="min-w-0 flex-1">
          <p className="truncate font-heading text-base font-extrabold" dir="auto">{titre}</p>
          <p className="truncate text-xs text-white/60">{classe}</p>
        </div>
        <span className="hidden items-center gap-1.5 text-sm text-white/75 sm:flex"><Users className="h-4 w-4" aria-hidden />{t("presents", { n: presents })}</span>
        {demo && <span className="hidden rounded-md bg-[#f4b93a] px-2 py-1 text-xs font-bold text-encre md:inline">{t("demo")}</span>}
        {prof ? (
          <Link href={retour} className="flex min-h-10 items-center gap-1.5 rounded-lg bg-[#c23b2f] px-3 text-sm font-bold hover:bg-[#a8322a]"><LogOut className="h-4 w-4 rtl:-scale-x-100" aria-hidden /><span className="hidden sm:inline">{t("terminer")}</span></Link>
        ) : (
          <Link href={retour} className="flex min-h-10 items-center gap-1.5 rounded-lg bg-white/10 px-3 text-sm font-bold hover:bg-white/20"><LogOut className="h-4 w-4 rtl:-scale-x-100" aria-hidden /><span className="hidden sm:inline">{t("quitter")}</span></Link>
        )}
      </header>

      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        <main className="flex min-h-0 min-w-0 flex-1 flex-col">
          {/* Vignettes : le prof, puis les élèves (caméra ou initiales) */}
          {!audioSeul && (
            <div role="group" tabIndex={0} className="flex shrink-0 gap-2 overflow-x-auto px-3 pt-3 sm:px-5" aria-label={t("participants")}>
              <Vignette nom={prof ? t("vous") : t("leProf")} micro={prof ? micro : true} camera={prof ? camera : true} parle={!prof} moi={prof} libelleMoi={t("vous")} />
              {prof && participants.map((p) => <Vignette key={p.id} nom={p.prenom} micro={p.micro} camera={p.camera} />)}
            </div>
          )}

          {/* Le cours, au centre : le bloc montré à toute la classe */}
          <div className="min-h-0 flex-1 overflow-y-auto p-3 sm:p-5">
            <div className="mx-auto flex max-w-3xl flex-col gap-3">
              <div className="flex items-center gap-2 text-xs font-semibold text-white/60">
                <span>{t("blocN", { n: bloc + 1, total: contenu.length })}</span>
                {!prof && <span className="rounded-full bg-white/10 px-2 py-0.5">{t("suitLeProf")}</span>}
                {ecran && <span className="rounded-full bg-[#2B5C9E] px-2 py-0.5 text-white">{t("ecranPartage")}</span>}
              </div>
              <article className="rounded-2xl bg-space-surface p-5 text-ink-primary shadow-flottante sm:p-8" lang={langue}>
                <ContenuLecture contenu={contenu} langue={langue} medias={{}} reponses={reponses} onReponse={!prof && question ? (id, r) => setReponses((rs) => ({ ...rs, [id]: r })) : undefined} corrige={false} visibles={visibles} />
              </article>
              {prof && (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <button type="button" onClick={() => { setBloc((b) => Math.max(0, b - 1)); setQuestion(null); }} disabled={bloc === 0} className="flex min-h-11 items-center gap-1.5 rounded-xl bg-white/10 px-4 text-sm font-bold hover:bg-white/20 disabled:opacity-40"><ArrowLeft className="h-4 w-4 rtl:-scale-x-100" aria-hidden />{t("precedent")}</button>
                  {estQuestion && !question && (
                    <button type="button" onClick={() => { setQuestion({ blocId: courant.id, reponses: 0 }); setOnglet("question"); }} className="flex min-h-11 items-center gap-1.5 rounded-xl bg-[#f4b93a] px-4 text-sm font-bold text-encre hover:bg-[#e8ac27]"><BarChart3 className="h-4 w-4" aria-hidden />{t("lancerQuestion")}</button>
                  )}
                  <button type="button" onClick={() => { setBloc((b) => Math.min(contenu.length - 1, b + 1)); setQuestion(null); }} disabled={bloc === contenu.length - 1} className="flex min-h-11 items-center gap-1.5 rounded-xl bg-vert px-4 text-sm font-bold text-craie hover:bg-vert/90 disabled:opacity-40">{t("suivant")}<ArrowRight className="h-4 w-4 rtl:-scale-x-100" aria-hidden /></button>
                </div>
              )}
              {!prof && question && <p className="rounded-xl bg-[#f4b93a] px-4 py-2 text-sm font-bold text-encre">{t("repondsMaintenant")}</p>}
            </div>
          </div>

          {/* Barre de commandes */}
          <nav aria-label={t("commandes")} className="flex shrink-0 items-start justify-center gap-1.5 overflow-x-auto border-t border-white/10 px-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-2 sm:gap-3">
            <Commande icone={micro ? Mic : MicOff} libelle={t(micro ? "micro" : "microCoupe")} actif={micro} coupe={!micro} onClick={() => setMicro((m) => !m)} />
            {!audioSeul && <Commande icone={camera ? Video : VideoOff} libelle={t(camera ? "camera" : "cameraCoupee")} actif={camera} coupe={!camera} onClick={() => setCamera((c) => !c)} />}
            {prof ? (
              <>
                <Commande icone={MonitorUp} libelle={t("partagerEcran")} actif={ecran} onClick={() => setEcran((e) => !e)} />
                <Commande icone={PenLine} libelle={t("tableau")} />
                <Commande icone={MicOff} libelle={t("couperTous")} onClick={() => setParticipants((ps) => ps.map((p) => ({ ...p, micro: false })))} />
                <Commande icone={Users} libelle={t("onglets.eleves")} actif={onglet === "eleves"} badge={mains.length} onClick={() => setOnglet((o) => (o === "eleves" ? null : "eleves"))} />
              </>
            ) : (
              <>
                <Commande icone={Hand} libelle={t(main ? "baisser" : "leverMain")} actif={main} onClick={() => setMain((m) => !m)} />
                <Commande icone={Headphones} libelle={t("audioSeul")} actif={audioSeul} onClick={() => setAudioSeul((a) => !a)} />
              </>
            )}
            <Commande icone={MessageSquare} libelle={t("onglets.discussion")} actif={onglet === "discussion"} onClick={() => setOnglet((o) => (o === "discussion" ? null : "discussion"))} />
          </nav>
        </main>
        {/* Panneau : sur le côté sur ordinateur, par-dessus sur téléphone */}
        {panneau && <div className="fixed inset-x-0 bottom-0 top-14 z-10 flex lg:static lg:z-auto">{panneau}</div>}
      </div>
    </div>
  );
}
