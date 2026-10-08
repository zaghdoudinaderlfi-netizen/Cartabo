import Link from "next/link";
import { notFound } from "next/navigation";
import { AlertTriangle, ArrowLeft, ArrowRight, Layers, Lightbulb } from "lucide-react";
import { fichesDeMatiere, infosMatiere, trouverFiche, type BlocFiche } from "@/lib/fiches-revision";
import { TexteRiche } from "@/components/fiches/texte-riche";
import { FlashcardsFiche } from "@/components/fiches/flashcards-fiche";
import { ImprimerFicheBouton } from "@/components/fiches/imprimer-fiche-bouton";
import { ACCENT_MATIERE, POST_IT, couleurNotion, type CouleurNotion } from "@/components/fiches/palette";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const fiche = trouverFiche(slug);
  return { title: fiche ? `Fiche ch. ${fiche.numero} — ${fiche.titre}` : "Fiche de révision" };
}

function Notion({ bloc, index, couleur }: { bloc: BlocFiche; index: number; couleur: CouleurNotion }) {
  return (
    <section
      id={`notion-${index + 1}`}
      className={`card scroll-mt-24 border-l-[6px] p-5 sm:p-6 animate-fade-in-up print:break-inside-avoid ${couleur.bord}`}
    >
      <h2 className="mb-4 flex items-center gap-3">
        <span
          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-2xl ring-1 ${couleur.pastille}`}
          aria-hidden="true"
        >
          {bloc.emoji}
        </span>
        <span className="flex flex-col">
          <span className={`font-mono text-xs font-bold ${couleur.titre}`}>
            NOTION {String(index + 1).padStart(2, "0")}
          </span>
          <span className={`font-heading text-xl font-bold ${couleur.titre}`}>{bloc.titre}</span>
        </span>
      </h2>

      <ul className={`flex list-disc flex-col gap-2 pl-5 leading-relaxed text-ink-secondary ${couleur.puce}`}>
        {bloc.points.map((p) => (
          <li key={p}>
            <TexteRiche texte={p} surligne={couleur.surligne} />
          </li>
        ))}
      </ul>

      {bloc.tableau && (
        <div className="mt-4 overflow-x-auto rounded-xl border border-space-border print:overflow-visible">
          <table className="w-full text-sm">
            <thead>
              <tr className={couleur.tete}>
                {bloc.tableau.entetes.map((e) => (
                  <th key={e} className="px-3 py-2 text-left font-semibold">
                    {e}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {bloc.tableau.lignes.map((ligne, i) => (
                <tr key={i} className="border-t border-space-border odd:bg-space-surface2/40">
                  {ligne.map((cellule, j) => (
                    <td key={j} className={`px-3 py-2 ${j === 0 ? "font-medium text-ink-primary" : "text-ink-secondary"}`}>
                      <TexteRiche texte={cellule} surligne={couleur.surligne} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {bloc.code && (
        <pre className="mt-4 overflow-x-auto print:overflow-visible print:whitespace-pre-wrap rounded-xl border border-space-border bg-space-deep/60 p-4 font-mono text-sm leading-relaxed text-ink-primary">
          <code>{bloc.code}</code>
        </pre>
      )}

      {bloc.memo && (
        <div className="mt-4 flex gap-3 rounded-xl border-2 border-dashed border-fuchsia-500/50 bg-fuchsia-500/10 p-3 text-sm">
          <Lightbulb className="mt-0.5 h-5 w-5 shrink-0 text-fuchsia-500" />
          <p className="text-ink-primary">
            <span className="mr-1 font-bold text-fuchsia-600 dark:text-fuchsia-300">🧠 Pour retenir :</span>
            <TexteRiche texte={bloc.memo} surligne="bg-fuchsia-500/20" />
          </p>
        </div>
      )}

      {bloc.attention && (
        <div className="mt-4 flex gap-3 rounded-xl border border-red-500/40 bg-red-500/10 p-3 text-sm">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-red-500" />
          <p className="text-ink-primary">
            <span className="mr-1 font-bold text-red-600 dark:text-red-300">Piège :</span>
            <TexteRiche texte={bloc.attention} surligne="bg-red-500/20" />
          </p>
        </div>
      )}
    </section>
  );
}

export default async function EleveFichePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const fiche = trouverFiche(slug);
  if (!fiche) notFound();

  const matiere = infosMatiere(fiche.matiere);
  const accent = ACCENT_MATIERE[fiche.matiere];
  const fichesMatiere = fichesDeMatiere(fiche.matiere);
  const position = fichesMatiere.indexOf(fiche);
  const precedente = fichesMatiere[position - 1];
  const suivante = fichesMatiere[position + 1];

  return (
    <div className="zone-impression mx-auto flex max-w-3xl flex-col gap-6">
      <Link href="/eleve/fiches" className="link-muted inline-flex w-fit items-center gap-1 text-sm print:hidden">
        <ArrowLeft className="h-4 w-4" />
        Toutes les fiches
      </Link>

      {/* En-tête coloré de la matière */}
      <header
        className={`relative overflow-hidden rounded-3xl border bg-gradient-to-br p-6 sm:p-8 animate-fade-in-up ${accent.bord} ${accent.degrade}`}
      >
        <span
          className={`pointer-events-none absolute -right-2 -top-6 font-heading text-[9rem] font-extrabold leading-none opacity-20 ${accent.texte}`}
          aria-hidden="true"
        >
          {fiche.numero}
        </span>
        <p className={`text-xs font-bold uppercase tracking-wider ${accent.texte}`}>
          {matiere.label} · {matiere.classe} · Chapitre {fiche.numero}
        </p>
        <h1 className="page-title relative mt-1">{fiche.titre}</h1>
        <p className="relative mt-2 text-ink-secondary">{fiche.accroche}</p>
        <div className="relative mt-4 flex flex-wrap gap-2">
          {fiche.motsCles.map((m, i) => (
            <span key={m} className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${couleurNotion(i).chip}`}>
              {m}
            </span>
          ))}
        </div>
        <div className="relative mt-5 flex flex-wrap gap-2 print:hidden">
          <a href="#flashcards" className="btn-primary w-fit">
            <Layers className="h-4 w-4" />
            Aller aux flashcards ({fiche.flashcards.length})
          </a>
          <ImprimerFicheBouton />
        </div>
      </header>

      {/* Sommaire : une pastille de la couleur de chaque notion */}
      <nav className="flex flex-wrap gap-2 animate-fade-in-up [animation-delay:40ms] print:hidden" aria-label="Sommaire">
        {fiche.blocs.map((b, i) => (
          <a
            key={b.titre}
            href={`#notion-${i + 1}`}
            className={`rounded-full border px-3 py-1 text-sm font-medium transition-colors ${couleurNotion(i).chip}`}
          >
            {b.emoji} {b.titre}
          </a>
        ))}
      </nav>

      {fiche.blocs.map((b, i) => (
        <Notion key={b.titre} bloc={b} index={i} couleur={couleurNotion(i)} />
      ))}

      {/* L'essentiel en post-it */}
      <section className="animate-fade-in-up">
        <h2 className="section-title mb-4">📌 L&apos;essentiel à retenir</h2>
        <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {fiche.aRetenir.map((r, i) => (
            <li
              key={r}
              className={`rounded-lg p-4 text-sm font-medium leading-relaxed shadow-md print:break-inside-avoid ${POST_IT[i % POST_IT.length]}`}
            >
              <TexteRiche texte={r} surligne="bg-white/50" />
            </li>
          ))}
        </ul>
      </section>

      <section id="flashcards" className="card scroll-mt-24 p-5 sm:p-6 animate-fade-in-up">
        <h2 className="section-title mb-1">🃏 Flashcards</h2>
        <p className="mb-4 text-sm text-ink-muted print:hidden">
          Réponds dans ta tête (ou à voix haute) avant de retourner la carte : c&apos;est ce qui fait retenir.
        </p>
        <div className="print:hidden">
          <FlashcardsFiche cartes={fiche.flashcards} />
        </div>
        {/* Sur le papier, une carte ne se retourne pas : questions et réponses en liste. */}
        <ol className="hidden list-decimal flex-col gap-3 pl-5 text-sm print:flex">
          {fiche.flashcards.map((c) => (
            <li key={c.question} className="print:break-inside-avoid">
              <p className="font-semibold text-ink-primary">
                <TexteRiche texte={c.question} surligne="bg-emerald-500/20" />
              </p>
              <p className="text-ink-secondary">
                → <TexteRiche texte={c.reponse} surligne="bg-emerald-500/20" />
              </p>
            </li>
          ))}
        </ol>
      </section>

      <div className="flex items-center justify-between gap-3 print:hidden">
        {precedente ? (
          <Link href={`/eleve/fiches/${precedente.slug}`} className="btn-secondary">
            <ArrowLeft className="h-4 w-4" />
            Chapitre {precedente.numero}
          </Link>
        ) : (
          <span />
        )}
        {suivante && (
          <Link href={`/eleve/fiches/${suivante.slug}`} className="btn-secondary">
            Chapitre {suivante.numero}
            <ArrowRight className="h-4 w-4" />
          </Link>
        )}
      </div>
    </div>
  );
}
