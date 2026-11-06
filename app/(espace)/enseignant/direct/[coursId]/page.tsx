import { notFound } from "next/navigation";
import { getLocale } from "next-intl/server";
import { exigerRole, etablissementDe } from "@/lib/acces";
import { isoler, nomLocalise } from "@/i18n/config";
import { suiviDuCours } from "@/lib/direct";
import { classeVirtuelleOuverte } from "@/lib/livekit";
import { coursProjetables } from "@/lib/direct-studio";
import { nomCompletLocalise } from "@/lib/utilisateurs";
import { adresseMatiere } from "@/components/tableau/tableau-enseignant";
import { SalleEnDirect } from "@/components/classe-virtuelle/salle-en-direct";

/** La classe virtuelle d'un cours en direct de l'enseignant (plein écran). Un cours qui n'est pas le sien, ou terminé : introuvable. */
export default async function ClasseVirtuelleProfPage({ params, searchParams }: { params: Promise<{ coursId: string }>; searchParams: Promise<{ prevenus?: string }> }) {
  const acces = await exigerRole("ENSEIGNANT");
  const [{ coursId }, { prevenus }, langue] = await Promise.all([params, searchParams, getLocale()]);
  const suivi = await suiviDuCours(etablissementDe(acces), acces.id, coursId);
  if (!suivi?.etat.enCours || !classeVirtuelleOuverte()) notFound();
  const matiere = nomLocalise(langue, suivi.matiere);
  const projetables = await coursProjetables(etablissementDe(acces), acces.id);
  return (
    <SalleEnDirect
      vue="prof"
      coursId={suivi.id}
      titre={matiere}
      classe={isoler(suivi.classe.nom)}
      // Seuls l'identifiant et le nom affiché de chaque élève partent vers le navigateur.
      eleves={suivi.eleves.map((e) => ({ id: e.id, nom: nomCompletLocalise(langue, e) }))}
      etatInitial={suivi.etat}
      classeId={suivi.classe.id}
      prevenus={prevenus !== undefined && /^\d{1,4}$/.test(prevenus) ? Number(prevenus) : undefined}
      retour={`${adresseMatiere(suivi.matiere.id)}/direct`}
      coursProjetables={projetables.map((c) => ({ id: c.id, titre: (langue === "ar" && c.titreAr) || c.titre, matiere: nomLocalise(langue, c.matiere) }))}
    />
  );
}
