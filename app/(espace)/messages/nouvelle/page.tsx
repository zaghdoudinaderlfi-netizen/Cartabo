import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { isoler } from "@/i18n/config";
import { exigerConnexion } from "@/lib/acces";
import { destinatairesPossibles } from "@/lib/messagerie";
import { peutJoindreUnFichier } from "@/lib/messagerie-regles";
import { PAGE_MESSAGES } from "@/lib/roles";
import { nomCompletLocalise } from "@/lib/utilisateurs";
import { NouvelleDiscussion } from "@/components/messagerie/nouvelle-discussion";
import { ouvrirDiscussionAction } from "../actions";

const ORDRE = ["ENSEIGNANT", "VIE_SCOLAIRE", "DIRECTION", "ELEVE", "PARENT"] as const;

export default async function NouvelleDiscussionPage() {
  const acces = await exigerConnexion();
  const [t, tr, langue, comptes] = await Promise.all([getTranslations("messagerie"), getTranslations("comptes.rolesPluriel"), getLocale(), destinatairesPossibles(acces)]);

  const groupes = ORDRE.map((role) => ({
    role,
    titre: tr(role),
    personnes: comptes
      .filter((u) => u.role === role)
      .map((u) => ({
        id: u.id,
        nom: nomCompletLocalise(langue, u),
        // Ce qui aide à choisir la bonne personne : la classe de l'élève, les enfants du parent.
        detail:
          u.role === "ELEVE"
            ? u.classe ? isoler(u.classe.nom) : ""
            : u.role === "PARENT"
              ? u.enfants.map((e) => `${nomCompletLocalise(langue, e.eleve)}${e.eleve.classe ? ` (${isoler(e.eleve.classe.nom)})` : ""}`).join(", ")
              : "",
      })),
  })).filter((g) => g.personnes.length > 0);

  return (
    <section className="card flex flex-col gap-5 p-4 sm:p-6">
      <header>
        <Link href={PAGE_MESSAGES} className="link-muted mb-1 block w-fit text-sm font-medium lg:hidden">
          <span aria-hidden className="rtl:hidden">← </span>
          <span aria-hidden className="hidden rtl:inline">→ </span>
          {t("retourListe")}
        </Link>
        <h1 className="section-title">{t("nouvelle")}</h1>
        <p className="mt-1 text-sm text-ink-secondary">{t(`aQui.${acces.role === "ELEVE" || acces.role === "PARENT" ? acces.role : "PERSONNEL"}`)}</p>
      </header>
      {groupes.length === 0 ? <p className="text-sm text-ink-muted">{t("aucunDestinataire")}</p> : <NouvelleDiscussion groupes={groupes} action={ouvrirDiscussionAction} demo={acces.isDemo} fichiersPermis={peutJoindreUnFichier(acces.role)} />}
    </section>
  );
}
