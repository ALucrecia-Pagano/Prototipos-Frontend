import { describe, expect, it } from "vitest";
import type { Entrega, EstadoPedido, Pedido } from "../types/Pedido";
import {
  PASOS_SEGUIMIENTO,
  esDelCliente,
  fraseEstado,
  pasosSeguimiento,
  progresoSeguimiento,
  textoEntregaSeguimiento,
  textoHoraEstimada,
  vistaSeguimiento,
  servicioMesa,
} from "./seguimiento";

const CREADO = "2026-11-26T23:40:00.000Z";
const T0 = new Date(CREADO);
const mas = (ms: number): Date => new Date(T0.getTime() + ms);

const DELIVERY: Entrega = {
  modo: "delivery",
  nombre: "Ana",
  telefono: "2615551234",
  direccion: "San Martín 100",
  zona: "godoy-cruz",
};
const RETIRO: Entrega = { modo: "retiro", nombre: "Ana", telefono: "2615551234" };
const LOCAL_MESA: Entrega = { modo: "local", nombre: "Ana", mesa: 12 };

const pedido = (overrides: Partial<Pedido> = {}): Pedido => ({
  version: 1,
  id: "FS-1001",
  clienteEmail: "ana@mail.com",
  creadoEn: CREADO,
  lineas: [
    {
      productoId: "burger",
      tamanioId: "doble",
      extrasIds: [],
      nombre: "Burger",
      tamanio: "Doble",
      extras: [],
      precioUnitario: 16000,
      cantidad: 1,
    },
  ],
  subtotal: 16000,
  envio: 2900,
  total: 18900,
  entrega: DELIVERY,
  pago: "tarjeta",
  estado: "recibido",
  historial: [{ estado: "recibido", en: CREADO, por: "sistema" }],
  simulacion: { desde: CREADO, estadoInicial: "recibido" },
  ...overrides,
});

describe("pasosSeguimiento", () => {
  it("tiene 4 pasos fijos sin cancelado", () => {
    expect(PASOS_SEGUIMIENTO).toEqual(["recibido", "en_plancha", "en_camino", "entregado"]);
  });

  it("marca hechos, actual y pendientes según el estado", () => {
    const pasos = pasosSeguimiento("en_plancha", "delivery");
    expect(pasos.map((p) => p.fase)).toEqual(["hecho", "actual", "pendiente", "pendiente"]);
  });

  it("en entregado todos quedan hechos salvo el último, que es el actual", () => {
    expect(pasosSeguimiento("entregado", "retiro").map((p) => p.fase)).toEqual([
      "hecho",
      "hecho",
      "hecho",
      "actual",
    ]);
  });

  it("el tercer paso cambia de texto según el modo (D19)", () => {
    expect(pasosSeguimiento("recibido", "delivery")[2]?.etiqueta).toBe("En camino");
    expect(pasosSeguimiento("recibido", "retiro")[2]?.etiqueta).toBe("Listo para retirar");
    expect(pasosSeguimiento("recibido", "local")[2]?.etiqueta).toBe("En camino a tu mesa");
  });

  it("cancelado no deja ningún paso como actual", () => {
    expect(pasosSeguimiento("cancelado", "delivery").some((p) => p.fase === "actual")).toBe(false);
  });
});

describe("progresoSeguimiento", () => {
  it.each<[EstadoPedido, number]>([
    ["recibido", 0],
    ["en_plancha", 1 / 3],
    ["en_camino", 2 / 3],
    ["entregado", 1],
    ["cancelado", 0],
  ])("%s → %d", (estado, esperado) => {
    expect(progresoSeguimiento(estado)).toBeCloseTo(esperado);
  });
});

describe("estado final según el modo", () => {
  it("el último paso dice Entregado, Retirado o En tu mesa", () => {
    expect(pasosSeguimiento("entregado", "delivery")[3]?.etiqueta).toBe("Entregado");
    expect(pasosSeguimiento("entregado", "retiro")[3]?.etiqueta).toBe("Retirado");
    expect(pasosSeguimiento("entregado", "local")[3]?.etiqueta).toBe("En tu mesa");
  });

  it("en la mesa la frase final es Servido. ¡Buen provecho!", () => {
    expect(fraseEstado("entregado", "local")).toBe("En tu mesa. Servido. ¡Buen provecho!");
    expect(fraseEstado("entregado", "retiro")).toMatch(/^Retirado\. /);
    expect(fraseEstado("entregado", "delivery")).toMatch(/^Entregado\. /);
  });
});

describe("servicioMesa (barra Mesa N del seguimiento)", () => {
  it("solo aparece en pedidos de mesa, desde que se crean", () => {
    expect(servicioMesa(pedido({ entrega: LOCAL_MESA }), "recibido", null)).toEqual({ mesa: 12, cuentaDestacada: false });
    expect(servicioMesa(pedido(), "recibido", null)).toBeNull();
  });

  it("destaca Pedir la cuenta cuando el pedido llega a En tu mesa", () => {
    expect(servicioMesa(pedido({ entrega: LOCAL_MESA }), "entregado", null)?.cuentaDestacada).toBe(true);
    expect(servicioMesa(pedido({ entrega: LOCAL_MESA }), "en_camino", null)?.cuentaDestacada).toBe(false);
  });

  it("usa la mesa del pedido si coincide con la activa o no hay activa; si es otra mesa, no se ofrece", () => {
    expect(servicioMesa(pedido({ entrega: LOCAL_MESA }), "entregado", 12)?.mesa).toBe(12);
    expect(servicioMesa(pedido({ entrega: LOCAL_MESA }), "entregado", null)?.mesa).toBe(12);
    expect(servicioMesa(pedido({ entrega: LOCAL_MESA }), "entregado", 3)).toBeNull();
  });

  it("un pedido cancelado no ofrece el servicio", () => {
    expect(servicioMesa(pedido({ entrega: LOCAL_MESA }), "cancelado", null)).toBeNull();
  });
});

