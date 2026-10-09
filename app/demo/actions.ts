"use server";

import { AuthError } from "next-auth";
import { getTranslations } from "next-intl/server";
import { signIn } from "@/auth";
import { estRoleDemo } from "@/lib/demo";
import { accueilDuRole } from "@/lib/roles";

export async function demarrerDemoAction(_precedent: string | undefined, formData: FormData): Promise<string | undefined> {
  const t = await getTranslations("demo");
  const role = formData.get("role");
  if (!estRoleDemo(role)) return t("indisponible");

  try {
    await signIn("demo", { role, redirectTo: accueilDuRole(role) });
  } catch (error) {
    // Base sans établissement de démonstration (npm run seed:demo non lancé).
    if (error instanceof AuthError) return t("indisponible");
    throw error;
  }
}
