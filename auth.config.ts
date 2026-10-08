import type { NextAuthConfig } from "next-auth";
import { NextResponse } from "next/server";
import { COOKIE_PARTAGE, INACTIVITE_PARTAGE_MS, TOLERANCE_SERVEUR_MS } from "./lib/appareil";

// Pages /prof fermées au rôle COLLEGUE : il a les mêmes outils que le prof,
// sauf créer un cours (la suppression et la création de classe sont bloquées
// dans les actions serveur, le bouton correspondant n'étant pas affiché).
const PAGES_INTERDITES_COLLEGUE = ["/prof/cours/nouveau"];

export const authConfig = {
  pages: {
    signIn: "/connexion",
  },
  session: {
    strategy: "jwt",
  },
  providers: [],
  callbacks: {
    authorized({ auth, request }) {
      const user = auth?.user;
      const { nextUrl } = request;
      const { pathname } = nextUrl;

      // Filet de sécurité serveur (démo publique en lecture seule) : toute
      // Server Action (mutation) est bloquée ici, avant même d'atteindre le
      // handler, quelle que soit la route — voir prisma/seed-demo.ts pour
      // l'origine des comptes isDemo. Next.js envoie l'en-tête "next-action"
      // pour distinguer un appel de Server Action d'une navigation normale.
      if (user?.isDemo && request.headers.get("next-action")) {
        return NextResponse.json(
          { error: "Fonctionnalité désactivée en mode démonstration." },
          { status: 403 }
        );
      }

      // /prof/admin liste tous les vrais élèves (nom, email, classe) et
      // permet de réinitialiser leur mot de passe : un compte démo ne doit
      // jamais pouvoir y accéder, même pour lire, contrairement au reste du
      // tableau de bord prof (filtré à la "Classe Démo" dans les requêtes
      // elles-mêmes — voir lib/classes.ts et lib/comptes-rendus.ts).
      if (user?.isDemo && pathname.startsWith("/prof/admin")) {
        return NextResponse.redirect(new URL("/prof", nextUrl));
      }

      const isProfRoute = pathname.startsWith("/prof");
      const isEleveRoute = pathname.startsWith("/eleve");

      // Tout le reste est public — notamment /stage (guide du stage de 3ème)
      // et /certification, liés depuis l'accueil et partagés hors du site.
      if (!isProfRoute && !isEleveRoute) return true;

      if (!user) return false;

      // PC partagé : sans le cookie de session navigateur (effacé quand on
      // ferme le navigateur), la session n'est plus valable.
      if (user.appareil === "PARTAGE" && !request.cookies.get(COOKIE_PARTAGE)) {
        return false;
      }

      if (isProfRoute && user.role === "COLLEGUE") {
        const autorise = !PAGES_INTERDITES_COLLEGUE.some(
          (p) => pathname === p || pathname.startsWith(`${p}/`)
        );
        if (!autorise) {
          return NextResponse.redirect(new URL("/prof", nextUrl));
        }
        // Mot de passe provisoire : à changer avant tout le reste.
        if (user.doitChangerMdp && pathname !== "/prof/profil") {
          return NextResponse.redirect(new URL("/prof/profil", nextUrl));
        }
      } else if (isProfRoute && user.role !== "PROF") {
        return NextResponse.redirect(new URL("/eleve", nextUrl));
      }

      if (isEleveRoute && user.role !== "ELEVE") {
        return NextResponse.redirect(new URL("/prof", nextUrl));
      }

      // Forcer le changement de mot de passe temporaire avant tout accès
      if (isEleveRoute && user.doitChangerMdp && pathname !== "/eleve/profil") {
        return NextResponse.redirect(new URL("/eleve/profil", nextUrl));
      }

      return true;
    },
    jwt({ token, user, trigger, session }) {
      if (user) {
        token.id = user.id as string;
        token.role = user.role;
        token.doitChangerMdp = user.doitChangerMdp ?? false;
        token.isDemo = user.isDemo ?? false;
        token.appareil = user.appareil ?? "PERSONNEL";
        token.derniereActivite = Date.now();
        token.connecteLe = Date.now();
      }
      // Appareil personnel : jamais de coupure par inactivité. PC partagé :
      // session invalidée (jeton refusé) après 20 min sans signal d'activité.
      if (token.appareil === "PARTAGE") {
        if (trigger === "update" && session?.activite === true) {
          token.derniereActivite = Date.now();
        } else if (
          Date.now() - (token.derniereActivite ?? 0) >
          INACTIVITE_PARTAGE_MS + TOLERANCE_SERVEUR_MS
        ) {
          return null;
        }
      }
      // Mise à jour du token après un changement de mot de passe côté client
      if (trigger === "update" && typeof session?.doitChangerMdp === "boolean") {
        token.doitChangerMdp = session.doitChangerMdp;
      }
      return token;
    },
    session({ session, token }) {
      session.user.id = token.id;
      session.user.role = token.role;
      session.user.doitChangerMdp = token.doitChangerMdp ?? false;
      session.user.isDemo = token.isDemo ?? false;
      session.user.appareil = token.appareil ?? "PERSONNEL";
      return session;
    },
  },
} satisfies NextAuthConfig;
