"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import type { EtatNotifications, NotificationVue } from "@/lib/notifications";
import { titreAvecCompteur, typeDeLaPage, type TypeDeNotification } from "@/lib/notifications-regles";
import { jouerSonGeneral, jouerSonNote } from "@/lib/notification-sound";

const INTERVALLE_MS = 30_000;

type Contexte = {
  etat: EtatNotifications;
  /** Notification à annoncer par un toast ; `nombre` > 1 quand plusieurs sont arrivées pendant qu'il était affiché. */
  toast: { notification: NotificationVue; nombre: number } | null;
  fermerToast: () => void;
  rafraichir: () => Promise<void>;
  /** Marquages optimistes : le compteur baisse tout de suite, et revient si le serveur refuse. */
  marquerLue: (notification: Pick<NotificationVue, "id" | "type" | "lu">) => void;
  toutMarquerLu: () => void;
  /** Incrémenté à chaque changement venu du serveur : le centre de notifications recharge sa liste. */
  version: number;
};

const ContexteNotifications = createContext<Contexte | null>(null);

export function useNotifications(): Contexte {
  const contexte = useContext(ContexteNotifications);
  if (!contexte) throw new Error("useNotifications doit être utilisé sous NotificationsProvider.");
  return contexte;
}

async function demander(corps: object): Promise<boolean> {
  try {
    const reponse = await fetch("/api/notifications/read", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corps) });
    return reponse.ok;
  } catch {
    return false;
  }
}

/** Favicon avec un point orange : dessiné une fois, à partir de l'icône du site. */
function faviconAvecPoint(): Promise<string | null> {
  return new Promise((resoudre) => {
    const image = new Image();
    image.onload = () => {
      const toile = document.createElement("canvas");
      toile.width = toile.height = 64;
      const ctx = toile.getContext("2d");
      if (!ctx) return resoudre(null);
      ctx.drawImage(image, 0, 0, 64, 64);
      ctx.beginPath();
      ctx.arc(49, 15, 13, 0, Math.PI * 2);
      ctx.fillStyle = "#FFFFFF";
      ctx.fill();
      ctx.beginPath();
      ctx.arc(49, 15, 10, 0, Math.PI * 2);
      ctx.fillStyle = "#E3793B";
      ctx.fill();
      resoudre(toile.toDataURL("image/png"));
    };
    image.onerror = () => resoudre(null);
    image.src = "/brand/favicon.svg";
  });
}

/**
 * Source unique des notifications côté navigateur. Interroge le compteur
 * toutes les 30 secondes quand l'onglet est visible, tout de suite au retour
 * sur l'onglet et dès que le service worker signale un push. Tient à jour le
 * titre de l'onglet, le favicon et la pastille de l'application installée.
 */
