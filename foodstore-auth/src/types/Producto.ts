// Nombre de archivo sin extensión; lo resuelve src/assets/imagenes.ts.
export type ImagenId = string;

export type CategoriaId =
  | "combos"
  | "hamburguesas"
  | "pizzas"
  | "para-compartir"
  | "dips"
  | "hot-dogs"
  | "papas"
  | "postres"
  | "bebidas";

export type Alergeno =
  | "gluten"
  | "lacteos"
  | "huevo"
  | "soja"
  | "mostaza"
  | "sesamo"
  | "frutos-secos"
  | "sulfitos";

export type Etiqueta = "veggie" | "vegana" | "picante" | "nuevo" | "para-compartir";

export interface Categoria {
  readonly id: CategoriaId;
  readonly nombre: string; // "Hamburguesas"
  readonly acento: string; // parte en cursiva: "guesas"
  readonly frase: string;
}

export interface OpcionTamanio {
  readonly id: string; // "simple" | "doble" | "grande"…
  readonly nombre: string; // "Doble"
  readonly detalle?: string; // "2 medallones de 90 g"
  readonly precioExtra: number; // 0 para el tamaño base
}

export interface Extra {
  readonly id: string; // "bacon"
  readonly nombre: string; // "Bacon crocante"
  readonly precio: number;
}

export interface IngredienteFlotante {
  readonly imagen: ImagenId; // ingrediente recortado
  readonly x: number; // posición relativa al centro (-1…1)
  readonly y: number;
  readonly escala: number;
  readonly profundidad: number; // 0.2…1 para el parallax
}

export interface Producto {
  readonly id: string; // slug, también id de la imagen
  readonly nombre: string;
  readonly acento?: string; // parte del nombre que va en cursiva
  readonly linea?: string; // sub-línea dentro de la categoría (p. ej. "Jugos de autor · jugos naturales, sin alcohol")
  readonly descripcion: string; // 1–2 oraciones
  readonly categoria: CategoriaId;
  readonly precioBase: number; // precio del primer tamaño
  readonly ingredientes: readonly string[];
  readonly alergenos: readonly Alergeno[];
  readonly etiquetas: readonly Etiqueta[];
  readonly tamanios: readonly [OpcionTamanio, ...OpcionTamanio[]]; // el primero es el default
  readonly extras: readonly Extra[];
  readonly imagen: { readonly id: ImagenId; readonly alt: string };
  readonly destacado?: {
    // solo los 6 de la rueda
    readonly orden: number;
    readonly tono: string; // color CSS para teñir el hero
    readonly flotantes: readonly IngredienteFlotante[];
  };
}
