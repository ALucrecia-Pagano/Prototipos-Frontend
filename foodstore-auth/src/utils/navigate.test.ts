import { describe, expect, it } from "vitest";
import { Rol } from "../types/Rol";
import { BASE, RUTAS, rutaDeDestino } from "./navigate";

describe("rutaDeDestino", () => {
  it("la carta es el ancla de la sección dentro de la landing (respeta la base)", () => {
    expect(rutaDeDestino("carta")).toBe(`${BASE}#carta`);
    expect(RUTAS.carta).toBe(`${BASE}#carta`);
  });

  it("los demás destinos siguen igual", () => {
    expect(rutaDeDestino("checkout")).toBe(`${BASE}src/pages/checkout/checkout.html`);
    expect(rutaDeDestino(Rol.ADMIN)).toBe(`${BASE}src/pages/admin/home/home.html`);
    expect(rutaDeDestino("landing")).toBe(BASE);
  });
});
