"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { marquerNotificationLue, effacerToutesNotifications } from "@/lib/notifications";

export async function ouvrirNotificationAction(formData: FormData) {
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/connexion");
  }

  const id = formData.get("id");
  const lien = formData.get("lien");

  if (typeof id === "string") {
    await marquerNotificationLue(id, session.user.id);
  }

  revalidatePath("/eleve", "layout");
  redirect(typeof lien === "string" && lien ? lien : "/eleve/notifications");
}

export async function toutMarquerLuAction() {
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/connexion");
  }

  await effacerToutesNotifications(session.user.id);

  revalidatePath("/eleve", "layout");
  redirect("/eleve/notifications");
}
