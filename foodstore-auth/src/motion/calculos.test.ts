import { describe, expect, it } from "vitest";
import { cifraEnProgreso, cifrasEnPantalla, partirCifra, pasoContador, type FaseContador } from "./calculos";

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

describe("pasoContador (ciclo de los contadores de La plancha)", () => {
  it("al entrar estando en cero, anima desde 0", () => {
    expect(pasoContador("en-cero", "entrar")).toEqual({ fase: "contando", accion: "animar" });
  });

  it("no vuelve a animar si ya está contando o terminó sin haber salido", () => {
    expect(pasoContador("contando", "entrar")).toEqual({ fase: "contando", accion: null });
    expect(pasoContador("completo", "entrar")).toEqual({ fase: "completo", accion: null });
  });

  it("al terminar la animación queda completo", () => {
    expect(pasoContador("contando", "terminar")).toEqual({ fase: "completo", accion: null });
  });

  it("un 'terminar' tardío después de resetear no marca completo", () => {
    expect(pasoContador("en-cero", "terminar")).toEqual({ fase: "en-cero", accion: null });
  });

  it("al salir de pantalla se resetea a 0 (contando o completo)", () => {
    expect(pasoContador("completo", "salir")).toEqual({ fase: "en-cero", accion: "resetear" });
    expect(pasoContador("contando", "salir")).toEqual({ fase: "en-cero", accion: "resetear" });
  });

  it("salir estando en cero no hace nada", () => {
    expect(pasoContador("en-cero", "salir")).toEqual({ fase: "en-cero", accion: null });
  });

  it("una secuencia bajar → salir → volver a subir anima dos veces", () => {
    const eventos = ["entrar", "terminar", "salir", "entrar", "terminar"] as const;
    let fase: FaseContador = "en-cero";
    const acciones: (string | null)[] = [];
    for (const e of eventos) {
      const r = pasoContador(fase, e);
      fase = r.fase;
      acciones.push(r.accion);
    }
    expect(acciones).toEqual(["animar", null, "resetear", "animar", null]);
    expect(fase).toBe("completo");
  });
});

describe("cifrasEnPantalla", () => {
  it("es true si alguna parte del bloque está dentro de la ventana", () => {
    expect(cifrasEnPantalla({ top: 300, bottom: 500 }, 900)).toBe(true);
    expect(cifrasEnPantalla({ top: -100, bottom: 20 }, 900)).toBe(true);
    expect(cifrasEnPantalla({ top: 880, bottom: 1100 }, 900)).toBe(true);
  });

  it("es false si quedó entero arriba o abajo de la ventana", () => {
    expect(cifrasEnPantalla({ top: -300, bottom: 0 }, 900)).toBe(false);
    expect(cifrasEnPantalla({ top: 900, bottom: 1100 }, 900)).toBe(false);
    expect(cifrasEnPantalla({ top: 4000, bottom: 4200 }, 900)).toBe(false);
  });
});
