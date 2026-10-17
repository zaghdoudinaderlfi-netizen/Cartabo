import { notFound } from "next/navigation";
import { getLocale } from "next-intl/server";
import { exigerRole, etablissementDe } from "@/lib/acces";
import { nomLocalise } from "@/i18n/config";
import { collegues, coursPourStudio, versionsDuCours } from "@/lib/studio/cours";
import { nomCompletLocalise } from "@/lib/utilisateurs";
import { mediasDuContenu } from "@/lib/studio/blocs/registre";
import { adressesDesMedias } from "@/lib/studio/medias-serveur";
import { pourDonner } from "@/lib/studio/devoirs";
import { Studio } from "@/components/studio/studio";

/**
 * Studio en plein écran (hors du menu de l'espace). L'enseignant propriétaire
 * du cours l'ouvre, ou un collègue qu'il a invité à le modifier (sans publier
 * ni donner le cours) ; un autre compte, un autre cours, ou hors formule :
 * introuvable.
 */
export default async function StudioPage({ params }: { params: Promise<{ id: string }> }) {
  const acces = await exigerRole("ENSEIGNANT");
  const [{ id }, langue] = await Promise.all([params, getLocale()]);
  const cours = await coursPourStudio(etablissementDe(acces), acces.id, id);
  if (!cours) notFound();
  const [medias, donner, versions, autres] = await Promise.all([
    adressesDesMedias(etablissementDe(acces), mediasDuContenu(cours.contenu)),
    cours.proprietaire ? pourDonner(etablissementDe(acces), acces.id, cours.id) : null,
    cours.proprietaire ? versionsDuCours(etablissementDe(acces), acces.id, cours.id) : [],
    cours.proprietaire ? collegues(etablissementDe(acces), acces.id) : [],
  ]);
  return (
    <Studio
      outils={cours.outils}
      medias={medias}
      classes={donner?.classes ?? []}
      partage={{
        proprietaire: cours.proprietaire,
        auteur: nomCompletLocalise(langue, cours.enseignant),
        partage: cours.partage,
        estModele: cours.estModele,
        coEditeurs: cours.coEditeurs.map((c) => ({ id: c.enseignant.id, nom: nomCompletLocalise(langue, c.enseignant) })),
        collegues: autres.map((c) => ({ id: c.id, nom: nomCompletLocalise(langue, c) })),
      }}
      versionsPubliees={versions.map((v) => ({ id: v.id, numero: v.numero, publieLe: v.publieLe.toISOString() }))}
      cours={{
        id: cours.id,
        titre: cours.titre,
        titreAr: cours.titreAr,
        langue: cours.langue,
        statut: cours.statut,
        contenu: cours.contenu,
        enregistreLe: cours.updatedAt.toISOString(),
        matiere: nomLocalise(langue, cours.matiere),
        niveau: cours.niveau ? nomLocalise(langue, cours.niveau) : null,
        versions: cours._count.versions,
      }}
    />
  );
}
