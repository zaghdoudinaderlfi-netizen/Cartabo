import { prisma } from "@/lib/prisma";
import { exigerConnexion } from "@/lib/acces";
import { compterNotificationsNonLues, compterNotificationsNonLuesParType } from "@/lib/notifications";
import { compterDiscussionsNonLues } from "@/lib/messagerie";
import { amenagementsDeLEleve } from "@/lib/amenagements";
import { accesCalculatrice } from "@/lib/amenagements-regles";
import { AppShell } from "@/components/nav/app-shell";
import { PWAInstallPrompt } from "@/components/pwa-install-prompt";
import { BandeauDemo } from "@/components/espace/bandeau-demo";
import { PopupChangerMdpObligatoire } from "@/components/espace/popup-changer-mdp-obligatoire";
import { OutilsAccessibilite } from "@/components/espace/outils-accessibilite";

// Layout commun aux six espaces et aux pages de compte. Il ne contrôle que la
// connexion : chaque page vérifie elle-même le rôle (lib/acces.ts).
export default async function EspaceLayout({ children }: { children: React.ReactNode }) {
  const acces = await exigerConnexion();

  const [user, notificationsNonLues, notificationsParType, messagesNonLus, amenagements] = await Promise.all([
    prisma.user.findUnique({
      where: { id: acces.id },
      select: {
        id: true,
        nom: true,
        prenom: true,
        avatarStyle: true,
        avatarOptions: true,
        avatarPhotoUrl: true,
        doitChangerMdp: true,
        confortPoliceAdaptee: true,
        confortInterlignage: true,
        confortFondTeinte: true,
        confortAnimationsReduites: true,
        etablissement: { select: { nom: true, nomAr: true, logoUrl: true, formule: true } },
      },
    }),
    compterNotificationsNonLues(acces.id),
    compterNotificationsNonLuesParType(acces.id),
    compterDiscussionsNonLues(acces.id),
    // Seul l'élève a des aménagements ; l'un d'eux ouvre la calculatrice partout.
    acces.role === "ELEVE" && acces.etablissementId ? amenagementsDeLEleve(acces.etablissementId, acces.id) : [],
  ]);

  // Confort de lecture : classes posées côté serveur, donc sans flash.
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
      {/* Thème nuit choisi par l'élève ou l'enseignant : posé avant l'affichage, pour éviter un éclair de thème clair. */}
      {(acces.role === "ELEVE" || acces.role === "ENSEIGNANT") && (
        <script dangerouslySetInnerHTML={{ __html: `try{if(localStorage.getItem("cartabo-theme")==="dark")document.documentElement.classList.add("dark")}catch(e){}` }} />
      )}
      {acces.isDemo && <BandeauDemo />}
      <div className={`min-h-screen ${classesConfort}`}>
        <AppShell
          role={acces.role}
          isDemo={acces.isDemo}
          user={user ?? { id: acces.id, nom: "" }}
          etablissement={user?.etablissement ?? null}
          outilsAvances={user?.etablissement?.formule === "GESTION_AVANCEE"}
          notificationsNonLues={notificationsNonLues}
          messagesNonLus={messagesNonLus}
          notificationsParType={notificationsParType}
        >
          {children}
        </AppShell>
      </div>
      <PWAInstallPrompt />
      <OutilsAccessibilite calculatrice={accesCalculatrice(acces.role, amenagements)} />
      {!acces.isDemo && user?.doitChangerMdp && <PopupChangerMdpObligatoire />}
    </>
  );
}
