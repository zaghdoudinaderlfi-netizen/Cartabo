import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { logout } from "@/app/actions";
import { etatDuCompteCourant } from "@/lib/acces";
import { EDITEUR } from "@/lib/editeur";
import { accueilDuRole } from "@/lib/roles";
import { SelecteurLangue } from "@/components/ui/selecteur-langue";

// Affichée aux comptes d'un établissement dont l'abonnement est suspendu ou
// expiré. Aucune donnée de l'établissement n'est lue ici.
export default async function AccesSuspenduPage() {
  const etat = await etatDuCompteCourant();
  if (etat.type === "refuse") redirect("/connexion");
  if (etat.type === "ok") redirect(accueilDuRole(etat.acces.role));

  const t = await getTranslations("accesSuspendu");

  return (
    <main className="mx-auto flex min-h-screen max-w-xl flex-col gap-6 px-4 py-10">
      <div className="flex items-center justify-between">
        <img src="/cartabo-logo.svg" alt="Cartabo" className="h-10 w-auto" />
        <SelecteurLangue />
      </div>
      <section className="card flex flex-col gap-3 p-6">
        <h1 className="page-title">{t("titre")}</h1>
        <p className="text-sm text-ink-secondary">{t(etat.motif === "EXPIRE" ? "expire" : "suspendu")}</p>
        <p className="text-sm text-ink-primary">{t("contact")}</p>
        <p className="text-sm text-ink-secondary">{t("donnees")}</p>
        {etat.role === "DIRECTION" && (
          <p className="rounded-lg bg-space-surface2 p-3 text-sm text-ink-secondary">
            {t("direction")}{" "}
            <a href={`mailto:${EDITEUR.email}`} dir="ltr" className="font-semibold text-ink-primary hover:text-neon-cyan">
              {EDITEUR.email}
            </a>
          </p>
        )}
        <form action={logout}>
          <button type="submit" className="btn-secondary">{t("deconnexion")}</button>
        </form>
      </section>
    </main>
  );
}
