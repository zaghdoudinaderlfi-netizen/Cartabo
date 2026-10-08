import Link from "next/link";
import { Megaphone } from "lucide-react";
import { auth } from "@/auth";
import { accesProfOuCollegue } from "@/lib/acces-prof";
import { prisma } from "@/lib/prisma";
import { listerClasses, NIVEAU_LABELS } from "@/lib/classes";
import { AvatarDisplay } from "@/components/avatar/avatar-display";
import { obtenirAnnonceActive } from "@/lib/annonces";
import { listerInscriptionsEnAttente } from "@/lib/validation-inscriptions";
import { listerMotsBloques } from "@/lib/mots-bloques";
import { MotsBloques } from "./mots-bloques";
import { ValidationInscriptions } from "./validation-inscriptions";
import { PenseBete } from "@/components/pense-bete/pense-bete";
import { AgendaGoogle } from "@/components/pense-bete/agenda-google";
import { listerRappels } from "@/lib/pense-bete";

export default async function ProfPage() {
  const session = await auth();
  const isDemo = session?.user?.isDemo ?? false;

  const acces = await accesProfOuCollegue();
  const estCollegue = acces?.role === "COLLEGUE";

  const [user, classes, annonceActive, enAttente, motsBloques, rappels] = await Promise.all([
    session?.user?.id
      ? prisma.user.findUnique({
          where: { id: session.user.id },
          select: { id: true, nom: true, prenom: true, avatarStyle: true, avatarOptions: true, avatarPhotoUrl: true, googleAgendaEmbed: true },
        })
      : Promise.resolve(null),
    listerClasses({ estDemo: isDemo }),
    obtenirAnnonceActive(),
    isDemo || estCollegue ? Promise.resolve([]) : listerInscriptionsEnAttente(),
    isDemo || estCollegue ? Promise.resolve([]) : listerMotsBloques(),
    session?.user?.id ? listerRappels(session.user.id) : Promise.resolve([]),
  ]);

  const classesAcces = acces?.classeIds ? classes.filter((c) => acces.classeIds!.includes(c.id)) : classes;

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      {/* En-tête prof */}
      <div className="flex items-center gap-4 animate-fade-in-up">
        {user && <AvatarDisplay user={user} neutre taille="lg" />}
        <div>
          <p className="font-mono text-xs font-bold tracking-widest" style={{ color: "rgb(var(--techno-txt))" }}>
            // BONJOUR
          </p>
          <h1 className="page-title">
            {user?.prenom?.trim() || user?.nom?.split(" ")[0] || ""}
          </h1>
        </div>
      </div>

      <PenseBete rappels={rappels} agendaGoogle />
      {!isDemo && <AgendaGoogle lien={user?.googleAgendaEmbed ?? null} />}

      <ValidationInscriptions
        eleves={enAttente.map((e) => ({
          id: e.id,
          nom: e.nom,
          prenom: e.prenom,
          createdAt: e.createdAt.toISOString(),
          classe: e.classe?.nom ?? null,
        }))}
      />

      {/* Annonce aux élèves */}
      <Link
        href="/prof/annonce"
        className="card-hard card-hard-violet flex items-center justify-between p-6 animate-fade-in-up [animation-delay:90ms]"
      >
        <div className="flex items-center gap-3">
          <span className="icon-badge-nsi">
            <Megaphone className="h-5 w-5" />
          </span>
          <div>
            <h2 className="section-title">Annonce aux élèves</h2>
            <p className="text-sm text-ink-secondary">
              {annonceActive
                ? "Une annonce est actuellement affichée sur leur tableau de bord."
                : "Diffuse un message, une consigne ou un document à toute la classe."}
            </p>
          </div>
        </div>
        {annonceActive && (
          <span
            className="shrink-0 rounded-full px-3 py-1 font-mono text-xs font-bold"
            style={{
              color: "rgb(var(--neon-violet))",
              borderColor: "rgba(var(--neon-violet), 0.35)",
              background: "rgba(var(--neon-violet), 0.1)",
              border: "1px solid",
            }}
          >
            🔴 en direct
          </span>
        )}
      </Link>

      {/* Mes classes */}
      <section className="card-hard card-hard-techno animate-fade-in-up p-6 [animation-delay:240ms]">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="section-title flex items-center gap-2">
            <span className="font-mono text-sm" style={{ color: "rgb(var(--arcade-techno))" }}>⚙</span>
            Mes classes
          </h2>
          <Link href="/prof/classes" className="text-sm font-medium hover:underline" style={{ color: "rgb(var(--techno-txt))" }}>
            Gérer
          </Link>
        </div>

        {classesAcces.length === 0 ? (
          <p className="text-sm text-ink-muted">
            Aucune classe pour le moment.
            {!estCollegue && (
              <>
                {" "}
                <Link href="/prof/classes" className="underline" style={{ color: "rgb(var(--techno-txt))" }}>
                  Crée ta première classe
                </Link>
                .
              </>
            )}
          </p>
        ) : (
          <ul className="flex flex-col gap-3">
            {classesAcces.map((classe) => (
              <li
                key={classe.id}
                className="item-arcade flex flex-col gap-2 p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <p className="font-medium text-ink-primary">{classe.nom}</p>
                  <p className="text-sm text-ink-secondary">
                    {NIVEAU_LABELS[classe.niveau]} · {classe.anneeScolaire} ·{" "}
                    {classe.nombreEleves} {classe.nombreEleves > 1 ? "élèves" : "élève"}
                  </p>
                </div>
                <span
                  className="rounded-lg border px-3 py-1 font-mono text-sm font-bold"
                  style={{
                    color: "rgb(var(--snt-txt))",
                    borderColor: "rgba(var(--arcade-snt), 0.35)",
                    background: "rgba(var(--arcade-snt), 0.08)",
                  }}
                >
                  {classe.codeInscription}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {!isDemo && !estCollegue && <MotsBloques mots={motsBloques.map((m) => ({ id: m.id, mot: m.mot }))} />}
    </div>
  );
}
