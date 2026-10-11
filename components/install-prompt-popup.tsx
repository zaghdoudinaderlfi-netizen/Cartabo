"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Download } from "lucide-react";
import { Icon } from "@/components/ui/Icon";
import { usePwaInstall } from "@/lib/use-pwa-install";
import { InstallInstructionsModal } from "@/components/install-app-button";

const CLE_STOCKAGE_IGNORE_LE = "lfi-install-prompt-ignore-le";
const DELAI_REAPPARITION_MS = 3 * 24 * 60 * 60 * 1000; // 3 jours

/**
 * Popup proposant d'installer l'application, affiché à l'ouverture (PC et
 * mobile) sans attendre que l'utilisateur trouve le bouton dans l'en-tête.
 * Si ignoré, réapparaît après quelques jours plutôt que de disparaître
 * définitivement — contrairement à PushNotificationPrompt (masquage
 * permanent), l'installation reste utile à rappeler tant qu'elle n'est pas
 * faite.
 */
export function InstallPromptPopup() {
  const t = useTranslations("installation");
  const { canInstallNative, isIOS, isStandalone, promptInstall } = usePwaInstall();
  const [visible, setVisible] = useState(false);
  const [modale, setModale] = useState<"ios" | "generique" | null>(null);

  useEffect(() => {
    if (isStandalone) {
      setVisible(false);
      return;
    }
    try {
      const ignoreLe = localStorage.getItem(CLE_STOCKAGE_IGNORE_LE);
      if (ignoreLe && Date.now() - Number(ignoreLe) < DELAI_REAPPARITION_MS) return;
    } catch {
      // localStorage indisponible : le popup s'affiche quand même, simplement
      // sans mémoriser un ignorage éventuel.
    }
    setVisible(true);
  }, [isStandalone]);

  function ignorer() {
    setVisible(false);
    try {
      localStorage.setItem(CLE_STOCKAGE_IGNORE_LE, String(Date.now()));
    } catch {
      // Sans conséquence : le popup pourra réapparaître plus tôt que prévu.
    }
  }

  async function installer() {
    if (canInstallNative) {
      await promptInstall();
      setVisible(false);
      return;
    }
    setModale(isIOS ? "ios" : "generique");
  }

  if (!visible) return null;

  return (
    <>
      <div className="fixed inset-x-3 top-3 z-50 mx-auto flex max-w-md flex-col gap-3 rounded-2xl border-2 border-space-border bg-space-surface p-4 shadow-2xl animate-fade-in-up sm:inset-x-auto sm:end-4">
        <div className="flex items-start gap-3">
          <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-neon-cyan/10 text-neon-cyan">
            <Download className="h-5 w-5" />
          </span>
          <div className="flex-1">
            <p className="font-medium text-ink-primary">{t("question")}</p>
            <p className="mt-1 text-sm text-ink-secondary">
              {t("intro")}
            </p>
          </div>
          <button
            type="button"
            onClick={ignorer}
            aria-label={t("fermer")}
            className="rounded-lg p-1 text-ink-muted transition-colors hover:bg-space-surface2 hover:text-ink-primary"
          >
            <Icon name="fermer" className="h-4 w-4" />
          </button>
        </div>
        <div className="flex justify-end gap-2">
          <button type="button" onClick={ignorer} className="btn-secondary">
            {t("plusTard")}
          </button>
          <button type="button" onClick={installer} className="btn-primary">
            {t("installer")}
          </button>
        </div>
      </div>

      {modale && (
        <InstallInstructionsModal
          type={modale}
          onClose={() => {
            setModale(null);
            setVisible(false);
          }}
        />
      )}
    </>
  );
}
