import { getTranslations } from "next-intl/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { NIVEAU_LABELS } from "@/lib/classes";
import { AvatarDisplay } from "@/components/avatar/avatar-display";
import { AnnonceBulle } from "@/components/eleve/annonce-bulle";
import { obtenirAnnonceActive } from "@/lib/annonces";
import { PenseBete } from "@/components/pense-bete/pense-bete";
import { listerRappels } from "@/lib/pense-bete";

export default async function ElevePage() {
  const session = await auth();
  const tc = await getTranslations("commun");

  const user = session?.user
    ? await prisma.user.findUnique({
        where: { id: session.user.id },
        include: { classe: true },
      })
    : null;

  const [annonce, rappels] = user
    ? await Promise.all([obtenirAnnonceActive(), listerRappels(user.id)])
    : [null, []];

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <div className="flex items-center gap-4 animate-fade-in-up">
        {user && <AvatarDisplay user={user} taille="lg" />}
        <div>
          <p className="text-xs font-bold uppercase tracking-widest" style={{ color: "rgb(var(--snt-txt))" }}>
            {tc("bonjour")}
          </p>
          <h1 className="page-title">{user?.prenom?.trim() || user?.nom?.split(" ")[0] || ""}</h1>
          {user?.classe && (
            <p className="text-sm text-ink-secondary">
              {user.classe.nom} · {NIVEAU_LABELS[user.classe.niveau]}
            </p>
          )}
        </div>
      </div>

      {/* Toujours monté : même sans annonce au chargement, le polling
          interne détecte une diffusion lancée par le prof en direct. */}
      <AnnonceBulle
        initial={
          annonce && {
            id: annonce.id,
            message: annonce.message,
            fichierNom: annonce.fichierNom,
            fichierTaille: annonce.fichierTaille,
          }
        }
      />

      <PenseBete rappels={rappels} />
    </div>
  );
}
