// Bandeau rouge en haut de chaque page d'un déploiement de prévisualisation
// Vercel (VERCEL_ENV=preview) : impossible de le confondre avec le site réel.
// Rien n'est affiché en production ni en local.
export function BandeauVersionTest() {
  if (process.env.VERCEL_ENV !== "preview") return null;

  return (
    <div
      role="status"
      lang="fr"
      dir="ltr"
      style={{
        position: "sticky",
        top: 0,
        zIndex: 9999,
        background: "#B91C1C",
        color: "#FFFFFF",
        textAlign: "center",
        fontWeight: 700,
        letterSpacing: "0.08em",
        padding: "8px 16px",
        borderBottom: "3px solid #FDE047",
      }}
    >
      VERSION DE TEST
    </div>
  );
}
