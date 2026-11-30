import { describe, expect, it } from "vitest";
import type { ItemCarrito } from "../types/Carrito";
import type { Entrega, EstadoPedido, LineaPedido, ModoEntrega, Pedido } from "../types/Pedido";
import type { Producto } from "../types/Producto";
import { BURGER, CATALOGO_PRUEBA, PAPAS } from "../test/catalogoPrueba";
import { agregarItem } from "./carrito";
import {
  SECUENCIA_INICIAL,
  adelantar,
  cambiarEstado,
  crearPedido,
  esFinal,
  estadoVisible,
  etiquetaEstado,
  puedeTransicionar,
  repetirPedido,
  siguienteEstado,
  siguienteId,
  transicionesPosibles,
} from "./pedido";

const T0 = new Date("2026-11-26T20:00:00.000Z");
const seg = (s: number) => new Date(T0.getTime() + s * 1000);

const ITEMS: ItemCarrito[] = agregarItem(
  agregarItem([], { productoId: "burger", tamanioId: "doble", extrasIds: ["bacon"], cantidad: 2, nota: "sin cebolla" }),
  { productoId: "papas", tamanioId: "porcion", extrasIds: [], cantidad: 1 }
);

const DELIVERY: Entrega = {
  modo: "delivery",
  nombre: "Ana",
  telefono: "2615551234",
  direccion: "San Martín 100",
  zona: "ciudad",
};

const nuevoPedido = (overrides: Partial<Parameters<typeof crearPedido>[0]> = {}): Pedido => {
  const r = crearPedido({
    id: "FS-1001",
    items: ITEMS,
    catalogo: CATALOGO_PRUEBA,
    entrega: DELIVERY,
    pago: "efectivo",
    clienteEmail: "Ana@Mail.com ",
    ahora: T0,
    ...overrides,
  });
  if (!r.ok) throw new Error(r.error);
  return r.pedido;
};

describe("máquina de estados", () => {
  it("entregado y cancelado son finales", () => {
    expect(esFinal("entregado")).toBe(true);
    expect(esFinal("cancelado")).toBe(true);
    expect(esFinal("en_camino")).toBe(false);
  });

  it("siguienteEstado sigue el flujo y termina en entregado", () => {
    expect(siguienteEstado("recibido")).toBe("en_plancha");
    expect(siguienteEstado("en_plancha")).toBe("en_camino");
    expect(siguienteEstado("en_camino")).toBe("entregado");
    expect(siguienteEstado("entregado")).toBeNull();
    expect(siguienteEstado("cancelado")).toBeNull();
  });

  it.each<[EstadoPedido, EstadoPedido]>([
    ["recibido", "en_plancha"],
    ["en_plancha", "en_camino"],
    ["en_camino", "entregado"],
    ["recibido", "cancelado"],
    ["en_plancha", "cancelado"],
    ["en_camino", "cancelado"],
  ])("permite %s → %s", (desde, hacia) => {
    expect(puedeTransicionar(desde, hacia)).toBe(true);
  });

  it.each<[EstadoPedido, EstadoPedido]>([
    ["entregado", "en_plancha"],
    ["entregado", "cancelado"],
    ["cancelado", "recibido"],
    ["recibido", "en_camino"],
    ["recibido", "entregado"],
    ["en_camino", "recibido"],
    ["en_plancha", "en_plancha"],
  ])("rechaza %s → %s", (desde, hacia) => {
    expect(puedeTransicionar(desde, hacia)).toBe(false);
  });

  it("transicionesPosibles: siguiente + cancelar; nada en finales", () => {
    expect(transicionesPosibles("recibido")).toEqual(["en_plancha", "cancelado"]);
    expect(transicionesPosibles("en_camino")).toEqual(["entregado", "cancelado"]);
    expect(transicionesPosibles("entregado")).toEqual([]);
    expect(transicionesPosibles("cancelado")).toEqual([]);
  });
});

