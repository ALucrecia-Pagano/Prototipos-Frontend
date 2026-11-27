import { describe, expect, it, vi } from "vitest";
import { agregarItem } from "../domain/carrito";
import { crearPedido, estadoVisible } from "../domain/pedido";
import type { Entrega, Pedido } from "../types/Pedido";
import { CATALOGO_PRUEBA } from "../test/catalogoPrueba";
import { crearNavegadorFalso } from "../test/navegadorFalso";
import { CLAVES, crearStorageMemoria } from "./persistencia";
import { crearPedidosStore, esPedido } from "./pedidosStore";

const T0 = new Date("2026-11-26T20:00:00.000Z");
const ITEMS = agregarItem([], { productoId: "burger", tamanioId: "simple", extrasIds: ["bacon"], cantidad: 1 });
const LOCAL: Entrega = { modo: "local", nombre: "Ana", mesa: 7 };

const pedido = (id: string, email = "ana@mail.com", creado = T0): Pedido => {
  const r = crearPedido({ id, items: ITEMS, catalogo: CATALOGO_PRUEBA, entrega: LOCAL, pago: "efectivo", clienteEmail: email, ahora: creado });
  if (!r.ok) throw new Error(r.error);
  return r.pedido;
};

const nuevoStore = (storage = crearStorageMemoria(), ahora = () => T0) => crearPedidosStore({ storage, ahora });

describe("esPedido", () => {
  it("acepta un pedido creado por el dominio, en los tres modos", () => {
    expect(esPedido(pedido("FS-1001"))).toBe(true);
    const delivery = { ...pedido("FS-1"), entrega: { modo: "delivery", nombre: "A", telefono: "1", direccion: "x", zona: "ciudad" } };
    const retiro = { ...pedido("FS-1"), entrega: { modo: "retiro", nombre: "A", telefono: "1" } };
    expect(esPedido(delivery)).toBe(true);
    expect(esPedido(retiro)).toBe(true);
  });

  it.each<[string, (p: Pedido) => unknown]>([
    ["no es objeto", () => "FS-1"],
    ["versión desconocida", (p) => ({ ...p, version: 2 })],
    ["sin id", (p) => ({ ...p, id: 5 })],
    ["estado desconocido", (p) => ({ ...p, estado: "perdido" })],
    ["pago desconocido", (p) => ({ ...p, pago: "bitcoin" })],
    ["modo desconocido", (p) => ({ ...p, entrega: { modo: "dron", nombre: "A" } })],
    ["mesa no numérica", (p) => ({ ...p, entrega: { modo: "local", nombre: "A", mesa: "7" } })],
    ["delivery sin dirección", (p) => ({ ...p, entrega: { modo: "delivery", nombre: "A", telefono: "1", zona: "ciudad" } })],
    ["línea sin ids (formato viejo)", (p) => ({ ...p, lineas: [{ ...p.lineas[0], tamanioId: undefined }] })],
    ["línea con extras no texto", (p) => ({ ...p, lineas: [{ ...p.lineas[0], extrasIds: [1] }] })],
    ["historial roto", (p) => ({ ...p, historial: [{ estado: "recibido", en: T0.toISOString(), por: "hacker" }] })],
    ["simulación rota", (p) => ({ ...p, simulacion: { desde: 1, estadoInicial: "recibido" } })],
    ["total no numérico", (p) => ({ ...p, total: "100" })],
    ["nota no texto", (p) => ({ ...p, nota: 5 })],
    ["referencia no texto", (p) => ({ ...p, entrega: { modo: "delivery", nombre: "A", telefono: "1", direccion: "x", zona: "ciudad", referencia: 3 } })],
  ])("rechaza: %s", (_, romper) => {
    expect(esPedido(romper(pedido("FS-1001")))).toBe(false);
  });

  it("acepta nota y referencia opcionales como texto", () => {
    const p = pedido("FS-1001");
    expect(esPedido({ ...p, nota: "Sin sal" })).toBe(true);
    const conRef = { ...p, entrega: { modo: "delivery", nombre: "A", telefono: "1", direccion: "x", zona: "ciudad", referencia: "Portón" } };
    expect(esPedido(conRef)).toBe(true);
  });

  it("acepta simulación null (la apagó el admin)", () => {
    expect(esPedido({ ...pedido("FS-1001"), simulacion: null })).toBe(true);
  });
});

