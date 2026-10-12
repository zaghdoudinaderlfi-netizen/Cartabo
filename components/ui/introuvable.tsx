import Link from "next/link";
import { Logo } from "./logo";

/** Page introuvable : « 404 », où le cartable de Cartabo, penché, tient la place du zéro. */
export function Introuvable({ titre, texte, lien, href }: { titre: string; texte: string; lien: string; href: string }) {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-4 py-10 text-center">
      <p className="flex items-center gap-3 font-heading text-8xl font-extrabold leading-none text-vert" dir="ltr" aria-hidden>
        4
        <span className="introuvable-cartable inline-flex">
          <Logo variante="symbole-seul" taille="lg" className="[&>svg]:h-20 [&>svg]:w-20" />
        </span>
        4
      </p>
      <h1 className="page-title">{titre}</h1>
      <p className="text-ink-secondary">{texte}</p>
      <Link href={href} className="btn-primary mt-2">{lien}</Link>
    </div>
  );
}
