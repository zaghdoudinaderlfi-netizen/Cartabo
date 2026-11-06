import { exigerRole } from "@/lib/acces";
import { TableauSeul } from "./tableau-seul";

/** Studio → Outils de classe → Tableau blanc : en classe, au vidéoprojecteur, avec une tablette et un stylet. */
export default async function TableauBlancPage() {
  await exigerRole("ENSEIGNANT");
  return <TableauSeul />;
}
