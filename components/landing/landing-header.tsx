"use client";

import Link from "next/link";
import { useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { useTranslations } from "next-intl";
import { SelecteurLangue } from "@/components/ui/selecteur-langue";
import { InstallAppButton } from "@/components/install-app-button";
import { Logo } from "@/components/ui/logo";

const NAV_LINKS = [
  { href: "#fonctionnalites", cle: "fonctionnalites" },
  { href: "#apercu", cle: "captures" },
  { href: "#pour-qui", cle: "pourQui" },
  { href: "#tarifs", cle: "tarifs" },
  { href: "#demande", cle: "demande" },
] as const;

export function LandingHeader() {
  const [ouvert, setOuvert] = useState(false);
  const t = useTranslations("accueil");
  const tc = useTranslations("commun");

  return (
    <header className="sticky top-0 z-30 border-b border-space-border bg-space-surface/80 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link href="/" className="flex items-center">
          <Logo />
        </Link>

        <nav className="hidden items-center gap-6 lg:flex">
          {NAV_LINKS.map((link) => (
            <a key={link.href} href={link.href} className="link-muted text-sm font-medium">
              {t(link.cle)}
            </a>
          ))}
        </nav>

        <div className="hidden items-center gap-2 lg:flex">
          <SelecteurLangue />
          <InstallAppButton compact />
          <Link href="/connexion" className="btn-primary">
            {tc("seConnecter")}
          </Link>
        </div>

        <div className="flex items-center gap-1 lg:hidden">
          <SelecteurLangue />
          <InstallAppButton compact />
          <button
            type="button"
            onClick={() => setOuvert((v) => !v)}
            className="rounded-lg p-2 text-ink-secondary transition-colors hover:bg-space-surface2 hover:text-ink-primary"
            aria-label={ouvert ? tc("fermerMenu") : tc("ouvrirMenu")}
            aria-expanded={ouvert}
          >
            {ouvert ? <Icon name="fermer" className="h-6 w-6" /> : <Icon name="menu" className="h-6 w-6" />}
          </button>
        </div>
      </div>

      {ouvert && (
        <div className="border-t border-space-border bg-space-surface/95 px-4 py-4 backdrop-blur-xl animate-fade-in-up lg:hidden sm:px-6">
          <nav className="flex flex-col gap-1">
            {NAV_LINKS.map((link) => (
              <a
                key={link.href}
                href={link.href}
                onClick={() => setOuvert(false)}
                className="rounded-lg px-3 py-2 text-sm font-medium text-ink-secondary transition-colors hover:bg-space-surface2 hover:text-ink-primary"
              >
                {t(link.cle)}
              </a>
            ))}
          </nav>
          <div className="mt-3 flex flex-col gap-2">
            <InstallAppButton className="w-full" />
            <Link href="/connexion" className="btn-primary w-full" onClick={() => setOuvert(false)}>
              {tc("seConnecter")}
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
