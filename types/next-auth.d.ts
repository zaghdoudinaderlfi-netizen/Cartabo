import type { Role } from "@prisma/client";
import type { DefaultSession } from "next-auth";
import type { Appareil } from "@/lib/appareil";

declare module "next-auth" {
  interface User {
    role: Role;
    doitChangerMdp: boolean;
    /** Compte de démonstration publique (voir lib/demo-constants.ts) — accès lecture seule. */
    isDemo?: boolean;
    /** Type d'appareil choisi à la connexion. */
    appareil?: Appareil;
  }

  interface Session {
    user: {
      id: string;
      role: Role;
      doitChangerMdp: boolean;
      isDemo: boolean;
      appareil: Appareil;
    } & DefaultSession["user"];
  }
}

declare module "@auth/core/jwt" {
  interface JWT {
    id: string;
    role: Role;
    doitChangerMdp: boolean;
    isDemo: boolean;
    appareil: Appareil;
    derniereActivite?: number;
    connecteLe?: number;
  }
}
