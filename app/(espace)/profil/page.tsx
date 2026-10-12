import { getLocale, getTranslations } from "next-intl/server";
import { isoler, nomLocalise } from "@/i18n/config";
import { nomCompletLocalise } from "@/lib/utilisateurs";
import { exigerConnexion } from "@/lib/acces";
import { prisma } from "@/lib/prisma";
import { configAvatarUtilisateur } from "@/lib/avatar";
import { Portrait } from "@/components/avatar/portrait";
import { AvatarBuilder } from "@/components/avatar/avatar-builder";
import { ChangerMdpForm } from "@/components/profil/changer-mdp-form";
import { ProfilForm } from "./profil-form";
import { EmailForm } from "./email-form";
import { DateNaissanceForm } from "./date-naissance-form";
import { ConfortLectureForm } from "./confort-lecture-form";
import { PhotoAvatarForm } from "@/components/profil/photo-avatar-form";
import { changerMdpAction, modifierEmailAction, modifierPhotoAvatarAction } from "./actions";

export default async function ProfilPage() {
  const acces = await exigerConnexion();
  const isDemo = acces.isDemo;
  const estEleve = acces.role === "ELEVE";
  const [tr, t, langue] = await Promise.all([getTranslations("roles"), getTranslations("profil"), getLocale()]);

  const user = await prisma.user.findUnique({
    where: { id: acces.id },
    include: {
      etablissement: { select: { nom: true, nomAr: true } },
      classe: { include: { niveau: { select: { nom: true, nomAr: true } }, anneeScolaire: { select: { libelle: true } } } },
    },
  });

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <h1 className="page-title animate-fade-in-up">{t("titre")}</h1>

      {/* Carte identité */}
      <section className="card animate-fade-in-up flex flex-col gap-4 p-6">
        <div className="flex items-center gap-4">
          {user && <Portrait user={user} role={acces.role} nom={[user.prenom, user.nom].filter(Boolean).join(" ")} taille="xl" />}
          <div>
            <p className="text-lg font-semibold text-ink-primary">
              {user && nomCompletLocalise(langue, user)}
            </p>
            <p className="text-sm text-ink-secondary">
              {user?.email ? <span dir="ltr">{user.email}</span> : user?.identifiant ? t("identifiant", { id: user.identifiant }) : ""}
            </p>
          </div>
        </div>

        <dl className="grid grid-cols-1 gap-4 border-t border-space-border pt-4 sm:grid-cols-3">
          <div>
            <dt className="eyebrow mb-1">{t("role")}</dt>
            <dd className="text-sm text-ink-primary">
              {[tr(acces.role), user?.etablissement && nomLocalise(langue, user.etablissement)].filter(Boolean).join(" · ")}
            </dd>
          </div>
          {user?.classe && (
            <div className="sm:col-span-2">
              <dt className="eyebrow mb-1">{t("classe")}</dt>
              <dd className="text-sm text-ink-primary">
                {isoler(user.classe.nom)} · {nomLocalise(langue, user.classe.niveau)} · <span dir="ltr">{user.classe.anneeScolaire.libelle}</span>
              </dd>
            </div>
          )}
        </dl>
      </section>

      {isDemo && (
        <p className="card animate-fade-in-up p-4 text-sm text-ink-secondary">
          {t("demo")}
        </p>
      )}

      <fieldset disabled={isDemo} className="contents">
      {estEleve ? (
        <section className="card animate-fade-in-up p-6 [animation-delay:60ms]">
          <h2 className="section-title mb-1">{t("avatar.titre")}</h2>
          <p className="mb-4 text-sm text-ink-secondary">{t("avatar.intro")}</p>
          {user && <AvatarBuilder seed={user.id} configInitiale={configAvatarUtilisateur(user)} />}
        </section>
      ) : (
        <section className="card animate-fade-in-up p-6 [animation-delay:60ms]">
          <h2 className="section-title mb-1">{t("photo.titre")}</h2>
          <p className="mb-4 text-sm text-ink-secondary">{t("photo.intro")}</p>
          <PhotoAvatarForm action={modifierPhotoAvatarAction} photoActuelle={user?.avatarPhotoUrl ?? null} />
        </section>
      )}

      {/* Prénom et nom */}
      <section className="card animate-fade-in-up p-6 [animation-delay:120ms]">
        <h2 className="section-title mb-1">{t("identite.titre")}</h2>
        <p className="mb-4 text-sm text-ink-secondary">{t("identite.intro")}</p>
        <ProfilForm nom={user?.nom ?? ""} prenom={user?.prenom ?? ""} />
      </section>

      {/* Adresse email */}
      <section className="card animate-fade-in-up p-6 [animation-delay:180ms]">
        <h2 className="section-title mb-1">{t("email.titre")}</h2>
        <p className="mb-4 text-sm text-ink-secondary">{t(user?.identifiant ? "email.introAjout" : "email.introConnexion")}</p>
        <EmailForm emailActuel={user?.email ?? ""} action={modifierEmailAction} />
      </section>

      {/* Date de naissance : sert à la réinitialisation en libre-service des élèves */}
      {estEleve && (
        <section className="card animate-fade-in-up p-6 [animation-delay:210ms]">
          <h2 className="section-title mb-1">{t("naissance.titre")}</h2>
          <p className="mb-4 text-sm text-ink-secondary">{t(user?.dateNaissance ? "naissance.introOk" : "naissance.introVide")}</p>
          <DateNaissanceForm
            dateNaissance={user?.dateNaissance ? user.dateNaissance.toISOString().slice(0, 10) : ""}
          />
        </section>
      )}

      {/* Confort de lecture */}
      <section className="card animate-fade-in-up p-6 [animation-delay:225ms]">
        <h2 className="section-title mb-1">{t("confort.titre")}</h2>
        <p className="mb-4 text-sm text-ink-secondary">{t("confort.intro")}</p>
        {user && (
          <ConfortLectureForm
            prefs={{
              confortPoliceAdaptee: user.confortPoliceAdaptee,
              confortInterlignage: user.confortInterlignage,
              confortFondTeinte: user.confortFondTeinte,
              confortAnimationsReduites: user.confortAnimationsReduites,
            }}
          />
        )}
      </section>

      {/* Changer le mot de passe */}
      <section id="securite" className="card animate-fade-in-up p-6 [animation-delay:240ms]">
        <h2 className="section-title mb-1">{t("mdp.titre")}</h2>
        {!user?.doitChangerMdp && (
          <p className="mb-4 text-sm text-ink-secondary">{t("mdp.intro")}</p>
        )}
        <ChangerMdpForm action={changerMdpAction} forcé={user?.doitChangerMdp ?? false} />
      </section>
      </fieldset>
    </div>
  );
}
