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
    ["hotdog-crispy", "hotdog-crispy.webp"],
    ["papas-cheddar-bacon", "papas-cheddar-bacon.webp"],
  ])("%s → %s", (id, archivo) => {
    expect(urlProducto(id).endsWith(`/${archivo}`)).toBe(true);
  });

  it("la Fugazzeta rellena no tiene foto todavía (no existe fugazzeta.webp): placeholder", () => {
    expect(tieneFoto("fugazzeta")).toBe(false);
    expect(urlProducto("fugazzeta")).toBe(PLACEHOLDER_PRODUCTO);
  });

  it("los 16 productos sin foto usan el placeholder SVG", () => {
    const sinFoto = CATALOGO.filter((p) => !tieneFoto(p.imagen.id));
    expect(sinFoto).toHaveLength(16);
    for (const p of sinFoto) expect(urlProducto(p.imagen.id)).toBe(PLACEHOLDER_PRODUCTO);
    // Vite inlinea el SVG (< 4 KB) como data URI: no hace falta un request más.
    expect(PLACEHOLDER_PRODUCTO).toMatch(/^data:image\/svg\+xml|placeholder\.svg$/);
  });

  it("los ingredientes flotantes que todavía no existen devuelven null (no se dibujan)", () => {
    expect(urlIngrediente("bacon")).toBeNull();
  });
});
