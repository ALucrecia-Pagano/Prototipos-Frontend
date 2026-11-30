import { describe, expect, it } from "vitest";
import { cifraEnProgreso, partirCifra } from "./calculos";

describe("partirCifra", () => {
  it("separa el número del sufijo", () => {
    expect(partirCifra("280 °C")).toEqual({ valor: 280, sufijo: " °C" });
    expect(partirCifra("25 min")).toEqual({ valor: 25, sufijo: " min" });
  });

  it("devuelve null si el texto no empieza con un número", () => {
    expect(partirCifra("mucho")).toBeNull();
    expect(partirCifra("")).toBeNull();
  });
});

describe("cifraEnProgreso", () => {
  const c = { valor: 280, sufijo: " °C" };

  it("interpola de 0 al valor final, redondeando", () => {
    expect(cifraEnProgreso(c, 0)).toBe("0 °C");
    expect(cifraEnProgreso(c, 0.5)).toBe("140 °C");
    expect(cifraEnProgreso({ valor: 48, sufijo: " h" }, 0.333)).toBe("16 h");
  });

  it("acota el progreso entre 0 y 1", () => {
    expect(cifraEnProgreso(c, 1.4)).toBe("280 °C");
    expect(cifraEnProgreso(c, -0.2)).toBe("0 °C");
  });
});