describe("etiquetaEstado (D19)", () => {
  it.each<[ModoEntrega, string]>([
    ["delivery", "En camino"],
    ["retiro", "Listo para retirar"],
    ["local", "En camino a tu mesa"],
  ])("en_camino en %s → %s", (modo, texto) => {
    expect(etiquetaEstado("en_camino", modo)).toBe(texto);
  });

  it.each<[ModoEntrega, string]>([
    ["delivery", "Entregado"],
    ["retiro", "Retirado"],
    ["local", "En tu mesa"],
  ])("el estado final en %s → %s", (modo, texto) => {
    expect(etiquetaEstado("entregado", modo)).toBe(texto);
  });

  it("recibido, plancha y cancelado dicen lo mismo en todos los modos", () => {
    for (const modo of ["delivery", "retiro", "local"] as const) {
      expect(etiquetaEstado("recibido", modo)).toBe("Recibido");
      expect(etiquetaEstado("en_plancha", modo)).toBe("En la plancha");
      expect(etiquetaEstado("cancelado", modo)).toBe("Cancelado");
    }
  });
});

describe("siguienteId", () => {
  it("el primer pedido es FS-1001", () => {
    expect(siguienteId(SECUENCIA_INICIAL)).toEqual({ secuencia: 1001, id: "FS-1001" });
  });

  it("incrementa desde el último número", () => {
    expect(siguienteId(1041)).toEqual({ secuencia: 1042, id: "FS-1042" });
  });

  it("un último número inválido o menor al inicial arranca de nuevo en 1001", () => {
    expect(siguienteId(Number.NaN).id).toBe("FS-1001");
    expect(siguienteId(3).id).toBe("FS-1001");
    expect(siguienteId(1001.5).id).toBe("FS-1001");
  });
});

describe("crearPedido", () => {
  it("congela líneas con ids, nombres y precio del momento", () => {
    const pedido = nuevoPedido();
    expect(pedido.lineas).toEqual<LineaPedido[]>([
      {
        productoId: "burger",
        tamanioId: "doble",
        extrasIds: ["bacon"],
        nombre: "Burger",
        tamanio: "Doble",
        extras: ["Bacon"],
        precioUnitario: 15000,
        cantidad: 2,
        nota: "sin cebolla",
      },
      {
        productoId: "papas",
        tamanioId: "porcion",
        extrasIds: [],
        nombre: "Papas",
        tamanio: "Porción",
        extras: [],
        precioUnitario: 5000,
        cantidad: 1,
      },
    ]);
  });

  it("calcula totales con envío según el modo", () => {
    expect(nuevoPedido()).toMatchObject({ subtotal: 35000, envio: 2900, total: 37900 });
    expect(nuevoPedido({ entrega: { modo: "local", nombre: "Ana", mesa: 4 } })).toMatchObject({
      subtotal: 35000,
      envio: 0,
      total: 35000,
    });
  });

  it("arranca recibido, con historial del sistema y simulación desde ahora", () => {
    const pedido = nuevoPedido();
    expect(pedido).toMatchObject({
      version: 1,
      id: "FS-1001",
      clienteEmail: "ana@mail.com",
      creadoEn: T0.toISOString(),
      pago: "efectivo",
      estado: "recibido",
      historial: [{ estado: "recibido", en: T0.toISOString(), por: "sistema" }],
      simulacion: { desde: T0.toISOString(), estadoInicial: "recibido" },
    });
  });

  it("guarda la entrega con los textos recortados", () => {
    const pedido = nuevoPedido({ entrega: { ...DELIVERY, nombre: "  Ana  ", direccion: " San Martín 100 " } });
    expect(pedido.entrega).toEqual(DELIVERY);
    const retiro = nuevoPedido({ entrega: { modo: "retiro", nombre: " Ana ", telefono: " 2615551234 " } });
    expect(retiro.entrega).toEqual({ modo: "retiro", nombre: "Ana", telefono: "2615551234" });
  });

  it("delivery conserva la referencia recortada; vacía no se guarda", () => {
    const conRef = nuevoPedido({ entrega: { ...DELIVERY, referencia: "  Portón verde " } });
    expect(conRef.entrega).toEqual({ ...DELIVERY, referencia: "Portón verde" });
    const sinRef = nuevoPedido({ entrega: { ...DELIVERY, referencia: "   " } });
    expect(sinRef.entrega).toEqual(DELIVERY);
  });

  it("guarda la nota para la cocina recortada (hasta 200 caracteres); vacía no se guarda", () => {
    expect(nuevoPedido({ nota: "  Sin sal, por favor " }).nota).toBe("Sin sal, por favor");
    expect(nuevoPedido({ nota: "x".repeat(250) }).nota).toHaveLength(200);
    expect(nuevoPedido({ nota: "   " })).not.toHaveProperty("nota");
    expect(nuevoPedido()).not.toHaveProperty("nota");
  });

  it("carrito vacío o sin líneas vigentes → error", () => {
    const vacio = crearPedido({ id: "FS-1", items: [], catalogo: CATALOGO_PRUEBA, entrega: DELIVERY, pago: "tarjeta", clienteEmail: "a@a.com", ahora: T0 });
    expect(vacio).toEqual({ ok: false, error: "carrito-vacio" });
    const fantasma = crearPedido({
      id: "FS-1",
      items: [{ lineaId: "x||", productoId: "x", tamanioId: "", extrasIds: [], cantidad: 1 }],
      catalogo: CATALOGO_PRUEBA,
      entrega: DELIVERY,
      pago: "tarjeta",
      clienteEmail: "a@a.com",
      ahora: T0,
    });
    expect(fantasma).toEqual({ ok: false, error: "carrito-vacio" });
  });

  it("entrega inválida → error (p. ej. mesa 13)", () => {
    const r = crearPedido({
      id: "FS-1",
      items: ITEMS,
      catalogo: CATALOGO_PRUEBA,
      entrega: { modo: "local", nombre: "Ana", mesa: 13 },
      pago: "efectivo",
      clienteEmail: "a@a.com",
      ahora: T0,
    });
    expect(r).toEqual({ ok: false, error: "entrega-invalida" });
  });
});

