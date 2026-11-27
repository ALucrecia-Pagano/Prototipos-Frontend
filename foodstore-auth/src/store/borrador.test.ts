import { describe, expect, it } from "vitest";
import { FORMULARIO_VACIO } from "../domain/checkout";
import { guardarBorrador, leerBorrador, olvidarBorrador } from "./borrador";
import { CLAVES, crearStorageMemoria } from "./persistencia";

describe("borrador del checkout (sessionStorage)", () => {
  it("guarda y lee el formulario en fs:checkout:borrador:v1", () => {
    const s = crearStorageMemoria();
    const f = { ...FORMULARIO_VACIO, nombre: "Ana", telefono: "2615551234" };
    guardarBorrador(s, f);
    expect(CLAVES.borrador).toBe("fs:checkout:borrador:v1");
    expect(s.getItem(CLAVES.borrador)).not.toBeNull();
    expect(leerBorrador(s)).toEqual(f);
  });

  it("sin borrador o con basura devuelve null", () => {
    const s = crearStorageMemoria();
    expect(leerBorrador(s)).toBeNull();
    s.setItem(CLAVES.borrador, "{no es json");
    expect(leerBorrador(s)).toBeNull();
    s.setItem(CLAVES.borrador, JSON.stringify({ modo: "dron" }));
    expect(leerBorrador(s)).toBeNull();
  });

  it("olvidarBorrador lo borra", () => {
    const s = crearStorageMemoria();
    guardarBorrador(s, FORMULARIO_VACIO);
    olvidarBorrador(s);
    expect(leerBorrador(s)).toBeNull();
  });
});
