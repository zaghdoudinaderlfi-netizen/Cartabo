"use client";

import type { ViewerProps } from "../types";
import { Atelier } from "./atelier";
import type { PropsPython, ReponsePython } from "./schema";

export function Viewer({ props, reponse, onReponse, corrige }: ViewerProps<PropsPython, ReponsePython>) {
  const code = reponse?.code ?? props.code;
  const tests = reponse?.tests ?? null;
  const modifiable = !!onReponse && !corrige;
  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-space-border p-4">
      {props.consigne && <p className="whitespace-pre-wrap font-heading text-lg font-bold text-ink-primary" dir="auto">{props.consigne}</p>}
      <Atelier
        props={props}
        code={code}
        lectureSeule={!modifiable}
        // Le code change : les tests sont à relancer.
        onCode={modifiable ? (c) => onReponse?.({ code: c, tests: null }) : undefined}
        onTests={modifiable ? (r) => onReponse?.({ code, tests: { reussis: r.reussis, total: r.total } }) : undefined}
        resultatTests={tests}
      />
    </div>
  );
}
