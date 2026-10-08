import type { NextAuthConfig } from "next-auth";
import { NextResponse } from "next/server";
import { deciderAcces, estCheminProtege } from "./lib/roles";
import { COOKIE_PARTAGE, INACTIVITE_PARTAGE_MS, TOLERANCE_SERVEUR_MS } from "./lib/appareil";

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

      // Filet de sécurité serveur (démonstration en lecture seule) : toute
      // Server Action (mutation) d'un compte isDemo est bloquée ici, avant
      // même d'atteindre le handler, quelle que soit la route. Next.js envoie l'en-tête "next-action"
      // pour distinguer un appel de Server Action d'une navigation normale.
      if (user?.isDemo && request.headers.get("next-action")) {
        return NextResponse.json(
          { error: "Fonctionnalité désactivée en mode démonstration." },
          { status: 403 }
        );
      }

      const decision = deciderAcces(pathname, user);
      if (decision.type === "autoriser") {
        // Tout le reste (accueil, connexion, pages légales) est public.
        if (!estCheminProtege(pathname)) return true;
        // PC partagé : sans le cookie de session navigateur (effacé quand on
        // ferme le navigateur), la session n'est plus valable.
        if (user?.appareil === "PARTAGE" && !request.cookies.get(COOKIE_PARTAGE)) {
          return false;
        }
        return true;
      }
      // `false` renvoie vers la page de connexion (pages.signIn).
      if (decision.type === "connexion") return false;
      return NextResponse.redirect(new URL(decision.vers, nextUrl));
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
