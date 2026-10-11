import { NextRequest, NextResponse } from "next/server";
import { rappelerDevoirsDeDemain } from "@/lib/notifications-evenements";

/**
 * Rappel des devoirs à rendre demain. Appelée une fois par jour par la tâche
 * planifiée de Vercel (vercel.json), qui présente le secret CRON_SECRET.
 * Sans secret configuré, la route refuse tout le monde.
 */
export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Non autorisé." }, { status: 401 });
  }
  return NextResponse.json({ rappels: await rappelerDevoirsDeDemain() });
}
