import "server-only";
import ExcelJS from "exceljs";
import { connusPourEnseignants, connusPourParents } from "./comptes";

// Modèles Excel des imports de la mise en route. Chaque classeur a :
//  - une feuille « À remplir », avec les seuls en-têtes ;
//  - une feuille « Exemple », jamais importée, avec deux lignes et le mode d'emploi ;
//  - pour les professeurs et les parents, une feuille de référence tirée de
//    l'établissement (ses classes et matières, ou ses élèves et leurs
//    identifiants), pour recopier les noms exacts.
// Seule la première feuille est lue à l'import.

export const TYPES_MODELE = ["enseignants", "eleves", "parents"] as const;
export type TypeModele = (typeof TYPES_MODELE)[number];

export function estTypeModele(valeur: unknown): valeur is TypeModele {
  return typeof valeur === "string" && (TYPES_MODELE as readonly string[]).includes(valeur);
}

type Textes = {
  feuilles: { remplir: string; exemple: string; reference: string };
  colonnes: string[];
  exemples: string[][];
  aide: string[];
  reference?: string[];
};

const TEXTES: Record<"fr" | "ar", Record<TypeModele, Textes>> = {
  fr: {
    enseignants: {
      feuilles: { remplir: "À remplir", exemple: "Exemple", reference: "Classes et matières" },
      colonnes: ["Nom", "Prénom", "Nom arabe", "Prénom arabe", "Email", "Classes et matières"],
      exemples: [
        ["Gharbi", "Sonia", "الغربي", "سنية", "sonia.gharbi@exemple.tn", "7 B 1 : Mathématiques ; 7 B 2 : Mathématiques, Physique"],
        ["Trabelsi", "Karim", "", "", "", "8 B 1 : Arabe"],
      ],
      aide: [
        "Une ligne par professeur. Nom et prénom sont obligatoires.",
        "Email : facultatif. Sans adresse, un identifiant de connexion est attribué.",
        "Classes et matières : « classe : matière, matière ; autre classe : matière ». Recopiez les noms de la feuille « Classes et matières ». La colonne peut rester vide.",
        "Seule la feuille « À remplir » est importée. 100 professeurs au plus par fichier.",
      ],
      reference: ["Classes", "Matières"],
    },
    eleves: {
      feuilles: { remplir: "À remplir", exemple: "Exemple", reference: "" },
      colonnes: ["Nom", "Prénom", "Nom arabe", "Prénom arabe"],
      exemples: [
        ["Mansouri", "Yassine", "المنصوري", "ياسين"],
        ["Ben Ali", "Sarra", "", ""],
      ],
      aide: [
        "Un fichier par classe, une ligne par élève. Nom et prénom sont obligatoires.",
        "Les noms arabes sont facultatifs : ils figurent sur le bulletin en arabe.",
        "Seule la feuille « À remplir » est importée. 60 élèves au plus par fichier.",
      ],
    },
    parents: {
      feuilles: { remplir: "À remplir", exemple: "Exemple", reference: "Élèves" },
      colonnes: ["Nom", "Prénom", "Email", "Lien", "Identifiant de l'élève", "Classe", "Nom de l'élève", "Prénom de l'élève"],
      exemples: [
        ["Mansouri", "Hedi", "hedi.mansouri@exemple.tn", "père", "ymansouri", "", "", ""],
        ["Ben Ali", "Leila", "", "mère", "", "7 B 1", "Ben Ali", "Sarra"],
      ],
      aide: [
        "Une ligne par parent et par enfant. Le nom du parent est obligatoire.",
        "L'enfant se désigne par son identifiant (feuille « Élèves »), ou par sa classe, son nom et son prénom.",
        "Plusieurs enfants : plusieurs identifiants séparés par « ; », ou plusieurs lignes avec la même adresse email.",
        "Email : facultatif. Sans adresse, un identifiant de connexion est attribué.",
        "Seule la feuille « À remplir » est importée. 200 lignes au plus par fichier.",
      ],
      reference: ["Classe", "Nom", "Prénom", "Identifiant"],
    },
  },
  ar: {
    enseignants: {
      feuilles: { remplir: "للتعمير", exemple: "مثال", reference: "الأقسام والمواد" },
      colonnes: ["اللقب", "الاسم", "البريد الإلكتروني", "الأقسام والمواد"],
      exemples: [
        ["الغربي", "سنية", "sonia.gharbi@exemple.tn", "7 B 1 : الرياضيات ؛ 7 B 2 : الرياضيات، الفيزياء"],
        ["الطرابلسي", "كريم", "", "8 B 1 : العربية"],
      ],
      aide: [
        "سطر لكل أستاذ. اللقب والاسم إجباريان.",
        "البريد الإلكتروني اختياري. بدونه يُسند معرّف دخول.",
        "الأقسام والمواد: « القسم : مادة، مادة ؛ قسم آخر : مادة ». انسخوا الأسماء من ورقة « الأقسام والمواد ». يمكن ترك العمود فارغًا.",
        "لا تُستورد إلا ورقة « للتعمير ». 100 أستاذ على الأكثر في الملف.",
      ],
      reference: ["الأقسام", "المواد"],
    },
    eleves: {
      feuilles: { remplir: "للتعمير", exemple: "مثال", reference: "" },
      colonnes: ["اللقب", "الاسم"],
      exemples: [
        ["المنصوري", "ياسين"],
        ["بن علي", "سارة"],
      ],
      aide: ["ملف لكل قسم، وسطر لكل تلميذ. اللقب والاسم إجباريان.", "لا تُستورد إلا ورقة « للتعمير ». 60 تلميذًا على الأكثر في الملف."],
    },
    parents: {
      feuilles: { remplir: "للتعمير", exemple: "مثال", reference: "التلاميذ" },
      colonnes: ["اللقب", "الاسم", "البريد الإلكتروني", "صلة القرابة", "معرّف التلميذ", "القسم", "لقب التلميذ", "اسم التلميذ"],
      exemples: [
        ["المنصوري", "الهادي", "hedi.mansouri@exemple.tn", "الأب", "ymansouri", "", "", ""],
        ["بن علي", "ليلى", "", "الأم", "", "7 B 1", "بن علي", "سارة"],
      ],
      aide: [
        "سطر لكل وليّ ولكل ابن. لقب الوليّ إجباري.",
        "يُعيَّن التلميذ بمعرّفه (ورقة « التلاميذ »)، أو بقسمه ولقبه واسمه.",
        "عدة أبناء: عدة معرّفات تفصل بينها « ; »، أو عدة أسطر بنفس البريد الإلكتروني.",
        "البريد الإلكتروني اختياري. بدونه يُسند معرّف دخول.",
        "لا تُستورد إلا ورقة « للتعمير ». 200 سطر على الأكثر في الملف.",
      ],
      reference: ["القسم", "اللقب", "الاسم", "المعرّف"],
    },
  },
};

