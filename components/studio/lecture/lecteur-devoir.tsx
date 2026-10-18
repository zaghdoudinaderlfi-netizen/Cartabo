"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { ArrowLeft, ArrowRight, CheckCircle2, Clock, Send } from "lucide-react";
import { confirmerDepotAction, enregistrerPreferencesAction, enregistrerReponsesAction, preparerDepotAction, rendreCopieAction, retirerDepotAction, tuteurAction } from "@/app/(espace)/eleve/devoirs/actions";
import { progression, type Reponses } from "@/lib/studio/devoirs-regles";
import type { ContenuCours, PreferencesLecture } from "@/lib/studio/types";
import { useToast } from "@/components/ui/toast";
import { AssistantDevoir } from "./assistant";
import { BarreAmenagements, styleDeLecture } from "./barre-amenagements";
import { ContenuLecture } from "./contenu";

const DELAI_ENREGISTREMENT_MS = 1500;
type Etat = "enregistre" | "modifie" | "enregistrement" | "erreur";

export type DevoirEleve = {
  id: string;
  titre: string;
  langue: "fr" | "ar";
  mode: "devoir" | "lecture";
  contenu: ContenuCours;
  reponses: Reponses;
  fichiers: { id: string; blocId: string; nom: string; taille: number; adresse: string | null }[];
  medias: Record<string, string>;
  statut: "EN_COURS" | "RENDUE" | "CORRIGEE" | null;
  peutRepondre: boolean;
  correctionVisible: boolean;
  /** Fin du minutage (ISO), ou null. */
  finMinutage: string | null;
  tiersTemps: boolean;
  /** L'élève peut-il écrire (pas un compte de démonstration) ? */
  ecriture: boolean;
  calculatrice: boolean;
  graine: string;
};

/**
 * Lecteur d'un devoir pour l'élève : barre d'aménagements, progression, le
 * cours bloc par bloc (ou un bloc à la fois), réponses enregistrées 1,5 s après
 * la dernière modification, dépôts de fichiers envoyés directement vers le
 * stockage, minuteur, et « Rendre mon travail » après confirmation.
 */
/**
 * Le devoir comme une page web à part entière (plein écran, sans le menu de
 * l'espace) : barre du haut fine (retour, titre, minuteur, état, Rendre), cours
 * en pleine largeur sur téléphone, bouton « Rendre » collé en bas.
 */
