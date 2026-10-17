import type { Correction } from "../types";
import type { PropsPython, ReponsePython } from "./schema";

/** Un point par test réussi, selon le dernier passage enregistré (0 si les tests n'ont pas été lancés). */
export function grade(props: PropsPython, reponse: unknown): Correction | null {
  if (props.tests.length === 0) return null;
  const r = reponse as ReponsePython;
  const reussis = r.tests && r.tests.total === props.tests.length ? Math.min(r.tests.reussis, props.tests.length) : 0;
  return { points: reussis, sur: props.tests.length };
}
