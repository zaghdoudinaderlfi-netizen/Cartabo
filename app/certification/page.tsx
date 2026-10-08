import type { Metadata } from "next";
import Link from "next/link";
import { CertificationOnglets } from "@/app/eleve/certification/certification-onglets";
import { Icon } from "@/components/ui/icon";

export const metadata: Metadata = {
  title: "Certification — Nadtech",
};

// Version publique (sans connexion) de /eleve/certification, liée depuis
// l'accueil.
export default function CertificationPubliquePage() {
  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6 px-4 py-8 sm:px-6">
      <Link href="/" className="link-muted text-sm font-medium">
        ← Retour à l&apos;accueil
      </Link>

      <div className="flex items-center gap-4 animate-fade-in-up">
        <Icon name="certification" className="h-14 w-14 shrink-0" />
        <div>
          <h1 className="page-title mb-1">Certification</h1>
          <p className="text-ink-secondary">Les entraînements aux certifications.</p>
        </div>
      </div>

      <CertificationOnglets />
    </div>
  );
}
