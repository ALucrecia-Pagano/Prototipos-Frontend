import { describe, expect, it } from "vitest";
import {
  destinoAlSoltar,
  giroArrastrando,
  pasoMasCercano,
  pxPorPaso,
  procesarRueda,
  RUEDA_INICIAL,
  velocidadHorizontal,
} from "./arrastre";

describe("pxPorPaso", () => {
  it("escala con el ancho pero queda entre 140 y 320 px", () => {
    expect(pxPorPaso(320)).toBe(140); // mobile chico: piso
    expect(pxPorPaso(1000)).toBeCloseTo(280);
    expect(pxPorPaso(1920)).toBe(320); // techo
  });
});

describe("pasoMasCercano", () => {
  it("normaliza el giro a un paso entero (60°) dentro del rango", () => {
    expect(pasoMasCercano(1.49, 5)).toBe(1);
    expect(pasoMasCercano(1.51, 5)).toBe(2);
    expect(pasoMasCercano(-0.8, 5)).toBe(0);
    expect(pasoMasCercano(7.2, 5)).toBe(5);
  });
});

describe("giroArrastrando", () => {
  it("arrastrar a la izquierda avanza y es proporcional al desplazamiento", () => {
    expect(giroArrastrando(1, -140, 280, 5)).toBeCloseTo(1.5);
    expect(giroArrastrando(1, 140, 280, 5)).toBeCloseTo(0.5);
    expect(giroArrastrando(2, -280, 280, 5)).toBeCloseTo(3);
  });

  it("más allá del primer o último producto ofrece resistencia (no sigue 1:1)", () => {
    const libre = giroArrastrando(5, -280, 280, 5);
    expect(libre).toBeGreaterThan(5);
    expect(libre).toBeLessThan(6); // 1:1 sería 6
    const alPrincipio = giroArrastrando(0, 280, 280, 5);
    expect(alPrincipio).toBeLessThan(0);
    expect(alPrincipio).toBeGreaterThan(-1);
  });
});

describe("velocidadHorizontal", () => {
  it("promedia solo las muestras de la ventana reciente (px/ms, con signo)", () => {
    const muestras = [
      { x: 500, t: 0 },
      { x: 480, t: 400 }, // fuera de la ventana de 100 ms
      { x: 400, t: 440 },
      { x: 340, t: 480 },
    ];
    expect(velocidadHorizontal(muestras, 500)).toBeCloseTo(-1.5); // 60 px en 40 ms
  });

  it("devuelve 0 con una sola muestra o sin tiempo transcurrido", () => {
    expect(velocidadHorizontal([{ x: 10, t: 5 }], 6)).toBe(0);
    expect(velocidadHorizontal([{ x: 10, t: 5 }, { x: 90, t: 5 }], 6)).toBe(0);
  });
});

describe("destinoAlSoltar", () => {
  const base = { pxPaso: 280, pasos: 5 };

  it("arrastre lento de 200 px a la izquierda avanza un paso", () => {
    const giro = giroArrastrando(0, -200, 280, 5); // 0.71
    expect(destinoAlSoltar({ ...base, giro, inicio: 0, vx: -0.1 })).toBe(1);
  });

  it("arrastre lento y corto vuelve al producto de partida", () => {
    const giro = giroArrastrando(2, -50, 280, 5); // 2.18
    expect(destinoAlSoltar({ ...base, giro, inicio: 2, vx: -0.05 })).toBe(2);
  });

  it("arrastre corto y rápido avanza exactamente un paso (inercia)", () => {
    const giro = giroArrastrando(2, -40, 280, 5); // 2.14
    expect(destinoAlSoltar({ ...base, giro, inicio: 2, vx: -1.2 })).toBe(3);
    const giroAtras = giroArrastrando(2, 40, 280, 5);
    expect(destinoAlSoltar({ ...base, giro: giroAtras, inicio: 2, vx: 1.2 })).toBe(1);
  });

  it("arrastre largo avanza varios pasos y siempre cae en un entero", () => {
    const giro = giroArrastrando(0, -640, 280, 5); // 2.29
    const destino = destinoAlSoltar({ ...base, giro, inicio: 0, vx: -0.2 });
    expect(destino).toBe(2);
    expect(Number.isInteger(destino)).toBe(true);
  });

  it("la inercia suma como mucho un paso extra y respeta los extremos", () => {
    const giro = giroArrastrando(0, -640, 280, 5);
    expect(destinoAlSoltar({ ...base, giro, inicio: 0, vx: -4 })).toBe(3);
    expect(destinoAlSoltar({ ...base, giro: 5.3, inicio: 5, vx: -3 })).toBe(5);
    expect(destinoAlSoltar({ ...base, giro: -0.3, inicio: 0, vx: 3 })).toBe(0);
  });
});

describe("procesarRueda (trackpad)", () => {
  it("el deltaY nunca gira ni se consume", () => {
    const r = procesarRueda(RUEDA_INICIAL, 0, 120, 1000);
    expect(r.paso).toBe(0);
    expect(r.consumir).toBe(false);
    expect(r.estado).toBe(RUEDA_INICIAL);
  });

  it("un deltaX menor que el deltaY (gesto diagonal) tampoco gira", () => {
    const r = procesarRueda(RUEDA_INICIAL, 60, 90, 1000);
    expect(r.paso).toBe(0);
    expect(r.consumir).toBe(false);
  });

  it("deltaX dominante acumula y gira al pasar el umbral: derecha avanza, izquierda retrocede", () => {
    const a = procesarRueda(RUEDA_INICIAL, 25, 2, 1000);
    expect(a.paso).toBe(0);
    expect(a.consumir).toBe(true); // se bloquea el "atrás" del navegador
    const b = procesarRueda(a.estado, 25, 2, 1016);
    expect(b.paso).toBe(1);
    const c = procesarRueda(RUEDA_INICIAL, -80, 0, 1000);
    expect(c.paso).toBe(-1);
  });

  it("la inercia del trackpad no dispara un segundo paso hasta que haya una pausa", () => {
    let est = procesarRueda(RUEDA_INICIAL, 90, 0, 1000).estado;
    for (let t = 1016; t < 1400; t += 16) {
      const r = procesarRueda(est, 70, 0, t);
      expect(r.paso).toBe(0);
      expect(r.consumir).toBe(true);
      est = r.estado;
    }
    const nueva = procesarRueda(est, 90, 0, 1400 + 300); // pausa de 300 ms: otro gesto
    expect(nueva.paso).toBe(1);
  });
});