export function NotificationsProvider({ initial, children }: { initial: EtatNotifications; children: React.ReactNode }) {
  const [etat, setEtat] = useState(initial);
  const [toast, setToast] = useState<Contexte["toast"]>(null);
  const [version, setVersion] = useState(0);
  const pathname = usePathname();
  const precedent = useRef(initial);
  const refusSur = useRef<string | null>(null);
  const toastRef = useRef(toast);
  toastRef.current = toast;

  const recevoir = useCallback((nouveau: EtatNotifications) => {
    const avant = precedent.current;
    precedent.current = nouveau;
    setEtat(nouveau);
    if (nouveau.total !== avant.total || nouveau.derniere?.id !== avant.derniere?.id || nouveau.derniere?.date !== avant.derniere?.date) setVersion((v) => v + 1);

    // Une arrivée : la dernière non lue a changé (ou a été regroupée) et elle est plus récente.
    const d = nouveau.derniere;
    const arrivee = d && (d.id !== avant.derniere?.id || d.date !== avant.derniere?.date) && (!avant.derniere || d.date > avant.derniere.date);
    if (!arrivee) return;
    if (d.type === "NOTE") jouerSonNote();
    else jouerSonGeneral();
    // Un seul toast à la fois : les suivants s'ajoutent à son compteur.
    setToast({ notification: d, nombre: toastRef.current ? toastRef.current.nombre + 1 : 1 });
  }, []);

  const rafraichir = useCallback(async () => {
    try {
      const reponse = await fetch("/api/notifications/unread-count", { cache: "no-store" });
      if (reponse.ok) recevoir(await reponse.json());
    } catch {
      // Appel raté (réseau) : sans conséquence, le prochain réessaiera.
    }
  }, [recevoir]);

  useEffect(() => {
    const tic = () => {
      if (!document.hidden) rafraichir();
    };
    const minuteur = setInterval(tic, INTERVALLE_MS);
    document.addEventListener("visibilitychange", tic);
    // Le service worker prévient la page à chaque push reçu (worker/index.js).
    const surMessage = (e: MessageEvent) => {
      if (e.data?.type === "cartabo-push") rafraichir();
    };
    navigator.serviceWorker?.addEventListener("message", surMessage);
    return () => {
      clearInterval(minuteur);
      document.removeEventListener("visibilitychange", tic);
      navigator.serviceWorker?.removeEventListener("message", surMessage);
    };
  }, [rafraichir]);

  // Changement de page : l'état serveur a pu bouger (discussion ouverte, annonce lue).
  useEffect(() => {
    rafraichir();
  }, [pathname, rafraichir]);

  const appliquer = useCallback((modifier: (e: EtatNotifications) => EtatNotifications, corps: object) => {
    const avant = precedent.current;
    const apres = modifier(avant);
    precedent.current = apres;
    setEtat(apres);
    return demander(corps).then((ok) => {
      if (ok) {
        rafraichir();
        return true;
      }
      // Refus du serveur : le compteur revient en arrière.
      precedent.current = avant;
      setEtat(avant);
      return false;
    });
  }, [rafraichir]);

  const sansType = (e: EtatNotifications, type: TypeDeNotification, combien: number): EtatNotifications => {
    const retire = Math.min(combien, e.parType[type]);
    return {
      ...e,
      total: e.total - retire,
      parType: { ...e.parType, [type]: e.parType[type] - retire },
      derniere: e.derniere?.type === type && retire === e.parType[type] ? null : e.derniere,
      prioritaires: retire === e.parType[type] ? e.prioritaires.filter((p) => p.type !== type) : e.prioritaires,
    };
  };

  const marquerLue = useCallback<Contexte["marquerLue"]>((n) => {
    if (n.lu) return;
    appliquer((e) => ({ ...sansType(e, n.type, 1), derniere: e.derniere?.id === n.id ? null : e.derniere, prioritaires: e.prioritaires.filter((p) => p.id !== n.id) }), { id: n.id });
    setToast((t) => (t?.notification.id === n.id ? null : t));
  }, [appliquer]);

  const toutMarquerLu = useCallback(() => {
    appliquer((e) => ({ ...e, total: 0, parType: Object.fromEntries(Object.keys(e.parType).map((k) => [k, 0])) as EtatNotifications["parType"], derniere: null, prioritaires: [] }), { tout: true });
    setToast(null);
  }, [appliquer]);

  // Ouvrir la page d'un module efface son badge : ses notifications sont lues.
  useEffect(() => {
    const type = typeDeLaPage(pathname);
    // Après un refus du serveur, on ne réessaie pas en boucle sur la même page.
    if (!type || precedent.current.parType[type] === 0 || refusSur.current === pathname) return;
    appliquer((e) => sansType(e, type, e.parType[type]), { type }).then((ok) => {
      refusSur.current = ok ? null : pathname;
    });
  }, [pathname, etat.parType, appliquer]);

  // Titre de l'onglet : « (3) Cartabo ». Next réécrit le titre à chaque page : on le surveille.
  useEffect(() => {
    const poser = () => {
      const voulu = titreAvecCompteur(document.title, etat.total);
      if (document.title !== voulu) document.title = voulu;
    };
    poser();
    const titre = document.querySelector("title");
    if (!titre) return;
    const observateur = new MutationObserver(poser);
    observateur.observe(titre, { childList: true });
    return () => observateur.disconnect();
  }, [etat.total, pathname]);

  // Favicon à point orange, et pastille sur l'icône de l'application installée.
  const nonLu = etat.total > 0;
  useEffect(() => {
    let annule = false;
    const liens = [...document.querySelectorAll<HTMLLinkElement>('link[rel="icon"]')];
    const origines = liens.map((l) => l.href);
    if (nonLu) {
      faviconAvecPoint().then((url) => {
        if (url && !annule) liens.forEach((l) => (l.href = url));
      });
    }
    return () => {
      annule = true;
      liens.forEach((l, i) => (l.href = origines[i]));
    };
  }, [nonLu]);

  useEffect(() => {
    const nav = navigator as Navigator & { setAppBadge?: (n?: number) => Promise<void>; clearAppBadge?: () => Promise<void> };
    if (etat.total > 0) nav.setAppBadge?.(etat.total).catch(() => {});
    else nav.clearAppBadge?.().catch(() => {});
  }, [etat.total]);

  const fermerToast = useCallback(() => setToast(null), []);

  return <ContexteNotifications.Provider value={{ etat, toast, fermerToast, rafraichir, marquerLue, toutMarquerLu, version }}>{children}</ContexteNotifications.Provider>;
}
