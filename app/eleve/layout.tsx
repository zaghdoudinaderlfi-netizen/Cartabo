import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { compterNotificationsNonLues, compterNotificationsNonLuesParType } from "@/lib/notifications";
import { obtenirProgressionEleve } from "@/lib/suivi-oral";
import { mainEstLevee } from "@/lib/mains-levees";
import { AppShell } from "@/components/nav/app-shell";
import { PWAInstallPrompt } from "@/components/pwa-install-prompt";
import { PresenceHeartbeat } from "@/components/eleve/presence-heartbeat";
import { LeverMainBouton } from "@/components/eleve/lever-main-bouton";
import { DemoBanner } from "@/components/demo/demo-banner";
import { PopupDateNaissance } from "@/components/eleve/popup-date-naissance";
import { PopupChangerMdpObligatoire } from "@/components/eleve/popup-changer-mdp-obligatoire";
import { OutilsAccessibilite } from "@/components/eleve/outils-accessibilite";

export default async function EleveLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();
  // Session révoquée (déconnexion générale par le prof) ou expirée.
  if (!session?.user) redirect("/connexion");
  const isDemo = session?.user?.isDemo ?? false;

  const [user, notificationsNonLues, notificationsParType, progression, mainLevee] = session?.user?.id
    ? await Promise.all([
        prisma.user.findUnique({
          where: { id: session.user.id },
          select: {
            id: true,
            nom: true,
            prenom: true,
            avatarStyle: true,
            avatarOptions: true,
            avatarPhotoUrl: true,
            doitChangerMdp: true,
            email: true,
            dateNaissance: true,
            classe: { select: { niveau: true } },
            confortPoliceAdaptee: true,
            confortInterlignage: true,
            confortFondTeinte: true,
            confortAnimationsReduites: true,
          },
        }),
        compterNotificationsNonLues(session.user.id),
        compterNotificationsNonLuesParType(session.user.id),
        obtenirProgressionEleve(session.user.id),
        mainEstLevee(session.user.id),
      ])
    : [null, 0, undefined, null, false];

  // Confort de lecture (police adaptée, interlignage, fond teinté,
  // animations réduites) — réglages ordinaires ouverts à TOUS les élèves,
  // posés ici sur tout le tableau de bord (pas seulement les pages de
  // cours, voir lib/cours-interactif.ts pour l'équivalent côté cours HTML
  // brut). Calculé côté serveur : pas de flash, aucun script nécessaire
  // pour ces classes-là (contrairement au zoom/contraste, réglages de
  // navigateur gérés par OutilsAccessibilite).
  const classesConfort = [
    user?.confortPoliceAdaptee && "lfi-confort-police",
    user?.confortInterlignage && "lfi-confort-interligne",
    user?.confortFondTeinte && "lfi-confort-fond",
    user?.confortAnimationsReduites && "lfi-confort-anim-reduites",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <>
      {isDemo && <DemoBanner />}
      <div className={`min-h-screen ${classesConfort}`}>
        <AppShell
          role="ELEVE"
          user={user ?? { id: session?.user?.id ?? "", nom: session?.user?.name ?? "" }}
          notificationsNonLues={notificationsNonLues}
          notificationsParType={notificationsParType}
          shieldPalier={progression?.palier}
          niveauEleve={user?.classe?.niveau ?? null}
        >
          {children}
        </AppShell>
      </div>
      <PWAInstallPrompt />
      {!isDemo && <PresenceHeartbeat />}
      {session?.user?.id && !isDemo && <LeverMainBouton initial={mainLevee} />}
      <OutilsAccessibilite />
      {!isDemo && user?.doitChangerMdp && <PopupChangerMdpObligatoire />}
      {!isDemo && !user?.doitChangerMdp && user?.email && !user?.dateNaissance && (
        <PopupDateNaissance />
      )}
    </>
  );
}
