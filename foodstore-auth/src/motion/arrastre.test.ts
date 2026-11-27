import { describe, expect, it } from "vitest";
import {
  VELOCIDAD_MAX_CURSOR,
  ZONA_MUERTA_CURSOR,
  avanzarGiroCursor,
  destinoAlSoltar,
  giroArrastrando,
  pasoMasCercano,
  puedeGirarCursor,
  pxPorPaso,
  procesarRueda,
  RUEDA_INICIAL,
  velocidadHorizontal,
  velocidadPorPosicion,
  type EstadoGiroCursor,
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

describe("velocidadPorPosicion (giro por posición del cursor)", () => {
  // Zona de 1000 px que empieza en x = 200: centro en 700, zona muerta 700 ± 75.
  const IZQ = 200;
  const ANCHO = 1000;

  it("en la zona muerta central (~15 % del ancho) la rueda queda quieta", () => {
    expect(ZONA_MUERTA_CURSOR).toBeCloseTo(0.15);
    expect(velocidadPorPosicion(700, IZQ, ANCHO)).toBe(0);
    expect(velocidadPorPosicion(774, IZQ, ANCHO)).toBe(0);
    expect(velocidadPorPosicion(626, IZQ, ANCHO)).toBe(0);
  });

  it("a la derecha avanza (positiva) y a la izquierda retrocede (negativa), simétrico", () => {
    const der = velocidadPorPosicion(1000, IZQ, ANCHO);
    const izq = velocidadPorPosicion(400, IZQ, ANCHO);
    expect(der).toBeGreaterThan(0);
    expect(izq).toBeLessThan(0);
    expect(izq).toBeCloseTo(-der);
  });

  it("crece suave con la distancia (ease-in): la mitad del recorrido rinde menos de la mitad", () => {
    const borde = velocidadPorPosicion(IZQ + ANCHO, IZQ, ANCHO);
    const medio = velocidadPorPosicion(700 + 75 + (500 - 75) / 2, IZQ, ANCHO);
    expect(medio).toBeGreaterThan(0);
    expect(medio).toBeLessThan(borde / 2);
    const cerca = velocidadPorPosicion(790, IZQ, ANCHO);
    expect(cerca).toBeGreaterThan(0);
    expect(cerca).toBeLessThan(medio);
  });

  it("en el borde llega al máximo moderado: ~1 producto cada 1,2 s, y nunca lo supera", () => {
    expect(VELOCIDAD_MAX_CURSOR).toBeCloseTo(1 / 1.2);
    expect(velocidadPorPosicion(IZQ + ANCHO, IZQ, ANCHO)).toBeCloseTo(VELOCIDAD_MAX_CURSOR);
    expect(velocidadPorPosicion(IZQ, IZQ, ANCHO)).toBeCloseTo(-VELOCIDAD_MAX_CURSOR);
    expect(velocidadPorPosicion(IZQ + ANCHO + 300, IZQ, ANCHO)).toBeCloseTo(VELOCIDAD_MAX_CURSOR);
    expect(velocidadPorPosicion(IZQ - 300, IZQ, ANCHO)).toBeCloseTo(-VELOCIDAD_MAX_CURSOR);
  });

  it("con una zona sin ancho no gira", () => {
    expect(velocidadPorPosicion(500, 0, 0)).toBe(0);
  });
});

describe("avanzarGiroCursor (inercia y acomodo)", () => {
  const PASOS = 5;
  const simular = (inicial: EstadoGiroCursor, vObjetivo: number, ms: number, dt = 1 / 60) => {
    let est = inicial;
    let acomodo: number | null = null;
    for (let t = 0; t < ms / 1000 && acomodo === null; t += dt) {
      const r = avanzarGiroCursor(est, vObjetivo, dt, PASOS);
      est = r.estado;
      acomodo = r.acomodo;
    }
    return { est, acomodo };
  };

  it("arranca suave: no salta a la velocidad objetivo sino que acelera de a poco", () => {
    const r = avanzarGiroCursor({ giro: 1, v: 0 }, VELOCIDAD_MAX_CURSOR, 1 / 60, PASOS);
    expect(r.estado.v).toBeGreaterThan(0);
    expect(r.estado.v).toBeLessThan(VELOCIDAD_MAX_CURSOR * 0.2);
    expect(r.acomodo).toBeNull();
    const { est } = simular({ giro: 1, v: 0 }, VELOCIDAD_MAX_CURSOR, 1500);
    expect(est.v).toBeCloseTo(VELOCIDAD_MAX_CURSOR, 1);
  });

  it("girando al máximo recorre ~1 producto cada 1,2 s (sin acomodar mientras gira)", () => {
    const lanzado = { giro: 1, v: VELOCIDAD_MAX_CURSOR };
    const { est, acomodo } = simular(lanzado, VELOCIDAD_MAX_CURSOR, 1200);
    expect(acomodo).toBeNull();
    expect(est.giro).toBeCloseTo(2, 1);
  });

  it("al volver a la zona muerta desacelera y recién al frenar pide acomodo en el producto más cercano", () => {
    const r = avanzarGiroCursor({ giro: 2.3, v: VELOCIDAD_MAX_CURSOR }, 0, 1 / 60, PASOS);
    expect(r.acomodo).toBeNull();
    expect(r.estado.v).toBeGreaterThan(0);
    expect(r.estado.v).toBeLessThan(VELOCIDAD_MAX_CURSOR);
    const { est, acomodo } = simular({ giro: 2.3, v: VELOCIDAD_MAX_CURSOR }, 0, 3000);
    expect(acomodo).not.toBeNull();
    expect(acomodo).toBe(pasoMasCercano(est.giro, PASOS));
  });

  it("hacia atrás también acomoda en el entero más cercano", () => {
    const { acomodo } = simular({ giro: 3.2, v: -VELOCIDAD_MAX_CURSOR }, 0, 3000);
    expect(acomodo).toBe(3);
  });

  it("no se pasa de los extremos: en el último producto se detiene y acomoda ahí", () => {
    const fin = avanzarGiroCursor({ giro: 4.99, v: VELOCIDAD_MAX_CURSOR }, VELOCIDAD_MAX_CURSOR, 0.1, PASOS);
    expect(fin.estado.giro).toBe(5);
    expect(fin.estado.v).toBe(0);
    expect(fin.acomodo).toBe(5);

    const inicio = avanzarGiroCursor({ giro: 0.01, v: -VELOCIDAD_MAX_CURSOR }, -VELOCIDAD_MAX_CURSOR, 0.1, PASOS);
    expect(inicio.estado.giro).toBe(0);
    expect(inicio.acomodo).toBe(0);
  });

  it("quieto en la zona muerta no hace nada", () => {
    const r = avanzarGiroCursor({ giro: 2, v: 0 }, 0, 1 / 60, PASOS);
    expect(r.estado).toEqual({ giro: 2, v: 0 });
    expect(r.acomodo).toBe(2);
  });
});

describe("puedeGirarCursor", () => {
  it("gira si hay velocidad hacia adentro del recorrido", () => {
    expect(puedeGirarCursor(2, 0.5, 5)).toBe(true);
    expect(puedeGirarCursor(2, -0.5, 5)).toBe(true);
    expect(puedeGirarCursor(0, 0.5, 5)).toBe(true);
    expect(puedeGirarCursor(5, -0.5, 5)).toBe(true);
  });

  it("no gira en la zona muerta ni empujando contra un extremo", () => {
    expect(puedeGirarCursor(2, 0, 5)).toBe(false);
    expect(puedeGirarCursor(0, -0.5, 5)).toBe(false);
    expect(puedeGirarCursor(5, 0.5, 5)).toBe(false);
  });
});
