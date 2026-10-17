import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import type { Acces } from "@/lib/acces";
import { etablissementDe } from "@/lib/acces";
import { aujourdHui } from "@/lib/absences-regles";
import { appelsDuJour, edtDeLEnseignant, suiviDeLaSemaine } from "@/lib/edt";
import { lireCadreEdt } from "@/lib/edt-generation";
import { dateIso } from "@/lib/structure-regles";
import { Icon } from "@/components/ui/Icon";
import { IconeModule } from "@/components/ui/icone-module";
import { PASTILLES } from "@/components/tableau/bloc";
import { enCase } from "./cases";
import { GrilleEdt, type Ton } from "./grille-edt";
import { BarreSemaines } from "./barre-semaines";
import { preparerSemaine } from "./semaine";

const TONS: Record<string, Ton> = { fait: "ok", aFaire: "attention", nonFait: "alerte", aVenir: "neutre" };

/**
 * Emploi du temps de l'enseignant. Un clic sur un cours ouvre, sur place, ce
 * qu'il peut faire pour ce cours : l'appel, le cahier de textes, les notes,
 * l'espace de la matière. Les cours du jour montrent où en est l'appel.
 * `accueil` : la version réduite du tableau de bord, qui ne s'affiche que si
 * la direction a placé des cours. La page appelle sa garde de rôle AVANT de
 * rendre ce composant.
 */
export async function EdtEnseignant({ acces, accueil = false, semaine: semaineDemandee }: { acces: Acces; accueil?: boolean; /** Semaine de l'adresse (« AAAA-MM-JJ ») ; l'accueil montre toujours celle du jour. */ semaine?: string }) {
  const etablissementId = etablissementDe(acces);
  const jour = aujourdHui();
  const affichee = await preparerSemaine(etablissementId, accueil ? undefined : semaineDemandee);
  const lundi = affichee.lundi;
  const [t, langue, creneaux, duJour, cadre, semaine] = await Promise.all([getTranslations("edt"), getLocale(), edtDeLEnseignant(etablissementId, acces.id), appelsDuJour(etablissementId, jour, { enseignantId: acces.id }), lireCadreEdt(etablissementId), suiviDeLaSemaine(etablissementId, acces.id, lundi)]);
  if (accueil && creneaux.length === 0) return null;
  // L'état de l'appel du jour ne vaut que dans la semaine du jour.
  const suivi = new Map(affichee.courante ? duJour.map((c) => [c.id, c.suivi]) : []);

  const grille = (
    <GrilleEdt
      langue={langue}
      aujourdHui={affichee.aujourdHui}
      date={lundi}
      cadre={cadre}
      sansCours={affichee.sansCours}
      jourFerme={accueil ? undefined : affichee.jourFerme}
      vide={t("enseignant.vide")}
      petit={accueil}
      videAujourdHui={t("accueil.aucunAujourdHui")}
      cases={creneaux.map((c) => {
        const etat = suivi.get(c.id);
        const { classe, matiere } = c.enseignement;
        // L'appel s'ouvre à la date de ce jour dans la semaine affichée : la feuille
        // dit elle-même s'il est ouvert, pas encore ouvert ou verrouillé.
        const date = new Date(lundi.getTime() + (c.jour - 1) * 86_400_000);
        const appelFait = semaine.appels.has(`${c.jour}-${c.heure}-${classe.id}-${matiere.id}`);
        const cahierRempli = semaine.cahiers.has(`${c.jour}-${classe.id}-${matiere.id}`);
        return {
          ...enCase(langue, c, "enseignant"),
          menu: [
            { cle: "appel" as const, libelle: t("menu.appel"), href: `/enseignant/appel/${classe.id}?date=${dateIso(date)}&heure=${c.heure}` },
            { cle: "cahier" as const, libelle: t("menu.cahier"), href: `/enseignant/cahier/${classe.id}` },
            { cle: "notes" as const, libelle: t("menu.notes"), href: `/enseignant/notes/${classe.id}` },
            { cle: "matiere" as const, libelle: t("menu.matiere"), href: `/enseignant/matieres/${matiere.id}` },
          ],
          temoins: { appel: { fait: appelFait, libelle: t(appelFait ? "menu.appelFait" : "menu.appelPasFait") }, cahier: { fait: cahierRempli, libelle: t(cahierRempli ? "menu.cahierRempli" : "menu.cahierVide") } },
          // Appel fait : la case cochée le dit déjà.
          ...(etat && etat !== "fait" ? { pastille: { texte: t(`appel.${etat}`), ton: TONS[etat] } } : {}),
        };
      })}
    />
  );
  if (!accueil)
    return (
      <>
        {affichee.semaines.length > 0 && <BarreSemaines semaines={affichee.semaines} langue={langue} selection={lundi} aujourdHui={jour} adresse="/enseignant/emploi-du-temps" />}
        {grille}
      </>
    );

  return (
    <section className="card animate-fade-in-up flex flex-col gap-4 p-5">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <h2 className="section-title flex items-center gap-3">
          <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${PASTILLES.cahier}`}>
            <IconeModule icone="emploi-du-temps" />
          </span>
          {t("accueil.titre")}
        </h2>
        <Link href="/enseignant/emploi-du-temps" className="link-muted inline-flex items-center gap-1 text-sm">
          {t("accueil.toutVoir")}
          <Icon name="chevron" className="h-4 w-4" aria-hidden />
        </Link>
      </div>
      {grille}
    </section>
  );
}
