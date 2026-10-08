"use client";

import { SessionProvider } from "next-auth/react";
import { SurveillanceSessionPartagee } from "./surveillance-session-partagee";

export function AuthSessionProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <SessionProvider>
      {children}
      <SurveillanceSessionPartagee />
    </SessionProvider>
  );
}
