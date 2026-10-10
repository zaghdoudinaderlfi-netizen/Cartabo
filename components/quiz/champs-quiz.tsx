import { getTranslations } from "next-intl/server";
import { isoler } from "@/i18n/config";
import { CHOIX_MAX, LONGUEUR_MAX_CHOIX, LONGUEUR_MAX_CONSIGNE, LONGUEUR_MAX_ENONCE, LONGUEUR_MAX_EXPLICATION, LONGUEUR_MAX_TITRE } from "@/lib/quiz-regles";

type Classe = { id: string; nom: string };

/** Champs d'un quiz : titre, consigne, classes. À placer dans un FormulaireAction relié à enregistrerQuizAction. */
export async function ChampsQuiz({ matiereId, classes, quiz }: { matiereId: string; classes: Classe[]; quiz?: { id: string; titre: string; consigne: string; classeIds: string[] } }) {
  const t = await getTranslations("quiz.quiz");
  return (
    <>
      <input type="hidden" name="matiereId" value={matiereId} />
      {quiz && <input type="hidden" name="id" value={quiz.id} />}
      <label className="flex flex-col gap-1">
        <span className="field-label">{t("champTitre")}</span>
        <input name="titre" required maxLength={LONGUEUR_MAX_TITRE} defaultValue={quiz?.titre ?? ""} className="input" dir="auto" />
      </label>
      <label className="flex flex-col gap-1">
        <span className="field-label">{t("champConsigne")}</span>
        <textarea name="consigne" rows={2} maxLength={LONGUEUR_MAX_CONSIGNE} defaultValue={quiz?.consigne ?? ""} className="input" dir="auto" />
        <span className="text-xs text-ink-muted">{t("consigneAide")}</span>
      </label>
      {classes.length > 1 && (
        <fieldset>
          <legend className="field-label mb-1">{t("classes")}</legend>
          <div className="flex flex-wrap gap-x-5 gap-y-2">
            {classes.map((c) => (
              <label key={c.id} className="flex min-h-11 items-center gap-2 text-sm text-ink-primary sm:min-h-0">
                <input type="checkbox" name="classeId" value={c.id} defaultChecked={quiz ? quiz.classeIds.includes(c.id) : false} />
                {isoler(c.nom)}
              </label>
            ))}
          </div>
          <p className="mt-1 text-xs text-ink-muted">{t("classesAide")}</p>
        </fieldset>
      )}
    </>
  );
}

/** Champs d'une question : énoncé, réponses proposées (la bonne est cochée), explication. À placer dans un FormulaireAction relié à enregistrerQuestionAction. */
export async function ChampsQuestion({ quizId, question }: { quizId: string; question?: { id: string; enonce: string; choix: string[]; bonneReponse: number; explication: string } }) {
  const t = await getTranslations("quiz.question");
  return (
    <>
      <input type="hidden" name="quizId" value={quizId} />
      {question && <input type="hidden" name="id" value={question.id} />}
      <label className="flex flex-col gap-1">
        <span className="field-label">{t("champEnonce")}</span>
        <textarea name="enonce" required rows={2} maxLength={LONGUEUR_MAX_ENONCE} defaultValue={question?.enonce ?? ""} className="input" dir="auto" />
      </label>
      <fieldset className="flex flex-col gap-2">
        <legend className="field-label mb-1">{t("champChoix")}</legend>
        {Array.from({ length: CHOIX_MAX }, (_, i) => (
          <div key={i} className="flex items-center gap-2">
            <input
              type="radio"
              name="bonneReponse"
              value={i}
              required
              defaultChecked={question ? question.bonneReponse === i : false}
              aria-label={t("estLaBonne", { n: i + 1 })}
              title={t("estLaBonne", { n: i + 1 })}
              className="h-5 w-5 shrink-0"
            />
            <input name="choix" maxLength={LONGUEUR_MAX_CHOIX} defaultValue={question?.choix[i] ?? ""} aria-label={t("choixNumero", { n: i + 1 })} placeholder={t("choixNumero", { n: i + 1 })} className="input min-w-0 flex-1" dir="auto" />
          </div>
        ))}
        <p className="text-xs text-ink-muted">{t("choixAide")}</p>
      </fieldset>
      <label className="flex flex-col gap-1">
        <span className="field-label">{t("champExplication")}</span>
        <textarea name="explication" rows={2} maxLength={LONGUEUR_MAX_EXPLICATION} defaultValue={question?.explication ?? ""} className="input" dir="auto" />
        <span className="text-xs text-ink-muted">{t("explicationAide")}</span>
      </label>
    </>
  );
}
