import { getLocale, getTranslations } from "next-intl/server";
import { isoler, nomLocalise } from "@/i18n/config";
import { prisma } from "@/lib/prisma";
import type { Acces } from "@/lib/acces";
import { Portrait } from "@/components/avatar/portrait";
import { PenseBete } from "@/components/pense-bete/pense-bete";
import { listerRappels } from "@/lib/pense-bete";
import { PushNotificationPrompt } from "@/components/push-notification-prompt";

/**
 * En-tête commun des tableaux de bord : salutation, rôle, établissement et
 * pense-bête. Chaque page d'espace appelle sa garde de rôle AVANT de rendre ce
 * composant, et lui passe l'accès obtenu.
 */
export async function AccueilEspace({
  acces,
  large = false,
  children,
}: {
  acces: Acces;
  /** Tableau de bord en plusieurs colonnes, qui place lui-même son pense-bête. */
  large?: boolean;
  children?: React.ReactNode;
}) {
  const [langue, t, tr, user, rappels] = await Promise.all([
    getLocale(),
    getTranslations("commun"),
    getTranslations("roles"),
    prisma.user.findUnique({
      where: { id: acces.id },
      select: {
        id: true,
        nom: true,
        prenom: true,
        avatarStyle: true,
        avatarOptions: true,
        avatarPhotoUrl: true,
        etablissement: { select: { nom: true, nomAr: true } },
        classe: { select: { nom: true } },
      },
    }),
    large ? [] : listerRappels(acces.id),
  ]);

  return (
    <div className={`mx-auto flex flex-col gap-6 ${large ? "max-w-6xl" : "max-w-3xl"}`}>
      <div className="flex items-center gap-4 animate-fade-in-up">
        {user && <Portrait user={user} role={acces.role} nom={[user.prenom, user.nom].filter(Boolean).join(" ")} taille="lg" />}
        <div>
          <p className="text-xs font-bold uppercase tracking-widest" style={{ color: "rgb(var(--snt-txt))" }}>
            {t("bonjour")}
          </p>
          <h1 className="page-title">{user?.prenom?.trim() || user?.nom || ""}</h1>
          <p className="text-sm text-ink-secondary">
            {[tr(acces.role), user?.etablissement && nomLocalise(langue, user.etablissement), user?.classe && isoler(user.classe.nom)].filter(Boolean).join(" · ")}
          </p>
        </div>
      </div>

      {/* Notifications sur le téléphone : expliquées ici, demandées seulement après un clic. */}
      {!acces.isDemo && <PushNotificationPrompt />}

      {children}

      {!large && <PenseBete rappels={rappels} />}
    </div>
  );
}
