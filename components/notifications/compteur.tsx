import { libelleCompteur } from "@/lib/notifications-regles";

/**
 * Pastille chiffrée des non-lues : cuir foncé (#B9572A, 4,7:1 avec le blanc),
 * chiffres tabulaires, contour de la couleur du fond. Elle grossit brièvement
 * quand le chiffre change (la clé relance l'animation), sauf si l'utilisateur
 * a demandé moins d'animations.
 */
export function Compteur({ nombre, libelle, className = "" }: { nombre: number; /** Texte pour les lecteurs d'écran : « 3 notifications non lues ». */ libelle?: string; className?: string }) {
  if (nombre <= 0) return null;
  return (
    <span key={nombre} className={`pastille-compteur ${className}`}>
      <span aria-hidden={libelle ? true : undefined}>{libelleCompteur(nombre)}</span>
      {libelle && <span className="sr-only">{libelle}</span>}
    </span>
  );
}

/** Point orange sans chiffre : « il y a du nouveau ». */
export function PointNouveau({ className = "" }: { className?: string }) {
  return <span aria-hidden className={`point-nouveau ${className}`} />;
}
