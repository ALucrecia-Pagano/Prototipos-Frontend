import { describe, expect, it } from "vitest";
import { dejarAvisoCarrito, tomarAvisoCarrito } from "./avisoPendiente";
import { crearStorageMemoria, type StorageLike } from "./persistencia";

describe("aviso pendiente para la landing (Repetir pedido)", () => {
  it("lo deja y la landing lo toma una sola vez", () => {
    const sesion = crearStorageMemoria();
    dejarAvisoCarrito(sesion, "Sumamos 3 productos a tu pedido.");
    expect(tomarAvisoCarrito(sesion)).toEqual({ texto: "Sumamos 3 productos a tu pedido." });
    expect(tomarAvisoCarrito(sesion)).toBeNull();
  });

  it("sin aviso pendiente devuelve null", () => {
    expect(tomarAvisoCarrito(crearStorageMemoria())).toBeNull();
  });

  it("ignora un valor manipulado", () => {
    const sesion = crearStorageMemoria();
    sesion.setItem("fs:aviso-carrito:v1", JSON.stringify({ texto: 42 }));
    expect(tomarAvisoCarrito(sesion)).toBeNull();
  });

  it("sin storage disponible no rompe", () => {
    const roto: StorageLike = {
      getItem: () => {
        throw new Error("bloqueado");
      },
      setItem: () => {
        throw new Error("bloqueado");
      },
      removeItem: () => {
        throw new Error("bloqueado");
      },
    };
    expect(() => dejarAvisoCarrito(roto, "hola")).not.toThrow();
    expect(tomarAvisoCarrito(roto)).toBeNull();
  });
});
