"use server";

import { AuthError } from "next-auth";
import { signIn } from "@/auth";
import { cookies } from "next/headers";
import { COOKIE_PARTAGE, lireAppareil } from "@/lib/appareil";

export async function authenticate(
  _prevState: string | undefined,
  formData: FormData
): Promise<string | undefined> {
  const appareil = lireAppareil(formData.get("appareil"));
  if (!appareil) return "Choisis le type d'appareil que tu utilises.";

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
          return "Email/identifiant ou mot de passe incorrect.";
        default:
          return "Une erreur est survenue lors de la connexion.";
      }
    }
    throw error;
  }
}
