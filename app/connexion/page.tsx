import Link from "next/link";
import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { COOKIE_PARTAGE } from "@/lib/appareil";
import { auth } from "@/auth";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { LegalLinks } from "@/components/legal-links";
import { LoginForm } from "./login-form";
import { SceneConnexion } from "./scene-connexion";
import { SceneHibou } from "./scene-hibou";
import { SceneLampe } from "./scene-lampe";

// Décors animés de la page : un tiré au sort à chaque chargement.
// `?decor=foret`, `?decor=lampe` ou `?decor=hibou` force un décor (aperçu, tests).
const DECORS = ["foret", "lampe", "hibou"] as const;
type Decor = (typeof DECORS)[number];

export default async function ConnexionPage({
  searchParams,
}: {
  searchParams: Promise<{ decor?: string }>;
}) {
  const session = await auth();

  // Session PC partagé sans son cookie navigateur : le middleware la refuse,
  // donc ne pas rediriger vers l'espace (boucle infinie) — afficher le formulaire.
  const jar = await cookies();
  const sessionRefusee = session?.user?.appareil === "PARTAGE" && !jar.get(COOKIE_PARTAGE);

  if (session?.user && !sessionRefusee) {
    redirect(session.user.role === "ELEVE" ? "/eleve" : "/prof");
  }

  const { decor: decorDemande } = await searchParams;
  const decor: Decor =
    DECORS.find((d) => d === decorDemande) ?? DECORS[Math.floor(Math.random() * DECORS.length)];

  const carte = (
    <div className="connexion-verre w-full animate-fade-in-up">
      {/* Chrome fenêtre */}
      <div className="arcade-topbar">
        <div className="flex gap-[6px]">
          <span style={{ width: 13, height: 13, borderRadius: "50%", background: "rgb(var(--arcade-nsi))", display: "block" }} />
          <span style={{ width: 13, height: 13, borderRadius: "50%", background: "rgb(var(--arcade-techno))", display: "block" }} />
          <span style={{ width: 13, height: 13, borderRadius: "50%", background: "rgb(var(--arcade-snt))", display: "block" }} />
        </div>
        <span className="arcade-winname">connexion.cartabo</span>
        {/* Le décor « lampe » est toujours sombre : pas de bascule de thème. */}
        {decor !== "lampe" && (
          <div className="ml-auto">
            <ThemeToggle />
          </div>
        )}
      </div>

      {/* Contenu */}
      <div className="p-6">
        <Link href="/" className="mb-6 inline-block">
          <img src="/cartabo-logo.svg" alt="Cartabo" className="h-10 w-auto" />
        </Link>

        <h1 className="font-heading mb-1 text-2xl font-bold text-ink-primary">
          Connexion
        </h1>
        <p className="mb-6 text-sm text-ink-secondary">
          Accédez à votre espace Cartabo.
        </p>

        <LoginForm />

        <p className="mt-6 text-center text-sm text-ink-secondary">
          Pas encore de compte ?{" "}
          <Link
            href="/inscription"
            className="font-medium hover:underline"
            style={{ color: "rgb(var(--snt-txt))" }}
          >
            Inscription élève
          </Link>
        </p>

        <LegalLinks className="glass-sep-t mt-6 justify-center pt-4 text-xs text-ink-secondary" />
      </div>
    </div>
  );

  if (decor === "lampe") {
    return <SceneLampe>{carte}</SceneLampe>;
  }
  if (decor === "hibou") {
    return <SceneHibou>{carte}</SceneHibou>;
  }

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden px-4 py-10">
      <SceneConnexion />

      <div className="flex w-full max-w-sm flex-col items-center gap-6">{carte}</div>
    </main>
  );
}