describe("fraseEstado", () => {
  it("incluye el texto del estado según el modo", () => {
    expect(fraseEstado("en_camino", "delivery")).toMatch(/^En camino/);
    expect(fraseEstado("en_camino", "retiro")).toMatch(/^Listo para retirar/);
    expect(fraseEstado("en_camino", "local")).toMatch(/^En camino a tu mesa/);
  });

  it("es distinta para cada estado", () => {
    const frases = (["recibido", "en_plancha", "en_camino", "entregado", "cancelado"] as const).map(
      (e) => fraseEstado(e, "delivery")
    );
    expect(new Set(frases).size).toBe(5);
    expect(fraseEstado("cancelado", "local")).toMatch(/^Cancelado/);
  });
});

describe("esDelCliente", () => {
  it("acepta el pedido del mismo email sin importar mayúsculas ni espacios", () => {
    expect(esDelCliente(pedido(), " Ana@Mail.com ")).toBe(true);
  });

  it("rechaza otro cliente, email vacío o pedido inexistente", () => {
    expect(esDelCliente(pedido(), "otro@mail.com")).toBe(false);
    expect(esDelCliente(pedido(), "")).toBe(false);
    expect(esDelCliente(null, "ana@mail.com")).toBe(false);
  });
});

describe("textoEntregaSeguimiento", () => {
  it("delivery muestra dirección y zona", () => {
    expect(textoEntregaSeguimiento(DELIVERY)).toBe("Delivery a San Martín 100, Godoy Cruz");
  });

  it("retiro y local", () => {
    expect(textoEntregaSeguimiento(RETIRO)).toBe("Retiro en el local");
    expect(textoEntregaSeguimiento(LOCAL_MESA)).toBe("Mesa 12");
  });
});

describe("textoHoraEstimada", () => {
  it("cambia la frase según el modo", () => {
    expect(textoHoraEstimada(pedido(), "recibido")).toMatch(/^Llega a las \d\d:\d\d/);
    expect(textoHoraEstimada(pedido({ entrega: RETIRO }), "recibido")).toMatch(/^Listo a las /);
    expect(textoHoraEstimada(pedido({ entrega: LOCAL_MESA }), "en_plancha")).toMatch(/^En tu mesa a las /);
  });

  it("no hay hora estimada en estados finales", () => {
    expect(textoHoraEstimada(pedido(), "entregado")).toBeNull();
    expect(textoHoraEstimada(pedido(), "cancelado")).toBeNull();
  });
});

describe("vistaSeguimiento", () => {
  it("sigue la simulación: recibido, plancha a los 6 s, tercer paso a los 15 s, entregado a los 30 s", () => {
    const p = pedido();
    expect(vistaSeguimiento(p, mas(5_999)).estado).toBe("recibido");
    expect(vistaSeguimiento(p, mas(6_000)).estado).toBe("en_plancha");
    expect(vistaSeguimiento(p, mas(15_000)).estado).toBe("en_camino");
    expect(vistaSeguimiento(p, mas(30_000)).estado).toBe("entregado");
  });

  it("la moto aparece solo en delivery y en el tercer paso", () => {
    expect(vistaSeguimiento(pedido(), mas(15_000)).conMoto).toBe(true);
    expect(vistaSeguimiento(pedido(), mas(6_000)).conMoto).toBe(false);
    expect(vistaSeguimiento(pedido({ entrega: RETIRO }), mas(15_000)).conMoto).toBe(false);
    expect(vistaSeguimiento(pedido({ entrega: LOCAL_MESA }), mas(15_000)).conMoto).toBe(false);
  });

  it("se puede adelantar mientras no esté en un estado final", () => {
    expect(vistaSeguimiento(pedido(), mas(1_000)).puedeAdelantar).toBe(true);
    expect(vistaSeguimiento(pedido(), mas(30_000)).puedeAdelantar).toBe(false);
    expect(
      vistaSeguimiento(pedido({ estado: "cancelado", simulacion: null }), mas(0)).puedeAdelantar
    ).toBe(false);
  });

  it("sin simulación (la apagó el admin) muestra el estado guardado y no corre el reloj", () => {
    const v = vistaSeguimiento(pedido({ estado: "en_plancha", simulacion: null }), mas(60_000));
    expect(v.estado).toBe("en_plancha");
    expect(v.simulado).toBe(false);
    expect(v.enCurso).toBe(false);
  });

  it("con simulación activa y no final, sigue en curso", () => {
    const v = vistaSeguimiento(pedido(), mas(1_000));
    expect(v.simulado).toBe(true);
    expect(v.enCurso).toBe(true);
    expect(vistaSeguimiento(pedido(), mas(30_000)).enCurso).toBe(false);
  });

  it("arma los textos del resumen", () => {
    const v = vistaSeguimiento(pedido({ entrega: LOCAL_MESA }), mas(0));
    expect(v.entrega).toBe("Mesa 12");
    expect(v.pago).toBe("Tarjeta");
    expect(v.etiqueta).toBe("Recibido");
    expect(v.frase).toBe(fraseEstado("recibido", "local"));
  });
});
