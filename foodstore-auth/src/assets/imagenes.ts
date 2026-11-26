import type { ImagenId } from "../types/Producto";
import placeholderUrl from "./placeholder.svg?url";

// Mapa ImagenId → URL final (con hash en el build). Vite incluye solo los
// archivos que existen; lo que falta cae al placeholder (D15).

const FOTOS_PRODUCTOS = import.meta.glob<string>("./productos/*.webp", {
  eager: true,
  query: "?url",
  import: "default",
});

const FOTOS_INGREDIENTES = import.meta.glob<string>("./ingredientes/*.webp", {
  eager: true,
  query: "?url",
  import: "default",
});

// Productos cuya foto tiene otro nombre de archivo (D23):
// - El archivo fugazzeta.webp en realidad muestra la pizza Especial de la casa
//   (pepperoni, champiñones y cebolla morada): se renombró el producto, no la foto.
// - Por eso la Fugazzeta rellena no puede usar fugazzeta.webp: apunta a
//   fugazzeta-rellena.webp, que todavía no existe, y mientras tanto muestra el placeholder.
const ALIAS_PRODUCTOS: Readonly<Record<ImagenId, string>> = {
  "especial-casa": "fugazzeta",
  fugazzeta: "fugazzeta-rellena",
};

export const PLACEHOLDER_PRODUCTO: string = placeholderUrl;

const nombreDeArchivo = (ruta: string): string =>
  ruta.slice(ruta.lastIndexOf("/") + 1).replace(/\.[^.]+$/, "");

export interface ResolverImagenes {
  url(id: ImagenId): string | null;
  tiene(id: ImagenId): boolean;
}

export const crearResolverImagenes = (deps: {
  archivos: Readonly<Record<string, string>>; // ruta del glob → URL
  alias: Readonly<Record<ImagenId, string>>; // id → nombre de archivo
  placeholder: string | null;
}): ResolverImagenes => {
  const porNombre = new Map(
    Object.entries(deps.archivos).map(([ruta, url]) => [nombreDeArchivo(ruta), url])
  );
  const buscar = (id: ImagenId): string | undefined => porNombre.get(deps.alias[id] ?? id);
  return {
    url: (id) => buscar(id) ?? deps.placeholder,
    tiene: (id) => buscar(id) !== undefined,
  };
};

const productos = crearResolverImagenes({
  archivos: FOTOS_PRODUCTOS,
  alias: ALIAS_PRODUCTOS,
  placeholder: PLACEHOLDER_PRODUCTO,
});

const ingredientes = crearResolverImagenes({
  archivos: FOTOS_INGREDIENTES,
  alias: {},
  placeholder: null,
});

export const urlProducto = (id: ImagenId): string => productos.url(id) ?? PLACEHOLDER_PRODUCTO;

export const tieneFoto = (id: ImagenId): boolean => productos.tiene(id);

// Ingredientes flotantes de la rueda: si todavía no hay archivo, no se dibujan.
export const urlIngrediente = (id: ImagenId): string | null => ingredientes.url(id);
