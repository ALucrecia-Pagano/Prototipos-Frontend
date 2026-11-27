import { describe, expect, it } from "vitest";
import { CATALOGO, CATEGORIAS, buscarProducto, productosDeCategoria, destacados } from "./catalogo";
import { LOCAL } from "./local";

describe("CATALOGO", () => {
  it("tiene 34 productos tras sumar las bombas de papa a la carta", () => {
    expect(CATALOGO).toHaveLength(34);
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
      "hotdog-clasico",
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

  it("la Fugazzeta con champiñones sigue en la carta con el mismo id, fuera de la rueda", () => {
    const fugazzeta = buscarProducto("fugazzeta");
    expect(fugazzeta?.nombre).toBe("Fugazzeta con champiñones");
    expect(fugazzeta?.acento).toBe("champiñones");
    expect(fugazzeta?.ingredientes).toEqual(
      expect.arrayContaining(["muzzarella", "cebolla", "champiñones salteados"])
    );
    expect(fugazzeta?.destacado).toBeUndefined();
  });

  it("no hay bebidas con alcohol ni nombres de cócteles (D16)", () => {
    const textosBebidas = productosDeCategoria("bebidas")
      .flatMap((p) => [p.nombre, p.descripcion, p.linea ?? "", ...p.ingredientes])
      .join(" | ")
      .toLowerCase();
    expect(textosBebidas).not.toMatch(
      /cerveza|vino|fernet|malbec|mojito|piña colada|pina colada|daiquiri|caipiri|cóctel|coctel|ron\b|vodka|gin\b/
    );
  });

  it("mantiene tono de cocina de autor sin superlativos vacíos", () => {
    const textos = CATALOGO.flatMap((p) => [p.nombre, p.descripcion]).join(" | ");
    expect(textos).not.toMatch(/delicios[oa]s?|el mejor|la mejor|los mejores|las mejores/i);
  });

  it("buscarProducto devuelve undefined para un id inexistente", () => {
    expect(buscarProducto("no-existe")).toBeUndefined();
  });
});

describe("cambios de carta con las fotos nuevas (D24)", () => {
  const ids = (categoria: Parameters<typeof productosDeCategoria>[0]): string[] =>
    productosDeCategoria(categoria).map((p) => p.id);

  it("Combos es la primera categoría y 'Para compartir' reemplaza a Nachos", () => {
    expect(CATEGORIAS[0]).toMatchObject({ id: "combos", nombre: "Combos" });
    const compartir = CATEGORIAS.find((c) => c.id === "para-compartir");
    expect(compartir?.nombre).toBe("Para compartir");
    expect(compartir?.acento).toBe("compartir");
    expect(CATEGORIAS.map((c) => c.id)).not.toContain("nachos");
  });

  it("se eliminó cuyana y se conservan brasa-picante y doble-malbec; se suma La Vegana diferenciada de La Huerta", () => {
    expect(buscarProducto("cuyana")).toBeUndefined();
    expect(buscarProducto("brasa-picante")?.imagen.id).toBe("brasa-picante");
    expect(buscarProducto("doble-malbec")?.imagen.id).toBe("doble-malbec");

    const vegana = buscarProducto("vegana");
    expect(vegana?.nombre).toBe("La Vegana");
    expect(vegana?.categoria).toBe("hamburguesas");
    expect(vegana?.imagen.id).toBe("vegana");
    expect(vegana?.etiquetas).toContain("vegana");
    expect(vegana?.etiquetas).not.toContain("veggie");
    expect(vegana?.ingredientes).toEqual(
      expect.arrayContaining([
        "medallón de tempeh grillado",
        "pan integral con semillas",
        "tomate",
        "pepinillos",
        "mix de hojas",
        "mayonesa vegetal",
        "papas fritas",
        "chucrut",
        "salsa de tomate ahumada",
      ])
    );

    const huerta = buscarProducto("huerta");
    expect(huerta?.etiquetas).toContain("veggie");
    expect(huerta?.etiquetas).not.toContain("vegana");
  });

  it("la nueva categoría 'Dips' va después de 'Para compartir' con provoleta, hummus y tabla de quesos", () => {
    const ordenCategorias = CATEGORIAS.map((c) => c.id);
    const idxCompartir = ordenCategorias.indexOf("para-compartir");
    const idxDips = ordenCategorias.indexOf("dips");
    expect(idxCompartir).toBeGreaterThanOrEqual(0);
    expect(idxDips).toBe(idxCompartir + 1);
    expect(CATEGORIAS[idxDips]?.nombre).toBe("Dips");

    expect(ids("para-compartir")).toEqual(["nachos-cheddar", "nachos-cargados", "pollo-frito", "bombas-papa"]);
    expect(ids("dips")).toEqual(["provoleta", "hummus", "tabla-quesos"]);

    const tamaniosRef = buscarProducto("nachos-cheddar")?.tamanios;
    const provoleta = buscarProducto("provoleta");
    expect(provoleta?.nombre).toBe("Provoleta grillada");
    expect(provoleta?.categoria).toBe("dips");
    expect(provoleta?.imagen.id).toBe("provoleta");
    expect(provoleta?.tamanios).toEqual(tamaniosRef);
    expect(provoleta?.ingredientes).toEqual(
      expect.arrayContaining(["provoleta", "tomates confitados", "romero fresco", "pan tostado"])
    );

    const hummus = buscarProducto("hummus");
    expect(hummus?.nombre).toBe("Hummus de garbanzos");
    expect(hummus?.categoria).toBe("dips");
    expect(hummus?.imagen.id).toBe("hummus");
    expect(hummus?.tamanios).toEqual(tamaniosRef);
    expect(hummus?.ingredientes).toEqual(
      expect.arrayContaining(["garbanzos", "pimentón ahumado", "aceite de oliva", "garbanzos enteros"])
    );

    const tabla = buscarProducto("tabla-quesos");
    expect(tabla?.nombre).toBe("Tabla de quesos");
    expect(tabla?.categoria).toBe("dips");
    expect(tabla?.imagen.id).toBe("tabla-quesos");
    expect(tabla?.tamanios).toEqual(tamaniosRef);
    expect(tabla?.ingredientes).toEqual(
      expect.arrayContaining(["danbo", "queso azul", "pategrás", "pan de campo tostado"])
    );
  });

  it("hotdog-aleman conserva el id y pasa a 'Hot dog cheddar y bacon'", () => {
    const hotdog = buscarProducto("hotdog-aleman");
    expect(hotdog?.nombre).toBe("Hot dog cheddar y bacon");
    expect(hotdog?.imagen.id).toBe("hotdog-aleman");
    expect(hotdog?.ingredientes).toEqual(
      expect.arrayContaining(["cheddar fundido", "bacon crocante", "salsa de la casa"])
    );
  });

  it("Bebidas suma la línea 'Jugos de autor' (tamaño único, jugos naturales, sin alcohol)", () => {
    const jugosIds = ["drink-pina", "drink-mojito", "drink-frutos-rojos"] as const;
    const nombres = jugosIds.map((id) => buscarProducto(id)?.nombre);
    expect(nombres).toEqual(["Ananá y coco", "Lima, pepino y menta", "Frutos rojos y pitaya"]);
    for (const id of jugosIds) {
      const jugo = buscarProducto(id);
      expect(jugo?.categoria, id).toBe("bebidas");
      expect(jugo?.imagen.id, id).toBe(id);
      expect(jugo?.tamanios, id).toHaveLength(1);
      expect(jugo?.tamanios[0].id, id).toBe("unico");
      expect(jugo?.linea, id).toContain("Jugos de autor");
      expect(jugo?.linea?.toLowerCase(), id).toContain("jugos naturales, sin alcohol");
    }
  });

  it("el pollo frito usa los tamaños de los nachos y su propia foto", () => {
    const pollo = buscarProducto("pollo-frito");
    expect(pollo?.nombre).toBe("Pollo frito crocante");
    expect(pollo?.ingredientes).toContain("salsa barbacoa");
    expect(pollo?.imagen.id).toBe("pollo-frito");
    expect(pollo?.tamanios).toEqual(buscarProducto("nachos-cheddar")?.tamanios);
  });

  it("el hot dog crispy pasa a ser el Hot dog clásico (id nuevo, en la rueda)", () => {
    expect(buscarProducto("hotdog-crispy")).toBeUndefined();
    const hotdog = buscarProducto("hotdog-clasico");
    expect(hotdog?.nombre).toBe("Hot dog clásico");
    expect(hotdog?.imagen.id).toBe("hotdog-clasico");
    expect(hotdog?.ingredientes).toEqual(
      expect.arrayContaining(["salchicha grillada", "mostaza", "lechuga", "jalapeño"])
    );
    expect(hotdog?.destacado?.orden).toBe(4);
  });

  it("el volcán pasa a ser de chocolate con helado (id nuevo)", () => {
    expect(buscarProducto("volcan-ddl")).toBeUndefined();
    const volcan = buscarProducto("volcan-chocolate");
    expect(volcan?.nombre).toBe("Volcán de chocolate con helado");
    expect(volcan?.imagen.id).toBe("volcan-chocolate");
    expect(volcan?.categoria).toBe("postres");
  });

  it("papas-clasicas es la primera de Papas, con tamaños chica/mediana/grande, menor precio y extras opcionales", () => {
    const papasCat = productosDeCategoria("papas");
    expect(papasCat[0]?.id).toBe("papas-clasicas");

    const clasicas = buscarProducto("papas-clasicas");
    expect(clasicas?.nombre).toBe("Papas fritas clásicas");
    expect(clasicas?.acento).toBe("clásicas");
    expect(clasicas?.imagen.id).toBe("papas-clasicas");
    expect(clasicas?.tamanios.map((t) => t.id)).toEqual(["chica", "mediana", "grande"]);
    expect(clasicas?.extras.map((e) => e.id)).toEqual(["cheddar", "bacon", "alioli"]);
    expect(clasicas?.ingredientes).toEqual(
      expect.arrayContaining(["papas bastón cortadas en casa", "sal marina"])
    );

    const otrasPapas = papasCat.filter((p) => p.id !== "papas-clasicas");
    for (const otra of otrasPapas) {
      expect(clasicas?.precioBase, otra.id).toBeLessThan(otra.precioBase);
    }
  });

  it("papas-rusticas conserva el id pero ahora son Papas cargadas (ya no veggie)", () => {
    const papas = buscarProducto("papas-rusticas");
    expect(papas?.nombre).toBe("Papas cargadas");
    expect(papas?.ingredientes).toEqual(expect.arrayContaining(["cheddar fundido", "carne picada"]));
    expect(papas?.etiquetas).not.toContain("veggie");
  });

  it("la gaseosa se divide en cola y lima-limón, cada una con su foto", () => {
    expect(buscarProducto("gaseosa")).toMatchObject({ nombre: "Gaseosa cola", imagen: { id: "gaseosa" } });
    expect(buscarProducto("gaseosa-lima")).toMatchObject({
      nombre: "Gaseosa lima-limón",
      imagen: { id: "gaseosa-lima" },
      categoria: "bebidas",
    });
  });

  it("ningún texto de la carta nombra marcas reales", () => {
    const textos = [
      ...CATEGORIAS.flatMap((c) => [c.nombre, c.frase]),
      ...CATALOGO.flatMap((p) => [p.nombre, p.descripcion, p.imagen.alt, ...p.ingredientes]),
    ].join(" | ");
    expect(textos).not.toMatch(/coca|sprite|pepsi|fanta|seven ?up|7 ?up|schweppes/i);
  });

  it("'Para compartir' suma Bombas de papa en 6 y 12 unidades, con su foto", () => {
    const bombas = buscarProducto("bombas-papa");
    expect(bombas).toMatchObject({
      nombre: "Bombas de papa",
      categoria: "para-compartir",
      imagen: { id: "bombas-papa" },
    });
    expect(bombas?.descripcion).toMatch(/puré/i);
    expect(bombas?.descripcion).toMatch(/muzzarella/i);
    expect(bombas?.descripcion).toMatch(/panko/i);
    expect(bombas?.descripcion).toMatch(/pimentón ahumado/i);
    expect(bombas?.imagen.alt).toMatch(/bombas de papa/i);
    expect(bombas?.tamanios.map((t) => [t.id, t.nombre])).toEqual([
      ["6u", "6 unidades"],
      ["12u", "12 unidades"],
    ]);
    expect(bombas?.tamanios[1].precioExtra).toBeGreaterThan(0);
    expect(bombas?.alergenos).toEqual(expect.arrayContaining(["gluten", "lacteos", "huevo"]));
  });

  // Lo que incluye cada combo según la opción elegida, para comparar con la suma de las partes.
  // La malteada no está suelta en la carta: se valúa como el jugo de autor más barato.
  const MALTEADA_REF = "drink-mojito";
  const PARTES: Record<
    string,
    Record<string, readonly [productoId: string, tamanioId: string, cantidad: number][]>
  > = {
    "combo-pareja": {
      unico: [
        ["smash-clasica", "simple", 2],
        ["papas-clasicas", "mediana", 1],
        ["bombas-papa", "6u", 1],
        ["gaseosa", "500ml", 2],
      ],
    },
    "combo-familiar": {
      gaseosas: [
        ["smash-clasica", "simple", 3],
        ["papas-clasicas", "grande", 2],
        ["gaseosa", "500ml", 3],
      ],
      malteadas: [
        ["smash-clasica", "simple", 3],
        ["papas-clasicas", "grande", 2],
        [MALTEADA_REF, "unico", 3],
      ],
    },
  };

  const precioDe = (productoId: string, tamanioId: string): number => {
    const p = buscarProducto(productoId);
    const t = p?.tamanios.find((x) => x.id === tamanioId);
    if (!p || !t) throw new Error(`No existe ${productoId}/${tamanioId}`);
    return p.precioBase + t.precioExtra;
  };

  it("Combos queda con Combo para dos y Combo familiar, sin extras", () => {
    expect(buscarProducto("combo-veggie")).toBeUndefined();
    expect(ids("combos")).toEqual(["combo-pareja", "combo-familiar"]);
    expect(productosDeCategoria("combos").map((p) => p.nombre)).toEqual([
      "Combo para dos",
      "Combo familiar",
    ]);
    for (const combo of productosDeCategoria("combos")) {
      expect(combo.imagen.id, combo.id).toBe(combo.id);
      expect(combo.extras, combo.id).toEqual([]);
      expect(combo.descripcion.length, combo.id).toBeGreaterThan(20);
    }
  });

  it("Combo para dos: 2 Clásicas Smash, papas clásicas medianas, 6 bombas de papa y 2 gaseosas, sin opciones", () => {
    const pareja = buscarProducto("combo-pareja");
    expect(pareja?.tamanios.map((t) => t.id)).toEqual(["unico"]);
    expect(pareja?.ingredientes).toEqual([
      "2 hamburguesas Clásica Smash",
      "papas fritas clásicas medianas",
      "6 bombas de papa",
      "2 gaseosas de 500 ml",
    ]);
    expect(pareja?.descripcion).toMatch(/bombas de papa/i);
  });

  it("Combo familiar es para 3: 3 Clásicas Smash, 2 papas grandes y 3 bebidas a elegir entre gaseosas y malteadas", () => {
    const familiar = buscarProducto("combo-familiar");
    expect(familiar?.tamanios.map((t) => t.id)).toEqual(["gaseosas", "malteadas"]);
    expect(familiar?.ingredientes).toEqual([
      "3 hamburguesas Clásica Smash",
      "2 papas fritas clásicas grandes",
      "3 gaseosas de 500 ml o 3 malteadas",
    ]);
    expect(familiar?.descripcion).toMatch(/tres/i);
    expect(familiar?.descripcion).not.toMatch(/cuatro/i);
    expect(familiar?.imagen.alt).toMatch(/tres hamburguesas/i);
  });

  it.each(Object.entries(PARTES))("%s cuesta menos que la suma de sus partes en cada opción", (id, variantes) => {
    expect(Object.keys(variantes)).toEqual(buscarProducto(id)?.tamanios.map((t) => t.id));
    for (const [opcionId, partes] of Object.entries(variantes)) {
      const suma = partes.reduce((total, [p, t, n]) => total + precioDe(p, t) * n, 0);
      expect(precioDe(id, opcionId), `${id}/${opcionId}`).toBeLessThan(suma);
    }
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
