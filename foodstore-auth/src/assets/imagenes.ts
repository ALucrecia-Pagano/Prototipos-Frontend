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
  alias: {},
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
