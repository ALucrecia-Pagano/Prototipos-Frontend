import { describe, expect, it } from "vitest";
import { CATALOGO, CATEGORIAS } from "../data/catalogo";
import { TARJETAS_CATEGORIAS } from "../data/apiladas";
import { BURGER, CATALOGO_PRUEBA, PAPAS } from "../test/catalogoPrueba";
import type { Categoria, Producto } from "../types/Producto";
import { formatearARS } from "./dinero";
import { armarTarjetasCategorias, textoOpciones } from "./categoriasApiladas";

const CATS: readonly Categoria[] = [
  { id: "hamburguesas", nombre: "Hamburguesas", acento: "guesas", frase: "f" },
  { id: "papas", nombre: "Papas", acento: "pas", frase: "f" },
  { id: "pizzas", nombre: "Pizzas", acento: "zzas", frase: "f" },
];

const BURGER_BARATA: Producto = { ...BURGER, id: "burger-barata", precioBase: 7000 };

describe("textoOpciones", () => {
  it("pluraliza y formatea el precio mínimo", () => {
    expect(textoOpciones(6, 13900)).toBe(`6 opciones desde ${formatearARS(13900)}`);
  });

  it("usa singular con una sola opción", () => {
    expect(textoOpciones(1, 5000)).toBe(`1 opción desde ${formatearARS(5000)}`);
  });
});

describe("armarTarjetasCategorias", () => {
  it("calcula cantidad y precio mínimo desde el catálogo, en el orden de la configuración", () => {
    const tarjetas = armarTarjetasCategorias(
      [
        { categoria: "papas", frase: "Papas de autor", insignia: "papas", tono: "pizarra" },
        { categoria: "hamburguesas", frase: "Burgers de autor", insignia: "burger", tono: "carbon" },
      ],
      CATS,
      [...CATALOGO_PRUEBA, BURGER_BARATA]
    );
    expect(tarjetas.map((t) => t.categoria.id)).toEqual(["papas", "hamburguesas"]);
    expect(tarjetas[1]).toMatchObject({ cantidad: 2, desde: 7000, frase: "Burgers de autor", tono: "carbon" });
    expect(tarjetas[1].insignia.id).toBe("burger");
    expect(tarjetas[0]).toMatchObject({ cantidad: 1, desde: PAPAS.precioBase });
  });

  it("numera 01/NN según las tarjetas que quedan y omite categorías sin productos", () => {
    const tarjetas = armarTarjetasCategorias(
      [
        { categoria: "pizzas", frase: "x", insignia: "nada", tono: "caramelo" },
        { categoria: "hamburguesas", frase: "x", insignia: "burger", tono: "carbon" },
        { categoria: "papas", frase: "x", insignia: "papas", tono: "pizarra" },
      ],
      CATS,
      CATALOGO_PRUEBA
    );
    expect(tarjetas.map((t) => t.numero)).toEqual(["01/02", "02/02"]);
  });

  it("si la insignia no está en la categoría usa el primer producto de esa categoría", () => {
    const [t] = armarTarjetasCategorias(
      [{ categoria: "hamburguesas", frase: "x", insignia: "papas", tono: "carbon" }],
      CATS,
      CATALOGO_PRUEBA
    );
    expect(t.insignia.id).toBe("burger");
  });
});

describe("TARJETAS_CATEGORIAS (carta real)", () => {
  const tarjetas = armarTarjetasCategorias(TARJETAS_CATEGORIAS, CATEGORIAS, CATALOGO);

  it("son las 6 categorías principales, en orden", () => {
    expect(tarjetas.map((t) => t.categoria.id)).toEqual([
      "combos",
      "hamburguesas",
      "pizzas",
      "para-compartir",
      "hot-dogs",
      "papas",
    ]);
    expect(tarjetas[0].numero).toBe("01/06");
    expect(tarjetas[5].numero).toBe("06/06");
  });

  it("cada insignia pertenece a su categoría y tiene foto", () => {
    for (const t of tarjetas) {
      expect(t.insignia.categoria, t.categoria.id).toBe(t.categoria.id);
      const config = TARJETAS_CATEGORIAS.find((c) => c.categoria === t.categoria.id);
      expect(t.insignia.id, t.categoria.id).toBe(config?.insignia);
    }
  });

  it("hamburguesas: 6 opciones desde el precio más bajo de la carta", () => {
    const burgers = CATALOGO.filter((p) => p.categoria === "hamburguesas");
    const t = tarjetas.find((x) => x.categoria.id === "hamburguesas");
    expect(t?.cantidad).toBe(burgers.length);
    expect(t?.desde).toBe(Math.min(...burgers.map((p) => p.precioBase + p.tamanios[0].precioExtra)));
  });
});
