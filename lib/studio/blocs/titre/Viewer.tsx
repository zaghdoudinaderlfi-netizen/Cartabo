import type { ViewerProps } from "../types";
import type { PropsTitre } from "./schema";

export function Viewer({ props }: ViewerProps<PropsTitre>) {
  if (!props.texte) return null;
  const Balise = (`h${props.niveau + 1}` as "h2" | "h3" | "h4");
  const taille = { 1: "text-3xl", 2: "text-2xl", 3: "text-xl" }[props.niveau];
  return <Balise className={`font-heading font-extrabold text-ink-primary ${taille}`} dir="auto">{props.texte}</Balise>;
}
