import { describe, expect, it } from "vitest";
import { CATALOGO, destacados } from "../data/catalogo";
import {
  PLACEHOLDER_PRODUCTO,
  crearResolverImagenes,
  tieneFoto,
  urlIngrediente,
  urlProducto,
} from "./imagenes";

describe("crearResolverImagenes", () => {
  const resolver = crearResolverImagenes({
    archivos: { "./productos/a.webp": "/a.webp", "./productos/b.webp": "/b.webp" },
    alias: { x: "b", a: "c" },
    placeholder: "/ph.svg",
  });

  it("resuelve por nombre de archivo", () => {
    expect(resolver.url("b")).toBe("/b.webp");
  });

  it("un alias apunta a otro archivo", () => {
    expect(resolver.url("x")).toBe("/b.webp");
  });

  it("un alias tapa al archivo del mismo nombre (si el alias no existe, placeholder)", () => {
    expect(resolver.url("a")).toBe("/ph.svg");
    expect(resolver.tiene("a")).toBe(false);
  });

  it("sin archivo → placeholder", () => {
    expect(resolver.url("zzz")).toBe("/ph.svg");
    expect(resolver.tiene("zzz")).toBe(false);
    expect(resolver.tiene("b")).toBe(true);
  });

  it("sin placeholder, lo que falta es null", () => {
    const sinPh = crearResolverImagenes({ archivos: {}, alias: {}, placeholder: null });
    expect(sinPh.url("a")).toBeNull();
  });
});

describe("imágenes de productos (D23)", () => {
  it("los 6 de la rueda tienen foto real", () => {
    for (const p of destacados()) {
      expect(tieneFoto(p.imagen.id), p.id).toBe(true);
      expect(urlProducto(p.imagen.id), p.id).toMatch(/\.webp$/);
    }
  });

  it.each([
    ["smash-clasica", "smash-clasica.webp"],
    ["ahumada", "ahumada.webp"],
    ["especial-casa", "especial-casa.webp"],
    ["nachos-cargados", "nachos-cargados.webp"],
    ["hotdog-clasico", "hotdog-clasico.webp"],
    ["papas-cheddar-bacon", "papas-cheddar-bacon.webp"],
  ])("%s → %s", (id, archivo) => {
    expect(urlProducto(id).endsWith(`/${archivo}`)).toBe(true);
  });

  it("la Fugazzeta con champiñones resuelve a fugazzeta.webp", () => {
    expect(tieneFoto("fugazzeta")).toBe(true);
    expect(urlProducto("fugazzeta").endsWith("/fugazzeta.webp")).toBe(true);
  });

  it.each([
    "brasa-picante",
    "doble-malbec",
    "vegana",
    "nachos-cheddar",
    "pollo-frito",
    "provoleta",
    "tabla-quesos",
    "hummus",
    "huerta",
    "muzza-casa",
    "napo-albahaca",
    "hotdog-aleman",
    "papas-clasicas",
    "papas-rusticas",
    "batatas-alioli",
    "volcan-chocolate",
    "brownie-helado",
    "limonada",
    "gaseosa",
    "gaseosa-lima",
    "agua",
    "drink-pina",
    "drink-mojito",
    "drink-frutos-rojos",
    "combo-pareja",
    "combo-familiar",
    "bombas-papa",
  ])("%s tiene su foto real en webp", (id) => {
    expect(tieneFoto(id)).toBe(true);
    expect(urlProducto(id).endsWith(`/${id}.webp`)).toBe(true);
  });

  it("los nombres viejos de archivo ya no existen (renombrados con git mv)", () => {
    expect(tieneFoto("hotdog-crispy")).toBe(false);
    expect(tieneFoto("volcan-ddl")).toBe(false);
  });

  it("cada producto apunta a una imagen con su mismo id", () => {
    for (const p of CATALOGO) expect(p.imagen.id, p.id).toBe(p.id);
  });

  it("productos sin foto: 0 (ningún producto del catálogo usa placeholder)", () => {
    const sinFoto = CATALOGO.filter((p) => !tieneFoto(p.imagen.id));
    expect(sinFoto).toHaveLength(0);
    expect(PLACEHOLDER_PRODUCTO).toMatch(/^data:image\/svg\+xml|placeholder\.svg$/);
  });

  it("los recortes de ingredientes reales resuelven a webp y los inexistentes devuelven null", () => {
    for (const id of ["albahaca", "aji", "ajo-dientes", "ajo-cabeza", "hoja-albahaca"]) {
      expect(urlIngrediente(id), id).toMatch(/\.webp$/);
    }
    expect(urlIngrediente("bacon")).toBeNull();
  });
});