export function LecteurDevoir({ devoir, preferences: preferencesInitiales, retour, sousTitre, avant, assistant = false }: {
  devoir: DevoirEleve;
  preferences: PreferencesLecture;
  /** Lien de retour (liste des travaux). */
  retour: string;
  /** Matière, date limite… sous le titre. */
  sousTitre?: string;
  /** Affiché avant le cours (copie corrigée). */
  avant?: ReactNode;
  /** Assistant IA proposé (un fournisseur d'IA est configuré sur le serveur). */
  assistant?: boolean;
}) {
  const t = useTranslations("studio.lecteur");
  const { addToast } = useToast();
  const router = useRouter();
  const article = useRef<HTMLElement>(null);
  // Le panneau des aménagements s'ouvre à la demande : fermé à chaque ouverture du devoir.
  const [preferences, setPreferences] = useState({ ...preferencesInitiales, barreOuverte: false });
  const [reponses, setReponses] = useState<Reponses>(devoir.reponses);
  const [etat, setEtat] = useState<Etat>("enregistre");
  const [confirmer, setConfirmer] = useState(false);
  const [rendu, setRendu] = useState(false);
  const [pas, setPas] = useState(0);
  const modifications = useRef(0);
  const modifiable = devoir.peutRepondre && devoir.ecriture && !rendu;

  // Les réponses d'un dépôt de fichier sont les fichiers enregistrés (mis à jour par le serveur).
  const toutes = useMemo(() => {
    const r: Reponses = { ...reponses };
    for (const b of devoir.contenu.filter((b) => b.type === "depot")) {
      const siens = devoir.fichiers.filter((f) => f.blocId === b.id);
      if (siens.length) r[b.id] = { fichiers: siens.map(({ id, nom, taille }) => ({ id, nom, taille })) };
      else delete r[b.id];
    }
    return r;
  }, [reponses, devoir.contenu, devoir.fichiers]);
  const { faites, total } = progression(devoir.contenu, toutes);

  // ── Réglages de lecture : gardés pour l'élève (sauf compte de démonstration) ──
  const premiereFois = useRef(true);
  useEffect(() => {
    if (premiereFois.current) {
      premiereFois.current = false;
      return;
    }
    if (!devoir.ecriture) return;
    const minuteur = window.setTimeout(() => void enregistrerPreferencesAction(preferences).catch(() => undefined), 800);
    return () => window.clearTimeout(minuteur);
  }, [preferences, devoir.ecriture]);

  // ── Enregistrement automatique des réponses ──
  // Lu par référence : le minuteur redessine la page chaque seconde, ce qui ne doit pas repousser l'enregistrement.
  const dernieres = useRef(reponses);
  dernieres.current = reponses;
  const routeur = useRef(router);
  routeur.current = router;
  const enregistrer = useCallback(async () => {
    const numero = modifications.current;
    setEtat("enregistrement");
    try {
      const r = await enregistrerReponsesAction(devoir.id, dernieres.current);
      if (!r.ok) {
        setEtat("erreur");
        if (r.erreur === "ferme" || r.erreur === "dejaRendu") routeur.current.refresh();
        return;
      }
      setEtat(modifications.current === numero ? "enregistre" : "modifie");
    } catch {
      setEtat("erreur");
    }
  }, [devoir.id]);

  useEffect(() => {
    if (etat !== "modifie" || !modifiable) return;
    const minuteur = window.setTimeout(() => void enregistrer(), DELAI_ENREGISTREMENT_MS);
    return () => window.clearTimeout(minuteur);
  }, [etat, reponses, enregistrer, modifiable]);

  useEffect(() => {
    const avant = (e: BeforeUnloadEvent) => {
      if (etat === "modifie" || etat === "enregistrement") e.preventDefault();
    };
    window.addEventListener("beforeunload", avant);
    return () => window.removeEventListener("beforeunload", avant);
  }, [etat]);

  const repondre = (blocId: string, r: unknown) => {
    modifications.current++;
    setReponses((rs) => ({ ...rs, [blocId]: r }));
    setEtat("modifie");
  };

  // ── Dépôts de fichiers ──
  const deposer = async (blocId: string, fichier: File): Promise<string | null> => {
    try {
      const prepare = await preparerDepotAction({ devoirId: devoir.id, blocId, nom: fichier.name, taille: fichier.size });
      if (!prepare.ok) return prepare.erreur === "fichierFormat" ? "format" : prepare.erreur === "fichierTaille" ? "taille" : prepare.erreur === "fichierNombre" ? "nombre" : "echec";
      const depot = await fetch(prepare.adresse, { method: "PUT", headers: { "content-type": prepare.type, "x-upsert": "false" }, body: fichier }).catch(() => null);
      if (!depot?.ok) return "echec";
      const confirme = await confirmerDepotAction({ devoirId: devoir.id, blocId, chemin: prepare.chemin, nom: fichier.name });
      if (!confirme.ok) return confirme.erreur === "fichierTaille" ? "taille" : confirme.erreur === "fichierNombre" ? "nombre" : "echec";
      router.refresh();
      return null;
    } catch {
      return "echec";
    }
  };
  const retirer = async (_blocId: string, fichierId: string) => {
    const r = await retirerDepotAction(devoir.id, fichierId).catch(() => null);
    if (r?.ok) router.refresh();
    else addToast({ type: "error", message: t("erreurs.retrait") });
  };
  const adresseFichier = (id: string) => devoir.fichiers.find((f) => f.id === id)?.adresse ?? null;

  // ── Rendre ──
  const rendre = async () => {
    setConfirmer(false);
    if (etat !== "enregistre") await enregistrer();
    const r = await rendreCopieAction(devoir.id).catch(() => null);
    if (r?.ok) {
      setRendu(true);
      addToast({ type: "success", message: t("rendu") });
      router.refresh();
    } else addToast({ type: "error", message: t(`erreurs.${r && !r.ok ? r.erreur : "reseau"}`) });
  };

  // Dépôt depuis une page de la bibliothèque : la réponse du bloc d'abord enregistrée, puis la copie rendue (en groupe si demandé).
  const rendrePage = async (blocId: string, reponse: unknown, coequipiers: string[]) => {
    dernieres.current = { ...dernieres.current, [blocId]: reponse };
    await enregistrer();
    const r = await rendreCopieAction(devoir.id, coequipiers.length ? { blocId, coequipiers } : undefined).catch(() => null);
    if (!r?.ok) return { ok: false as const, erreur: r && !r.ok ? r.erreur : "reseau" };
    setRendu(true);
    addToast({ type: "success", message: t("rendu") });
    router.refresh();
    return { ok: true as const, ignores: r.ignores ?? [] };
  };

  // ── Minuteur (tiers-temps compris) ──
  const [reste, setReste] = useState<number | null>(null);
  const finAuto = useRef(false);
  useEffect(() => {
    if (!devoir.finMinutage || !modifiable) return setReste(null);
    const fin = new Date(devoir.finMinutage).getTime();
    const tic = () => {
      const r = Math.max(0, fin - Date.now());
      setReste(r);
      // Temps écoulé : la copie est rendue d'elle-même.
      if (r === 0 && !finAuto.current) {
        finAuto.current = true;
        void rendre();
      }
    };
    tic();
    const id = window.setInterval(tic, 1000);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `rendre` change à chaque saisie ; le minuteur ne dépend que de sa fin
  }, [devoir.finMinutage, modifiable]);
  const mmss = (ms: number) => {
    const s = Math.ceil(ms / 1000);
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
  };

  // ── Consignes découpées : un bloc à la fois ──
  const ids = devoir.contenu.map((b) => b.id);
  const indice = Math.min(pas, ids.length - 1);
  const visibles = preferences.pasAPas ? new Set([ids[indice]]) : undefined;
  const { className, zoom } = styleDeLecture(preferences);

  const boutonRendre = (classe: string) => (
    <button type="button" onClick={() => setConfirmer(true)} className={`btn-primary ${classe}`}>
      <Send className="h-5 w-5 rtl:-scale-x-100" aria-hidden />
      {t("rendre")}
    </button>
  );
  const peutRendre = modifiable && devoir.mode === "devoir";

  return (
    <div className="fixed inset-0 z-[55] flex flex-col bg-space-bg">
      {/* Barre du haut : la seule « décoration » de la page */}
      <header className="flex min-h-14 shrink-0 items-center gap-2 border-b border-space-border bg-space-surface px-2 sm:px-4">
        <Link href={retour} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-ink-secondary hover:bg-sauge hover:text-vert" aria-label={t("liste")}>
          <ArrowLeft className="h-5 w-5 rtl:-scale-x-100" aria-hidden />
        </Link>
        <div className="min-w-0 flex-1">
          <p className="truncate font-heading text-base font-extrabold text-ink-primary sm:text-lg" dir="auto">{devoir.titre}</p>
          {sousTitre && <p className="truncate text-xs text-ink-secondary">{sousTitre}</p>}
        </div>
        {reste !== null && (
          <span role="timer" aria-live="off" className={`flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-sm font-bold ${reste < 60_000 ? "bg-erreur-fond text-erreur-texte" : "bg-space-surface2 text-ink-primary"}`}>
            <Clock className="h-4 w-4" aria-hidden />
            {mmss(reste)}
            {devoir.tiersTemps && <span className="hidden text-xs font-semibold text-ink-muted sm:inline">{t("tiersTemps")}</span>}
          </span>
        )}
        {assistant && <AssistantDevoir devoirId={devoir.id} langue={devoir.langue} article={article} reponses={toutes} />}
        <BarreAmenagements enTete preferences={preferences} onChange={setPreferences} langue={devoir.langue} article={article} calculatrice={devoir.calculatrice} />
        {modifiable && (
          <span role="status" aria-live="polite" className={`hidden shrink-0 text-xs font-semibold sm:inline ${etat === "erreur" ? "text-erreur-texte" : etat === "enregistre" ? "text-succes-texte" : "text-ink-muted"}`}>{t(`etats.${etat}`)}</span>
        )}
        {peutRendre && boutonRendre("hidden min-h-11 shrink-0 sm:inline-flex")}
      </header>
      {devoir.mode === "devoir" && total > 0 && (
        <div className="h-1.5 shrink-0 bg-space-surface2" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={faites} aria-label={`${t("progression")} : ${t("faites", { faites, total })}`}>
          <div className="h-full bg-vert transition-all" style={{ width: `${(faites / total) * 100}%` }} />
        </div>
      )}

      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto flex w-full max-w-3xl flex-col gap-3 px-0 py-3 sm:gap-4 sm:px-4 sm:py-6">
          {modifiable && <p role="status" aria-live="polite" className={`px-4 text-xs font-semibold sm:hidden ${etat === "erreur" ? "text-erreur-texte" : etat === "enregistre" ? "text-succes-texte" : "text-ink-muted"}`}>{t(`etats.${etat}`)}{total > 0 ? ` · ${t("faites", { faites, total })}` : ""}</p>}
          {!devoir.ecriture && <p className="px-4 text-xs font-semibold text-attention-texte sm:px-0">{t("demo")}</p>}
          {avant && <div className="px-3 sm:px-0">{avant}</div>}

          <article ref={article} className={`flex flex-col gap-6 bg-space-surface px-4 py-5 sm:rounded-2xl sm:border sm:border-space-border sm:p-8 sm:shadow-sm ${className}`} style={{ zoom }} dir={devoir.langue === "ar" ? "rtl" : "ltr"} lang={devoir.langue}>
            {/* Le titre du devoir, sauf si le cours commence déjà par un titre. */}
            {devoir.contenu[0]?.type !== "titre" && <h1 className="font-heading text-2xl font-extrabold text-ink-primary sm:text-3xl" dir="auto">{devoir.titre}</h1>}
            <ContenuLecture
              contenu={devoir.contenu}
              langue={devoir.langue}
              medias={devoir.medias}
              outils={{ deposer: modifiable ? deposer : undefined, retirer, adresseFichier, rendrePage: modifiable ? rendrePage : undefined, tuteur: (blocId, langue, demande) => tuteurAction({ devoirId: devoir.id, blocId, langue, demande }) }}
              contextePage={{ devoir: devoir.id }}
              reponses={toutes}
              onReponse={modifiable ? repondre : undefined}
              corrige={devoir.correctionVisible}
              graine={devoir.graine}
              tiersTemps={devoir.tiersTemps}
              visibles={visibles}
            />
            {preferences.pasAPas && ids.length > 1 && (
              <nav className="flex items-center justify-between gap-2 border-t border-space-border pt-4" aria-label={t("etapes")}>
                <button type="button" onClick={() => setPas(Math.max(0, indice - 1))} disabled={indice === 0} className="btn-secondary min-h-11"><ArrowLeft className="h-4 w-4 rtl:-scale-x-100" aria-hidden />{t("precedent")}</button>
                <span className="text-sm font-semibold text-ink-secondary">{t("etape", { n: indice + 1, total: ids.length })}</span>
                <button type="button" onClick={() => setPas(Math.min(ids.length - 1, indice + 1))} disabled={indice === ids.length - 1} className="btn-primary min-h-11">{t("suivant")}<ArrowRight className="h-4 w-4 rtl:-scale-x-100" aria-hidden /></button>
              </nav>
            )}
          </article>

          {peutRendre && <div className="hidden justify-end sm:flex">{boutonRendre("min-h-12 px-6 text-base")}</div>}
          {(rendu || devoir.statut === "RENDUE") && (
            <p className="mx-3 flex items-center gap-2 rounded-2xl border border-space-border bg-space-surface p-4 text-sm font-semibold text-succes-texte sm:mx-0"><CheckCircle2 className="h-5 w-5" aria-hidden />{t("dejaRendu")}</p>
          )}
        </div>
      </div>

      {/* Téléphone : « Rendre » toujours à portée de pouce */}
      {peutRendre && (
        <div className="shrink-0 border-t border-space-border bg-space-surface p-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] sm:hidden">
          {boutonRendre("min-h-12 w-full text-base")}
        </div>
      )}

      {confirmer && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-encre/40 p-4" onClick={() => setConfirmer(false)}>
          <div role="alertdialog" aria-modal="true" aria-labelledby="titre-rendre" aria-describedby="texte-rendre" onClick={(e) => e.stopPropagation()} className="card flex w-full max-w-md flex-col gap-4 p-6">
            <h2 id="titre-rendre" className="section-title">{t("confirmerTitre")}</h2>
            <p id="texte-rendre" className="text-sm text-ink-secondary">{faites < total ? t("confirmerIncomplet", { reste: total - faites }) : t("confirmerTexte")}</p>
            <div className="flex justify-end gap-2">
              <button type="button" autoFocus onClick={() => setConfirmer(false)} className="btn-ghost min-h-11">{t("annuler")}</button>
              <button type="button" onClick={rendre} className="btn-primary min-h-11">{t("confirmerRendre")}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
