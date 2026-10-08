"use client";

import { useState } from "react";
import { ArrowUpRight, BadgeCheck } from "lucide-react";

const ASSR2_URL = "https://e-assr.education-securite-routiere.fr/preparer/assr/2/ASSR2";

const ONGLETS = [{ key: "assr2", label: "ASSR 2" }] as const;

export function CertificationOnglets() {
  const [actif, setActif] = useState<(typeof ONGLETS)[number]["key"]>("assr2");

  return (
    <div className="flex flex-col gap-4">
      <div role="tablist" aria-label="Certifications" className="flex flex-wrap gap-2">
        {ONGLETS.map((onglet) => (
          <button
            key={onglet.key}
            type="button"
            role="tab"
            id={`onglet-${onglet.key}`}
            aria-selected={actif === onglet.key}
            aria-controls={`panneau-${onglet.key}`}
            onClick={() => setActif(onglet.key)}
            className={`rounded-full px-3 py-1.5 text-sm font-medium transition-colors ${
              actif === onglet.key
                ? "bg-gradient-to-r from-neon-blue to-neon-violet text-accent-fg"
                : "border border-space-border text-ink-secondary hover:border-neon-cyan/40 hover:text-ink-primary"
            }`}
          >
            {onglet.label}
          </button>
        ))}
      </div>

      {actif === "assr2" && (
        <section
          role="tabpanel"
          id="panneau-assr2"
          aria-labelledby="onglet-assr2"
          className="card-hard card-hard-snt animate-fade-in-up p-6"
        >
          <div className="mb-3 flex items-center gap-2">
            <BadgeCheck className="h-5 w-5" style={{ color: "rgb(var(--arcade-snt))" }} />
            <h2 className="section-title">ASSR 2</h2>
          </div>
          <p className="text-sm text-ink-secondary">
            Entraîne-toi pour le test de l&apos;ASSR 2 sur le site officiel e-ASSR.
          </p>
          <a
            href={ASSR2_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="btn-primary mt-4 inline-flex items-center gap-1.5"
          >
            S&apos;entraîner pour le test ASSR 2
            <ArrowUpRight className="h-4 w-4" />
          </a>
          <p className="mt-3 text-xs text-ink-muted">
            Le lien s&apos;ouvre sur le site officiel de l&apos;Éducation nationale dans un nouvel onglet.
          </p>
        </section>
      )}
    </div>
  );
}
