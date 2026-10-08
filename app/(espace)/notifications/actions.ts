"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { exigerConnexion } from "@/lib/acces";
import { marquerNotificationLue, effacerToutesNotifications } from "@/lib/notifications";
import { PAGE_NOTIFICATIONS } from "@/lib/roles";

// Un lien de notification ne mène qu'à une page du site : jamais une adresse
// externe, même si une notification a été mal construite.
function lienInterne(lien: FormDataEntryValue | null): string {
  return typeof lien === "string" && lien.startsWith("/") && !lien.startsWith("//") ? lien : PAGE_NOTIFICATIONS;
}

export async function ouvrirNotificationAction(formData: FormData) {
  const acces = await exigerConnexion();

  const id = formData.get("id");
  if (typeof id === "string") {
    await marquerNotificationLue(id, acces.id);
  }

  revalidatePath("/", "layout");
  redirect(lienInterne(formData.get("lien")));
}

export async function toutMarquerLuAction() {
  const acces = await exigerConnexion();

  await effacerToutesNotifications(acces.id);

  revalidatePath("/", "layout");
  redirect(PAGE_NOTIFICATIONS);
}
