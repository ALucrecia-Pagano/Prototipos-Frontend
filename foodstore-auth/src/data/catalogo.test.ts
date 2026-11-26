import { describe, expect, it } from "vitest";
import { CATALOGO, CATEGORIAS, buscarProducto, productosDeCategoria, destacados } from "./catalogo";
import { LOCAL } from "./local";

describe("CATALOGO", () => {
  it("tiene 22 productos (21 del plan + Especial de la casa)", () => {
    expect(CATALOGO).toHaveLength(22);
  });

  it("los ids son únicos", () => {
    const ids = CATALOGO.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("cada producto pertenece a una categoría existente", () => {
    const categorias = new Set(CATEGORIAS.map((c) => c.id));
    for (const p of CATALOGO) expect(categorias.has(p.categoria), p.id).toBe(true);
  });

  it("todas las categorías tienen al menos un producto", () => {
    for (const c of CATEGORIAS) expect(productosDeCategoria(c.id).length, c.id).toBeGreaterThan(0);
  });

  it("la categoría de hot dogs se llama 'Hot dogs' (D11)", () => {
    expect(CATEGORIAS.find((c) => c.id === "hot-dogs")?.nombre).toBe("Hot dogs");
  });

  it("el acento de cada nombre está contenido en el nombre", () => {
    for (const p of CATALOGO) if (p.acento) expect(p.nombre, p.id).toContain(p.acento);
    for (const c of CATEGORIAS) expect(c.nombre, c.id).toContain(c.acento);
  });

  it("precios enteros positivos; el primer tamaño no suma; ids de tamaños y extras únicos", () => {
    for (const p of CATALOGO) {
      expect(Number.isInteger(p.precioBase) && p.precioBase > 0, p.id).toBe(true);
      expect(p.tamanios[0].precioExtra, p.id).toBe(0);
      const tamanios = p.tamanios.map((t) => t.id);
      const extras = p.extras.map((e) => e.id);
      expect(new Set(tamanios).size, p.id).toBe(tamanios.length);
      expect(new Set(extras).size, p.id).toBe(extras.length);
      for (const e of p.extras) expect(Number.isInteger(e.precio) && e.precio > 0, e.id).toBe(true);
    }
  });

  it("cada producto tiene texto alternativo para su imagen", () => {
    for (const p of CATALOGO) expect(p.imagen.alt.length, p.id).toBeGreaterThan(10);
  });

  it("hay 6 destacados con orden 1…6, de categorías mezcladas", () => {
    const rueda = destacados();
    expect(rueda.map((p) => p.destacado?.orden)).toEqual([1, 2, 3, 4, 5, 6]);
    expect(rueda.map((p) => p.id)).toEqual([
      "smash-clasica",
      "especial-casa",
      "nachos-cargados",
      "hotdog-crispy",
      "ahumada",
      "papas-cheddar-bacon",
    ]);
  });

  it("La Ahumada lleva huevo frito y declara huevo como alérgeno (D23)", () => {
    const ahumada = buscarProducto("ahumada");
    expect(ahumada?.ingredientes).toContain("huevo frito");
    expect(ahumada?.alergenos).toContain("huevo");
  });

  it("Especial de la casa es la pizza de la rueda, con acento 'de la casa' (D23)", () => {
    const especial = buscarProducto("especial-casa");
    expect(especial?.nombre).toBe("Especial de la casa");
    expect(especial?.acento).toBe("de la casa");
    expect(especial?.categoria).toBe("pizzas");
    expect(especial?.ingredientes).toEqual(
      expect.arrayContaining(["pepperoni", "champiñones", "cebolla morada", "muzzarella"])
    );
  });

  it("la Fugazzeta rellena sigue en la carta, fuera de la rueda", () => {
    const fugazzeta = buscarProducto("fugazzeta");
    expect(fugazzeta?.nombre).toBe("Fugazzeta rellena");
    expect(fugazzeta?.destacado).toBeUndefined();
  });

  it("no hay bebidas con alcohol (D16)", () => {
    const bebidas = productosDeCategoria("bebidas").map((p) => p.nombre.toLowerCase());
    for (const b of bebidas) expect(b).not.toMatch(/cerveza|vino|fernet|malbec/);
  });

  it("buscarProducto devuelve undefined para un id inexistente", () => {
    expect(buscarProducto("no-existe")).toBeUndefined();
  });
});

describe("LOCAL", () => {
  it("envío de $ 2.900, gratis desde $ 45.000", () => {
    expect(LOCAL.envio).toEqual({ costo: 2900, gratisDesde: 45000 });
  });

  it("mesas de la 1 a la 40 (D19)", () => {
    expect(LOCAL.mesas).toEqual({ min: 1, max: 40 });
  });

  it("zonas de delivery con ids únicos, incluida Ciudad de Mendoza", () => {
    const ids = LOCAL.zonas.map((z) => z.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toEqual(["ciudad", "godoy-cruz", "guaymallen", "las-heras"]);
  });

  it("el email usa el dominio ficticio .demo", () => {
    expect(LOCAL.email.endsWith(".demo")).toBe(true);
  });
});
