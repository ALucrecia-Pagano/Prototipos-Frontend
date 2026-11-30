import { describe, expect, it } from "vitest";
import type { Entrega, EstadoPedido, Pedido } from "../types/Pedido";
import {
  accionesPosibles,
  calcularKpis,
  contarPorEstado,
  contarPorModo,
  esDeHoy,
  filtrarPedidos,
  horaPedido,
  pedidosNuevos,
  textoAccion,
  textoModoPanel,
  textoNuevoPedido,
  textoPago,
} from "./panel";

// Fechas con el constructor local: los tests no dependen de la zona horaria de la máquina.
const AHORA = new Date(2026, 10, 27, 21, 0, 0);
const hace = (minutos: number): string => new Date(AHORA.getTime() - minutos * 60_000).toISOString();
const AYER = new Date(2026, 10, 26, 22, 0, 0).toISOString();

const DELIVERY: Entrega = {
  modo: "delivery",
  nombre: "Ana",
  telefono: "2615551234",
  direccion: "San Martín 100",
  zona: "godoy-cruz",
};
const RETIRO: Entrega = { modo: "retiro", nombre: "Beto", telefono: "2615550000" };
const MESA_12: Entrega = { modo: "local", nombre: "Caro", mesa: 12 };

const pedido = (
  id: string,
  creadoEn: string,
  estado: EstadoPedido,
  entrega: Entrega = DELIVERY,
  total = 10000
): Pedido => ({
  version: 1,
  id,
  clienteEmail: "ana@demo.com",
  creadoEn,
  lineas: [
    {
      productoId: "burger",
      tamanioId: "simple",
      extrasIds: [],
      nombre: "Burger",
      tamanio: "Simple",
      extras: [],
      precioUnitario: total,
      cantidad: 1,
    },
  ],
  subtotal: total,
  envio: 0,
  total,
  entrega,
  pago: "efectivo",
  estado,
  historial: [{ estado, en: creadoEn, por: "admin" }],
  simulacion: null,
});

// Simulación encendida desde la creación: el estado visible avanza con el tiempo.
const simulado = (id: string, creadoEn: string, entrega: Entrega = DELIVERY): Pedido => ({
  ...pedido(id, creadoEn, "recibido", entrega),
  simulacion: { desde: creadoEn, estadoInicial: "recibido" },
});

describe("esDeHoy", () => {
  it("es true para un pedido de hoy y false para uno de ayer", () => {
    expect(esDeHoy(hace(30), AHORA)).toBe(true);
    expect(esDeHoy(AYER, AHORA)).toBe(false);
  });

  it("una fecha inválida no es de hoy", () => {
    expect(esDeHoy("no-es-fecha", AHORA)).toBe(false);
  });
});

describe("calcularKpis", () => {
  it("cuenta solo los pedidos de hoy y suma la facturación sin cancelados", () => {
    const pedidos = [
      pedido("FS-1001", hace(90), "entregado", DELIVERY, 20000),
      pedido("FS-1002", hace(60), "cancelado", RETIRO, 15000),
      pedido("FS-1003", hace(20), "en_plancha", MESA_12, 8000),
      pedido("FS-1004", hace(5), "recibido", RETIRO, 5000),
      pedido("FS-0999", AYER, "entregado", DELIVERY, 99000),
    ];
    expect(calcularKpis(pedidos, AHORA)).toEqual({
      hoy: 4,
      enCurso: 2,
      entregados: 1,
      cancelados: 1,
      facturacion: 33000,
    });
  });

  it("sin pedidos todo da cero", () => {
    expect(calcularKpis([], AHORA)).toEqual({
      hoy: 0,
      enCurso: 0,
      entregados: 0,
      cancelados: 0,
      facturacion: 0,
    });
  });

  it("usa el estado visible: un pedido simulado de hace 1 hora ya cuenta como entregado", () => {
    const kpis = calcularKpis([simulado("FS-1001", hace(60)), simulado("FS-1002", hace(0))], AHORA);
    expect(kpis.entregados).toBe(1);
    expect(kpis.enCurso).toBe(1);
  });
});

describe("filtrarPedidos", () => {
  const pedidos = [
    pedido("FS-1001", hace(90), "entregado", DELIVERY),
    pedido("FS-1002", hace(60), "en_camino", RETIRO),
    pedido("FS-1003", hace(20), "en_camino", MESA_12),
    pedido("FS-1004", hace(5), "recibido", DELIVERY),
  ];

  it("Todos y Todos: devuelve todos, del más nuevo al más viejo", () => {
    const ids = filtrarPedidos(pedidos, { estado: "todos", modo: "todos" }, AHORA).map((p) => p.id);
    expect(ids).toEqual(["FS-1004", "FS-1003", "FS-1002", "FS-1001"]);
  });

  it("filtra por estado (en_camino incluye 'Listo para retirar' y 'A la mesa')", () => {
    const ids = filtrarPedidos(pedidos, { estado: "en_camino", modo: "todos" }, AHORA).map((p) => p.id);
    expect(ids).toEqual(["FS-1003", "FS-1002"]);
  });

  it("combina estado y modo", () => {
    const ids = filtrarPedidos(pedidos, { estado: "en_camino", modo: "local" }, AHORA).map((p) => p.id);
    expect(ids).toEqual(["FS-1003"]);
  });

  it("filtra por modo solo", () => {
    const ids = filtrarPedidos(pedidos, { estado: "todos", modo: "delivery" }, AHORA).map((p) => p.id);
    expect(ids).toEqual(["FS-1004", "FS-1001"]);
  });

  it("filtra por el estado visible, no por el guardado", () => {
    const lista = [simulado("FS-2001", hace(60))]; // guardado "recibido", visible "entregado"
    expect(filtrarPedidos(lista, { estado: "recibido", modo: "todos" }, AHORA)).toEqual([]);
    expect(filtrarPedidos(lista, { estado: "entregado", modo: "todos" }, AHORA)).toHaveLength(1);
  });
});

