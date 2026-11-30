import { describe, expect, it } from "vitest";
import {
  ESCALA_VECINO,
  bordeInferiorPlatos,
  direccionDeGiro,
  geometriaCompacta,
  geometriaEscritorio,
  poseDelPlato,
  textoAyudaGiro,
  type Zona,
} from "./escena";

const distancia = (a: { x: number; y: number }, b: { x: number; y: number }): number => Math.hypot(a.x - b.x, a.y - b.y);

describe("geometriaEscritorio", () => {
  it("el plato activo ocupa ~60 % del alto de la escena y se centra en la zona derecha", () => {
    const zona: Zona = { izq: 590, der: 1366, arriba: 190, abajo: 714 };
    const g = geometriaEscritorio(768, zona);
    expect(g.tamanio / 768).toBeCloseTo(0.6, 2);
    expect(g.lectura.x).toBeCloseTo(978);
    expect(g.lectura.y - g.tamanio / 2).toBeGreaterThanOrEqual(zona.arriba);
  });

  it("en pantallas altas y anchas sigue siendo 60 % del alto", () => {
    const g = geometriaEscritorio(1080, { izq: 822, der: 1920, arriba: 260, abajo: 1000 });
    expect(g.tamanio).toBeCloseTo(648);
  });

  it("si la zona es angosta o baja el plato se achica para que entren él y sus vecinos", () => {
    const angosta = geometriaEscritorio(768, { izq: 700, der: 1000, arriba: 150, abajo: 700 });
    expect(angosta.tamanio).toBeCloseTo(0.86 * 300);
    const baja = geometriaEscritorio(768, { izq: 500, der: 1500, arriba: 300, abajo: 600 });
    expect(baja.tamanio).toBeCloseTo(300 / 1.1);
  });

  it("los platos viajan por un arco cuyo centro queda debajo del activo", () => {
    const g = geometriaEscritorio(768, { izq: 590, der: 1366, arriba: 190, abajo: 714 });
    expect(g.centroArco.x).toBeCloseTo(g.lectura.x);
    expect(g.centroArco.y).toBeCloseTo(g.lectura.y + g.radioOrbita);
    expect(g).not.toHaveProperty("radioTabla");
  });

  it("ni el activo ni los vecinos bajan de la zona (la línea de ayuda queda libre)", () => {
    for (const zona of [
      { izq: 590, der: 1366, arriba: 190, abajo: 714 },
      { izq: 500, der: 1500, arriba: 300, abajo: 600 },
      { izq: 822, der: 1920, arriba: 260, abajo: 1000 },
    ] satisfies Zona[]) {
      const g = geometriaEscritorio(1080, zona);
      expect(bordeInferiorPlatos(g)).toBeLessThanOrEqual(zona.abajo + 0.001);
      expect(g.lectura.y - g.tamanio / 2).toBeGreaterThanOrEqual(zona.arriba - 0.001);
    }
  });
});

describe("geometriaCompacta", () => {
  it("en 390 el plato ocupa casi todo el ancho y reserva alto para los vecinos", () => {
    const g = geometriaCompacta(390, 844, 200);
    expect(g.tamanio / 390).toBeCloseTo(0.86, 2);
    expect(g.lectura.x).toBe(195);
    expect(g.lectura.y).toBeCloseTo(200 + 0.5 * g.tamanio);
    expect(g.altoZona).toBeCloseTo(1.1 * g.tamanio);
  });

  it("los vecinos terminan justo en el borde de la zona reservada", () => {
    const g = geometriaCompacta(390, 844, 200);
    expect(bordeInferiorPlatos(g)).toBeCloseTo(200 + g.altoZona);
  });

  it("en una pantalla baja el alto manda sobre el ancho", () => {
    const g = geometriaCompacta(768, 1024, 100);
    expect(g.tamanio).toBeCloseTo(0.42 * 1024);
  });
});

