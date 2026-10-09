import { exigerRole } from "@/lib/acces";

// Console de la plateforme : le rôle est contrôlé ici, puis de nouveau dans
// chaque page et chaque action, puis dans chaque fonction de lib/plateforme.ts.
export default async function PlateformeLayout({ children }: { children: React.ReactNode }) {
  await exigerRole("SUPER_ADMIN");
  return children;
}
