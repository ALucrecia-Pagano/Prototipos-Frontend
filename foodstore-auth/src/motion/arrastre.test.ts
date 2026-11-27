import { describe, expect, it } from "vitest";
import {
  CURSOR_INICIAL,
  PAUSA_ACOMODO_CURSOR_MS,
  PX_POR_PASO_CURSOR,
  acomodoAlSalirCursor,
  acomodoPorPausaCursor,
  destinoAlSoltar,
  entrarZonaCursor,
  giroArrastrando,
  giroPorCursor,
  moverCursorEnZona,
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

  it("un arrastre largo también avanza exactamente un paso (un gesto = un producto)", () => {
    const giro = giroArrastrando(0, -640, 280, 5);
    expect(destinoAlSoltar({ ...base, giro, inicio: 0, vx: -0.2 })).toBe(1);
    expect(destinoAlSoltar({ ...base, giro, inicio: 0, vx: -4 })).toBe(1);
    const giroAtras = giroArrastrando(4, 640, 280, 5);
    expect(destinoAlSoltar({ ...base, giro: giroAtras, inicio: 4, vx: 4 })).toBe(3);
  });

  it("respeta los extremos: en el primer o último producto no se pasa de largo", () => {
    expect(destinoAlSoltar({ ...base, giro: 5.3, inicio: 5, vx: -3 })).toBe(5);
    expect(destinoAlSoltar({ ...base, giro: -0.3, inicio: 0, vx: 3 })).toBe(0);
  });

  it("si al soltar el dedo vuelve hacia atrás (empujón en contra), no avanza", () => {
    const giro = giroArrastrando(2, -60, 280, 5); // 2.21, pero el último movimiento va a la derecha
    expect(destinoAlSoltar({ ...base, giro, inicio: 2, vx: 0.8 })).toBe(2);
  });
});

describe("deslizamiento en mobile: cada gesto avanza exactamente un producto", () => {
  const pxPaso = pxPorPaso(375); // iPhone: piso de 140 px por paso
  const pasos = 5;

  // Simula un swipe: muestras cada 16 ms hasta recorrer dx, y suelta.
  const soltarSwipe = (inicio: number, dx: number, duracionMs: number): number => {
    const cuadros = Math.max(2, Math.round(duracionMs / 16));
    const muestras = Array.from({ length: cuadros + 1 }, (_, i) => ({
      x: 300 + (dx * i) / cuadros,
      t: (duracionMs * i) / cuadros,
    }));
    const giro = giroArrastrando(inicio, dx, pxPaso, pasos);
    const vx = velocidadHorizontal(muestras, duracionMs);
    return destinoAlSoltar({ giro, inicio, vx, pxPaso, pasos });
  };

  it.each([
    ["rápido y corto", -90, 60],
    ["rápido y largo", -260, 90],
    ["muy rápido y largo", -340, 70],
    ["lento y corto", -80, 600],
    ["lento y largo", -320, 900],
  ])("swipe %s hacia la izquierda → siguiente producto", (_, dx, ms) => {
    expect(soltarSwipe(2, dx, ms)).toBe(3);
  });

  it.each([
    ["rápido", 260, 90],
    ["lento", 320, 900],
  ])("swipe %s hacia la derecha → producto anterior", (_, dx, ms) => {
    expect(soltarSwipe(2, dx, ms)).toBe(1);
  });

  it("un toque mínimo (temblor) no cambia de producto", () => {
    expect(soltarSwipe(2, -8, 120)).toBe(2);
  });

  it("mientras se arrastra, el giro no se aleja más de un paso del producto de partida", () => {
    const giro = giroArrastrando(2, -600, pxPaso, pasos);
    expect(giro).toBeGreaterThan(3);
    expect(giro).toBeLessThan(3.5); // más allá del siguiente producto, con resistencia
    const atras = giroArrastrando(2, 600, pxPaso, pasos);
    expect(atras).toBeLessThan(1);
    expect(atras).toBeGreaterThan(0.5);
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

describe("giro con el cursor sin clic (escritorio)", () => {
  it("usa 120 px por producto: derecha avanza, izquierda retrocede", () => {
    expect(PX_POR_PASO_CURSOR).toBe(120);
    expect(giroPorCursor(1, 120, 5)).toBeCloseTo(2);
    expect(giroPorCursor(1, 240, 5)).toBeCloseTo(3);
    expect(giroPorCursor(3, -120, 5)).toBeCloseTo(2);
    expect(giroPorCursor(3, -60, 5)).toBeCloseTo(2.5);
  });

  it("en los extremos 0 y pasos aplica resistencia elástica sin pasarse de medio paso", () => {
    const antesDelPrimero = giroPorCursor(0, -180, 5);
    expect(antesDelPrimero).toBeLessThan(0);
    expect(antesDelPrimero).toBeGreaterThan(-0.5);

    const despuesDelUltimo = giroPorCursor(5, 180, 5);
    expect(despuesDelUltimo).toBeGreaterThan(5);
    expect(despuesDelUltimo).toBeLessThan(5.5);
  });

  it("ignora micro-temblores al entrar y arranca a girar al superar el umbral", () => {
    const e0 = entrarZonaCursor(500, 1, 1000);
    const temblor = moverCursorEnZona(e0, 504, 5, 1016);
    expect(temblor.inicioGiro).toBe(false);
    expect(temblor.giro).toBe(1);

    const avance = moverCursorEnZona(temblor.estado, 620, 5, 1040);
    expect(avance.inicioGiro).toBe(true);
    expect(avance.giro).toBeCloseTo(2);

    const sigue = moverCursorEnZona(avance.estado, 680, 5, 1060);
    expect(sigue.inicioGiro).toBe(false);
    expect(sigue.giro).toBeCloseTo(2.5);
  });

  it("se acomoda en el producto más cercano recién tras 200 ms de quietud", () => {
    expect(PAUSA_ACOMODO_CURSOR_MS).toBe(200);
    const e0 = entrarZonaCursor(400, 1, 1000);
    const mov = moverCursorEnZona(e0, 400 + 195, 5, 1050); // 1 + 195/120 = 2.625 → más cercano = 3
    expect(mov.giro).toBeCloseTo(2.625);

    const antes = acomodoPorPausaCursor(mov.estado, 5, 1050 + 199);
    expect(antes.destino).toBeNull();

    const acomodado = acomodoPorPausaCursor(mov.estado, 5, 1050 + 200);
    expect(acomodado.destino).toBe(3);
    expect(acomodado.estado.girando).toBe(false);
    expect(acomodado.estado.base).toBe(3);

    // Tras acomodar, otro recorrido de 120 px hacia la izquierda retrocede desde 3 a 2
    const vuelta = moverCursorEnZona(acomodado.estado, 595 - 120, 5, 1400);
    expect(vuelta.giro).toBeCloseTo(2);
    expect(acomodoPorPausaCursor(vuelta.estado, 5, 1600).destino).toBe(2);
  });

  it("al salir de la zona se acomoda inmediatamente en el producto más cercano", () => {
    const e0 = entrarZonaCursor(600, 2, 1000);
    const mov = moverCursorEnZona(e0, 600 - 170, 5, 1030); // 2 - 1.416 = 0.583 → más cercano = 1
    const salida = acomodoAlSalirCursor(mov.estado, 5);
    expect(salida.destino).toBe(1);
    expect(salida.estado).toEqual(CURSOR_INICIAL);

    // Si entró y salió sin mover la rueda, no dispara acomodo innecesario
    const sinMover = acomodoAlSalirCursor(entrarZonaCursor(600, 2, 1000), 5);
    expect(sinMover.destino).toBeNull();
  });
});
