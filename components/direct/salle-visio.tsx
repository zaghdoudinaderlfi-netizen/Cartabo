"use client";

import { useEffect, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { PhoneOff, Video } from "lucide-react";

export type AccesVisio = { domaine: string; appId: string; salle: string; jeton: string };

type ApiJitsi = { dispose: () => void; addListener: (evenement: string, suite: () => void) => void };
type FabriqueJitsi = new (domaine: string, options: Record<string, unknown>) => ApiJitsi;

/** Charge une seule fois le script de la visio, depuis le domaine de l'application JaaS. */
function chargerScript(acces: AccesVisio): Promise<FabriqueJitsi> {
  const fenetre = window as unknown as { JitsiMeetExternalAPI?: FabriqueJitsi };
  if (fenetre.JitsiMeetExternalAPI) return Promise.resolve(fenetre.JitsiMeetExternalAPI);
  return new Promise((resoudre, rejeter) => {
    const script = document.createElement("script");
    script.src = `https://${acces.domaine}/${acces.appId}/external_api.js`;
    script.async = true;
    script.onload = () => (fenetre.JitsiMeetExternalAPI ? resoudre(fenetre.JitsiMeetExternalAPI) : rejeter(new Error("api absente")));
    script.onerror = () => rejeter(new Error("script non chargé"));
    document.head.appendChild(script);
  });
}

/**
 * La salle de visioconférence du cours, dans la page : rien à coller, rien à
 * installer. La caméra et le micro ne s'allument qu'après un clic sur
 * « Rejoindre », et un écran de réglage précède l'entrée dans la salle.
 */
export function SalleVisio({ acces, titre, micCoupe = false }: { acces: AccesVisio; /** Affiché dans la salle (matière et classe). */ titre: string; /** L'élève entre micro coupé. */ micCoupe?: boolean }) {
  const t = useTranslations("direct.visio");
  const langue = useLocale();
  const cadre = useRef<HTMLDivElement>(null);
  const [etat, setEtat] = useState<"ferme" | "chargement" | "ouvert" | "erreur">("ferme");

  useEffect(() => {
    if (etat !== "chargement" || !cadre.current) return;
    let api: ApiJitsi | null = null;
    let annule = false;
    chargerScript(acces)
      .then((Jitsi) => {
        if (annule || !cadre.current) return;
        api = new Jitsi(acces.domaine, {
          roomName: `${acces.appId}/${acces.salle}`,
          jwt: acces.jeton,
          parentNode: cadre.current,
          width: "100%",
          height: "100%",
          lang: langue === "ar" ? "ar" : "fr",
          configOverwrite: { subject: titre, prejoinConfig: { enabled: true }, startWithAudioMuted: micCoupe, disableDeepLinking: true },
          interfaceConfigOverwrite: { MOBILE_APP_PROMO: false },
        });
        api.addListener("readyToClose", () => setEtat("ferme"));
        setEtat("ouvert");
      })
      .catch(() => !annule && setEtat("erreur"));
    return () => {
      annule = true;
      api?.dispose();
    };
    // La salle reste montée tant qu'on ne la quitte pas : seul le passage à « chargement » la crée.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [etat === "ferme"]);

  if (etat === "ferme" || etat === "erreur") {
    return (
      <div className="flex flex-col items-start gap-2 rounded-2xl border border-space-border bg-space-surface2 p-4">
        <button type="button" onClick={() => setEtat("chargement")} className="btn-primary">
          <Video className="h-4 w-4" aria-hidden />
          {t("rejoindre")}
        </button>
        <p className="text-xs text-ink-secondary">{t("aide")}</p>
        {etat === "erreur" && <p role="alert" className="text-sm text-red-500">{t("erreur")}</p>}
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-2">
      <div ref={cadre} className="h-[70vh] min-h-[24rem] overflow-hidden rounded-2xl border border-space-border bg-encre" aria-label={t("salle")} />
      <button type="button" onClick={() => setEtat("ferme")} className="btn-secondary w-fit">
        <PhoneOff className="h-4 w-4" aria-hidden />
        {t("quitter")}
      </button>
    </div>
  );
}
