import { describe, expect, it } from "vitest";
import { Rol } from "../types/Rol";
import type { SessionUser } from "../types/IUser";
import {
  conVolver,
  datosVolverAuth,
  decidirAcceso,
  destinoTrasLogin,
  obtenerZona,
  resolverVolver,
} from "./rutas";

const BASE_BUILD = "/Prototipos-Frontend/foodstore-demo/";

describe("obtenerZona", () => {
  describe("en desarrollo (base /)", () => {
    it.each([
      ["/src/pages/admin/home/home.html", Rol.ADMIN],
      ["/src/pages/client/home/home.html", Rol.CLIENT],
      ["/src/pages/client/pedido/pedido.html", Rol.CLIENT],
      ["/src/pages/auth/login/login.html", "auth"],
      ["/src/pages/auth/registro/registro.html", "auth"],
      ["/", "abierta"],
      ["/index.html", "abierta"],
      ["/src/pages/checkout/checkout.html", "abierta"],
    ])("%s → %s", (path, zona) => {
      expect(obtenerZona(path)).toBe(zona);
    });
  });

  describe("en el build de GitHub Pages", () => {
    it.each([
      [`${BASE_BUILD}src/pages/admin/home/home.html`, Rol.ADMIN],
      [`${BASE_BUILD}src/pages/client/home/home.html`, Rol.CLIENT],
      [`${BASE_BUILD}src/pages/client/pedido/pedido.html`, Rol.CLIENT],
      [`${BASE_BUILD}src/pages/auth/login/login.html`, "auth"],
      [`${BASE_BUILD}src/pages/auth/registro/registro.html`, "auth"],
      [BASE_BUILD, "abierta"],
      [`${BASE_BUILD}index.html`, "abierta"],
      [`${BASE_BUILD}src/pages/checkout/checkout.html`, "abierta"],
    ])("%s → %s", (path, zona) => {
      expect(obtenerZona(path)).toBe(zona);
    });
  });

  it("una ruta desconocida es abierta (nunca se protege por defecto algo que no es admin/client)", () => {
    expect(obtenerZona("/otra/cosa.html")).toBe("abierta");
  });
});

describe("resolverVolver", () => {
  it("acepta un destino de la lista blanca", () => {
    expect(resolverVolver("?volver=checkout")).toBe("checkout");
  });

  it("acepta el destino junto a otros parámetros", () => {
    expect(resolverVolver("?foo=1&volver=checkout&bar=2")).toBe("checkout");
  });

  it("funciona sin el signo de pregunta inicial", () => {
    expect(resolverVolver("volver=checkout")).toBe("checkout");
  });

  it.each([
    ["sin parámetros", ""],
    ["solo el signo", "?"],
    ["volver vacío", "?volver="],
    ["destino que no está en la lista", "?volver=admin"],
    ["URL absoluta", "?volver=https://evil.com"],
    ["URL sin protocolo", "?volver=//evil.com"],
    ["ruta interna literal", "?volver=/src/pages/admin/home/home.html"],
    ["mayúsculas", "?volver=CHECKOUT"],
    ["espacios", "?volver=%20checkout"],
    ["javascript:", "?volver=javascript:alert(1)"],
  ])("rechaza %s", (_caso, search) => {
    expect(resolverVolver(search)).toBeNull();
  });
});

describe("conVolver", () => {
  it("agrega el parámetro a una ruta sin query", () => {
    expect(conVolver("/src/pages/auth/login/login.html", "checkout")).toBe(
      "/src/pages/auth/login/login.html?volver=checkout"
    );
  });

  it("agrega el parámetro a una ruta que ya tiene query", () => {
    expect(conVolver("/login.html?x=1", "checkout")).toBe(
      "/login.html?x=1&volver=checkout"
    );
  });

  it("sin destino devuelve la ruta tal cual", () => {
    expect(conVolver("/src/pages/auth/login/login.html", null)).toBe(
      "/src/pages/auth/login/login.html"
    );
  });

  it("es reversible con resolverVolver", () => {
    const ruta = conVolver(`${BASE_BUILD}src/pages/auth/registro/registro.html`, "checkout");
    expect(resolverVolver(ruta.slice(ruta.indexOf("?")))).toBe("checkout");
  });
});

const ADMIN: SessionUser = { email: "admin@foodstore.com", role: Rol.ADMIN };
const CLIENTE: SessionUser = { email: "cliente@foodstore.demo", role: Rol.CLIENT };