describe("estadoVisible", () => {
  const pedido = nuevoPedido();

  it.each<[number, EstadoPedido]>([
    [0, "recibido"],
    [5.999, "recibido"],
    [6, "en_plancha"],
    [14.999, "en_plancha"],
    [15, "en_camino"],
    [29.999, "en_camino"],
    [30, "entregado"],
    [3600, "entregado"],
  ])("a los %s s → %s", (s, estado) => {
    expect(estadoVisible(pedido, seg(s))).toBe(estado);
  });

  it("un reloj atrasado (ahora antes de desde) muestra el estado inicial", () => {
    expect(estadoVisible(pedido, seg(-10))).toBe("recibido");
  });

  it("sin simulación (lo tocó el admin) devuelve el estado guardado", () => {
    const tocado: Pedido = { ...pedido, estado: "en_plancha", simulacion: null };
    expect(estadoVisible(tocado, seg(999))).toBe("en_plancha");
  });

  it("en estado final devuelve el estado guardado", () => {
    const cancelado: Pedido = { ...pedido, estado: "cancelado" };
    expect(estadoVisible(cancelado, seg(0))).toBe("cancelado");
  });

  it("una fecha de simulación ilegible no avanza", () => {
    const roto: Pedido = { ...pedido, simulacion: { desde: "no es fecha", estadoInicial: "recibido" } };
    expect(estadoVisible(roto, seg(100))).toBe("recibido");
  });
});

