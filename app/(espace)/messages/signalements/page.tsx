import Link from "next/link";
import { redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { isoler } from "@/i18n/config";
import { exigerConnexion } from "@/lib/acces";
import { listerSignalements } from "@/lib/messagerie";
import { formaterDateHeure, peutModerer } from "@/lib/messagerie-regles";
import { PAGE_MESSAGES } from "@/lib/roles";
import { nomCompletLocalise } from "@/lib/utilisateurs";
import { classerSignalementAction } from "../actions";

// Messages signalés : la direction et la vie scolaire y lisent le message
// signalé, et lui seul, puis le classent une fois l'affaire traitée.
export default async function SignalementsPage() {
  const acces = await exigerConnexion();
  if (!peutModerer(acces.role)) redirect(PAGE_MESSAGES);
  const [t, tm, tr, langue, signalements] = await Promise.all([getTranslations("messagerie.signalement"), getTranslations("messagerie"), getTranslations("roles"), getLocale(), listerSignalements(acces)]);

  type Personne = { nom: string; prenom: string | null; nomAr: string | null; prenomAr: string | null; role: string; classe?: { nom: string } | null } | null;
  const nom = (u: Personne) => (u ? nomCompletLocalise(langue, u) : t("compteSupprime"));
  const role = (u: Personne) => (!u ? "—" : u.role === "ELEVE" && u.classe ? isoler(u.classe.nom) : tr(u.role as "ELEVE"));
  const groupes = [
    { cle: "aTraiter" as const, lignes: signalements.filter((s) => !s.traiteLe) },
    { cle: "classes" as const, lignes: signalements.filter((s) => s.traiteLe) },
  ];

  return (
    <section className="card flex flex-col gap-5 p-4 sm:p-6">
      <header>
        <Link href={PAGE_MESSAGES} className="link-muted mb-1 block w-fit text-sm font-medium lg:hidden">
          <span aria-hidden className="rtl:hidden">← </span>
          <span aria-hidden className="hidden rtl:inline">→ </span>
          {tm("retourListe")}
        </Link>
        <h1 className="section-title">{t("titre")}</h1>
        <p className="mt-1 text-sm text-ink-secondary">{t("intro")}</p>
      </header>

      {signalements.length === 0 && <p className="text-sm text-ink-muted">{t("aucun")}</p>}

      {groupes.map(
        (g) =>
          g.lignes.length > 0 && (
            <div key={g.cle} className="flex flex-col gap-3">
              <h2 className="eyebrow">{t(g.cle)} ({g.lignes.length})</h2>
              <ul className="flex flex-col gap-3">
                {g.lignes.map((s) => (
                  <li key={s.id} className="flex flex-col gap-2 rounded-xl border border-space-border p-4">
                    <p className="text-xs text-ink-secondary">{t("ecritPar", { nom: nom(s.message.auteur), role: role(s.message.auteur), date: formaterDateHeure(langue, s.message.createdAt) })}</p>
                    {s.message.texte && <p className="whitespace-pre-wrap break-words rounded-2xl rounded-es-md bg-sauge px-4 py-2.5 text-sm leading-relaxed text-ink-primary" dir="auto">{s.message.texte}</p>}
                    {s.message.fichiers.length > 0 && <p className="text-xs text-ink-secondary">{t("piecesJointes", { noms: s.message.fichiers.map((f) => f.nom).join(", ") })}</p>}
                    <p className="text-xs text-ink-muted">{t("discussion", { objet: s.message.discussion.objet || tm("sansObjet") })}</p>
                    <p className="text-xs text-ink-secondary">{t("signalePar", { nom: nom(s.auteur), role: role(s.auteur), date: formaterDateHeure(langue, s.createdAt) })}</p>
                    {s.motif && <p className="text-sm font-semibold text-ink-primary" dir="auto">{t("motifDonne", { motif: s.motif })}</p>}
                    {s.traiteLe ? (
                      <p className="text-xs text-ink-muted">{t("classePar", { nom: s.traitePar ? nomCompletLocalise(langue, s.traitePar) : t("compteSupprime"), date: formaterDateHeure(langue, s.traiteLe) })}</p>
                    ) : (
                      !acces.isDemo && (
                        <form action={classerSignalementAction}>
                          <input type="hidden" name="id" value={s.id} />
                          <button type="submit" className="btn-secondary">{t("classer")}</button>
                        </form>
                      )
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )
      )}
    </section>
  );
}
