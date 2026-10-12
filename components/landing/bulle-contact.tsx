"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { CHAMP_PIEGE } from "@/lib/demandes-regles";
import { CHAMP_MAX_SUPPORT, TEXTE_MAX_SUPPORT } from "@/lib/support-regles";
import { FormulaireAction, type EtatAction } from "@/components/structure/formulaire-action";
import { Compteur } from "@/components/notifications/compteur";
import { Icon } from "@/components/ui/Icon";
import { ecrireEnVisiteurAction } from "@/app/support-visiteur-actions";

type MessageVisiteur = { id: string; texte: string; deMoi: boolean; quand: string };

// Marque posée dans le navigateur dès qu'un fil existe : sans elle, la bulle
// n'interroge pas le serveur (le cookie du fil, lui, n'est pas lisible ici).
const MARQUE_FIL = "cartabo-support";
const aUnFil = () => {
  try {
    return localStorage.getItem(MARQUE_FIL) !== null;
  } catch {
    return false;
  }
};
const marquerFil = (present: boolean) => {
  try {
    if (present) localStorage.setItem(MARQUE_FIL, "1");
    else localStorage.removeItem(MARQUE_FIL);
  } catch {
    // Stockage refusé : la discussion reste lisible tant que la page est ouverte.
  }
};

/**
 * Bulle de contact de l'accueil public : écrire au support (problème technique,
 * question) ou demander un devis, sans quitter la page. Le premier message
 * ouvre une discussion qui reste dans la bulle : les réponses de l'équipe y
 * arrivent. Le formulaire de devis est celui de la page, rendu par le serveur
 * et passé en enfant.
 */
