import { describe, expect, it } from "vitest";
import type { Entrega, LineaPedido, Pedido } from "../types/Pedido";
import { CATALOGO_PRUEBA } from "../test/catalogoPrueba";
import {
  cantidadDeProductos,
  detalleLinea,
  fechaHoraPedido,
  textoCantidad,
  textoModo,
  textoRepetido,
  vistaPedido,
} from "./misPedidos";

const LINEA_BURGER: LineaPedido = {
  productoId: "burger",
  tamanioId: "doble",
  extrasIds: ["bacon", "huevo"],
  nombre: "Burger",
  tamanio: "Doble",
  extras: ["Bacon", "Huevo"],
  precioUnitario: 16000,
  cantidad: 2,
};

const LINEA_PAPAS: LineaPedido = {
  productoId: "papas",
  tamanioId: "porcion",
  extrasIds: [],
  nombre: "Papas",
  tamanio: "Porción",
  extras: [],
  precioUnitario: 5000,
  cantidad: 1,
};

const DELIVERY: Entrega = {
  modo: "delivery",
  nombre: "Ana",
  telefono: "2615551234",
  direccion: "San Martín 100",
  zona: "ciudad",
};

const pedido = (overrides: Partial<Pedido> = {}): Pedido => ({
  version: 1,
  id: "FS-1001",
  clienteEmail: "ana@mail.com",
  creadoEn: "2026-11-26T23:40:00.000Z",
  lineas: [LINEA_BURGER, LINEA_PAPAS],
  subtotal: 37000,
  envio: 0,
  total: 37000,
  entrega: DELIVERY,
  pago: "efectivo",
  estado: "recibido",
  historial: [{ estado: "recibido", en: "2026-11-26T23:40:00.000Z", por: "sistema" }],
  simulacion: null,
  ...overrides,
});

describe("textoModo", () => {
  it("nombra cada modo de entrega; en el local, con la mesa", () => {
    expect(textoModo(DELIVERY)).toBe("Delivery");
    expect(textoModo({ modo: "retiro", nombre: "Ana", telefono: "261" })).toBe("Retiro en el local");
    expect(textoModo({ modo: "local", nombre: "Ana", mesa: 12 })).toBe("Mesa 12");
  });
});

describe("cantidadDeProductos y textoCantidad", () => {
  it("suma las cantidades de todas las líneas", () => {
    expect(cantidadDeProductos(pedido())).toBe(3);
    expect(cantidadDeProductos(pedido({ lineas: [LINEA_PAPAS] }))).toBe(1);
  });

  it("concuerda en singular y plural", () => {
    expect(textoCantidad(1)).toBe("1 producto");
    expect(textoCantidad(3)).toBe("3 productos");
  });
});

describe("fechaHoraPedido", () => {
  it("muestra día, mes y hora en la zona indicada", () => {
    // 23:40 UTC = 20:40 en Mendoza (UTC-3)
    expect(fechaHoraPedido("2026-11-26T23:40:00.000Z", "America/Argentina/Mendoza")).toBe(
      "26/11/2026 · 20:40"
    );
    // Cruza la medianoche: 02:05 UTC del 1/12 = 23:05 del 30/11
    expect(fechaHoraPedido("2026-12-01T02:05:00.000Z", "America/Argentina/Mendoza")).toBe(
      "30/11/2026 · 23:05"
    );
  });

  it("con una fecha inválida no rompe", () => {
    expect(fechaHoraPedido("cualquier cosa", "America/Argentina/Mendoza")).toBe("Fecha desconocida");
  });
});

describe("detalleLinea", () => {
  it("muestra el tamaño y los extras congelados del pedido", () => {
    expect(detalleLinea(LINEA_BURGER, CATALOGO_PRUEBA)).toBe("Doble · con Bacon, Huevo");
  });

  it("omite el tamaño si el producto tiene uno solo", () => {
    expect(detalleLinea(LINEA_PAPAS, CATALOGO_PRUEBA)).toBe("");
  });

  it("si el producto ya no existe, igual muestra el tamaño que se pidió", () => {
    const vieja: LineaPedido = { ...LINEA_PAPAS, productoId: "borrado", tamanio: "Grande" };
    expect(detalleLinea(vieja, CATALOGO_PRUEBA)).toBe("Grande");
  });
});

describe("vistaPedido", () => {
  it("resume número, modo, estado visible con su etiqueta, cantidad y total", () => {
    const v = vistaPedido(pedido({ entrega: { modo: "local", nombre: "Ana", mesa: 4 }, estado: "en_camino" }), new Date());
    expect(v).toMatchObject({
      id: "FS-1001",
      modo: "Mesa 4",
      estado: "en_camino",
      etiqueta: "Te lo llevamos a la mesa",
      cantidad: "3 productos",
      total: expect.stringContaining("37.000"),
    });
  });

  it("usa el estado que avanza con la simulación, no solo el guardado", () => {
    const creado = "2026-11-26T20:00:00.000Z";
    const simulado = pedido({ creadoEn: creado, simulacion: { desde: creado, estadoInicial: "recibido" } });
    const v = vistaPedido(simulado, new Date("2026-11-26T20:00:07.000Z"));
    expect(v.estado).toBe("en_plancha");
    expect(v.etiqueta).toBe("En la plancha");
  });
});

describe("textoRepetido", () => {
  const item = { productoId: "burger", tamanioId: "doble", extrasIds: [], cantidad: 2 };

  it("confirma cuántos productos se sumaron", () => {
    expect(textoRepetido({ items: [item, { ...item, cantidad: 1 }], descartadas: [] })).toBe(
      "Sumamos 3 productos a tu pedido."
    );
  });

  it("avisa cuál ya no está en la carta (singular)", () => {
    expect(textoRepetido({ items: [{ ...item, cantidad: 1 }], descartadas: [LINEA_PAPAS] })).toBe(
      "Sumamos 1 producto a tu pedido. Ya no está en la carta: Papas."
    );
  });

  it("lista varios descartados en plural", () => {
    expect(
      textoRepetido({ items: [item], descartadas: [LINEA_PAPAS, { ...LINEA_BURGER, nombre: "Vieja" }] })
    ).toBe("Sumamos 2 productos a tu pedido. Ya no están en la carta: Papas y Vieja.");
  });

  it("si no quedó nada, lo dice sin prometer nada", () => {
    expect(textoRepetido({ items: [], descartadas: [LINEA_PAPAS] })).toBe(
      "Ninguno de esos productos sigue en la carta. Mirá lo que hay hoy en la plancha."
    );
  });
});
