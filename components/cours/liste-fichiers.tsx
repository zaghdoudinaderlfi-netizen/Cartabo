import { getTranslations } from "next-intl/server";
import { FileText, Image as IconeImage } from "lucide-react";
import { formaterTaille } from "@/lib/fichiers";

export type FichierDeLecon = { id: string; nom: string; type: string; taille: number };

/** Adresse de téléchargement d'un fichier de leçon : la route vérifie l'accès avant de renvoyer vers le stockage. */
export const adresseFichier = (id: string) => `/api/cours/fichiers/${id}`;
/** Adresse de téléchargement d'une pièce jointe du cahier de textes. */
export const adressePieceJointe = (id: string) => `/api/cahier/fichiers/${id}`;
/** Adresse de téléchargement d'un fichier déposé dans un casier. */
export const adresseFichierDepose = (id: string) => `/api/casier/fichiers/${id}`;

/** Fichiers d'une leçon, à télécharger. `action` ajoute un bouton par fichier (supprimer, côté enseignant). */
export async function ListeFichiers({ fichiers, action, adresse = adresseFichier }: { fichiers: FichierDeLecon[]; action?: (fichier: FichierDeLecon) => React.ReactNode; /** Adresse de téléchargement d'un fichier (par défaut : fichiers de leçon). */ adresse?: (id: string) => string }) {
  const t = await getTranslations("cours.fichiers");
  if (fichiers.length === 0) return null;
  return (
    <ul className="flex flex-col divide-y divide-space-border">
      {fichiers.map((f) => {
        const Icone = f.type.startsWith("image/") ? IconeImage : FileText;
        return (
          <li key={f.id} className="flex flex-wrap items-center gap-3 py-2">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-mod-cahier-fond text-mod-cahier">
              <Icone className="h-5 w-5" strokeWidth={1.75} aria-hidden />
            </span>
            <div className="min-w-0 flex-1 basis-40">
              <p className="break-words font-bold text-ink-primary" dir="auto">{f.nom}</p>
              <p className="text-xs text-ink-muted" dir="ltr">{formaterTaille(f.taille)}</p>
            </div>
            {/* Lien simple, pas un lien Next.js : la route renvoie vers le stockage. */}
            <a href={adresse(f.id)} className="btn-secondary" download>{t("telecharger")}</a>
            {action?.(f)}
          </li>
        );
      })}
    </ul>
  );
}
