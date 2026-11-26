import { describe, expect, it } from "vitest";
import type { Entrega } from "../types/Pedido";
import { esMesaValida, resolverMesa, validarEntrega } from "./entrega";

describe("resolverMesa", () => {
  it.each([
    ["?mesa=1", 1],
    ["?mesa=12", 12],
    ["?mesa=40", 40],
    ["mesa=7", 7],
    ["?foo=1&mesa=23&bar=2", 23],
  ])("%s → %i", (search, mesa) => {
    expect(resolverMesa(search)).toBe(mesa);
  });

  it.each([
    ["sin parámetro", ""],
    ["vacío", "?mesa="],
    ["cero", "?mesa=0"],
    ["mayor a 40", "?mesa=41"],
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

describe("esMesaValida", () => {
  it("acepta enteros de 1 a 40", () => {
    expect(esMesaValida(1)).toBe(true);
    expect(esMesaValida(40)).toBe(true);
  });

  it("rechaza fuera de rango, decimales y no finitos", () => {
    for (const mesa of [0, 41, -1, 2.5, Number.NaN, Number.POSITIVE_INFINITY]) {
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

  it("local pide solo nombre y una mesa de 1 a 40", () => {
    expect(validarEntrega({ modo: "local", nombre: "Ana", mesa: 12 })).toBe(true);
    expect(validarEntrega({ modo: "local", nombre: "", mesa: 12 })).toBe(false);
    expect(validarEntrega({ modo: "local", nombre: "Ana", mesa: 0 })).toBe(false);
    expect(validarEntrega({ modo: "local", nombre: "Ana", mesa: 41 })).toBe(false);
    expect(validarEntrega({ modo: "local", nombre: "Ana", mesa: 3.5 })).toBe(false);
  });
});
