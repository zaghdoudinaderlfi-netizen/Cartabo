"use server";

import { AuthError } from "next-auth";
import { signIn } from "@/auth";
import { cookies } from "next/headers";
import { getTranslations } from "next-intl/server";
import { COOKIE_PARTAGE, lireAppareil } from "@/lib/appareil";

export async function authenticate(
  _prevState: string | undefined,
  formData: FormData
): Promise<string | undefined> {
  const t = await getTranslations("connexion.erreurs");
  const appareil = lireAppareil(formData.get("appareil"));
  if (!appareil) return t("appareil");

  // Cookie de session navigateur (sans expiration) posé pour un PC partagé,
  // retiré sinon : sa disparition à la fermeture du navigateur déconnecte.
  const jar = await cookies();
  if (appareil === "PARTAGE") {
    jar.set(COOKIE_PARTAGE, "1", {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
    });
  } else {
    jar.delete(COOKIE_PARTAGE);
  }

  try {
    await signIn("credentials", {
      email: formData.get("email"),
      password: formData.get("password"),
      appareil,
      redirectTo: "/",
    });
  } catch (error) {
    if (error instanceof AuthError) {
      // Seulement en cas d'échec : une connexion réussie passe aussi par ce
      // catch (exception de redirection) et doit garder son cookie.
      jar.delete(COOKIE_PARTAGE);
      switch (error.type) {
        case "CredentialsSignin":
          return t("identifiants");
        default:
          return t("generique");
      }
    }
    throw error;
  }
}
