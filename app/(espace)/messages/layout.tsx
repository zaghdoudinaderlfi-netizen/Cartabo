import { redirect } from "next/navigation";
import { getLocale } from "next-intl/server";
import { exigerConnexion } from "@/lib/acces";
import { compterSignalementsOuverts, listerDiscussions } from "@/lib/messagerie";
import { aLaMessagerie, formaterQuand, peutModerer } from "@/lib/messagerie-regles";
import { accueilDuRole } from "@/lib/roles";
import { nomCompletLocalise } from "@/lib/utilisateurs";
import { VoletDiscussions } from "@/components/messagerie/volet-discussions";

// Messagerie : la liste des discussions à gauche, la discussion ouverte à
// droite. Sur téléphone, l'une ou l'autre (components/messagerie/volet-discussions.tsx).
export default async function MessagesLayout({ children }: { children: React.ReactNode }) {
  const acces = await exigerConnexion();
  if (!aLaMessagerie(acces.role)) redirect(accueilDuRole(acces.role));
  const [langue, discussions, signalements] = await Promise.all([getLocale(), listerDiscussions(acces), compterSignalementsOuverts(acces)]);

  return (
    <div className="mx-auto grid max-w-6xl items-start gap-4 lg:grid-cols-[22rem_minmax(0,1fr)]">
      <VoletDiscussions
        demo={acces.isDemo}
        signalements={peutModerer(acces.role) ? signalements : null}
        discussions={discussions.map((d) => ({
          id: d.id,
          objet: d.objet,
          quand: formaterQuand(langue, d.dernierMessageLe),
          nombre: d.nombre,
          nonLu: d.nonLu,
          nonLus: d.nonLus,
          dernierDeMoi: d.dernierDeMoi,
          apercu: d.apercu,
          personnes: d.autres.map((u) => ({ nom: nomCompletLocalise(langue, u), classe: u.classe?.nom ?? null })),
        }))}
      />
      {children}
    </div>
  );
}
