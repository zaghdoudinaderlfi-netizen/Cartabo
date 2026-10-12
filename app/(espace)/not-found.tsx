import { getTranslations } from "next-intl/server";
import { exigerConnexion } from "@/lib/acces";
import { accueilDuRole } from "@/lib/roles";
import { Introuvable } from "@/components/ui/introuvable";

// Page introuvable dans un espace : le menu reste en place, le bouton ramène à l'accueil du compte.
export default async function NotFound() {
  const [t, acces] = await Promise.all([getTranslations("introuvable"), exigerConnexion()]);
  return <Introuvable titre={t("titre")} texte={t("texteEspace")} lien={t("accueilEspace")} href={accueilDuRole(acces.role)} />;
}
