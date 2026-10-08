import Link from "next/link";
import { ArrowLeft, Bot } from "lucide-react";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import {
  estTpProgrammation,
  lienCoursInteractif,
  listerCoursPublies,
  urlImageCouverture,
} from "@/lib/cours";
import { CouvertureCours } from "@/components/couverture-cours";
import { Icon } from "@/components/ui/icon";

export default async function EleveTpPage() {
  const session = await auth();

  const user = session?.user
    ? await prisma.user.findUnique({
        where: { id: session.user.id },
        include: { classe: true },
      })
    : null;

  // Réservé aux 3ème (entrée de menu filtrée par niveau) : pour les autres,
  // listerCoursPublies ne renvoie que leur matière, donc aucun TP techno.
  const tps = user?.classe
    ? (await listerCoursPublies(user.classe.niveau)).filter(estTpProgrammation)
    : [];

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <div className="flex items-center justify-between gap-4 animate-fade-in-up">
        <div className="flex items-center gap-4">
          <Icon name="tp-programmation" className="h-16 w-16 shrink-0" />
          <div>
            <p className="eyebrow">Technologie · 3ème</p>
            <h1 className="page-title">TP de programmation</h1>
            <p className="text-sm text-ink-secondary">
              Programme ton robot Maqueen avec MakeCode et la carte micro:bit.
            </p>
          </div>
        </div>
        <Link href="/eleve" className="btn-secondary shrink-0">
          <ArrowLeft className="h-4 w-4" />
          Tableau de bord
        </Link>
      </div>

      <div className="card animate-fade-in-up p-6 [animation-delay:60ms]">
        {tps.length === 0 ? (
          <p className="text-sm text-ink-muted">Aucun TP disponible pour le moment.</p>
        ) : (
          <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {tps.map((c) => {
              const lien = lienCoursInteractif(c);
              const imageUrl = urlImageCouverture(c.imageCouvertureChemin);
              if (!lien) return null;
              return (
                <li key={c.id}>
                  <a
                    href={lien}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="card-interactive flex h-full flex-col overflow-hidden"
                  >
                    <div className="relative h-32 w-full overflow-hidden bg-gradient-to-br from-neon-blue/15 to-neon-violet/20">
                      {imageUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={imageUrl} alt="" className="h-full w-full object-cover" />
                      ) : (
                        <CouvertureCours matiere={c.matiere} graine={c.id} />
                      )}
                      <span className="absolute bottom-2 left-2 badge bg-neon-blue/20 px-2 text-neon-blue ring-1 ring-neon-blue/40 backdrop-blur-sm">
                        <Bot className="mr-1 inline h-3 w-3" />
                        TP
                      </span>
                    </div>
                    <div className="flex flex-col gap-1 p-4">
                      <span className="font-medium text-ink-primary">{c.titreInteractif ?? c.titre}</span>
                      <span className="mt-1 text-xs text-ink-muted">Ouvre dans un nouvel onglet</span>
                    </div>
                  </a>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
