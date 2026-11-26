import { describe, expect, it } from "vitest";
import type { Producto } from "../types/Producto";
import { formatearARS, precioUnitario } from "./dinero";

// Intl en es-AR separa el signo con un espacio duro (U+00A0).
const NBSP = " ";

describe("formatearARS", () => {
  it("formatea pesos enteros con separador de miles y espacio duro", () => {
    expect(formatearARS(14900)).toBe(`$${NBSP}14.900`);
  });

  it("formatea montos chicos sin separador", () => {
    expect(formatearARS(900)).toBe(`$${NBSP}900`);
  });

  it("formatea cero", () => {
    expect(formatearARS(0)).toBe(`$${NBSP}0`);
  });

  it("no muestra centavos aunque reciba decimales", () => {
    expect(formatearARS(1234.4)).toBe(`$${NBSP}1.234`);
  });
});

const BURGER: Producto = {
  id: "burger",
  nombre: "Burger",
  descripcion: "x",
  categoria: "hamburguesas",
  precioBase: 13900,
  ingredientes: [],
  alergenos: [],
  etiquetas: [],
  tamanios: [
    { id: "simple", nombre: "Simple", precioExtra: 0 },
    { id: "doble", nombre: "Doble", precioExtra: 3200 },
  ],
  extras: [
    { id: "bacon", nombre: "Bacon", precio: 1800 },
    { id: "huevo", nombre: "Huevo", precio: 1000 },
  ],
  imagen: { id: "burger", alt: "" },
};

describe("precioUnitario", () => {
  it("tamaño base sin extras = precio base", () => {
    expect(precioUnitario(BURGER, "simple", [])).toBe(13900);
  });

  it("suma el extra del tamaño y cada extra elegido", () => {
    expect(precioUnitario(BURGER, "doble", ["bacon", "huevo"])).toBe(
      13900 + 3200 + 1800 + 1000
    );
  });

  it("un extra repetido se cobra una sola vez", () => {
    expect(precioUnitario(BURGER, "simple", ["bacon", "bacon"])).toBe(15700);
  });

  it("tamaño inexistente → null", () => {
    expect(precioUnitario(BURGER, "triple", [])).toBeNull();
  });

  it("extra inexistente → null", () => {
    expect(precioUnitario(BURGER, "simple", ["palta"])).toBeNull();
  });
});
