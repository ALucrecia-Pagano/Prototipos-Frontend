import { describe, expect, it } from "vitest";
import type { Entrega } from "../types/Pedido";
import { erroresEntrega, esMesaValida, mesasDisponibles, resolverMesa, validarEntrega } from "./entrega";

describe("erroresEntrega (mensajes inline por campo)", () => {
  const deliveryOk: Entrega = {
    modo: "delivery",
    nombre: "Ana",
    telefono: "261 555-1234",
    direccion: "San Martín 1200",
    zona: "ciudad",
  };

  it("sin errores cuando los datos están completos", () => {
    expect(erroresEntrega(deliveryOk)).toEqual({});
    expect(erroresEntrega({ modo: "retiro", nombre: "Ana", telefono: "2615551234" })).toEqual({});
    expect(erroresEntrega({ modo: "local", nombre: "Ana", mesa: 12 })).toEqual({});
  });

  it("delivery vacío marca nombre, teléfono, dirección y zona con mensajes claros", () => {
    const e = erroresEntrega({ modo: "delivery", nombre: " ", telefono: "", direccion: "", zona: "" });
    expect(e.nombre).toBe("Contanos tu nombre.");
    expect(e.telefono).toBe("Dejanos un teléfono para avisarte.");
    expect(e.direccion).toBe("Indicá la dirección de entrega.");
    expect(e.zona).toBe("Elegí tu zona de entrega.");
  });

  it("distingue un teléfono vacío de uno mal escrito", () => {
    expect(erroresEntrega({ ...deliveryOk, telefono: "12ab" }).telefono).toBe(
      "Revisá el teléfono: solo números, con al menos 8 dígitos."
    );
    expect(erroresEntrega({ ...deliveryOk, telefono: "1234567" }).telefono).toBeDefined();
  });

  it("una zona inexistente es un error", () => {
    expect(erroresEntrega({ ...deliveryOk, zona: "cordoba" }).zona).toBeDefined();
  });

  it("retiro no pide dirección; local no pide teléfono, pero sí una mesa de 1 a 12", () => {
    expect(Object.keys(erroresEntrega({ modo: "retiro", nombre: "Ana", telefono: "" }))).toEqual(["telefono"]);
    expect(erroresEntrega({ modo: "local", nombre: "Ana", mesa: 13 })).toEqual({
      mesa: "Elegí tu mesa (del 1 al 12).",
    });
    expect(erroresEntrega({ modo: "local", nombre: "Ana", mesa: Number.NaN }).mesa).toBeDefined();
  });

  it("validarEntrega coincide con no tener errores", () => {
    const casos: Entrega[] = [
      deliveryOk,
      { ...deliveryOk, direccion: "" },
      { modo: "retiro", nombre: "", telefono: "2615551234" },
      { modo: "local", nombre: "Ana", mesa: 3 },
    ];
    for (const c of casos) expect(validarEntrega(c)).toBe(Object.keys(erroresEntrega(c)).length === 0);
  });
});

describe("resolverMesa", () => {
  it.each([
    ["?mesa=1", 1],
    ["?mesa=12", 12],
    ["?mesa=11", 11],
    ["mesa=7", 7],
    ["?foo=1&mesa=9&bar=2", 9],
  ])("%s → %i", (search, mesa) => {
    expect(resolverMesa(search)).toBe(mesa);
  });

  it.each([
    ["sin parámetro", ""],
    ["vacío", "?mesa="],
    ["cero", "?mesa=0"],
    ["mayor a 12", "?mesa=13"],
    ["la vieja mesa 40", "?mesa=40"],
    ["muy grande", "?mesa=400"],
    ["con letras", "?mesa=12abc"],
    ["negativo", "?mesa=-3"],
    ["con signo +", "?mesa=%2B5"],
    ["decimal", "?mesa=1.5"],
    ["decimal con coma", "?mesa=1,5"],
    ["espacios alrededor", "?mesa=%2012%20"],
    ["solo espacios", "?mesa=%20"],
    ["cero a la izquierda", "?mesa=07"],
    ["notación exponencial", "?mesa=1e1"],
    ["hexadecimal", "?mesa=0x10"],
  ])("rechaza %s (%s)", (_, search) => {
    expect(resolverMesa(search)).toBeNull();
  });
});

describe("mesasDisponibles (select del checkout)", () => {
  it("son las mesas 1 a 12, en orden", () => {
    expect(mesasDisponibles()).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
  });
});

describe("esMesaValida", () => {
  it("acepta enteros de 1 a 12", () => {
    expect(esMesaValida(1)).toBe(true);
    expect(esMesaValida(12)).toBe(true);
  });

  it("rechaza fuera de rango, decimales y no finitos", () => {
    for (const mesa of [0, 13, 40, -1, 2.5, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(esMesaValida(mesa), String(mesa)).toBe(false);
    }
  });
});

describe("validarEntrega", () => {
  const delivery: Entrega = {
    modo: "delivery",
    nombre: "Ana",
    telefono: "261 555-1234",
    direccion: "San Martín 100",
    zona: "ciudad",
  };

  it("delivery completo es válido", () => {
    expect(validarEntrega(delivery)).toBe(true);
  });

  it("delivery exige nombre, teléfono, dirección y una zona existente", () => {
    expect(validarEntrega({ ...delivery, nombre: "  " })).toBe(false);
    expect(validarEntrega({ ...delivery, telefono: "" })).toBe(false);
    expect(validarEntrega({ ...delivery, direccion: " " })).toBe(false);
    expect(validarEntrega({ ...delivery, zona: "cordoba" })).toBe(false);
  });

  it("el teléfono necesita al menos 8 dígitos (se ignoran espacios, guiones y +)", () => {
    expect(validarEntrega({ ...delivery, telefono: "+54 261 555-12" })).toBe(true);
    expect(validarEntrega({ ...delivery, telefono: "555-12" })).toBe(false);
    expect(validarEntrega({ ...delivery, telefono: "abcdefghij" })).toBe(false);
  });

  it("retiro pide nombre y teléfono, no dirección", () => {
    expect(validarEntrega({ modo: "retiro", nombre: "Ana", telefono: "2615551234" })).toBe(true);
    expect(validarEntrega({ modo: "retiro", nombre: "", telefono: "2615551234" })).toBe(false);
    expect(validarEntrega({ modo: "retiro", nombre: "Ana", telefono: "12" })).toBe(false);
  });

  it("local pide solo nombre y una mesa de 1 a 12", () => {
    expect(validarEntrega({ modo: "local", nombre: "Ana", mesa: 12 })).toBe(true);
    expect(validarEntrega({ modo: "local", nombre: "", mesa: 12 })).toBe(false);
    expect(validarEntrega({ modo: "local", nombre: "Ana", mesa: 0 })).toBe(false);
    expect(validarEntrega({ modo: "local", nombre: "Ana", mesa: 13 })).toBe(false);
    expect(validarEntrega({ modo: "local", nombre: "Ana", mesa: 3.5 })).toBe(false);
  });
});
