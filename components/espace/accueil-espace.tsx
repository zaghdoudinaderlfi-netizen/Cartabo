import { getLocale, getTranslations } from "next-intl/server";
import { isoler, nomLocalise } from "@/i18n/config";
import { prisma } from "@/lib/prisma";
import type { Acces } from "@/lib/acces";
import { Portrait } from "@/components/avatar/portrait";
import { PenseBete } from "@/components/pense-bete/pense-bete";
import { listerRappels } from "@/lib/pense-bete";
import { PushNotificationPrompt } from "@/components/push-notification-prompt";
import { affichesDuJour, tirerAffiches } from "@/lib/affiches";
import { Couverture } from "./couverture";

/**
 * En-tête commun des tableaux de bord : salutation, rôle et établissement sur
 * un bandeau de photos qui défilent (les affiches de la connexion), puis le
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
  // Quelques photos des affiches du jour, tirées au sort à chaque visite ; leur titre sert de légende.
  const photos = tirerAffiches(affichesDuJour(langue).filter((a) => a.media && a.type !== "video"), 5).map((a) => ({
    id: a.id,
    src: a.media!,
    legende: a.texte ? [a.texte.surtitre, a.texte.titre].filter(Boolean).join(" · ") : null,
  }));

  return (
    <div className={`mx-auto flex flex-col gap-6 ${large ? "max-w-6xl" : "max-w-3xl"}`}>
      <Couverture photos={photos}>
        <div className="flex items-center gap-4">
          {user && (
            <span className="shrink-0 rounded-full ring-4 ring-white/30">
              <Portrait user={user} role={acces.role} nom={[user.prenom, user.nom].filter(Boolean).join(" ")} taille="lg" />
            </span>
          )}
          <div className="min-w-0">
            <p className="text-xs font-bold uppercase tracking-widest text-white/80">{t("bonjour")}</p>
            <h1 className="page-title !text-white">{user?.prenom?.trim() || user?.nom || ""}</h1>
            <p className="text-sm text-white/85">
              {[tr(acces.role), user?.etablissement && nomLocalise(langue, user.etablissement), user?.classe && isoler(user.classe.nom)].filter(Boolean).join(" · ")}
            </p>
          </div>
        </div>
      </Couverture>

      {/* Notifications sur le téléphone : expliquées ici, demandées seulement après un clic. */}
      {!acces.isDemo && <PushNotificationPrompt />}

      {children}

      {!large && <PenseBete rappels={rappels} />}
    </div>
  );
}
