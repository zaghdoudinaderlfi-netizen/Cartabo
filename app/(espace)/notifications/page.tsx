import { exigerConnexion } from "@/lib/acces";
import { listerNotifications } from "@/lib/notifications";
import { NotificationsListe } from "@/components/nav/notifications-liste";
import { ouvrirNotificationAction, toutMarquerLuAction } from "./actions";

export default async function NotificationsPage() {
  const acces = await exigerConnexion();
  const notifications = await listerNotifications(acces.id);

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <NotificationsListe
        notifications={notifications}
        ouvrirAction={ouvrirNotificationAction}
        toutMarquerLuAction={toutMarquerLuAction}
      />
    </div>
  );
}
