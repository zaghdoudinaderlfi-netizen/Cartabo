import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { accueilDuRole } from "@/lib/roles";
import { LandingPage } from "@/components/landing/landing-page";

export default async function Home() {
  const session = await auth();

  if (session?.user) {
    redirect(accueilDuRole(session.user.role));
  }

  return <LandingPage />;
}