export function BulleContact({ devis }: { devis: React.ReactNode }) {
  const t = useTranslations("support");
  const [ouvert, setOuvert] = useState(false);
  const [onglet, setOnglet] = useState<"support" | "devis">("support");
  /** Nul tant que le visiteur n'a pas de fil : il voit le formulaire. */
  const [messages, setMessages] = useState<MessageVisiteur[] | null>(null);
  const [nonLus, setNonLus] = useState(0);
  /** Avance quand un fil vient d'être créé, pour lancer la relecture périodique. */
  const [suivi, setSuivi] = useState(0);
  const [texte, setTexte] = useState("");
  const [enAttente, setEnAttente] = useState<string | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const bouton = useRef<HTMLButtonElement>(null);
  const fin = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!ouvert) return;
    const surTouche = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOuvert(false);
        bouton.current?.focus();
      }
    };
    document.addEventListener("keydown", surTouche);
    return () => document.removeEventListener("keydown", surTouche);
  }, [ouvert]);

  const charger = useCallback(async (lu: boolean) => {
    try {
      const reponse = await fetch(`/api/support/visiteur${lu ? "?lu=1" : ""}`, { cache: "no-store" });
      if (!reponse.ok) return;
      const fil: { fil: boolean; nonLus: number; messages: MessageVisiteur[] } = await reponse.json();
      marquerFil(fil.fil);
      setMessages(fil.fil ? fil.messages : null);
      setNonLus(fil.nonLus);
    } catch {
      // Lecture ratée : la prochaine réessaiera.
    }
  }, []);

  // Discussion à l'écran : relue toutes les dix secondes et marquée lue. Bulle fermée : une fois par minute, pour la pastille.
  const aLEcran = ouvert && onglet === "support";
  useEffect(() => {
    if (!aUnFil()) return;
    charger(aLEcran);
    const minuteur = setInterval(() => {
      if (!document.hidden) charger(aLEcran);
    }, aLEcran ? 10_000 : 60_000);
    return () => clearInterval(minuteur);
  }, [aLEcran, charger, suivi]);

  const dernier = messages?.at(-1)?.id;
  useEffect(() => {
    if (aLEcran) fin.current?.scrollIntoView({ block: "end" });
  }, [dernier, enAttente, aLEcran]);

  /** Premier message : le fil est créé, et la discussion prend la place du formulaire. */
  async function ouvrirLeFil(precedent: EtatAction, formData: FormData) {
    const etat = await ecrireEnVisiteurAction(precedent, formData);
    if (etat?.ok) {
      marquerFil(true);
      await charger(true);
      setSuivi((n) => n + 1);
    }
    return etat;
  }

  async function envoyer() {
    const aEnvoyer = texte.trim();
    if (!aEnvoyer || enAttente !== null) return;
    // Envoi optimiste : le message s'affiche tout de suite ; en cas de refus, son texte revient dans la zone de saisie.
    setEnAttente(aEnvoyer);
    setTexte("");
    setErreur(null);
    try {
      const reponse = await fetch("/api/support/visiteur", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ texte: aEnvoyer }) });
      const corps = await reponse.json().catch(() => ({}));
      if (!reponse.ok) throw new Error(corps.error || t("erreurs.formulaire"));
      await charger(true);
    } catch (e) {
      setTexte(aEnvoyer);
      setErreur(e instanceof Error ? e.message : t("erreurs.formulaire"));
    } finally {
      setEnAttente(null);
    }
  }

  return (
    <div className="print:hidden">
      {ouvert && (
        <section role="dialog" aria-label={t("bulle.titre")} className="fixed inset-0 z-50 flex flex-col bg-space-surface sm:inset-auto sm:bottom-24 sm:end-6 sm:max-h-[min(42rem,calc(100vh-8rem))] sm:w-[26rem] sm:rounded-2xl sm:border sm:border-space-border sm:shadow-flottante">
          <header className="flex items-center gap-3 bg-vert px-4 py-3 text-accent-fg sm:rounded-t-2xl">
            <div className="min-w-0 flex-1">
              <h2 className="font-heading text-lg font-bold">{t("bulle.titre")}</h2>
              <p className="text-sm opacity-85">{t("bulle.sousTitre")}</p>
            </div>
            <button type="button" onClick={() => setOuvert(false)} aria-label={t("bulle.fermer")} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg hover:bg-white/15">
              <Icon name="fermer" size={20} />
            </button>
          </header>
          <div role="tablist" aria-label={t("bulle.titre")} className="flex border-b border-space-border px-2">
            {(["support", "devis"] as const).map((o) => (
              <button key={o} type="button" role="tab" aria-selected={onglet === o} onClick={() => setOnglet(o)} className={`min-h-11 flex-1 border-b-2 px-3 text-sm font-bold ${onglet === o ? "border-vert text-vert" : "border-transparent text-ink-secondary hover:text-ink-primary"}`}>
                {t(`bulle.${o}`)}
              </button>
            ))}
          </div>
          {onglet === "support" && messages !== null ? (
            <div className="flex min-h-0 flex-1 flex-col" role="tabpanel">
              <ol className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto p-4" aria-label={t("visiteur.messages")}>
                <li className="mb-1 rounded-lg bg-sauge/60 px-3 py-2 text-xs text-ink-secondary">{t("visiteur.suivi")}</li>
                {messages.map((m) => (
                  <li key={m.id} className={`flex max-w-[85%] flex-col gap-0.5 ${m.deMoi ? "items-end self-end" : "items-start self-start"}`}>
                    {!m.deMoi && <span className="text-[11px] font-bold text-ink-secondary">{t("visiteur.equipe")}</span>}
                    <p className={`whitespace-pre-wrap break-words rounded-2xl px-3 py-2 text-sm ${m.deMoi ? "rounded-ee-md bg-vert text-accent-fg" : "rounded-es-md bg-sauge text-ink-primary"}`} dir="auto">{m.texte}</p>
                    <span className="text-[11px] text-ink-muted" dir="ltr">{m.quand}</span>
                  </li>
                ))}
                {enAttente !== null && (
                  <li className="flex max-w-[85%] flex-col items-end gap-0.5 self-end opacity-70">
                    <p className="whitespace-pre-wrap break-words rounded-2xl rounded-ee-md bg-vert px-3 py-2 text-sm text-accent-fg" dir="auto">{enAttente}</p>
                    <span className="text-[11px] text-ink-muted" role="status">{t("visiteur.envoi")}</span>
                  </li>
                )}
                <div ref={fin} />
              </ol>
              <form onSubmit={(e) => { e.preventDefault(); envoyer(); }} className="flex flex-col gap-1 border-t border-space-border p-2">
                {erreur && <p role="alert" className="px-1 text-xs text-erreur-texte">{erreur}</p>}
                <div className="flex items-end gap-2">
                  <label htmlFor="bulle-support-texte" className="sr-only">{t("visiteur.ecrire")}</label>
                  <textarea
                    id="bulle-support-texte"
                    rows={1}
                    maxLength={TEXTE_MAX_SUPPORT}
                    value={texte}
                    onChange={(e) => setTexte(e.target.value)}
                    // Entrée envoie ; Maj + Entrée va à la ligne.
                    onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); envoyer(); } }}
                    placeholder={t("visiteur.ecrire")}
                    className="input max-h-28 min-h-11 flex-1 resize-none"
                    dir="auto"
                  />
                  <button type="submit" disabled={!texte.trim() || enAttente !== null} aria-label={t("envoyer")} className="btn-primary h-11 w-11 shrink-0 !px-0">
                    <Icon name="chevron" size={20} />
                  </button>
                </div>
              </form>
            </div>
          ) : (
          <div className="min-h-0 flex-1 overflow-y-auto p-4" role="tabpanel">
            {onglet === "devis" ? (
              devis
            ) : (
              <FormulaireAction action={ouvrirLeFil} className="relative flex flex-col gap-3">
                <p className="text-sm text-ink-secondary">{t("visiteur.intro")}</p>
                <label className="flex flex-col gap-1">
                  <span className="field-label">{t("visiteur.nom")}</span>
                  <input name="nom" required maxLength={CHAMP_MAX_SUPPORT} className="input" dir="auto" autoComplete="name" />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="field-label">{t("visiteur.contact")}</span>
                  <input name="contact" required maxLength={CHAMP_MAX_SUPPORT} className="input" dir="ltr" autoComplete="email" />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="field-label">{t("visiteur.message")}</span>
                  <textarea name="texte" required rows={5} maxLength={TEXTE_MAX_SUPPORT} className="input" dir="auto" />
                </label>
                {/* Champ piège : hors de l'écran et hors de la tabulation, ignoré des lecteurs d'écran. */}
                <div aria-hidden className="absolute -start-[9999px] h-0 w-0 overflow-hidden">
                  <input name={CHAMP_PIEGE} type="text" tabIndex={-1} autoComplete="off" />
                </div>
                <button type="submit" className="btn-primary w-fit">{t("envoyer")}</button>
                <p className="text-xs text-ink-muted">{t("visiteur.dejaCompte")}</p>
              </FormulaireAction>
            )}
          </div>
          )}
        </section>
      )}
      <button
        ref={bouton}
        type="button"
        onClick={() => setOuvert((v) => !v)}
        aria-expanded={ouvert}
        aria-label={t("bulle.titre")}
        className={`bulle-contact fixed bottom-6 end-6 z-50 h-14 w-14 items-center justify-center rounded-full bg-vert text-accent-fg shadow-flottante hover:bg-vert-fonce ${ouvert ? "hidden sm:flex" : "flex"}`}
      >
        <Icon name={ouvert ? "fermer" : "messages"} size={26} />
        {!ouvert && <Compteur nombre={nonLus} libelle={t("visiteur.nonLus", { n: nonLus })} className="absolute -end-1 -top-1" />}
      </button>
    </div>
  );
}
