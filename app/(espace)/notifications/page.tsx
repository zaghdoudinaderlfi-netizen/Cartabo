import { exigerConnexion } from "@/lib/acces";
import { ListeNotifications } from "@/components/notifications/centre";

/** Toutes les notifications du compte, en pleine page : la même liste que le panneau de la cloche. */
export default async function NotificationsPage() {
  await exigerConnexion();

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <div className="card flex min-h-[60vh] animate-fade-in-up flex-col overflow-hidden">
        <ListeNotifications />
      </div>
    </div>
  );
}
