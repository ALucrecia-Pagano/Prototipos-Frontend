import { describe, expect, it } from "vitest";
import {
  CLAVES,
  CLAVES_OBSOLETAS,
  crearStorageMemoria,
  limpiarObsoletas,
  escribirJSON,
  leerJSON,
  storageSeguro,
  type StorageLike,
} from "./persistencia";

const comoNumero = (v: unknown): number | null => (typeof v === "number" ? v : null);

describe("CLAVES", () => {
  it("todas llevan prefijo fs: y versión y no pisan users ni userData (D10)", () => {
    for (const clave of Object.values(CLAVES)) {
      expect(clave).toMatch(/^fs:.+:v\d+$/);
      expect(["users", "userData"]).not.toContain(clave);
    }
  });
});

describe("CLAVES sin la pista del cursor del hero", () => {
  it("la pastilla junto al cursor ya no existe, así que tampoco su clave", () => {
    expect(CLAVES).not.toHaveProperty("pistaRueda");
  });
});

describe("claves obsoletas (D24: cambiaron ids del catálogo)", () => {
  it("el carrito pasa a v2 y la v1 queda como obsoleta", () => {
    expect(CLAVES.carrito).toBe("fs:carrito:v2");
    expect(CLAVES_OBSOLETAS).toContain("fs:carrito:v1");
    for (const vieja of CLAVES_OBSOLETAS) expect(Object.values(CLAVES)).not.toContain(vieja);
  });

  it("limpiarObsoletas borra las claves viejas y no toca users, userData ni las vigentes", () => {
    const s = crearStorageMemoria();
    s.setItem("fs:carrito:v1", JSON.stringify({ version: 1, items: [{ productoId: "hotdog-crispy" }] }));
    s.setItem("users", "[]");
    s.setItem("userData", "{}");
    s.setItem(CLAVES.carrito, "{}");
    limpiarObsoletas(s);
    expect(s.getItem("fs:carrito:v1")).toBeNull();
    expect(s.getItem("users")).toBe("[]");
    expect(s.getItem("userData")).toBe("{}");
    expect(s.getItem(CLAVES.carrito)).toBe("{}");
  });

  it("limpiarObsoletas no rompe si el storage tira al borrar", () => {
    const roto: StorageLike = {
      getItem: () => null,
      setItem: () => undefined,
      removeItem: () => {
        throw new Error("bloqueado");
      },
    };
    expect(() => limpiarObsoletas(roto)).not.toThrow();
  });
});

describe("crearStorageMemoria", () => {
  it("guarda, lee y borra como localStorage", () => {
    const s = crearStorageMemoria();
    expect(s.getItem("a")).toBeNull();
    s.setItem("a", "1");
    expect(s.getItem("a")).toBe("1");
    s.removeItem("a");
    expect(s.getItem("a")).toBeNull();
  });
});

describe("leerJSON", () => {
  it("devuelve el valor validado", () => {
    const s = crearStorageMemoria();
    s.setItem("k", "42");
    expect(leerJSON(s, "k", comoNumero)).toBe(42);
  });

  it("clave ausente → null sin tocar nada", () => {
    expect(leerJSON(crearStorageMemoria(), "k", comoNumero)).toBeNull();
  });

  it("JSON corrupto → null y se limpia la clave", () => {
    const s = crearStorageMemoria();
    s.setItem("k", "{no es json");
    expect(leerJSON(s, "k", comoNumero)).toBeNull();
    expect(s.getItem("k")).toBeNull();
  });

  it("forma inválida → null y se limpia la clave", () => {
    const s = crearStorageMemoria();
    s.setItem("k", '"texto"');
    expect(leerJSON(s, "k", comoNumero)).toBeNull();
    expect(s.getItem("k")).toBeNull();
  });

  it("un storage que explota al leer → null", () => {
    const roto: StorageLike = {
      getItem: () => {
        throw new Error("SecurityError");
      },
      setItem: () => undefined,
      removeItem: () => undefined,
    };
    expect(leerJSON(roto, "k", comoNumero)).toBeNull();
  });
});

describe("escribirJSON", () => {
  it("serializa y devuelve true", () => {
    const s = crearStorageMemoria();
    expect(escribirJSON(s, "k", { a: 1 })).toBe(true);
    expect(s.getItem("k")).toBe('{"a":1}');
  });

  it("si el storage está lleno devuelve false sin romper", () => {
    const lleno: StorageLike = {
      getItem: () => null,
      setItem: () => {
        throw new Error("QuotaExceededError");
      },
      removeItem: () => undefined,
    };
    expect(escribirJSON(lleno, "k", 1)).toBe(false);
  });
});

describe("storageSeguro", () => {
  it("usa el storage real si se puede acceder", () => {
    const real = crearStorageMemoria();
    real.setItem("x", "1");
    expect(storageSeguro(() => real).getItem("x")).toBe("1");
  });

  it("si acceder al storage tira (modo privado estricto), cae a memoria", () => {
    const s = storageSeguro(() => {
      throw new Error("SecurityError");
    });
    s.setItem("x", "1");
    expect(s.getItem("x")).toBe("1");
  });
});
