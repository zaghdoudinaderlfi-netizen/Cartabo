"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { IconeModule } from "@/components/ui/icone-module";

const VAPID_PUBLIC_KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
const CLE_STOCKAGE_MASQUE = "lfi-push-prompt-masque";

function urlBase64VersUint8Array(base64: string): Uint8Array {
  const complement = "=".repeat((4 - (base64.length % 4)) % 4);
  const base64Sur = (base64 + complement).replace(/-/g, "+").replace(/_/g, "/");
  const brut = window.atob(base64Sur);
  return Uint8Array.from([...brut].map((c) => c.charCodeAt(0)));
}

/**
 * Carte de l'accueil qui propose d'activer les notifications push. Jamais de
 * demande du navigateur au chargement : la carte explique d'abord, et la
 * demande ne s'ouvre qu'après un clic sur « Activer ». Elle n'apparaît que si
 * la permission n'a pas déjà été tranchée et que la carte n'a pas été écartée.
 *
 * Sur iPhone, le push ne marche que depuis l'application ajoutée à l'écran
 * d'accueil (iOS 16.4 ou plus) : dans Safari, la carte montre à la place le
 * chemin « Partager → Sur l'écran d'accueil ».
 */
export function PushNotificationPrompt() {
  const t = useTranslations("push");
  const ti = useTranslations("installation");
  const [visible, setVisible] = useState<false | "activer" | "iphone">(false);
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  useEffect(() => {
    if (!VAPID_PUBLIC_KEY) return;
    try {
      if (localStorage.getItem(CLE_STOCKAGE_MASQUE)) return;
    } catch {
      // localStorage indisponible (navigation privée) : la carte reste affichée,
      // simplement sans mémoriser qu'elle a été écartée.
    }
    // iPad récent : il se présente comme un Mac, mais avec un écran tactile.
    const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    const installee = window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
    if (ios && !installee) return setVisible("iphone");
    if (typeof Notification === "undefined" || !("serviceWorker" in navigator) || !("PushManager" in window)) return;
    if (Notification.permission !== "default") return;
    setVisible("activer");
  }, []);

  function masquer() {
    setVisible(false);
    try {
      localStorage.setItem(CLE_STOCKAGE_MASQUE, "1");
    } catch {
      // Sans conséquence : le bandeau pourra réapparaître à la prochaine visite.
    }
  }

  async function activer() {
    setEnCours(true);
    setErreur(null);
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        masquer();
        return;
      }

      const registration = await navigator.serviceWorker.ready;
      const abonnement = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64VersUint8Array(VAPID_PUBLIC_KEY!) as BufferSource,
      });

      const reponse = await fetch("/api/push/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(abonnement.toJSON()),
      });
      if (!reponse.ok) throw new Error("Échec de l'enregistrement de l'abonnement.");

      setVisible(false);
    } catch {
      setErreur(t("erreur"));
    } finally {
      setEnCours(false);
    }
  }

  if (!visible) return null;

  return (
    <section className="card animate-fade-in-up flex flex-col gap-3 p-5 sm:flex-row sm:items-center" aria-label={t("question")}>
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-mod-messages-fond text-mod-messages">
        <IconeModule icone="notifications" taille={24} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="font-bold text-ink-primary">{visible === "iphone" ? t("iphoneTitre") : t("question")}</p>
        {visible === "iphone" ? (
          <>
            <p className="mt-1 text-sm text-ink-secondary">{t("iphoneIntro")}</p>
            <ol className="mt-2 list-decimal ps-5 text-sm text-ink-primary">
              <li>{t("iphoneEtape1")}</li>
              <li>{t("iphoneEtape2")}</li>
              <li>{t("iphoneEtape3")}</li>
            </ol>
          </>
        ) : (
          <p className="mt-1 text-sm text-ink-secondary">{t("intro")}</p>
        )}
        {erreur && <p className="mt-1 text-sm text-erreur-texte">{erreur}</p>}
      </div>
      <div className="flex shrink-0 gap-2">
        <button type="button" onClick={masquer} className="btn-ghost">
          {visible === "iphone" ? ti("fermer") : ti("plusTard")}
        </button>
        {visible === "activer" && (
          <button type="button" onClick={activer} disabled={enCours} className="btn-primary">
            {enCours ? t("activation") : t("activer")}
          </button>
        )}
      </div>
    </section>
  );
}