describe("poseDelPlato", () => {
  const g = geometriaEscritorio(768, { izq: 590, der: 1366, arriba: 190, abajo: 714 });

  it("el plato activo está en la lectura, a escala 1, sin rotar y arriba de todo", () => {
    const p = poseDelPlato(0, g);
    expect(p.x).toBeCloseTo(g.lectura.x);
    expect(p.y).toBeCloseTo(g.lectura.y);
    expect(p.escala).toBe(1);
    expect(p.rotacion).toBe(0);
    expect(p.opacidad).toBe(1);
    expect(p.z).toBeGreaterThan(poseDelPlato(1, g).z);
  });

  it("los vecinos se asoman chicos, abajo y a cada lado, opacos y rotados hacia afuera", () => {
    const sig = poseDelPlato(1, g);
    const ant = poseDelPlato(-1, g);
    expect(sig.escala).toBeCloseTo(ESCALA_VECINO);
    expect(sig.opacidad).toBe(1);
    expect(sig.x).toBeGreaterThan(g.lectura.x);
    expect(sig.y).toBeGreaterThan(g.lectura.y);
    expect(sig.rotacion).toBeGreaterThan(0);
    expect(ant.x - g.lectura.x).toBeCloseTo(-(sig.x - g.lectura.x));
    expect(ant.y).toBeCloseTo(sig.y);
    expect(ant.rotacion).toBeCloseTo(-sig.rotacion);
  });

  it("un vecino no pisa al plato activo", () => {
    for (const d of [1, -1]) {
      const v = poseDelPlato(d, g);
      expect(distancia(v, g.lectura)).toBeGreaterThanOrEqual(g.tamanio / 2 + (g.tamanio * v.escala) / 2);
    }
  });

  it("a mitad de giro el plato está entre el activo y el vecino (sale hacia un costado mientras entra el otro)", () => {
    const sale = poseDelPlato(-0.5, g);
    const entra = poseDelPlato(0.5, g);
    expect(sale.x).toBeLessThan(g.lectura.x);
    expect(entra.x).toBeGreaterThan(g.lectura.x);
    expect(sale.escala).toBeGreaterThan(ESCALA_VECINO);
    expect(sale.escala).toBeLessThan(1);
    expect(entra.escala).toBeCloseTo(sale.escala);
    expect(Math.abs(sale.rotacion)).toBeGreaterThan(0);
  });

  it("los platos lejanos (a más de un producto y medio) desaparecen", () => {
    expect(poseDelPlato(2, g).opacidad).toBe(0);
    expect(poseDelPlato(-3, g).opacidad).toBe(0);
    expect(poseDelPlato(1.3, g).opacidad).toBeGreaterThan(0);
    expect(poseDelPlato(1.3, g).opacidad).toBeLessThan(1);
  });

  it("cada paso recorre 60° del arco", () => {
    const sig = poseDelPlato(1, g);
    expect(sig.x - g.centroArco.x).toBeCloseTo(g.radioOrbita * Math.sin(Math.PI / 3));
    expect(g.centroArco.y - sig.y).toBeCloseTo(g.radioOrbita * Math.cos(Math.PI / 3));
  });
});

describe("direccionDeGiro", () => {
  it("avanzar es 1 (el actual sale a la izquierda y el siguiente entra por la derecha)", () => {
    expect(direccionDeGiro(0, 1)).toBe(1);
    expect(direccionDeGiro(2, 5)).toBe(1);
  });
  it("retroceder es -1 y quedarse es 0", () => {
    expect(direccionDeGiro(3, 1)).toBe(-1);
    expect(direccionDeGiro(2, 2)).toBe(0);
  });
});

describe("textoAyudaGiro", () => {
  it("con puntero fino invita a llevar el cursor hacia un costado", () => {
    expect(textoAyudaGiro(true)).toBe("Llevá el cursor hacia un costado para girar");
  });
  it("en táctil invita a deslizar", () => {
    expect(textoAyudaGiro(false)).toBe("Deslizá para girar");
  });
});