describe("destinoTrasLogin", () => {
  it("cliente sin volver → directo a la carta para pedir", () => {
    expect(destinoTrasLogin(Rol.CLIENT, null)).toBe("carta");
  });

  it("cliente con volver → el destino", () => {
    expect(destinoTrasLogin(Rol.CLIENT, "checkout")).toBe("checkout");
  });

  it("admin con o sin volver → panel admin (el admin no compra)", () => {
    expect(destinoTrasLogin(Rol.ADMIN, "checkout")).toBe(Rol.ADMIN);
    expect(destinoTrasLogin(Rol.ADMIN, null)).toBe(Rol.ADMIN);
  });
});

describe("decidirAcceso", () => {
  describe("zona abierta", () => {
    it.each([
      ["sin sesión", null],
      ["cliente", CLIENTE],
      ["admin", ADMIN],
    ])("%s → se muestra", (_caso, sesion) => {
      expect(decidirAcceso("abierta", sesion, null)).toEqual({ tipo: "mostrar" });
    });
  });

  describe("zona auth", () => {
    it("sin sesión → se muestra (aunque haya volver)", () => {
      expect(decidirAcceso("auth", null, null)).toEqual({ tipo: "mostrar" });
      expect(decidirAcceso("auth", null, "checkout")).toEqual({ tipo: "mostrar" });
    });

    it("con sesión y sin volver → cliente a la carta, admin a su panel", () => {
      expect(decidirAcceso("auth", CLIENTE, null)).toEqual({ tipo: "redirigir", destino: "carta" });
      expect(decidirAcceso("auth", ADMIN, null)).toEqual({ tipo: "redirigir", destino: Rol.ADMIN });
    });

    it("cliente con volver → el destino", () => {
      expect(decidirAcceso("auth", CLIENTE, "checkout")).toEqual({ tipo: "redirigir", destino: "checkout" });
    });

    it("admin con volver → panel admin", () => {
      expect(decidirAcceso("auth", ADMIN, "checkout")).toEqual({ tipo: "redirigir", destino: Rol.ADMIN });
    });
  });

  describe("zonas protegidas (sin cambios respecto del guard original)", () => {
    it("sin sesión → login", () => {
      expect(decidirAcceso(Rol.ADMIN, null, null)).toEqual({ tipo: "redirigir", destino: "login" });
      expect(decidirAcceso(Rol.CLIENT, null, null)).toEqual({ tipo: "redirigir", destino: "login" });
    });

    it("rol equivocado → su propio home", () => {
      expect(decidirAcceso(Rol.ADMIN, CLIENTE, null)).toEqual({ tipo: "redirigir", destino: Rol.CLIENT });
      expect(decidirAcceso(Rol.CLIENT, ADMIN, null)).toEqual({ tipo: "redirigir", destino: Rol.ADMIN });
    });

    it("rol correcto → se muestra", () => {
      expect(decidirAcceso(Rol.ADMIN, ADMIN, null)).toEqual({ tipo: "mostrar" });
      expect(decidirAcceso(Rol.CLIENT, CLIENTE, null)).toEqual({ tipo: "mostrar" });
    });

    it("volver no afecta a las zonas protegidas", () => {
      expect(decidirAcceso(Rol.CLIENT, CLIENTE, "checkout")).toEqual({ tipo: "mostrar" });
      expect(decidirAcceso(Rol.ADMIN, null, "checkout")).toEqual({ tipo: "redirigir", destino: "login" });
    });
  });
});

describe("datosVolverAuth (enlace superior de login y registro)", () => {
  it("sin parámetro volver lleva a la carta principal", () => {
    expect(datosVolverAuth(resolverVolver(""))).toEqual({
      destino: "landing",
      texto: "Volver a la carta",
    });
  });

  it("con ?volver=checkout en lista blanca vuelve al pedido", () => {
    expect(datosVolverAuth(resolverVolver("?volver=checkout"))).toEqual({
      destino: "checkout",
      texto: "Volver al pedido",
    });
  });

  it.each(["?volver=admin", "?volver=https://evil.com", "?volver=//evil.com"])(
    "con %s fuera de lista blanca cae seguro en Volver a la carta",
    (search) => {
      expect(datosVolverAuth(resolverVolver(search))).toEqual({
        destino: "landing",
        texto: "Volver a la carta",
      });
    }
  );
});
