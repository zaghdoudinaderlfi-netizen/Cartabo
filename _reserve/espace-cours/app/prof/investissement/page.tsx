import { redirect } from "next/navigation";

/** L'investissement par classe est désormais dans la page Statistiques. */
export default function InvestissementPage() {
  redirect("/prof/statistiques");
}