function entete(feuille: ExcelJS.Worksheet, colonnes: string[]) {
  feuille.columns = colonnes.map((c) => ({ header: c, width: Math.max(18, c.length + 6) }));
  const ligne = feuille.getRow(1);
  ligne.font = { bold: true };
  ligne.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFE0F2FE" } };
  feuille.views = [{ state: "frozen", ySplit: 1 }];
}

/**
 * Classeur du modèle. Les feuilles de référence ne contiennent que des données
 * de l'établissement passé en paramètre (celui du compte connecté).
 */
export async function construireModele(etablissementId: string, type: TypeModele, langue: "fr" | "ar"): Promise<Buffer> {
  const textes = TEXTES[langue][type];
  const classeur = new ExcelJS.Workbook();
  classeur.creator = "Cartabo";
  const droiteAGauche = langue === "ar";
  const vues = (feuille: ExcelJS.Worksheet) => {
    feuille.views = [{ ...(feuille.views[0] ?? {}), rightToLeft: droiteAGauche }];
  };

  const remplir = classeur.addWorksheet(textes.feuilles.remplir);
  entete(remplir, textes.colonnes);
  vues(remplir);

  const exemple = classeur.addWorksheet(textes.feuilles.exemple);
  entete(exemple, textes.colonnes);
  for (const ligne of textes.exemples) exemple.addRow(ligne);
  exemple.addRow([]);
  for (const phrase of textes.aide) exemple.addRow([phrase]).font = { italic: true, color: { argb: "FF475569" } };
  vues(exemple);

  if (type === "enseignants" && textes.reference) {
    const { classes, matieres } = await connusPourEnseignants(etablissementId);
    const reference = classeur.addWorksheet(textes.feuilles.reference);
    entete(reference, textes.reference);
    for (let i = 0; i < Math.max(classes.length, matieres.length); i++) {
      reference.addRow([classes[i]?.nom ?? "", matieres[i] ? (langue === "ar" ? matieres[i].nomAr : matieres[i].nom) : ""]);
    }
    vues(reference);
  }
  if (type === "parents" && textes.reference) {
    const { eleves } = await connusPourParents(etablissementId);
    const reference = classeur.addWorksheet(textes.feuilles.reference);
    entete(reference, textes.reference);
    for (const e of eleves) reference.addRow([e.classe ?? "", e.nom, e.prenom ?? "", e.identifiant ?? e.email ?? ""]);
    vues(reference);
  }

  return Buffer.from(await classeur.xlsx.writeBuffer());
}
