import { getLocale, getTranslations } from "next-intl/server";
import { isoler, nomLocalise } from "@/i18n/config";
import { prisma } from "@/lib/prisma";
import type { Acces } from "@/lib/acces";
import { Portrait } from "@/components/avatar/portrait";
import { PenseBete } from "@/components/pense-bete/pense-bete";
import { listerRappels } from "@/lib/pense-bete";
import { PushNotificationPrompt } from "@/components/push-notification-prompt";
import { CouvertureMatiere } from "./couverture-matiere";
import { FicheSavant } from "./fiche-savant";
import { MotivationEleve } from "./motivation-eleve";
import { themeDeLaMatiere } from "@/lib/couvertures";
import { motivationsDuJour } from "@/lib/savants";

/**
 * En-tête commun des tableaux de bord : salutation, rôle et établissement sur
 * la couverture de la matière (ou la couverture générale), avec un résumé du
 * jour, puis le pense-bête. Chaque page d'espace appelle sa garde de rôle AVANT de rendre ce
 * composant, et lui passe l'accès obtenu.
 */
export async function AccueilEspace({
  acces,
  large = false,
  couverture,
  children,
}: {
  acces: Acces;
  /** Matière de la couverture (code), photo de l'établissement, résumé. Sans : couverture générale. */
  couverture?: { matiere?: string | null; photo?: string | null; detail?: string | null };
  /** Tableau de bord en plusieurs colonnes, qui place lui-même son pense-bête. */
  large?: boolean;
  children?: React.ReactNode;
}) {
  const eleve = acces.role === "ELEVE";
  const enseignant = acces.role === "ENSEIGNANT";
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
      {/* Enseignant : la figure du jour de sa matière à côté. Élève : son avatar qui bouge et une bulle de motivation, à la place de l'anecdote. */}
      <CouvertureMatiere
        matiere={couverture?.matiere}
        photo={couverture?.photo}
        detail={couverture?.detail}
        anecdote={!eleve && !enseignant}
        encart={enseignant ? <FicheSavant theme={themeDeLaMatiere(couverture?.matiere)} /> : undefined}
      >
        <div className="flex flex-wrap items-center gap-4">
          {user && (
            <span className={`shrink-0 rounded-full ring-4 ring-white/30 ${eleve ? "avatar-anime" : ""}`}>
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
          {eleve && <MotivationEleve messages={motivationsDuJour(langue === "ar" ? "ar" : "fr")} etiquette={t("couverture.motivation")} />}
        </div>
      </CouvertureMatiere>

      {/* Notifications sur le téléphone : expliquées ici, demandées seulement après un clic. */}
      {!acces.isDemo && <PushNotificationPrompt />}

      {children}

      {!large && <PenseBete rappels={rappels} />}
    </div>
  );
}
