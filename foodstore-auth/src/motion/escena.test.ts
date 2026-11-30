import { describe, expect, it } from "vitest";
import {
  ESCALA_VECINO,
  bordeInferiorPlatos,
  direccionDeGiro,
  geometriaCompacta,
  geometriaEscritorio,
  poseDelPlato,
  tamanioMinimoPlato,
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

// Alturas bajas: zonas medidas en el navegador (px dentro de la sección) en cada viewport.
describe("plato mínimo en pantallas bajas", () => {
  const solapa = (
    a: { izq: number; der: number; arriba: number; abajo: number },
    b: { izq: number; der: number; arriba: number; abajo: number }
  ): boolean => a.izq < b.der && b.izq < a.der && a.arriba < b.abajo && b.arriba < a.abajo;

  it("el mínimo es 220 px, o 60 % del ancho disponible si eso es menor", () => {
    expect(tamanioMinimoPlato(444)).toBe(220);
    expect(tamanioMinimoPlato(1366)).toBe(220);
    expect(tamanioMinimoPlato(320)).toBeCloseTo(192);
    expect(tamanioMinimoPlato(300)).toBeLessThan(300);
  });

  // Compacta: el texto y la ayuda van en el flujo debajo de la zona reservada.
  for (const { vp, ancho, svh, top } of [
    { vp: "444×552", ancho: 444, svh: 552, top: 312 },
    { vp: "568×320 (celular horizontal)", ancho: 568, svh: 320, top: 268 },
  ]) {
    it(`${vp}: el plato activo no baja del mínimo y la zona crece para que entre`, () => {
      const g = geometriaCompacta(ancho, svh, top);
      expect(g.tamanio).toBeGreaterThanOrEqual(tamanioMinimoPlato(ancho));
      expect(g.tamanio).toBeLessThan(ancho);
      expect(g.lectura.y - g.tamanio / 2).toBeGreaterThanOrEqual(top - 0.001);
      // el texto empieza donde termina la zona reservada: ni el activo ni los vecinos lo pisan
      expect(bordeInferiorPlatos(g)).toBeLessThanOrEqual(top + g.altoZona + 0.001);
      expect(g.lectura.y + g.tamanio / 2).toBeLessThanOrEqual(top + g.altoZona + 0.001);
    });
  }

  // Escritorio: texto/controles a la izquierda de zona.izq; la ayuda debajo de zona.abajo.
  for (const { vp, altoEscena, zona, texto } of [
    {
      vp: "1280×600",
      altoEscena: 600,
      zona: { izq: 547, der: 1265, arriba: 170, abajo: 554 },
      texto: { izq: 48, der: 509, arriba: 290, abajo: 488 },
    },
    {
      vp: "1366×650",
      altoEscena: 650,
      zona: { izq: 583, der: 1351, arriba: 175, abajo: 603 },
      texto: { izq: 84, der: 548, arriba: 282, abajo: 550 },
    },
    {
      vp: "escena aplastada (la zona queda con alto ≤ 0)",
      altoEscena: 360,
      zona: { izq: 520, der: 1200, arriba: 170, abajo: 150 },
      texto: { izq: 48, der: 480, arriba: 200, abajo: 330 },
    },
  ] satisfies { vp: string; altoEscena: number; zona: Zona; texto: Zona }[]) {
    it(`${vp}: el plato activo no baja del mínimo ni pisa el texto ni la ayuda`, () => {
      const g = geometriaEscritorio(altoEscena, zona);
      expect(g.tamanio).toBeGreaterThanOrEqual(tamanioMinimoPlato(zona.der - zona.izq));
      const activo = {
        izq: g.lectura.x - g.tamanio / 2,
        der: g.lectura.x + g.tamanio / 2,
        arriba: g.lectura.y - g.tamanio / 2,
        abajo: g.lectura.y + g.tamanio / 2,
      };
      expect(solapa(activo, texto)).toBe(false);
      expect(activo.arriba).toBeGreaterThanOrEqual(zona.arriba - 0.001);
      // si no entra por alto, la escena crece hacia abajo y la ayuda baja con ella
      const arribaAyuda = zona.abajo + g.crecer;
      expect(bordeInferiorPlatos(g)).toBeLessThanOrEqual(arribaAyuda + 0.001);
      expect(g.crecer).toBeGreaterThanOrEqual(0);
    });
  }

  it("si el plato entra por alto, la escena no crece", () => {
    const g = geometriaEscritorio(900, { izq: 600, der: 1440, arriba: 200, abajo: 840 });
    expect(g.crecer).toBe(0);
  });

  it("si no entra, crece lo justo para el activo y sus vecinos", () => {
    const zona: Zona = { izq: 583, der: 1351, arriba: 175, abajo: 375 };
    const g = geometriaEscritorio(450, zona);
    expect(g.tamanio).toBe(220);
    expect(bordeInferiorPlatos(g)).toBeCloseTo(zona.abajo + g.crecer);
    expect(g.crecer).toBeCloseTo(1.1 * 220 - 200);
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
