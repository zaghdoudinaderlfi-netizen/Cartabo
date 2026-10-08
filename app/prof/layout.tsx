import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { compterNotificationsNonLues, compterNotificationsNonLuesParType } from "@/lib/notifications";
import { AppShell } from "@/components/nav/app-shell";
import { RappelAppelPopup } from "@/components/prof/rappel-appel-popup";
import { DemoBanner } from "@/components/demo/demo-banner";

export default async function ProfLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();
  const isDemo = session?.user?.isDemo ?? false;
  const estCollegue = session?.user?.role === "COLLEGUE";

  const [user, notificationsNonLues, notificationsParType] = session?.user?.id
    ? await Promise.all([
        prisma.user.findUnique({
          where: { id: session.user.id },
          select: { id: true, nom: true, prenom: true, avatarStyle: true, avatarOptions: true, avatarPhotoUrl: true },
        }),
        compterNotificationsNonLues(session.user.id),
        compterNotificationsNonLuesParType(session.user.id),
      ])
    : [null, 0, undefined];

  return (
    <>
      {isDemo && <DemoBanner />}
      <AppShell
        role={estCollegue ? "COLLEGUE" : "PROF"}
        user={user ?? { id: session?.user?.id ?? "", nom: session?.user?.name ?? "" }}
        notificationsNonLues={notificationsNonLues}
        notificationsParType={notificationsParType}
      >
        {children}
      </AppShell>
      {!isDemo && <RappelAppelPopup />}
    </>
  );
}
