import { NextResponse } from "next/server";
import { auth, signOut } from "@/auth";

// Sortie de la démonstration. Route API et non Server Action : le middleware
// refuse toute Server Action d'un compte de démonstration (auth.config.ts),
// déconnexion comprise. Elle ne ferme que les sessions de démonstration.
export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.isDemo) return NextResponse.redirect(new URL("/", request.url), 303);
  await signOut({ redirectTo: "/demo" });
}
