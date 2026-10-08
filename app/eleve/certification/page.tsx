import { CertificationOnglets } from "./certification-onglets";

export default function EleveCertificationPage() {
  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <div className="animate-fade-in-up">
        <h1 className="page-title mb-1">Certification</h1>
        <p className="text-ink-secondary">Les entraînements aux certifications.</p>
      </div>

      <CertificationOnglets />
    </div>
  );
}
