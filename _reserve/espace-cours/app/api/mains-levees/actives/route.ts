import { NextResponse } from "next/server";
import { accesProfOuCollegue } from "@/lib/acces-prof";
import { listerMainsLeveesActives } from "@/lib/mains-levees";

/** Interrogée périodiquement par la popup prof (voir components/prof/mains-levees-bulle.tsx). */
export async function GET() {
  const acces = await accesProfOuCollegue();
  if (!acces) {
    return NextResponse.json({ error: "Accès réservé aux professeurs." }, { status: 401 });
  }

  const mains = await listerMainsLeveesActives(acces.classeIds);
  return NextResponse.json(mains);
}
