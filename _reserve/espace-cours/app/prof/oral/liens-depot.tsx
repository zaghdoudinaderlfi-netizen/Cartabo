import { ExternalLink, Paperclip, Video } from "lucide-react";

export type LiensDepot = {
  presentation: string | null;
  video: string | null;
  fichier: string | null;
};

/**
 * Liens du projet déposé par l'élève (présentation Canva/Slides, capsule
 * vidéo, fichier joint), affichés à côté de son nom pendant la notation.
 */
export function LiensDepotEleve({ depot }: { depot: LiensDepot | null }) {
  if (!depot) return <span className="text-xs text-ink-muted">Aucun dépôt</span>;

  const liens = [
    { href: depot.presentation, label: "Présentation", Icone: ExternalLink },
    { href: depot.video, label: "Vidéo", Icone: Video },
    { href: depot.fichier, label: "Fichier", Icone: Paperclip },
  ].filter((l): l is typeof l & { href: string } => l.href !== null);

  if (liens.length === 0) return <span className="text-xs text-ink-muted">Dépôt sans lien</span>;

  return (
    <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
      {liens.map(({ href, label, Icone }) => (
        <a
          key={label}
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 text-xs text-neon-cyan hover:underline"
        >
          <Icone className="h-3.5 w-3.5" />
          {label}
        </a>
      ))}
    </span>
  );
}
