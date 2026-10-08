import Link from "next/link";
import { ArrowLeft, Sparkles } from "lucide-react";
import { notFound } from "next/navigation";
import { accesProfOuCollegue } from "@/lib/acces-prof";
import { Icon } from "@/components/ui/icon";

// Outils de classe proposés au prof : ajouter ici les futurs gadgets.
const OUTILS = [
  {
    href: "/prof/outils/roue",
    titre: "Roue de la chance",
    description: "Tire au sort qui passe à l'oral, élève par élève ou par groupe du projet.",
    icone: "roue",
  },
];

export default async function OutilsPage() {
  if (!(await accesProfOuCollegue())) notFound();

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6 pb-10">
      <Link href="/prof" className="btn-secondary w-fit animate-fade-in-up">
        <ArrowLeft className="h-4 w-4" />
        Espace prof
      </Link>

      <div className="animate-fade-in-up">
        <h1 className="page-title flex items-center gap-2">
          <Icon name="outils" className="h-8 w-8" />
          Outils
        </h1>
        <p className="text-sm text-ink-secondary">Petits outils pour animer la classe.</p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 animate-fade-in-up [animation-delay:40ms]">
        {OUTILS.map((o) => (
          <Link key={o.href} href={o.href} className="tile-arcade">
            <Icon name={o.icone} className="h-12 w-12" />
            <p className="font-semibold text-ink-primary">{o.titre}</p>
            <p className="text-sm text-ink-secondary">{o.description}</p>
          </Link>
        ))}
        <div className="flex flex-col items-start gap-2 rounded-2xl border-2 border-dashed border-space-border p-5 text-ink-muted">
          <Sparkles className="h-8 w-8" />
          <p className="font-semibold">Bientôt</p>
          <p className="text-sm">D&apos;autres outils arriveront ici.</p>
        </div>
      </div>
    </div>
  );
}
