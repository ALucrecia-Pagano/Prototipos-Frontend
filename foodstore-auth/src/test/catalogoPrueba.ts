import type { Producto } from "../types/Producto";

// Catálogo mínimo para tests: precios redondos, independientes de la carta real.
export const BURGER: Producto = {
  id: "burger",
  nombre: "Burger",
  descripcion: "Burger de prueba",
  categoria: "hamburguesas",
  precioBase: 10000,
  ingredientes: [],
  alergenos: [],
  etiquetas: [],
  tamanios: [
    { id: "simple", nombre: "Simple", precioExtra: 0 },
    { id: "doble", nombre: "Doble", precioExtra: 3000 },
  ],
  extras: [
    { id: "bacon", nombre: "Bacon", precio: 2000 },
    { id: "huevo", nombre: "Huevo", precio: 1000 },
  ],
  imagen: { id: "burger", alt: "Burger de prueba" },
};

export const PAPAS: Producto = {
  id: "papas",
  nombre: "Papas",
  descripcion: "Papas de prueba",
  categoria: "papas",
  precioBase: 5000,
  ingredientes: [],
  alergenos: [],
  etiquetas: [],
  tamanios: [{ id: "porcion", nombre: "Porción", precioExtra: 0 }],
  extras: [],
  imagen: { id: "papas", alt: "Papas de prueba" },
};

export const CATALOGO_PRUEBA: readonly Producto[] = [BURGER, PAPAS];