describe("crearPedidosStore", () => {
  it("agregar persiste en fs:pedidos:v1 y rechaza ids repetidos", () => {
    const storage = crearStorageMemoria();
    const store = nuevoStore(storage);
    expect(store.agregar(pedido("FS-1001"))).toBe(true);
    expect(store.agregar(pedido("FS-1001"))).toBe(false);
    expect(store.todos().map((p) => p.id)).toEqual(["FS-1001"]);
    expect(JSON.parse(storage.getItem(CLAVES.pedidos) ?? "[]")).toHaveLength(1);
    expect(nuevoStore(storage).buscar("FS-1001")?.id).toBe("FS-1001");
  });

  it("buscar devuelve null si no existe", () => {
    expect(nuevoStore().buscar("FS-9")).toBeNull();
  });

  it("delCliente filtra por email sin importar mayúsculas, más nuevo primero", () => {
    const store = nuevoStore();
    store.agregar(pedido("FS-1001", "ana@mail.com", new Date("2026-11-20T10:00:00Z")));
    store.agregar(pedido("FS-1002", "otro@mail.com"));
    store.agregar(pedido("FS-1003", "ana@mail.com", new Date("2026-11-25T10:00:00Z")));
    expect(store.delCliente(" ANA@mail.com").map((p) => p.id)).toEqual(["FS-1003", "FS-1001"]);
  });

  describe("reservarId", () => {
    it("arranca en FS-1001, sigue en orden y persiste la secuencia", () => {
      const storage = crearStorageMemoria();
      const store = nuevoStore(storage);
      expect(store.reservarId()).toBe("FS-1001");
      expect(store.reservarId()).toBe("FS-1002");
      expect(storage.getItem(CLAVES.secuencia)).toBe("1002");
      expect(nuevoStore(storage).reservarId()).toBe("FS-1003");
    });

    it("nunca repite un id existente aunque la secuencia falte o esté atrasada", () => {
      const storage = crearStorageMemoria();
      const store = nuevoStore(storage);
      store.agregar(pedido("FS-1005"));
      expect(store.reservarId()).toBe("FS-1006");
      storage.setItem(CLAVES.secuencia, "basura");
      expect(nuevoStore(storage).reservarId()).toBe("FS-1006");
    });
  });

  it("cambiarEstado (admin) valida la transición y apaga la simulación", () => {
    let ahora = T0;
    const store = nuevoStore(crearStorageMemoria(), () => ahora);
    store.agregar(pedido("FS-1001"));

    expect(store.cambiarEstado("FS-1001", "entregado")).toBeNull(); // recibido → entregado
    expect(store.cambiarEstado("FS-9", "cancelado")).toBeNull();

    ahora = new Date(T0.getTime() + 7000); // se ve "en la plancha"
    const cambiado = store.cambiarEstado("FS-1001", "en_camino");
    expect(cambiado?.estado).toBe("en_camino");
    expect(cambiado?.simulacion).toBeNull();
    expect(store.buscar("FS-1001")?.estado).toBe("en_camino");
  });

  it("adelantar usa el reloj del store y persiste", () => {
    const storage = crearStorageMemoria();
    const store = nuevoStore(storage);
    store.agregar(pedido("FS-1001"));
    expect(store.adelantar("FS-1001")?.estado).toBe("en_plancha");
    expect(nuevoStore(storage).buscar("FS-1001")?.estado).toBe("en_plancha");
    expect(store.adelantar("FS-9")).toBeNull();
  });

  it("adelantar sobre un pedido final no escribe nada", () => {
    const store = nuevoStore(crearStorageMemoria(), () => new Date(T0.getTime() + 60_000));
    store.agregar(pedido("FS-1001"));
    const fn = vi.fn();
    store.suscribir(fn);
    expect(estadoVisible(store.buscar("FS-1001") as Pedido, new Date(T0.getTime() + 60_000))).toBe("entregado");
    expect(store.adelantar("FS-1001")).toBeNull();
    expect(fn).not.toHaveBeenCalled();
  });

  it("reemplazar (pedidos de ejemplo) y vaciar; vaciar conserva la secuencia", () => {
    const storage = crearStorageMemoria();
    const store = nuevoStore(storage);
    store.reservarId();
    store.reemplazar([pedido("FS-1001"), pedido("FS-1002")]);
    expect(store.todos()).toHaveLength(2);
    store.vaciar();
    expect(store.todos()).toEqual([]);
    expect(store.reservarId()).toBe("FS-1002");
  });

  it("notifica a los suscriptores y emite fs:pedidos", () => {
    const { pestania } = crearNavegadorFalso();
    const tab = pestania();
    const store = crearPedidosStore({ storage: tab.storage, canal: tab.canal });
    const fn = vi.fn();
    const dejar = store.suscribir(fn);
    store.agregar(pedido("FS-1001"));
    expect(fn).toHaveBeenCalledTimes(1);
    expect(tab.emitidos.map((e) => e.nombre)).toEqual(["fs:pedidos"]);
    dejar();
    store.vaciar();
    expect(fn).toHaveBeenCalledTimes(1);
  });

  describe("lectura de storage", () => {
    it("JSON corrupto o algo que no es lista → sin pedidos y se limpia", () => {
      const storage = crearStorageMemoria();
      storage.setItem(CLAVES.pedidos, "[roto");
      expect(nuevoStore(storage).todos()).toEqual([]);
      expect(storage.getItem(CLAVES.pedidos)).toBeNull();
      storage.setItem(CLAVES.pedidos, '{"a":1}');
      expect(nuevoStore(storage).todos()).toEqual([]);
    });

    it("descarta solo los pedidos inválidos y reescribe la lista limpia", () => {
      const storage = crearStorageMemoria();
      storage.setItem(CLAVES.pedidos, JSON.stringify([pedido("FS-1001"), { id: "trucho" }]));
      expect(nuevoStore(storage).todos().map((p) => p.id)).toEqual(["FS-1001"]);
      expect(JSON.parse(storage.getItem(CLAVES.pedidos) ?? "[]")).toHaveLength(1);
    });
  });

  describe("sync entre pestañas", () => {
    it("un pedido creado en una pestaña aparece en la otra", () => {
      const { pestania } = crearNavegadorFalso();
      const a = pestania();
      const b = pestania();
      const cliente = crearPedidosStore({ storage: a.storage, canal: a.canal, ahora: () => T0 });
      const admin = crearPedidosStore({ storage: b.storage, canal: b.canal, ahora: () => T0 });
      const enAdmin = vi.fn();
      admin.suscribir(enAdmin);

      cliente.agregar(pedido("FS-1001"));
      expect(admin.buscar("FS-1001")?.id).toBe("FS-1001");
      expect(enAdmin).toHaveBeenCalledTimes(1);

      admin.cambiarEstado("FS-1001", "cancelado");
      expect(cliente.buscar("FS-1001")?.estado).toBe("cancelado");
    });

    it("ignora otras claves (incluida la secuencia) y recarga ante clear()", () => {
      const nav = crearNavegadorFalso();
      const a = nav.pestania();
      const store = crearPedidosStore({ storage: a.storage, canal: a.canal });
      store.agregar(pedido("FS-1001"));
      const fn = vi.fn();
      store.suscribir(fn);

      nav.escribirDesdeAfuera(CLAVES.secuencia, "2000");
      nav.escribirDesdeAfuera(CLAVES.carrito, "{}");
      expect(fn).not.toHaveBeenCalled();

      nav.limpiarDesdeAfuera([CLAVES.pedidos]);
      expect(store.todos()).toEqual([]);
      expect(fn).toHaveBeenCalledTimes(1);
    });

    it("destruir deja de escuchar", () => {
      const { pestania } = crearNavegadorFalso();
      const a = pestania();
      const b = pestania();
      const storeA = crearPedidosStore({ storage: a.storage, canal: a.canal });
      const storeB = crearPedidosStore({ storage: b.storage, canal: b.canal });
      storeB.destruir();
      storeA.agregar(pedido("FS-1001"));
      expect(storeB.todos()).toEqual([]);
    });
  });
});
