import { describe, expect, it } from "vitest";
import { initialState, reducer } from "@/store/store";

describe("estado en memoria", () => {
  it("siembra 200 empleados ficticios", () => {
    expect(initialState().employees).toHaveLength(200);
  });
  it("registra DEC-01 a DEC-14 como pendientes", () => {
    const d = initialState().decisions;
    expect(d.map((x) => x.code)).toEqual(Array.from({ length: 14 }, (_, i) => `DEC-${String(i + 1).padStart(2, "0")}`));
    expect(d.every((x) => x.state === "Pendiente")).toBe(true);
  });
  it("incluye las 24 historias y AT-01 a AT-07", () => {
    expect(initialState().requirements).toHaveLength(31);
  });
  it("audita el cambio de estado de un requisito", () => {
    const s = reducer(initialState(), { type: "updateRequirement", code: "RQ-M1-01", patch: { state: "Defecto identificado" } });
    expect(s.requirements.find((r) => r.code === "RQ-M1-01")?.state).toBe("Defecto identificado");
    expect(s.audit[0].resource).toBe("Requisito");
  });
});
