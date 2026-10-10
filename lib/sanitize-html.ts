import { unified } from "unified";
import rehypeParse from "rehype-parse";
import rehypeSanitize, { defaultSchema, type Options as Schema } from "rehype-sanitize";
import rehypeStringify from "rehype-stringify";

// Schéma de nettoyage du contenu des cours : on part du schéma par défaut
// (basé sur celui de GitHub, qui autorise déjà titres, listes, tableaux,
// images, <details>/<summary>, etc.) et on autorise en plus les classes
// CSS générées par mammoth sur les listes pour préserver leur style.
export const SCHEMA_CONTENU_COURS: Schema = {
  ...defaultSchema,
  tagNames: [...(defaultSchema.tagNames ?? []), "u"],
  attributes: {
    ...defaultSchema.attributes,
    "*": [...(defaultSchema.attributes?.["*"] ?? []), "className"],
  },
};

/**
 * Nettoie un fragment HTML (issu de mammoth ou d'une conversion Markdown)
 * avant de le stocker en base : retire les balises/attributs dangereux
 * (scripts, gestionnaires d'évènements, styles inline, etc.).
 */
export async function nettoyerHtml(html: string): Promise<string> {
  const fichier = await unified()
    .use(rehypeParse, { fragment: true })
    .use(rehypeSanitize, SCHEMA_CONTENU_COURS)
    .use(rehypeStringify)
    .process(html);

  return String(fichier).trim();
}

// Documents interactifs : même nettoyage, et les images incluses dans le
// fichier d'origine (Word) sont gardées — une image « data: » ne peut pas
// exécuter de script dans une balise <img>.
const SCHEMA_FICHE: Schema = {
  ...SCHEMA_CONTENU_COURS,
  // Une page HTML entière peut arriver ici : le contenu de ces balises n'est pas du texte à lire.
  strip: ["script", "style", "title", "noscript", "template"],
  protocols: { ...defaultSchema.protocols, src: [...(defaultSchema.protocols?.src ?? []), "data"] },
};

/** Nettoie le HTML d'un document interactif (Word converti, ou page HTML) avant de le stocker. */
export async function nettoyerHtmlFiche(html: string): Promise<string> {
  const fichier = await unified().use(rehypeParse, { fragment: true }).use(rehypeSanitize, SCHEMA_FICHE).use(rehypeStringify).process(html);
  return String(fichier).trim();
}
