import { describe, expect, it } from "vitest";
import {
  RITMO_MAX,
  cifraEnProgreso,
  direccionCinta,
  partirCifra,
  ritmoObjetivo,
  suavizar,
} from "./calculos";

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

describe("direccionCinta", () => {
  it("sigue el sentido del scroll cuando supera el umbral", () => {
    expect(direccionCinta(1, -600)).toBe(-1);
    expect(direccionCinta(-1, 600)).toBe(1);
  });

  it("mantiene la dirección previa con velocidades chicas", () => {
    expect(direccionCinta(-1, 20)).toBe(-1);
    expect(direccionCinta(1, -20)).toBe(1);
  });
});

describe("ritmoObjetivo", () => {
  it("en reposo va a velocidad base en su dirección", () => {
    expect(ritmoObjetivo(1, 0)).toBe(1);
    expect(ritmoObjetivo(-1, 0)).toBe(-1);
  });

  it("acelera con la velocidad del scroll sin pasar el máximo", () => {
    expect(ritmoObjetivo(1, 1000)).toBeGreaterThan(1);
    expect(ritmoObjetivo(1, 1000)).toBeLessThan(RITMO_MAX);
    expect(ritmoObjetivo(-1, -100000)).toBe(-RITMO_MAX);
  });
});

describe("suavizar", () => {
  it("se acerca al objetivo en la fracción indicada", () => {
    expect(suavizar(1, 3, 0.5)).toBe(2);
    expect(suavizar(-1, 1, 0.25)).toBe(-0.5);
  });
});
