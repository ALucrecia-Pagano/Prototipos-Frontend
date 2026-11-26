import { describe, expect, it } from "vitest";
import type { ItemCarrito } from "../types/Carrito";
import { CATALOGO_PRUEBA } from "../test/catalogoPrueba";
import {
  CANTIDAD_MAXIMA,
  NOTA_MAXIMA,
  agregarItem,
  calcularEnvio,
  cambiarCantidad,
  crearLineaId,
  detallarItem,
  quitarItem,
  resumir,
  sanearItems,
} from "./carrito";

const burger = (extras: string[] = [], cantidad = 1, tamanio = "simple") => ({
  productoId: "burger",
  tamanioId: tamanio,
  extrasIds: extras,
  cantidad,
});

describe("crearLineaId", () => {
  it("combina producto, tamaño y extras", () => {
    expect(crearLineaId("burger", "doble", ["bacon"])).toBe("burger|doble|bacon");
  });

  it("ordena y deduplica los extras: mismo id en cualquier orden", () => {
    expect(crearLineaId("burger", "simple", ["huevo", "bacon", "huevo"])).toBe(
      crearLineaId("burger", "simple", ["bacon", "huevo"])
    );
  });

  it("sin extras deja el último segmento vacío", () => {
    expect(crearLineaId("papas", "porcion", [])).toBe("papas|porcion|");
  });
});

describe("agregarItem", () => {
  it("agrega una línea nueva con lineaId y extras normalizados", () => {
    const items = agregarItem([], burger(["huevo", "bacon"]));
    expect(items).toEqual([
      {
        lineaId: "burger|simple|bacon,huevo",
        productoId: "burger",
        tamanioId: "simple",
        extrasIds: ["bacon", "huevo"],
        cantidad: 1,
      },
    ]);
  });

  it("misma configuración dos veces suma cantidad", () => {
    const items = agregarItem(agregarItem([], burger([], 2)), burger([], 3));
    expect(items).toHaveLength(1);
    expect(items[0].cantidad).toBe(5);
  });

  it("extras en distinto orden = misma línea", () => {
    const items = agregarItem(agregarItem([], burger(["bacon", "huevo"])), burger(["huevo", "bacon"]));
    expect(items).toHaveLength(1);
    expect(items[0].cantidad).toBe(2);
  });

  it("distinta configuración crea otra línea", () => {
    const items = agregarItem(agregarItem([], burger()), burger([], 1, "doble"));
    expect(items.map((i) => i.lineaId)).toEqual(["burger|simple|", "burger|doble|"]);
  });

  it("la suma no pasa de 20", () => {
    const items = agregarItem(agregarItem([], burger([], 15)), burger([], 10));
    expect(items[0].cantidad).toBe(CANTIDAD_MAXIMA);
  });

  it("una cantidad inválida al agregar se lleva a 1…20", () => {
    expect(agregarItem([], burger([], 0))[0].cantidad).toBe(1);
    expect(agregarItem([], burger([], 99))[0].cantidad).toBe(20);
    expect(agregarItem([], burger([], 2.7))[0].cantidad).toBe(2);
  });

  it("guarda la nota recortada a 120 caracteres y sin espacios sobrantes", () => {
    const larga = "  " + "x".repeat(200) + "  ";
    const [item] = agregarItem([], { ...burger(), nota: larga });
    expect(item.nota).toHaveLength(NOTA_MAXIMA);
  });

  it("una nota vacía no se guarda", () => {
    const [item] = agregarItem([], { ...burger(), nota: "   " });
    expect(item).not.toHaveProperty("nota");
  });

  it("al sumar a una línea existente, una nota nueva reemplaza a la anterior y sin nota se conserva", () => {
    const conNota = agregarItem([], { ...burger(), nota: "sin cebolla" });
    expect(agregarItem(conNota, burger())[0].nota).toBe("sin cebolla");
    expect(agregarItem(conNota, { ...burger(), nota: "bien cocida" })[0].nota).toBe("bien cocida");
  });

  it("no modifica el arreglo recibido", () => {
    const original: ItemCarrito[] = agregarItem([], burger());
    agregarItem(original, burger());
    expect(original[0].cantidad).toBe(1);
  });
});

