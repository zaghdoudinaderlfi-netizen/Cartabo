"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useFormatter, useNow, useTranslations } from "next-intl";
import type { NotificationVue } from "@/lib/notifications";
import { HABILLAGE, jourDe, type Jour } from "@/lib/notifications-regles";
import { PAGE_NOTIFICATIONS } from "@/lib/roles";
import { Icon } from "@/components/ui/Icon";
import { Compteur, PointNouveau } from "./compteur";
import { useNotifications } from "./notifications-provider";
import { IconeModule } from "@/components/ui/icone-module";

const PASTILLES = {
  notes: "bg-mod-notes-fond text-mod-notes",
  absences: "bg-mod-absences-fond text-mod-absences",
  cahier: "bg-mod-cahier-fond text-mod-cahier",
  cours: "bg-mod-cours-fond text-mod-cours",
  messages: "bg-mod-messages-fond text-mod-messages",
  reglages: "bg-mod-reglages-fond text-mod-reglages",
} as const;

/** Icône du module d'une notification, sur sa pastille. */
export function PastilleNotification({ type, taille = 36 }: { type: NotificationVue["type"]; taille?: number }) {
  const { icone, module } = HABILLAGE[type];
  return (
    <span className={`flex shrink-0 items-center justify-center rounded-lg ${PASTILLES[module]}`} style={{ width: taille, height: taille }}>
      <IconeModule icone={icone} taille={Math.round(taille * 0.58)} />
    </span>
  );
}

/** Un lien de notification ne mène qu'à une page du site, jamais à une adresse externe. */
export const lienInterne = (lien: string | null) => (lien && lien.startsWith("/") && !lien.startsWith("//") ? lien : PAGE_NOTIFICATIONS);

const JOURS: Jour[] = ["aujourdhui", "hier", "semaine", "avant"];

/**
 * Liste des notifications : onglets « Non lues » et « Toutes », lignes rangées
 * par jour, marquage optimiste au clic. Sert au panneau de la cloche et à la
 * page /notifications.
 */
