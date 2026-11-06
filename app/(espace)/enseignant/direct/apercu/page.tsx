import { getLocale } from "next-intl/server";
import { exigerRole } from "@/lib/acces";
import { ClasseVirtuelle, type MessageClasse, type ParticipantClasse } from "@/components/classe-virtuelle/classe-virtuelle";
import type { ContenuCours } from "@/lib/studio/types";

// Aperçu de la classe virtuelle (phase 1) : l'interface du prof (?vue=prof) ou
// de l'élève (?vue=eleve), avec un cours et des élèves fictifs. Aucune vidéo
// réelle, rien n'est enregistré.
const COURS: ContenuCours = [
  { id: "d1", type: "titre", version: 1, props: { texte: "Les fractions égales", niveau: 1 } },
  { id: "d2", type: "texte", version: 1, props: { doc: { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "Deux fractions sont égales quand elles représentent la même part d'un tout. On obtient une fraction égale en multipliant (ou en divisant) le numérateur et le dénominateur par le même nombre." }] }] } } },
  { id: "d3", type: "encadre", version: 1, props: { sorte: "retenir", titre: "À retenir", doc: { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "a/b = c/d  ⇔  a × d = b × c (produits en croix)." }] }] } } },
  { id: "d4", type: "qcm", version: 1, props: { question: "Quelle fraction est égale à 2/3 ?", choix: [{ id: "a", texte: "4/6", correct: true }, { id: "b", texte: "3/4", correct: false }, { id: "c", texte: "2/6", correct: false }], melanger: false, explication: "2 × 2 = 4 et 3 × 2 = 6." } },
];

const ELEVES: ParticipantClasse[] = [
  { id: "e1", prenom: "Yassine", micro: false, camera: true, main: true, reseau: "bon" },
  { id: "e2", prenom: "Lina", micro: false, camera: true, main: false, reseau: "bon" },
  { id: "e3", prenom: "Amine", micro: false, camera: false, main: false, reseau: "moyen", audioSeul: true },
  { id: "e4", prenom: "Sarra", micro: false, camera: true, main: true, reseau: "bon" },
  { id: "e5", prenom: "Mehdi", micro: false, camera: false, main: false, reseau: "faible", audioSeul: true },
  { id: "e6", prenom: "Rania", micro: false, camera: true, main: false, reseau: "bon" },
  { id: "e7", prenom: "Youssef", micro: false, camera: false, main: false, reseau: "moyen" },
  { id: "e8", prenom: "Ines", micro: false, camera: true, main: false, reseau: "bon" },
];

const MESSAGES: MessageClasse[] = [
  { id: "m1", auteur: "Lina", texte: "Bonjour madame !" },
  { id: "m2", auteur: "Vous", texte: "Bonjour à tous, on commence dans une minute.", prof: true },
  { id: "m3", auteur: "Amine", texte: "Je n'ai pas de caméra, je suis en audio seul." },
];

export default async function ApercuClasseVirtuelle({ searchParams }: { searchParams: Promise<{ vue?: string }> }) {
  await exigerRole("ENSEIGNANT");
  const [{ vue }, langue] = await Promise.all([searchParams, getLocale()]);
  return (
    <ClasseVirtuelle
      vue={vue === "eleve" ? "eleve" : "prof"}
      titre="Les fractions égales"
      classe="7 B 1 · Mathématiques"
      contenu={COURS}
      langue={langue === "ar" ? "ar" : "fr"}
      participants={ELEVES}
      messages={MESSAGES}
      retour="/enseignant"
      demo
    />
  );
}