describe("adelantar", () => {
  const pedido = nuevoPedido();

  it("pasa al siguiente estado visible y la simulación sigue desde ahí", () => {
    const a = adelantar(pedido, seg(2));
    expect(a.estado).toBe("en_plancha");
    expect(a.simulacion).toEqual({ desde: seg(2).toISOString(), estadoInicial: "en_plancha" });
    expect(a.historial.at(-1)).toEqual({ estado: "en_plancha", en: seg(2).toISOString(), por: "demo" });
    // mismos tiempos por paso: en la plancha dura 9 s
    expect(estadoVisible(a, seg(10.9))).toBe("en_plancha");
    expect(estadoVisible(a, seg(11))).toBe("en_camino");
    expect(estadoVisible(a, seg(26))).toBe("entregado");
  });

  it("parte del estado visible, no del guardado", () => {
    // a los 16 s se ve "en camino": adelantar lleva a entregado
    expect(adelantar(pedido, seg(16)).estado).toBe("entregado");
  });

  it("en estados finales no hace nada", () => {
    const entregado = adelantar(pedido, seg(40));
    expect(entregado).toBe(pedido);
    const cancelado: Pedido = { ...pedido, estado: "cancelado" };
    expect(adelantar(cancelado, seg(1))).toBe(cancelado);
  });

  it("si el admin apagó la simulación, avanza sin volver a encenderla", () => {
    const tocado: Pedido = { ...pedido, estado: "en_plancha", simulacion: null };
    const a = adelantar(tocado, seg(5));
    expect(a.estado).toBe("en_camino");
    expect(a.simulacion).toBeNull();
  });

  it("no modifica el pedido original", () => {
    adelantar(pedido, seg(1));
    expect(pedido.estado).toBe("recibido");
    expect(pedido.historial).toHaveLength(1);
  });
});

describe("cambiarEstado (admin)", () => {
  const pedido = nuevoPedido();

  it("aplica una transición válida desde el estado visible, la registra y apaga la simulación", () => {
    const c = cambiarEstado(pedido, "en_camino", seg(7)); // a los 7 s se ve en la plancha
    expect(c?.estado).toBe("en_camino");
    expect(c?.simulacion).toBeNull();
    expect(c?.historial.at(-1)).toEqual({ estado: "en_camino", en: seg(7).toISOString(), por: "admin" });
    expect(estadoVisible(c as Pedido, seg(999))).toBe("en_camino");
  });

  it("cancelar es válido desde cualquier estado no final", () => {
    expect(cambiarEstado(pedido, "cancelado", seg(1))?.estado).toBe("cancelado");
  });

  it("rechaza transiciones inválidas (null)", () => {
    expect(cambiarEstado(pedido, "entregado", seg(1))).toBeNull(); // recibido → entregado
    const entregado: Pedido = { ...pedido, estado: "entregado", simulacion: null };
    expect(cambiarEstado(entregado, "en_plancha", seg(1))).toBeNull();
  });
});

describe("repetirPedido (D20)", () => {
  const pedido = nuevoPedido();

  it("devuelve los ítems para el carrito (solo ids, cantidad y nota)", () => {
    const { items, descartadas } = repetirPedido(pedido, CATALOGO_PRUEBA);
    expect(items).toEqual([
      { productoId: "burger", tamanioId: "doble", extrasIds: ["bacon"], cantidad: 2, nota: "sin cebolla" },
      { productoId: "papas", tamanioId: "porcion", extrasIds: [], cantidad: 1 },
    ]);
    expect(descartadas).toEqual([]);
  });

  it("el precio sale del catálogo actual: los ítems no llevan precio", () => {
    const masCara: Producto = { ...BURGER, precioBase: 99000 };
    const { items } = repetirPedido(pedido, [masCara, PAPAS]);
    for (const item of items) expect(item).not.toHaveProperty("precioUnitario");
  });

  it("descarta líneas cuyo producto, tamaño o extra ya no existe y las informa", () => {
    const sinPapas = repetirPedido(pedido, [BURGER]);
    expect(sinPapas.items.map((i) => i.productoId)).toEqual(["burger"]);
    expect(sinPapas.descartadas.map((l) => l.nombre)).toEqual(["Papas"]);

    const sinDoble: Producto = { ...BURGER, tamanios: [BURGER.tamanios[0]] };
    expect(repetirPedido(pedido, [sinDoble, PAPAS]).descartadas.map((l) => l.productoId)).toEqual(["burger"]);

    const sinBacon: Producto = { ...BURGER, extras: BURGER.extras.filter((e) => e.id !== "bacon") };
    expect(repetirPedido(pedido, [sinBacon, PAPAS]).descartadas.map((l) => l.productoId)).toEqual(["burger"]);
  });

  it("con un catálogo vacío descarta todo", () => {
    const r = repetirPedido(pedido, []);
    expect(r.items).toEqual([]);
    expect(r.descartadas).toHaveLength(2);
  });
});