export function ListeNotifications({ onOuvrir }: { onOuvrir?: () => void }) {
  const t = useTranslations("notifications");
  const format = useFormatter();
  const maintenant = useNow({ updateInterval: 60_000 });
  const router = useRouter();
  const { etat, marquerLue, toutMarquerLu, version } = useNotifications();
  const [onglet, setOnglet] = useState<"nonlues" | "toutes">("nonlues");
  const [lignes, setLignes] = useState<NotificationVue[] | null>(null);
  const [curseur, setCurseur] = useState<string | null>(null);
  const [erreur, setErreur] = useState(false);

  const charger = useCallback(async (suite: string | null) => {
    try {
      const reponse = await fetch(`/api/notifications?filtre=${onglet}${suite ? `&cursor=${suite}` : ""}`, { cache: "no-store" });
      if (!reponse.ok) throw new Error();
      const page: { notifications: NotificationVue[]; curseurSuivant: string | null } = await reponse.json();
      setLignes((avant) => (suite && avant ? [...avant, ...page.notifications] : page.notifications));
      setCurseur(page.curseurSuivant);
      setErreur(false);
    } catch {
      setErreur(true);
    }
  }, [onglet]);

  // Rechargée à l'ouverture, au changement d'onglet et à chaque arrivée.
  useEffect(() => {
    charger(null);
  }, [charger, version]);

  function ouvrir(n: NotificationVue) {
    marquerLue(n);
    setLignes((avant) => (avant ? (onglet === "nonlues" ? avant.filter((l) => l.id !== n.id) : avant.map((l) => (l.id === n.id ? { ...l, lu: true } : l))) : avant));
    onOuvrir?.();
    router.push(lienInterne(n.lien));
  }

  function toutLire() {
    toutMarquerLu();
    setLignes((avant) => (avant ? (onglet === "nonlues" ? [] : avant.map((l) => ({ ...l, lu: true }))) : avant));
  }

  const parJour = JOURS.map((jour) => ({ jour, lignes: (lignes ?? []).filter((l) => jourDe(new Date(l.date), maintenant) === jour) })).filter((g) => g.lignes.length > 0);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div role="tablist" aria-label={t("titre")} className="flex gap-1 border-b border-space-border px-3">
        {(["nonlues", "toutes"] as const).map((o) => (
          <button
            key={o}
            type="button"
            role="tab"
            aria-selected={onglet === o}
            onClick={() => { setLignes(null); setOnglet(o); }}
            className={`flex min-h-11 items-center gap-2 border-b-2 px-3 text-sm font-bold ${onglet === o ? "border-vert text-vert" : "border-transparent text-ink-secondary hover:text-ink-primary"}`}
          >
            {t(o === "nonlues" ? "nonLues" : "toutes")}
            {o === "nonlues" && <Compteur nombre={etat.total} />}
          </button>
        ))}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto" role="tabpanel">
        {erreur ? (
          <p className="p-6 text-center text-sm text-erreur-texte">{t("erreur")}</p>
        ) : lignes === null ? (
          <p className="p-6 text-center text-sm text-ink-muted">{t("chargement")}</p>
        ) : lignes.length === 0 ? (
          <p className="p-8 text-center text-sm text-ink-secondary">{t(onglet === "nonlues" ? "vide" : "videToutes")}</p>
        ) : (
          <>
            {parJour.map(({ jour, lignes: duJour }) => (
              <section key={jour}>
                <h3 className="eyebrow px-4 pb-1 pt-4">{t(jour)}</h3>
                <ul>
                  {duJour.map((n) => (
                    <li key={n.id}>
                      <button type="button" onClick={() => ouvrir(n)} className={`flex min-h-14 w-full items-start gap-3 px-4 py-3 text-start hover:bg-sauge/60 ${n.lu ? "" : "notif-non-lue"}`}>
                        <PastilleNotification type={n.type} />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-bold text-ink-primary" dir="auto">{n.titre}</span>
                          {n.corps && <span className="block truncate text-sm text-ink-secondary" dir="auto">{n.corps}</span>}
                          <span className="block text-xs text-ink-muted">{format.relativeTime(new Date(n.date), maintenant)}</span>
                        </span>
                        {!n.lu && <PointNouveau className="mt-1.5 shrink-0 !shadow-none" />}
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
            {curseur && (
              <div className="p-3 text-center">
                <button type="button" onClick={() => charger(curseur)} className="btn-ghost text-sm">{t("voirPlus")}</button>
              </div>
            )}
          </>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-space-border px-3 py-2">
        <button type="button" onClick={toutLire} disabled={etat.total === 0} className="btn-ghost text-sm">
          <Icon name="valider" size={16} />
          {t("toutLu")}
        </button>
        <Link href={`${PAGE_NOTIFICATIONS}/reglages`} onClick={onOuvrir} className="btn-ghost text-sm">
          <Icon name="parametres" size={16} className="icon-mute" />
          {t("reglages")}
        </Link>
      </div>
    </div>
  );
}

/**
 * Cloche de l'en-tête et centre de notifications : un panneau de 380 px sous
 * la cloche sur ordinateur, le plein écran avec un bouton retour sur
 * téléphone. Échap ferme le panneau et rend le focus à la cloche.
 */
export function Cloche() {
  const t = useTranslations("notifications");
  const { etat } = useNotifications();
  const [ouvert, setOuvert] = useState(false);
  const bouton = useRef<HTMLButtonElement>(null);
  const panneau = useRef<HTMLDivElement>(null);

  const fermer = useCallback((rendreFocus = true) => {
    setOuvert(false);
    if (rendreFocus) bouton.current?.focus();
  }, []);

  useEffect(() => {
    if (!ouvert) return;
    const surTouche = (e: KeyboardEvent) => {
      if (e.key === "Escape") fermer();
    };
    const surClic = (e: MouseEvent) => {
      if (!panneau.current?.contains(e.target as Node) && !bouton.current?.contains(e.target as Node)) fermer(false);
    };
    document.addEventListener("keydown", surTouche);
    document.addEventListener("mousedown", surClic);
    panneau.current?.querySelector<HTMLElement>("button, a")?.focus();
    return () => {
      document.removeEventListener("keydown", surTouche);
      document.removeEventListener("mousedown", surClic);
    };
  }, [ouvert, fermer]);

  return (
    <div className="relative">
      <button
        ref={bouton}
        type="button"
        onClick={() => setOuvert((v) => !v)}
        aria-haspopup="dialog"
        aria-expanded={ouvert}
        className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-ink-primary hover:bg-sauge"
      >
        <Icon name="notifications" size={22} label={etat.total === 0 ? t("cloche") : undefined} />
        <Compteur nombre={etat.total} libelle={t("compteur", { nombre: etat.total })} className="absolute end-0.5 top-0.5" />
      </button>

      {/* Rendu à la racine de la page : l'en-tête, flouté, enfermerait sinon le panneau sous la barre du bas. */}
      {ouvert && createPortal(
        <div
          ref={panneau}
          role="dialog"
          aria-label={t("titre")}
          className="fixed inset-0 z-[70] flex flex-col bg-space-surface lg:inset-auto lg:end-8 lg:top-[3.75rem] lg:h-[min(70vh,560px)] lg:w-[380px] lg:rounded-xl lg:border lg:border-space-border lg:shadow-flottante"
        >
          <div className="flex items-center gap-2 border-b border-space-border px-2 py-2 lg:px-4">
            <button type="button" onClick={() => fermer()} aria-label={t("retour")} className="flex h-11 w-11 items-center justify-center rounded-lg text-ink-primary hover:bg-sauge lg:hidden">
              <Icon name="chevron" size={22} className="rotate-180" />
            </button>
            <h2 className="flex-1 font-heading text-lg font-bold text-ink-primary">{t("titre")}</h2>
            <button type="button" onClick={() => fermer()} aria-label={t("fermer")} className="hidden h-10 w-10 items-center justify-center rounded-lg text-ink-secondary hover:bg-sauge lg:flex">
              <Icon name="fermer" size={18} />
            </button>
          </div>
          <ListeNotifications onOuvrir={() => fermer(false)} />
        </div>,
        document.body
      )}
    </div>
  );
}
