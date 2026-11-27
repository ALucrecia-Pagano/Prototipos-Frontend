import { describe, expect, it } from "vitest";
import { LOCAL } from "./local";

describe("LOCAL · redes ficticias", () => {
  it("lista Instagram y TikTok con usuario arroba", () => {
    expect(LOCAL.redes.map((r) => r.red)).toEqual(["Instagram", "TikTok"]);
    LOCAL.redes.forEach((r) => expect(r.usuario).toMatch(/^@[\w.]+$/));
  });

  it("no trae URLs: son de mentira y no deben enlazar a cuentas reales", () => {
    LOCAL.redes.forEach((r) => {
      expect(Object.keys(r)).toEqual(["red", "usuario"]);
      expect(r.usuario).not.toMatch(/https?:|\.com/);
    });
  });
});
