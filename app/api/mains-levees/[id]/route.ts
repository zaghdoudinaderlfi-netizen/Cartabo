import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { accesProfOuCollegue } from "@/lib/acces-prof";
import { baisserLaMainParId } from "@/lib/mains-levees";
import { reponseDemoBloquee } from "@/lib/demo-guard";

/** Le prof baisse la main d'un élève précis depuis la popup (interrogé, ou pour nettoyer). */
export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  const acces = await accesProfOuCollegue();
  if (!acces) {
    return NextResponse.json({ error: "Accès réservé aux professeurs." }, { status: 401 });
  }
  if (session?.user?.isDemo) return reponseDemoBloquee();

  const { id } = await params;
  await baisserLaMainParId(id, acces.classeIds);
  return NextResponse.json({ ok: true });
}
