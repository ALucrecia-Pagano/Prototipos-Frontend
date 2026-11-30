import { describe, expect, it, vi } from "vitest";
import { crearNavegadorFalso } from "../test/navegadorFalso";
import { EVENTO_LLAMADOS, crearLlamadosStore } from "./llamadosStore";
import { CLAVES, crearStorageMemoria } from "./persistencia";

const T0 = new Date("2026-11-27T21:00:00.000Z");

// Reloj manejable: cada test avanza el tiempo a mano.
const reloj = () => {
  let t = T0.getTime();
  return { ahora: () => new Date(t), avanzar: (ms: number) => (t += ms) };
};

describe("crearLlamadosStore", () => {
  it("usa la clave fs:llamados:v1", () => {
    expect(CLAVES.llamados).toBe("fs:llamados:v1");
  });

  it("llamar persiste el llamado y otra instancia lo lee", () => {
    const storage = crearStorageMemoria();
    const { ahora } = reloj();
    const store = crearLlamadosStore({ storage, ahora });
    const r = store.llamar({ mesa: 12, tipo: "cuenta", pago: "tarjeta" });
    expect(r.ok).toBe(true);
    const otra = crearLlamadosStore({ storage, ahora });
    expect(otra.todos()).toHaveLength(1);
    expect(otra.todos()[0]).toMatchObject({ mesa: 12, tipo: "cuenta", pago: "tarjeta", estado: "pendiente" });
  });

  it("aplica el cooldown de 30 s por tipo y avisa cuánto falta", () => {
    const { ahora, avanzar } = reloj();
    const store = crearLlamadosStore({ storage: crearStorageMemoria(), ahora });
    store.llamar({ mesa: 12, tipo: "mozo" });
    avanzar(12_000);
    expect(store.llamar({ mesa: 12, tipo: "mozo" })).toEqual({ ok: false, error: "espera", segundos: 18 });
    expect(store.llamar({ mesa: 12, tipo: "agua" }).ok).toBe(true);
    expect(store.espera(12, "mozo")).toBe(18);
    avanzar(18_000);
    expect(store.espera(12, "mozo")).toBe(0);
    expect(store.llamar({ mesa: 12, tipo: "mozo" }).ok).toBe(true);
    expect(store.todos().filter((l) => l.tipo === "mozo")).toHaveLength(1);
  });

  it("el mensaje del mozo viaja con el llamado, limpio, y otra pestaña lo lee", () => {
    const storage = crearStorageMemoria();
    const { ahora } = reloj();
    const store = crearLlamadosStore({ storage, ahora });
    expect(store.llamar({ mesa: 7, tipo: "mozo", mensaje: "  ¿me traen <b>otra</b> salsa? " }).ok).toBe(true);
    expect(crearLlamadosStore({ storage, ahora }).todos()[0]?.mensaje).toBe("¿me traen otra salsa?");
  });

  it("con mensaje también respeta el cooldown, y un mensaje inválido no escribe", () => {
    const storage = crearStorageMemoria();
    const { ahora, avanzar } = reloj();
    const store = crearLlamadosStore({ storage, ahora });
    expect(store.llamar({ mesa: 7, tipo: "mozo", mensaje: "a".repeat(121) })).toEqual({ ok: false, error: "mensaje" });
    expect(storage.getItem(CLAVES.llamados)).toBeNull();
    store.llamar({ mesa: 7, tipo: "mozo", mensaje: "sal" });
    avanzar(5_000);
    expect(store.llamar({ mesa: 7, tipo: "mozo", mensaje: "pimienta" })).toEqual({ ok: false, error: "espera", segundos: 25 });
  });

  it("rechaza llamados inválidos sin escribir", () => {
    const storage = crearStorageMemoria();
    const store = crearLlamadosStore({ storage, ahora: reloj().ahora });
    expect(store.llamar({ mesa: 13, tipo: "mozo" })).toEqual({ ok: false, error: "mesa" });
    expect(store.llamar({ mesa: 3, tipo: "cuenta" })).toEqual({ ok: false, error: "pago" });
    expect(storage.getItem(CLAVES.llamados)).toBeNull();
  });

  it("atender pasa a en camino; resolver lo saca de los activos", () => {
    const { ahora, avanzar } = reloj();
    const store = crearLlamadosStore({ storage: crearStorageMemoria(), ahora });
    const r = store.llamar({ mesa: 12, tipo: "mozo" });
    if (!r.ok) throw new Error("no llamó");
    avanzar(4000);
    expect(store.atender(r.llamado.id)?.estado).toBe("en_camino");
    expect(store.atender(r.llamado.id)).toBeNull(); // ya estaba atendido
    expect(store.atender("L-nada")).toBeNull();
    expect(store.activos()).toHaveLength(1);
    expect(store.resolver(r.llamado.id)).toBe(true);
    expect(store.activos()).toHaveLength(0);
    expect(store.resolver(r.llamado.id)).toBe(false);
    // Listo no habilita a repetir antes de tiempo.
    expect(store.espera(12, "mozo")).toBe(26);
  });

  it("descarta lo inválido al leer y limpia JSON roto", () => {
    const storage = crearStorageMemoria();
    storage.setItem(CLAVES.llamados, JSON.stringify([{ version: 1, id: "x", mesa: 99 }]));
    expect(crearLlamadosStore({ storage, ahora: reloj().ahora }).todos()).toEqual([]);
    storage.setItem(CLAVES.llamados, "{roto");
    expect(crearLlamadosStore({ storage, ahora: reloj().ahora }).todos()).toEqual([]);
    expect(storage.getItem(CLAVES.llamados)).toBeNull();
  });

  it("notifica a los suscriptores y emite por el canal", () => {
    const nav = crearNavegadorFalso();
    const tab = nav.pestania();
    const store = crearLlamadosStore({ storage: tab.storage, canal: tab.canal, ahora: reloj().ahora });
    const fn = vi.fn();
    store.suscribir(fn);
    store.llamar({ mesa: 2, tipo: "hielo" });
    expect(fn).toHaveBeenCalledTimes(1);
    expect(tab.emitidos.at(-1)?.nombre).toBe(EVENTO_LLAMADOS);
  });

  it("se sincroniza entre pestañas: cliente llama, admin atiende, cliente ve En camino", () => {
    const nav = crearNavegadorFalso();
    const { ahora } = reloj();
    const tabCliente = nav.pestania();
    const tabAdmin = nav.pestania();
    const cliente = crearLlamadosStore({ storage: tabCliente.storage, canal: tabCliente.canal, ahora });
    const admin = crearLlamadosStore({ storage: tabAdmin.storage, canal: tabAdmin.canal, ahora });
    const alAdmin = vi.fn();
    admin.suscribir(alAdmin);

    cliente.llamar({ mesa: 12, tipo: "cuenta", pago: "qr" });
    expect(alAdmin).toHaveBeenCalledTimes(1);
    const [llamado] = admin.activos();
    expect(llamado).toMatchObject({ mesa: 12, tipo: "cuenta", estado: "pendiente" });

    admin.atender(llamado.id);
    expect(cliente.deMesa(12, "cuenta")?.estado).toBe("en_camino");

    admin.resolver(llamado.id);
    expect(cliente.deMesa(12, "cuenta")).toBeNull();
  });

  it("ignora cambios de otras claves y recarga con storage.clear() (clave null)", () => {
    const nav = crearNavegadorFalso();
    const tab = nav.pestania();
    const store = crearLlamadosStore({ storage: tab.storage, canal: tab.canal, ahora: reloj().ahora });
    store.llamar({ mesa: 2, tipo: "hielo" });
    const fn = vi.fn();
    store.suscribir(fn);
    nav.escribirDesdeAfuera(CLAVES.pedidos, "[]");
    expect(fn).not.toHaveBeenCalled();
    nav.limpiarDesdeAfuera([CLAVES.llamados]);
    expect(fn).toHaveBeenCalledTimes(1);
    expect(store.todos()).toEqual([]);
  });

  it("poda al escribir los resueltos cuyo cooldown venció", () => {
    const { ahora, avanzar } = reloj();
    const store = crearLlamadosStore({ storage: crearStorageMemoria(), ahora });
    const r = store.llamar({ mesa: 1, tipo: "agua" });
    if (!r.ok) throw new Error("no llamó");
    store.resolver(r.llamado.id);
    expect(store.todos()).toHaveLength(1);
    avanzar(31_000);
    store.llamar({ mesa: 1, tipo: "hielo" });
    expect(store.todos().map((l) => l.tipo)).toEqual(["hielo"]);
  });

  it("destruir deja de escuchar otras pestañas", () => {
    const nav = crearNavegadorFalso();
    const tab = nav.pestania();
    const store = crearLlamadosStore({ storage: tab.storage, canal: tab.canal, ahora: reloj().ahora });
    const fn = vi.fn();
    store.suscribir(fn);
    store.destruir();
    nav.escribirDesdeAfuera(CLAVES.llamados, "[]");
    expect(fn).not.toHaveBeenCalled();
  });
});
