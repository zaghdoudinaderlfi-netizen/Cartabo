"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { LifeBuoy } from "lucide-react";
import { TEXTE_MAX } from "@/lib/messagerie-regles";
import { PAGE_MESSAGES, PAGE_SUPPORT } from "@/lib/roles";
import { Icon } from "@/components/ui/Icon";
import { Monogramme } from "@/components/ui/monogramme";
import { Compteur } from "@/components/notifications/compteur";
import { useNotifications } from "@/components/notifications/notifications-provider";
import { IconeModule } from "@/components/ui/icone-module";

type DiscussionRecente = { id: string; titre: string; objet: string; apercu: string; nonLus: number; quand: string };
type Connecte = { id: string; nom: string; role: string; classe: string | null };
type Donnees = { discussions: DiscussionRecente[]; connectes: Connecte[] };
/** Une fenêtre ouverte : une discussion existante (`id`), ou une discussion à deux à commencer (`avec`). */
type Fenetre = { cle: string; id?: string; avec?: string; /** Le fil du compte avec le support de Cartabo. */ support?: boolean; titre: string };
type MessageFil = { id: string; texte: string; deMoi: boolean; auteur: string; quand: string; fichiers: { id: string; nom: string }[] };

type Contexte = { donnees: Donnees; fenetres: Fenetre[]; ouvrir: (cible: { id?: string; avec?: string; support?: boolean; titre: string }) => void; fermer: (cle: string) => void; rafraichir: () => void };
const ContexteDock = createContext<Contexte | null>(null);
const useDock = () => {
  const contexte = useContext(ContexteDock);
  if (!contexte) throw new Error("useDock doit être utilisé sous DockProvider.");
  return contexte;
};

const FENETRES_MAX = 2;

/**
 * Discussions « à la Facebook » : les discussions récentes et les personnes
 * connectées, et les fenêtres de discussion ouvertes en bas de l'écran. Les
 * données suivent le compteur de notifications (toutes les 30 secondes, et à
 * chaque arrivée).
 */
export function DockProvider({ children }: { children: React.ReactNode }) {
  const { version } = useNotifications();
  const [donnees, setDonnees] = useState<Donnees>({ discussions: [], connectes: [] });
  const [fenetres, setFenetres] = useState<Fenetre[]>([]);

  const rafraichir = useCallback(async () => {
    try {
      const reponse = await fetch("/api/messages/dock", { cache: "no-store" });
      if (reponse.ok) setDonnees(await reponse.json());
    } catch {
      // Appel raté : le prochain réessaiera.
    }
  }, []);

  useEffect(() => {
    rafraichir();
    const minuteur = setInterval(() => {
      if (!document.hidden) rafraichir();
    }, 30_000);
    return () => clearInterval(minuteur);
  }, [rafraichir, version]);

  const ouvrir = useCallback<Contexte["ouvrir"]>((cible) => {
    const cle = cible.support ? "support" : (cible.id ?? `avec:${cible.avec}`);
    // Déjà ouverte : elle reste où elle est. Sinon elle prend la place de la plus ancienne.
    setFenetres((avant) => (avant.some((f) => f.cle === cle) ? avant : [...avant, { cle, ...cible }].slice(-FENETRES_MAX)));
  }, []);
  const fermer = useCallback((cle: string) => setFenetres((avant) => avant.filter((f) => f.cle !== cle)), []);

  return <ContexteDock.Provider value={{ donnees, fenetres, ouvrir, fermer, rafraichir }}>{children}</ContexteDock.Provider>;
}

function LigneConnecte({ personne, onClick }: { personne: Connecte; onClick: () => void }) {
  const tr = useTranslations("roles");
  return (
    <button type="button" onClick={onClick} className="flex min-h-11 w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-start hover:bg-sauge/60">
      <span className="relative shrink-0">
        <Monogramme nom={personne.nom} taille="sm" />
        <span aria-hidden className="absolute -bottom-0.5 -end-0.5 h-3 w-3 rounded-full border-2 border-space-surface bg-succes" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-bold text-ink-primary" dir="auto">{personne.nom}</span>
        <span className="block truncate text-xs text-ink-muted">{personne.role === "ELEVE" && personne.classe ? personne.classe : tr(personne.role)}</span>
      </span>
    </button>
  );
}

/**
 * Haut du tableau de bord : les discussions non lues, et les personnes
 * connectées à qui l'on peut écrire. Un clic ouvre la fenêtre de discussion.
 * Rien ne s'affiche s'il n'y a ni l'un ni l'autre.
 */