describe("cambiarCantidad", () => {
  const base = agregarItem(agregarItem([], burger()), { productoId: "papas", tamanioId: "porcion", extrasIds: [], cantidad: 1 });

  it("cambia la cantidad de la línea indicada", () => {
    expect(cambiarCantidad(base, "papas|porcion|", 4)[1].cantidad).toBe(4);
  });

  it("0 (o menos) quita la línea", () => {
    expect(cambiarCantidad(base, "burger|simple|", 0).map((i) => i.productoId)).toEqual(["papas"]);
    expect(cambiarCantidad(base, "burger|simple|", -3)).toHaveLength(1);
  });

  it("más de 20 queda en 20; decimales se truncan", () => {
    expect(cambiarCantidad(base, "burger|simple|", 50)[0].cantidad).toBe(20);
    expect(cambiarCantidad(base, "burger|simple|", 3.9)[0].cantidad).toBe(3);
  });

  it("NaN o línea inexistente no cambian nada", () => {
    expect(cambiarCantidad(base, "burger|simple|", Number.NaN)).toEqual(base);
    expect(cambiarCantidad(base, "otra|linea|", 5)).toEqual(base);
  });
});

describe("quitarItem", () => {
  it("devuelve los items restantes y lo quitado (para Deshacer)", () => {
    const items = agregarItem([], burger());
    const { items: resto, quitado } = quitarItem(items, "burger|simple|");
    expect(resto).toEqual([]);
    expect(quitado).toEqual(items[0]);
  });

  it("una línea inexistente devuelve null y no cambia nada", () => {
    const items = agregarItem([], burger());
    expect(quitarItem(items, "nada")).toEqual({ items, quitado: null });
  });
});

describe("calcularEnvio", () => {
  it("2.900 en delivery por debajo de 45.000", () => {
    expect(calcularEnvio(44999, "delivery")).toBe(2900);
  });

  it("0 desde 45.000", () => {
    expect(calcularEnvio(45000, "delivery")).toBe(0);
  });

  it("0 en retiro y en el local", () => {
    expect(calcularEnvio(10000, "retiro")).toBe(0);
    expect(calcularEnvio(10000, "local")).toBe(0);
  });

  it("0 con carrito vacío", () => {
    expect(calcularEnvio(0, "delivery")).toBe(0);
  });
});

describe("detallarItem", () => {
  it("resuelve producto, tamaño, extras y precios desde el catálogo", () => {
    const [item] = agregarItem([], burger(["bacon"], 2, "doble"));
    const detalle = detallarItem(item, CATALOGO_PRUEBA);
    expect(detalle?.producto.id).toBe("burger");
    expect(detalle?.tamanio.nombre).toBe("Doble");
    expect(detalle?.extras.map((e) => e.nombre)).toEqual(["Bacon"]);
    expect(detalle?.precioUnitario).toBe(15000);
    expect(detalle?.subtotal).toBe(30000);
  });

  it("devuelve null si el producto, tamaño o extra no existen", () => {
    const item = (productoId: string, tamanioId: string, extrasIds: string[]): ItemCarrito => ({
      lineaId: crearLineaId(productoId, tamanioId, extrasIds),
      productoId,
      tamanioId,
      extrasIds,
      cantidad: 1,
    });
    expect(detallarItem(item("pizza", "simple", []), CATALOGO_PRUEBA)).toBeNull();
    expect(detallarItem(item("burger", "triple", []), CATALOGO_PRUEBA)).toBeNull();
    expect(detallarItem(item("burger", "simple", ["palta"]), CATALOGO_PRUEBA)).toBeNull();
  });
});

