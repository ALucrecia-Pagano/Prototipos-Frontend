import { describe, expect, it, vi } from "vitest";
import { CATALOGO_PRUEBA } from "../test/catalogoPrueba";
import { crearNavegadorFalso } from "../test/navegadorFalso";
import { crearCarritoStore } from "./carritoStore";
import { CLAVES, crearStorageMemoria } from "./persistencia";

const AHORA = new Date("2026-11-26T20:00:00.000Z");
const BURGER = { productoId: "burger", tamanioId: "simple", extrasIds: [], cantidad: 1 };
const PAPAS = { productoId: "papas", tamanioId: "porcion", extrasIds: [], cantidad: 1 };

const nuevoStore = (storage = crearStorageMemoria()) =>
  crearCarritoStore({ storage, catalogo: CATALOGO_PRUEBA, ahora: () => AHORA });

describe("crearCarritoStore", () => {
  it("arranca vacío si no hay nada guardado", () => {
    expect(nuevoStore().estado().items).toEqual([]);
  });

  it("agregar suma líneas, persiste en fs:carrito:v1 con fecha y versión", () => {
    const storage = crearStorageMemoria();
    const store = nuevoStore(storage);
    store.agregar(BURGER);
    store.agregar(BURGER);
    expect(store.estado().items[0].cantidad).toBe(2);
    expect(JSON.parse(storage.getItem(CLAVES.carrito) ?? "null")).toEqual({
      version: 1,
      items: store.estado().items,
      actualizado: AHORA.toISOString(),
    });
  });

  it("ignora productos que no están en el catálogo", () => {
    const store = nuevoStore();
    store.agregar({ ...BURGER, productoId: "pizza" });
    expect(store.estado().items).toEqual([]);
  });

  it("el estado sobrevive a una recarga (otro store sobre el mismo storage)", () => {
    const storage = crearStorageMemoria();
    nuevoStore(storage).agregar(PAPAS);
    expect(nuevoStore(storage).estado().items.map((i) => i.productoId)).toEqual(["papas"]);
  });

  it("cambiarCantidad, quitar (devuelve lo quitado) y vaciar", () => {
    const store = nuevoStore();
    store.agregar(BURGER);
    store.agregar(PAPAS);
    store.cambiarCantidad("burger|simple|", 3);
    expect(store.estado().items[0].cantidad).toBe(3);

    expect(store.quitar("papas|porcion|")?.productoId).toBe("papas");
    expect(store.quitar("papas|porcion|")).toBeNull();

    store.vaciar();
    expect(store.estado().items).toEqual([]);
  });

  it("resumen usa los precios del catálogo y el modo de entrega", () => {
    const store = nuevoStore();
    store.agregar({ ...BURGER, cantidad: 2 }); // 20.000
    expect(store.resumen("delivery")).toMatchObject({ subtotal: 20000, envio: 2900, total: 22900 });
    expect(store.resumen("local")).toMatchObject({ envio: 0, total: 20000 });
  });

  it("notifica a los suscriptores y emite fs:carrito en cada cambio", () => {
    const { pestania } = crearNavegadorFalso();
    const tab = pestania();
    const store = crearCarritoStore({ storage: tab.storage, catalogo: CATALOGO_PRUEBA, canal: tab.canal });
    const fn = vi.fn();
    const dejar = store.suscribir(fn);

    store.agregar(BURGER);
    expect(fn).toHaveBeenCalledTimes(1);
    expect(fn.mock.calls[0][0].items).toHaveLength(1);
    expect(tab.emitidos.map((e) => e.nombre)).toEqual(["fs:carrito"]);

    dejar();
    store.vaciar();
    expect(fn).toHaveBeenCalledTimes(1);
  });

  describe("lectura de storage", () => {
    it("JSON corrupto → carrito vacío y se limpia la clave", () => {
      const storage = crearStorageMemoria();
      storage.setItem(CLAVES.carrito, "{roto");
      expect(nuevoStore(storage).estado().items).toEqual([]);
      expect(storage.getItem(CLAVES.carrito)).toBeNull();
    });

    it("versión o forma desconocida → carrito vacío", () => {
      const storage = crearStorageMemoria();
      storage.setItem(CLAVES.carrito, JSON.stringify({ version: 2, items: [BURGER] }));
      expect(nuevoStore(storage).estado().items).toEqual([]);
      storage.setItem(CLAVES.carrito, JSON.stringify({ version: 1, items: "x" }));
      expect(nuevoStore(storage).estado().items).toEqual([]);
    });

    it("producto inexistente → se descarta esa línea y se reescribe el storage limpio", () => {
      const storage = crearStorageMemoria();
      storage.setItem(
        CLAVES.carrito,
        JSON.stringify({
          version: 1,
          items: [{ ...BURGER, productoId: "ya-no-existe" }, { ...PAPAS, cantidad: 99 }],
          actualizado: "2026-01-01T00:00:00.000Z",
        })
      );
      const store = nuevoStore(storage);
      expect(store.estado().items).toEqual([
        { lineaId: "papas|porcion|", ...PAPAS, cantidad: 20 },
      ]);
      const guardado = JSON.parse(storage.getItem(CLAVES.carrito) ?? "null");
      expect(guardado.items).toEqual(store.estado().items);
    });

    it("un carrito válido no se reescribe al leerlo", () => {
      const storage = crearStorageMemoria();
      nuevoStore(storage).agregar(BURGER);
      const antes = storage.getItem(CLAVES.carrito);
      const setItem = vi.spyOn(storage, "setItem");
      nuevoStore(storage);
      expect(setItem).not.toHaveBeenCalled();
      expect(storage.getItem(CLAVES.carrito)).toBe(antes);
    });
  });

  describe("sync entre pestañas", () => {
    it("dos stores sobre el mismo storage se sincronizan al recibir el evento storage", () => {
      const { pestania } = crearNavegadorFalso();
      const a = pestania();
      const b = pestania();
      const storeA = crearCarritoStore({ storage: a.storage, catalogo: CATALOGO_PRUEBA, canal: a.canal });
      const storeB = crearCarritoStore({ storage: b.storage, catalogo: CATALOGO_PRUEBA, canal: b.canal });
      const enB = vi.fn();
      storeB.suscribir(enB);

      storeA.agregar(BURGER);

      expect(storeB.estado().items).toEqual(storeA.estado().items);
      expect(enB).toHaveBeenCalledTimes(1);
      expect(b.emitidos.map((e) => e.nombre)).toEqual(["fs:carrito"]);

      storeB.vaciar();
      expect(storeA.estado().items).toEqual([]);
    });

    it("ignora cambios de otras claves y recarga ante un clear()", () => {
      const nav = crearNavegadorFalso();
      const a = nav.pestania();
      const store = crearCarritoStore({ storage: a.storage, catalogo: CATALOGO_PRUEBA, canal: a.canal });
      store.agregar(BURGER);
      const fn = vi.fn();
      store.suscribir(fn);

      nav.escribirDesdeAfuera("userData", "{}");
      expect(fn).not.toHaveBeenCalled();
      expect(store.estado().items).toHaveLength(1);

      nav.limpiarDesdeAfuera([CLAVES.carrito]);
      expect(fn).toHaveBeenCalledTimes(1);
      expect(store.estado().items).toEqual([]);
    });

    it("un cambio externo con un producto inválido llega ya saneado", () => {
      const nav = crearNavegadorFalso();
      const a = nav.pestania();
      const store = crearCarritoStore({ storage: a.storage, catalogo: CATALOGO_PRUEBA, canal: a.canal });
      nav.escribirDesdeAfuera(
        CLAVES.carrito,
        JSON.stringify({ version: 1, items: [BURGER, { ...BURGER, productoId: "x" }], actualizado: "" })
      );
      expect(store.estado().items.map((i) => i.productoId)).toEqual(["burger"]);
    });

    it("destruir deja de escuchar a las otras pestañas", () => {
      const { pestania } = crearNavegadorFalso();
      const a = pestania();
      const b = pestania();
      const storeA = crearCarritoStore({ storage: a.storage, catalogo: CATALOGO_PRUEBA, canal: a.canal });
      const storeB = crearCarritoStore({ storage: b.storage, catalogo: CATALOGO_PRUEBA, canal: b.canal });
      storeB.destruir();
      storeA.agregar(BURGER);
      expect(storeB.estado().items).toEqual([]);
    });
  });
});