describe("contarPorEstado y contarPorModo", () => {
  const pedidos = [
    pedido("FS-1001", hace(90), "entregado", DELIVERY),
    pedido("FS-1002", hace(60), "en_camino", RETIRO),
    pedido("FS-1003", hace(20), "en_camino", MESA_12),
    pedido("FS-1004", hace(5), "recibido", DELIVERY),
  ];

  it("cuenta por estado respetando el modo elegido", () => {
    expect(contarPorEstado(pedidos, "todos", AHORA)).toEqual({
      todos: 4,
      recibido: 1,
      en_plancha: 0,
      en_camino: 2,
      entregado: 1,
      cancelado: 0,
    });
    expect(contarPorEstado(pedidos, "delivery", AHORA)).toMatchObject({ todos: 2, en_camino: 0 });
  });

  it("cuenta por modo respetando el estado elegido", () => {
    expect(contarPorModo(pedidos, "todos", AHORA)).toEqual({ todos: 4, delivery: 2, retiro: 1, local: 1 });
    expect(contarPorModo(pedidos, "en_camino", AHORA)).toEqual({ todos: 2, delivery: 0, retiro: 1, local: 1 });
  });
});

describe("accionesPosibles", () => {
  it("ofrece el siguiente estado y cancelar", () => {
    expect(accionesPosibles(pedido("FS-1", hace(1), "recibido"), AHORA)).toEqual(["en_plancha", "cancelado"]);
    expect(accionesPosibles(pedido("FS-1", hace(1), "en_camino"), AHORA)).toEqual(["entregado", "cancelado"]);
  });

  it("los estados finales no tienen acciones", () => {
    expect(accionesPosibles(pedido("FS-1", hace(1), "entregado"), AHORA)).toEqual([]);
    expect(accionesPosibles(pedido("FS-1", hace(1), "cancelado"), AHORA)).toEqual([]);
  });

  it("parte del estado visible de la simulación", () => {
    expect(accionesPosibles(simulado("FS-1", hace(60)), AHORA)).toEqual([]);
  });
});

describe("textoAccion", () => {
  it("nombra cada transición con un verbo claro", () => {
    expect(textoAccion("en_plancha", "delivery")).toBe("Pasar a la plancha");
    expect(textoAccion("entregado", "delivery")).toBe("Marcar entregado");
    expect(textoAccion("entregado", "retiro")).toBe("Marcar retirado");
    expect(textoAccion("entregado", "local")).toBe("Marcar en la mesa");
    expect(textoAccion("cancelado", "local")).toBe("Cancelar");
  });

  it("el tercer paso depende del modo", () => {
    expect(textoAccion("en_camino", "delivery")).toBe("Enviar");
    expect(textoAccion("en_camino", "retiro")).toBe("Marcar listo para retirar");
    expect(textoAccion("en_camino", "local")).toBe("Llevar a la mesa");
  });
});

describe("textos del panel", () => {
  it("textoModoPanel: delivery con zona, retiro y mesa", () => {
    expect(textoModoPanel(DELIVERY)).toBe("Delivery · Godoy Cruz");
    expect(textoModoPanel(RETIRO)).toBe("Retiro");
    expect(textoModoPanel(MESA_12)).toBe("Mesa 12");
  });

  it("textoModoPanel: una zona desconocida se muestra tal cual", () => {
    expect(textoModoPanel({ ...DELIVERY, zona: "maipu" })).toBe("Delivery · maipu");
  });

  it("textoNuevoPedido anuncia número y modo", () => {
    expect(textoNuevoPedido(pedido("FS-1004", hace(0), "recibido", MESA_12))).toBe("Nuevo pedido FS-1004, mesa 12");
    expect(textoNuevoPedido(pedido("FS-1005", hace(0), "recibido", RETIRO))).toBe("Nuevo pedido FS-1005, para retirar");
    expect(textoNuevoPedido(pedido("FS-1006", hace(0), "recibido", DELIVERY))).toBe(
      "Nuevo pedido FS-1006, delivery a Godoy Cruz"
    );
  });

  it("textoPago", () => {
    expect(textoPago("efectivo")).toBe("Efectivo");
    expect(textoPago("transferencia")).toBe("Transferencia");
  });

  it("horaPedido en 24 h con la zona indicada", () => {
    expect(horaPedido("2026-11-27T23:40:00.000Z", "America/Argentina/Mendoza")).toBe("20:40");
    expect(horaPedido("2026-11-27T03:05:00.000Z", "America/Argentina/Mendoza")).toBe("00:05");
    expect(horaPedido("cualquier cosa")).toBe("--:--");
  });
});

describe("pedidosNuevos", () => {
  it("devuelve los pedidos cuyo id no se conocía", () => {
    const lista = [pedido("FS-1001", hace(9), "recibido"), pedido("FS-1002", hace(1), "recibido")];
    expect(pedidosNuevos(new Set(["FS-1001"]), lista).map((p) => p.id)).toEqual(["FS-1002"]);
  });

  it("sin ids nuevos devuelve una lista vacía", () => {
    const lista = [pedido("FS-1001", hace(9), "recibido")];
    expect(pedidosNuevos(new Set(["FS-1001", "FS-0000"]), lista)).toEqual([]);
  });
});