describe("resumir", () => {
  const items = agregarItem(
    agregarItem([], burger(["bacon"], 2)),
    { productoId: "papas", tamanioId: "porcion", extrasIds: [], cantidad: 3 }
  );

  it("calcula cantidad, subtotal, envío y total en delivery", () => {
    // 2 × 12.000 + 3 × 5.000 = 39.000
    expect(resumir(items, CATALOGO_PRUEBA, "delivery")).toEqual({
      cantidadTotal: 5,
      subtotal: 39000,
      envio: 2900,
      faltaParaEnvioGratis: 6000,
      total: 41900,
    });
  });

  it("desde 45.000 el envío es gratis y no falta nada", () => {
    const mas = cambiarCantidad(items, "papas|porcion|", 5); // 24.000 + 25.000
    expect(resumir(mas, CATALOGO_PRUEBA, "delivery")).toMatchObject({
      subtotal: 49000,
      envio: 0,
      faltaParaEnvioGratis: 0,
      total: 49000,
    });
  });

  it("en retiro o en el local no hay envío ni monto faltante", () => {
    for (const modo of ["retiro", "local"] as const) {
      expect(resumir(items, CATALOGO_PRUEBA, modo)).toMatchObject({
        envio: 0,
        faltaParaEnvioGratis: 0,
        total: 39000,
      });
    }
  });

  it("carrito vacío: todo en cero salvo lo que falta para el envío gratis", () => {
    expect(resumir([], CATALOGO_PRUEBA, "delivery")).toEqual({
      cantidadTotal: 0,
      subtotal: 0,
      envio: 0,
      faltaParaEnvioGratis: 45000,
      total: 0,
    });
  });

  it("ignora líneas que ya no existen en el catálogo", () => {
    const conFantasma: ItemCarrito[] = [
      ...items,
      { lineaId: "x|y|", productoId: "x", tamanioId: "y", extrasIds: [], cantidad: 4 },
    ];
    expect(resumir(conFantasma, CATALOGO_PRUEBA, "retiro").cantidadTotal).toBe(5);
  });
});

describe("sanearItems", () => {
  it("descarta lo que no tiene forma de item", () => {
    expect(sanearItems([null, 3, "x", {}, { productoId: "burger" }], CATALOGO_PRUEBA)).toEqual([]);
  });

  it("descarta productos, tamaños o extras inexistentes", () => {
    const crudos = [
      { productoId: "pizza", tamanioId: "simple", extrasIds: [], cantidad: 1 },
      { productoId: "burger", tamanioId: "triple", extrasIds: [], cantidad: 1 },
      { productoId: "burger", tamanioId: "simple", extrasIds: ["palta"], cantidad: 1 },
      { productoId: "papas", tamanioId: "porcion", extrasIds: [], cantidad: 1 },
    ];
    expect(sanearItems(crudos, CATALOGO_PRUEBA).map((i) => i.productoId)).toEqual(["papas"]);
  });

  it("limita cantidades, recalcula el lineaId y une líneas repetidas", () => {
    const crudos = [
      { lineaId: "trucho", productoId: "burger", tamanioId: "simple", extrasIds: ["huevo", "bacon"], cantidad: 500 },
      { productoId: "burger", tamanioId: "simple", extrasIds: ["bacon", "huevo"], cantidad: 2 },
      { productoId: "papas", tamanioId: "porcion", extrasIds: [], cantidad: 0 },
    ];
    expect(sanearItems(crudos, CATALOGO_PRUEBA)).toEqual([
      {
        lineaId: "burger|simple|bacon,huevo",
        productoId: "burger",
        tamanioId: "simple",
        extrasIds: ["bacon", "huevo"],
        cantidad: 20,
      },
      { lineaId: "papas|porcion|", productoId: "papas", tamanioId: "porcion", extrasIds: [], cantidad: 1 },
    ]);
  });

  it("descarta extras que no son strings y notas que no son texto", () => {
    const crudos = [
      { productoId: "burger", tamanioId: "simple", extrasIds: [1], cantidad: 1 },
      { productoId: "papas", tamanioId: "porcion", extrasIds: [], cantidad: 1, nota: 42 },
    ];
    expect(sanearItems(crudos, CATALOGO_PRUEBA)).toEqual([
      { lineaId: "papas|porcion|", productoId: "papas", tamanioId: "porcion", extrasIds: [], cantidad: 1 },
    ]);
  });
});
