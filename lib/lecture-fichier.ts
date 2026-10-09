import "server-only";
import ExcelJS from "exceljs";
import Papa from "papaparse";

export const TAILLE_MAX_FICHIER = 1024 * 1024;

/**
 * Tableau de cellules lu depuis un fichier .xlsx (première feuille seulement :
 * les autres feuilles d'un modèle sont des exemples), .csv ou .txt.
 * Null si le fichier est trop lourd, d'un autre type ou illisible.
 */
export async function lireTableau(fichier: File): Promise<string[][] | null> {
  if (fichier.size > TAILLE_MAX_FICHIER) return null;
  try {
    if (/\.xlsx$/i.test(fichier.name)) {
      const classeur = new ExcelJS.Workbook();
      await classeur.xlsx.load(await fichier.arrayBuffer());
      const feuille = classeur.worksheets[0];
      if (!feuille) return null;
      const lignes: string[][] = [];
      feuille.eachRow({ includeEmpty: true }, (ligne) => {
        const cellules: string[] = [];
        // `text` : la valeur affichée, sans formule ni mise en forme.
        ligne.eachCell({ includeEmpty: true }, (cellule, colonne) => {
          cellules[colonne - 1] = cellule.text ?? "";
        });
        lignes.push(Array.from(cellules, (c) => c ?? ""));
      });
      return lignes;
    }
    if (/\.(csv|txt)$/i.test(fichier.name)) {
      const { data } = Papa.parse<string[]>(await fichier.text(), { skipEmptyLines: false });
      return data;
    }
  } catch {
    return null;
  }
  return null;
}
