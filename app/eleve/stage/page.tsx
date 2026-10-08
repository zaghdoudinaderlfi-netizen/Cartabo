import { ArrowUpRight } from "lucide-react";
import { Icon } from "@/components/ui/icon";
import { LIEN_GUIDE_STAGE } from "@/lib/liens-publics";

// Le menu et le tableau de bord ouvrent directement le guide ; cette page
// reste pour les anciens liens et favoris.
export default function EleveStagePage() {
  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <div className="flex items-center gap-4 animate-fade-in-up">
        <Icon name="stage" className="h-14 w-14 shrink-0" />
        <div>
          <h1 className="page-title mb-1">Stage</h1>
          <p className="text-ink-secondary">
            Trouver ton stage, la convention, le rapport, l&apos;oral : tout est dans le guide.
          </p>
        </div>
      </div>
      <a
        href={LIEN_GUIDE_STAGE}
        target="_blank"
        rel="noopener noreferrer"
        className="btn-primary inline-flex w-fit items-center gap-1.5 animate-fade-in-up [animation-delay:60ms]"
      >
        Ouvrir le guide du stage de 3ème
        <ArrowUpRight className="h-4 w-4" />
      </a>
    </div>
  );
}
