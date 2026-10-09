import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { authConfig } from "./auth.config";
import { prisma } from "./lib/prisma";
import { adresseIpAppelant, compteurActuel, enregistrerEchec, reinitialiserCompteur } from "./lib/limite-acces";
import { lireAppareil } from "./lib/appareil";
import { ID_ETABLISSEMENT_DEMO, emailDemo, estRoleDemo } from "./lib/demo";

// Deux seuils distincts, parce que les deux clés n'ont pas le même sens.
//
// L'email désigne UN compte : 5 échecs y sont le vrai garde-fou contre la
// force brute.
//
// L'IP, elle, est PARTAGÉE : au collège comme au lycée, une classe entière
// sort derrière le même NAT avec une seule adresse publique. Au même seuil
// que l'email, cinq fautes de frappe dans la salle verrouillaient tout
// l'établissement pendant 15 minutes. Le seuil IP reste donc un filet contre
// le balayage massif de comptes, pas une limite qu'un usage normal atteint.
const MAX_TENTATIVES_EMAIL = 5;
const MAX_TENTATIVES_IP = 40;
const FENETRE_BLOCAGE_MS = 15 * 60 * 1000;

// Hash bcrypt d'un mot de passe qui n'existe pas, comparé quand le compte
// n'existe pas (ou est bloqué) : sans ça, l'absence de compte renvoie plus
// vite qu'un mauvais mot de passe (pas de bcrypt.compare), ce qui permet de
// deviner quels comptes existent par le temps de réponse, même si le
// message d'erreur est identique.
const HASH_FICTIF = "$2b$10$MbQC0R8eqkGgMtz3dt/oCO0Qvh9MpXxyKN253Co9oZ1T0pvpeBhru";

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  callbacks: {
    ...authConfig.callbacks,
    // Version « Node » du callback : en plus des règles de auth.config.ts,
    // refuse toute session d'un compte supprimé ou suspendu, ou ouverte avant
    // une révocation des sessions, et recale le rôle du jeton sur celui de la
    // base. Le middleware n'a pas accès à la base : c'est auth(), appelé par
    // les layouts, les pages et les actions, qui applique ce test.
    async jwt(args) {
      const token = await authConfig.callbacks.jwt(args);
      if (!token?.id) return token;
      const compte = await prisma.user.findUnique({
        where: { id: token.id },
        select: { role: true, statut: true, sessionsRevoqueesLe: true, doitChangerMdp: true },
      });
      if (!compte || compte.statut !== "ACTIF") return null;
      if (
        compte.sessionsRevoqueesLe &&
        compte.sessionsRevoqueesLe.getTime() > (token.connecteLe ?? 0)
      ) {
        return null;
      }
      token.role = compte.role;
      // Le mot de passe a pu être changé sans que le navigateur mette le jeton
      // à jour (formulaire envoyé avant le chargement complet de la page) :
      // la base fait foi, sinon le compte resterait renvoyé vers son profil.
      token.doitChangerMdp = compte.doitChangerMdp;
      return token;
    },
  },
  providers: [
    Credentials({
      credentials: {
        email: { label: "Email ou identifiant", type: "text" },
        password: { label: "Mot de passe", type: "password" },
        appareil: { label: "Type d'appareil", type: "text" },
      },
      async authorize(credentials) {
        const email = credentials?.email;
        const password = credentials?.password;

        const appareil = lireAppareil(credentials?.appareil);

        if (typeof email !== "string" || typeof password !== "string" || !appareil) {
          return null;
        }

        // Champ unique pour email (auto-inscription) ou identifiant (import
        // en masse par la direction) — les deux sont
        // stockés en minuscules, donc la même normalisation s'applique.
        const emailNettoye = email.trim().toLowerCase();
        // Espace parasite fréquent avec un mot de passe temporaire (copié-collé
        // depuis un message, ou clavier tactile qui ajoute un espace de fin) —
        // contrairement à l'email, `password` n'était pas nettoyé avant, ce qui
        // faisait échouer des connexions valides de façon imprévisible.
        const passwordNettoye = password.trim();
        const ip = await adresseIpAppelant();
        const cleEmail = `connexion-echec:email:${emailNettoye}`;
        const cleIp = `connexion-echec:ip:${ip}`;

        const [echecsEmail, echecsIp] = await Promise.all([
          compteurActuel(cleEmail),
          compteurActuel(cleIp),
        ]);

        // Bloqué : on compare quand même contre le hash factice pour garder
        // un temps de réponse comparable à une tentative normale.
        if (echecsEmail >= MAX_TENTATIVES_EMAIL || echecsIp >= MAX_TENTATIVES_IP) {
          await bcrypt.compare(passwordNettoye, HASH_FICTIF);
          return null;
        }

        const user = await prisma.user.findFirst({
          where: { OR: [{ email: emailNettoye }, { identifiant: emailNettoye }] },
        });
        const valid = await bcrypt.compare(passwordNettoye, user?.motDePasse ?? HASH_FICTIF);

        if (!user || !valid || user.statut !== "ACTIF") {
          await Promise.all([
            enregistrerEchec(cleEmail, FENETRE_BLOCAGE_MS),
            enregistrerEchec(cleIp, FENETRE_BLOCAGE_MS),
          ]);
          return null;
        }

        // Les DEUX compteurs sont remis à zéro : ne vider que celui de l'email
        // laissait le compteur IP grimper pendant toute la fenêtre, même quand
        // les connexions réussissaient — les échecs d'une salle finissaient par
        // s'additionner jusqu'au blocage sans qu'aucune attaque n'ait eu lieu.
        await Promise.all([
          reinitialiserCompteur(cleEmail),
          reinitialiserCompteur(cleIp),
          prisma.user.update({ where: { id: user.id }, data: { derniereConnexionLe: new Date() } }),
        ]);

        return {
          id: user.id,
          email: user.email,
          name: user.nom,
          role: user.role,
          doitChangerMdp: user.doitChangerMdp,
          isDemo: user.isDemo,
          appareil,
        };
      },
    }),
    // Démonstration publique, sans mot de passe : n'ouvre QUE le compte de
    // démonstration du rôle demandé, dans l'établissement de démonstration.
    // Ces comptes sont en lecture seule (auth.config.ts, lib/acces.ts).
    Credentials({
      id: "demo",
      credentials: { role: { type: "text" } },
      async authorize(credentials) {
        const role = credentials?.role;
        if (!estRoleDemo(role)) return null;
        const user = await prisma.user.findFirst({
          where: {
            email: emailDemo(role),
            role,
            isDemo: true,
            statut: "ACTIF",
            etablissementId: ID_ETABLISSEMENT_DEMO,
            etablissement: { estDemo: true },
          },
        });
        if (!user) return null;
        return { id: user.id, email: user.email, name: user.nom, role: user.role, doitChangerMdp: false, isDemo: true, appareil: "PERSONNEL" };
      },
    }),
  ],
});
