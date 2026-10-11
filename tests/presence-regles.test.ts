import { describe, expect, it } from "vitest";
import { rolesVisiblesEnLigne } from "@/lib/messagerie-regles";

describe("qui voit qui en ligne", () => {
  it("l'enseignant voit ses élèves, la direction et la vie scolaire voient le personnel", () => {
    expect(rolesVisiblesEnLigne("ENSEIGNANT")).toEqual(["ELEVE"]);
    expect(rolesVisiblesEnLigne("DIRECTION")).toEqual(["ENSEIGNANT", "VIE_SCOLAIRE"]);
    expect(rolesVisiblesEnLigne("VIE_SCOLAIRE")).toEqual(["ENSEIGNANT", "DIRECTION"]);
  });
  it("un élève ou un parent ne voit la présence de personne", () => {
    expect(rolesVisiblesEnLigne("ELEVE")).toEqual([]);
    expect(rolesVisiblesEnLigne("PARENT")).toEqual([]);
    expect(rolesVisiblesEnLigne("SUPER_ADMIN")).toEqual([]);
  });
});