export function BlocMessagesAccueil() {
  const t = useTranslations("messagerie.dock");
  const { donnees, ouvrir } = useDock();
  const nonLues = donnees.discussions.filter((d) => d.nonLus > 0);
  if (nonLues.length === 0 && donnees.connectes.length === 0) return null;

  return (
    <section className="card mb-6 grid gap-x-6 gap-y-4 p-5 lg:grid-cols-2" aria-label={t("onglet")}>
      {nonLues.length > 0 && (
        <div className={donnees.connectes.length === 0 ? "lg:col-span-2" : ""}>
          <h2 className="section-title mb-2 flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-mod-messages-fond text-mod-messages">
              <IconeModule icone="messages" />
            </span>
            {t("nouveaux")}
            <Compteur nombre={nonLues.reduce((somme, d) => somme + d.nonLus, 0)} className="!shadow-none" />
          </h2>
          <ul className="flex flex-col">
            {nonLues.slice(0, 4).map((d) => (
              <li key={d.id}>
                <button type="button" onClick={() => ouvrir({ id: d.id, titre: d.titre })} className="notif-non-lue flex min-h-11 w-full items-center gap-3 rounded-lg px-3 py-2 text-start hover:bg-sauge/60">
                  <Monogramme nom={d.titre} taille="sm" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-bold text-ink-primary" dir="auto">{d.titre}</span>
                    <span className="block truncate text-sm text-ink-secondary" dir="auto">{d.apercu}</span>
                  </span>
                  <span className="shrink-0 text-xs text-ink-muted" dir="ltr">{d.quand}</span>
                  <Compteur nombre={d.nonLus} className="!shadow-none" />
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
      {donnees.connectes.length > 0 && (
        <div className={nonLues.length === 0 ? "lg:col-span-2" : ""}>
          <h2 className="section-title mb-2 flex items-center gap-2">
            <span aria-hidden className="h-2.5 w-2.5 rounded-full bg-succes" />
            {t("enLigne")}
            <span className="text-sm font-normal text-ink-muted">{donnees.connectes.length}</span>
          </h2>
          <ul className="grid gap-x-2 sm:grid-cols-2">
            {donnees.connectes.slice(0, 8).map((p) => (
              <li key={p.id}>
                <LigneConnecte personne={p} onClick={() => ouvrir({ avec: p.id, titre: p.nom })} />
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

/** Une fenêtre de discussion : le fil, relu toutes les dix secondes, et la zone de réponse. */
function FenetreDiscussion({ fenetre, decalage, demo }: { fenetre: Fenetre; /** Rang depuis le bord (0 = la plus proche de l'onglet). */ decalage: number; demo: boolean }) {
  const t = useTranslations("messagerie");
  const { fermer, rafraichir } = useDock();
  const notifications = useNotifications();
  const [id, setId] = useState(fenetre.id ?? null);
  const [messages, setMessages] = useState<MessageFil[] | null>(null);
  const [texte, setTexte] = useState("");
  const [enAttente, setEnAttente] = useState<string | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const fin = useRef<HTMLDivElement>(null);

  const charger = useCallback(async () => {
    try {
      const reponse = await fetch(fenetre.support ? "/api/support" : `/api/messages/fil?${id ? `id=${id}` : `avec=${fenetre.avec}`}`, { cache: "no-store" });
      if (!reponse.ok) return;
      const fil: { id: string | null; messages: MessageFil[] } = await reponse.json();
      if (fil.id && !fenetre.support) setId(fil.id);
      setMessages(fil.messages);
    } catch {
      // Lecture ratée : la prochaine réessaiera.
    }
  }, [id, fenetre.avec, fenetre.support]);

  useEffect(() => {
    // La lecture marque la discussion lue : le compteur de la cloche et la liste suivent.
    charger().then(() => { notifications.rafraichir(); rafraichir(); });
    const minuteur = setInterval(() => {
      if (!document.hidden) charger();
    }, 10_000);
    return () => clearInterval(minuteur);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- relancé seulement quand la discussion change
  }, [charger]);

  const dernier = messages?.at(-1)?.id;
  useEffect(() => {
    fin.current?.scrollIntoView({ block: "end" });
  }, [dernier, enAttente]);

  async function envoyer() {
    const aEnvoyer = texte.trim();
    if (!aEnvoyer || enAttente !== null) return;
    // Envoi optimiste : le message s'affiche tout de suite ; en cas de refus, son texte revient dans la zone de saisie.
    setEnAttente(aEnvoyer);
    setTexte("");
    setErreur(null);
    try {
      const reponse = await fetch(fenetre.support ? "/api/support" : "/api/messages/fil", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(fenetre.support ? { texte: aEnvoyer } : id ? { discussionId: id, texte: aEnvoyer } : { avec: fenetre.avec, texte: aEnvoyer }) });
      const corps = await reponse.json().catch(() => ({}));
      if (!reponse.ok) throw new Error(corps.error || t("erreurs.formulaire"));
      if (!fenetre.support) setId(corps.id);
      const suite = await fetch(fenetre.support ? "/api/support" : `/api/messages/fil?id=${corps.id}`, { cache: "no-store" });
      if (suite.ok) setMessages((await suite.json()).messages);
      rafraichir();
    } catch (e) {
      setTexte(aEnvoyer);
      setErreur(e instanceof Error ? e.message : t("erreurs.formulaire"));
    } finally {
      setEnAttente(null);
    }
  }

  return (
    <section
      aria-label={fenetre.titre}
      // Téléphone : plein écran. Ordinateur : une fenêtre posée en bas, à côté de l'onglet.
      className="fixed inset-0 z-[70] flex flex-col bg-space-surface lg:inset-auto lg:bottom-0 lg:end-[var(--fin)] lg:z-40 lg:h-[26rem] lg:w-80 lg:rounded-t-xl lg:border lg:border-b-0 lg:border-space-border lg:shadow-flottante"
      // À gauche de l'onglet (6 rem du bord + 18 rem de large), une fenêtre après l'autre.
      style={{ "--fin": `calc(${decalage} * 20.75rem + 24.75rem)` } as React.CSSProperties}
    >
      <header className="flex items-center gap-2 rounded-t-xl bg-vert px-3 py-2 text-accent-fg">
        <Monogramme nom={fenetre.titre} taille="xs" />
        <h2 className="min-w-0 flex-1 truncate text-sm font-bold" dir="auto">{fenetre.titre}</h2>
        {(id || fenetre.support) && (
          <Link href={fenetre.support ? PAGE_SUPPORT : `${PAGE_MESSAGES}/${id}`} onClick={() => fermer(fenetre.cle)} aria-label={t("dock.ouvrirEnGrand")} title={t("dock.ouvrirEnGrand")} className="flex h-9 w-9 items-center justify-center rounded-lg hover:bg-white/15">
            <Icon name="messages" size={18} className="icon-mute" />
          </Link>
        )}
        <button type="button" onClick={() => fermer(fenetre.cle)} aria-label={t("dock.fermer")} title={t("dock.fermer")} className="flex h-9 w-9 items-center justify-center rounded-lg hover:bg-white/15">
          <Icon name="fermer" size={18} />
        </button>
      </header>

      <ol className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto p-3" aria-label={t("messages")}>
        {messages === null ? (
          <li className="m-auto text-sm text-ink-muted">{t("dock.chargement")}</li>
        ) : messages.length === 0 && enAttente === null ? (
          <li className="m-auto text-center text-sm text-ink-muted">{t("dock.debut")}</li>
        ) : (
          messages.map((m) => (
            <li key={m.id} className={`flex max-w-[85%] flex-col gap-0.5 ${m.deMoi ? "items-end self-end" : "items-start self-start"}`}>
              {m.texte && (
                <p className={`whitespace-pre-wrap break-words rounded-2xl px-3 py-2 text-sm ${m.deMoi ? "rounded-ee-md bg-vert text-accent-fg" : "rounded-es-md bg-sauge text-ink-primary"}`} dir="auto">{m.texte}</p>
              )}
              {m.fichiers.map((f) => (
                <a key={f.id} href={`/api/messages/fichiers/${f.id}`} download className="flex max-w-full items-center gap-1.5 rounded-lg border border-space-border px-2 py-1 text-xs font-semibold text-ink-primary hover:bg-sauge/60">
                  <Icon name="documents" size={14} />
                  <span className="truncate" dir="auto">{f.nom}</span>
                </a>
              ))}
              <span className="text-[11px] text-ink-muted" dir="ltr">{m.quand}</span>
            </li>
          ))
        )}
        {enAttente !== null && (
          <li className="flex max-w-[85%] flex-col items-end gap-0.5 self-end opacity-70">
            <p className="whitespace-pre-wrap break-words rounded-2xl rounded-ee-md bg-vert px-3 py-2 text-sm text-accent-fg" dir="auto">{enAttente}</p>
            <span className="text-[11px] text-ink-muted" role="status">{t("envoi")}</span>
          </li>
        )}
        <div ref={fin} />
      </ol>

      {!demo && (
        <form onSubmit={(e) => { e.preventDefault(); envoyer(); }} className="flex flex-col gap-1 border-t border-space-border p-2">
          {erreur && <p role="alert" className="px-1 text-xs text-erreur-texte">{erreur}</p>}
          <div className="flex items-end gap-2">
            <label htmlFor={`dock-${fenetre.cle}`} className="sr-only">{t("repondre")}</label>
            <textarea
              id={`dock-${fenetre.cle}`}
              rows={1}
              maxLength={TEXTE_MAX}
              value={texte}
              onChange={(e) => setTexte(e.target.value)}
              // Entrée envoie ; Maj + Entrée va à la ligne.
              onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); envoyer(); } }}
              placeholder={t("repondre")}
              className="input max-h-28 min-h-11 flex-1 resize-none"
              dir="auto"
              autoFocus
            />
            <button type="submit" disabled={!texte.trim() || enAttente !== null} aria-label={t("envoyer")} className="btn-primary h-11 w-11 shrink-0 !px-0">
              <Icon name="chevron" size={20} />
            </button>
          </div>
        </form>
      )}
    </section>
  );
}

/**
 * L'onglet « Discussions » en bas de l'écran (ordinateur) et les fenêtres
 * ouvertes. Absent des pages de la messagerie, qui montrent déjà tout.
 */
export function Dock({ demo }: { demo: boolean }) {
  const t = useTranslations("messagerie.dock");
  const ts = useTranslations("support");
  const pathname = usePathname();
  const { donnees, fenetres, ouvrir } = useDock();
  const { etat } = useNotifications();
  const [ouvert, setOuvert] = useState(false);
  if (pathname === PAGE_MESSAGES || pathname.startsWith(`${PAGE_MESSAGES}/`)) return null;

  return (
    <div className="print:hidden">
      <div className="fixed bottom-0 end-24 z-40 hidden w-72 flex-col rounded-t-xl border border-b-0 border-space-border bg-space-surface shadow-flottante lg:flex">
        <button type="button" onClick={() => setOuvert((v) => !v)} aria-expanded={ouvert} className="flex min-h-11 items-center gap-2 rounded-t-xl px-3 text-start hover:bg-sauge/60">
          <IconeModule icone="messages" />
          <span className="flex-1 text-sm font-bold text-ink-primary">{t("onglet")}</span>
          <Compteur nombre={etat.messages} className="!shadow-none" />
          {donnees.connectes.length > 0 && (
            <span className="flex items-center gap-1 text-xs text-ink-muted">
              <span aria-hidden className="h-2 w-2 rounded-full bg-succes" />
              {donnees.connectes.length}
            </span>
          )}
          <Icon name="chevron" size={16} className={`text-ink-muted transition-transform ${ouvert ? "rotate-90" : "-rotate-90"}`} />
        </button>
        {ouvert && (
          <div className="flex max-h-[60vh] flex-col gap-3 overflow-y-auto border-t border-space-border p-2">
            {/* Le support de Cartabo, toujours en tête : problèmes techniques, questions sur la plateforme. */}
            <button type="button" onClick={() => ouvrir({ support: true, titre: ts("titre") })} className="flex min-h-11 w-full items-center gap-2.5 rounded-lg bg-mod-cours-fond px-2 py-1.5 text-start text-mod-cours hover:brightness-95">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-space-surface">
                <IconeModule icone={LifeBuoy} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-bold">{ts("titre")}</span>
                <span className="block truncate text-xs opacity-80">{ts("dock")}</span>
              </span>
            </button>
            {donnees.connectes.length > 0 && (
              <div>
                <h3 className="eyebrow px-2 pb-1">{t("enLigne")}</h3>
                <ul>
                  {donnees.connectes.map((p) => (
                    <li key={p.id}>
                      <LigneConnecte personne={p} onClick={() => ouvrir({ avec: p.id, titre: p.nom })} />
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <div>
              <h3 className="eyebrow px-2 pb-1">{t("recentes")}</h3>
              {donnees.discussions.length === 0 ? (
                <p className="px-2 py-3 text-sm text-ink-muted">{t("aucune")}</p>
              ) : (
                <ul>
                  {donnees.discussions.map((d) => (
                    <li key={d.id}>
                      <button type="button" onClick={() => ouvrir({ id: d.id, titre: d.titre })} className={`flex min-h-11 w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-start hover:bg-sauge/60 ${d.nonLus > 0 ? "notif-non-lue" : ""}`}>
                        <Monogramme nom={d.titre} taille="sm" />
                        <span className="min-w-0 flex-1">
                          <span className={`block truncate text-sm text-ink-primary ${d.nonLus > 0 ? "font-bold" : "font-semibold"}`} dir="auto">{d.titre}</span>
                          <span className="block truncate text-xs text-ink-secondary" dir="auto">{d.apercu}</span>
                        </span>
                        <Compteur nombre={d.nonLus} className="!shadow-none" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <Link href={PAGE_MESSAGES} className="btn-ghost text-sm">{t("toutVoir")}</Link>
          </div>
        )}
      </div>

      {fenetres.map((f, i) => (
        <FenetreDiscussion key={f.cle} fenetre={f} decalage={fenetres.length - 1 - i} demo={demo} />
      ))}
    </div>
  );
}
