import { LOCAL } from "../data/local";
import type { ItemCarrito, NuevoItem, ResumenCarrito } from "../types/Carrito";
import type { ModoEntrega } from "../types/Pedido";
import type { Extra, OpcionTamanio, Producto } from "../types/Producto";
import { precioUnitario } from "./dinero";

export const CANTIDAD_MINIMA = 1;
export const CANTIDAD_MAXIMA = 20;
export const NOTA_MAXIMA = 120;

const normalizarExtras = (extrasIds: readonly string[]): string[] =>
  [...new Set(extrasIds)].sort();

const limitarCantidad = (cantidad: number): number =>
  Math.min(CANTIDAD_MAXIMA, Math.max(CANTIDAD_MINIMA, Math.trunc(cantidad)));

const normalizarNota = (nota: string | undefined): string | undefined => {
  const limpia = nota?.trim().slice(0, NOTA_MAXIMA).trim();
  return limpia ? limpia : undefined;
};

export const crearLineaId = (
  productoId: string,
  tamanioId: string,
  extrasIds: readonly string[]
): string => `${productoId}|${tamanioId}|${normalizarExtras(extrasIds).join(",")}`;

const crearItem = (nuevo: NuevoItem): ItemCarrito => {
  const extrasIds = normalizarExtras(nuevo.extrasIds);
  const nota = normalizarNota(nuevo.nota);
  return {
    lineaId: crearLineaId(nuevo.productoId, nuevo.tamanioId, extrasIds),
    productoId: nuevo.productoId,
    tamanioId: nuevo.tamanioId,
    extrasIds,
    cantidad: limitarCantidad(nuevo.cantidad),
    ...(nota ? { nota } : {}),
  };
};

// Si la línea ya existe suma cantidad (hasta 20); si no, la agrega al final.
// Una nota nueva reemplaza a la anterior; sin nota se conserva la que había.
export const agregarItem = (
  items: readonly ItemCarrito[],
  nuevo: NuevoItem
): ItemCarrito[] => {
  const item = crearItem(nuevo);
  const existente = items.find((i) => i.lineaId === item.lineaId);
  if (!existente) return [...items, item];

  const nota = item.nota ?? existente.nota;
  const unido: ItemCarrito = {
    ...existente,
    cantidad: limitarCantidad(existente.cantidad + item.cantidad),
    ...(nota ? { nota } : {}),
  };
  return items.map((i) => (i.lineaId === item.lineaId ? unido : i));
};

// 0 o menos quita la línea; más de 20 queda en 20. NaN no cambia nada.
export const cambiarCantidad = (
  items: readonly ItemCarrito[],
  lineaId: string,
  cantidad: number
): ItemCarrito[] => {
  if (Number.isNaN(cantidad)) return [...items];
  if (Math.trunc(cantidad) < CANTIDAD_MINIMA) return items.filter((i) => i.lineaId !== lineaId);
  return items.map((i) =>
    i.lineaId === lineaId ? { ...i, cantidad: limitarCantidad(cantidad) } : i
  );
};

export const quitarItem = (
  items: readonly ItemCarrito[],
  lineaId: string
): { items: readonly ItemCarrito[]; quitado: ItemCarrito | null } => {
  const quitado = items.find((i) => i.lineaId === lineaId) ?? null;
  if (!quitado) return { items, quitado: null };
  return { items: items.filter((i) => i.lineaId !== lineaId), quitado };
};

// Retiro y local no pagan envío (D19); delivery es gratis desde el umbral.
export const calcularEnvio = (subtotal: number, modo: ModoEntrega): number => {
  if (modo !== "delivery" || subtotal === 0) return 0;
  return subtotal >= LOCAL.envio.gratisDesde ? 0 : LOCAL.envio.costo;
};

export interface DetalleItem {
  readonly item: ItemCarrito;
  readonly producto: Producto;
  readonly tamanio: OpcionTamanio;
  readonly extras: readonly Extra[];
  readonly precioUnitario: number;
  readonly subtotal: number;
}

// Cruza un item con el catálogo actual. null si algo ya no existe.
export const detallarItem = (
  item: ItemCarrito,
  catalogo: readonly Producto[]
): DetalleItem | null => {
  const producto = catalogo.find((p) => p.id === item.productoId);
  if (!producto) return null;
  const tamanio = producto.tamanios.find((t) => t.id === item.tamanioId);
  const precio = precioUnitario(producto, item.tamanioId, item.extrasIds);
  if (!tamanio || precio === null) return null;
  const extras = item.extrasIds
    .map((id) => producto.extras.find((e) => e.id === id))
    .filter((e): e is Extra => e !== undefined);
  return {
    item,
    producto,
    tamanio,
    extras,
    precioUnitario: precio,
    subtotal: precio * item.cantidad,
  };
};

export const resumir = (
  items: readonly ItemCarrito[],
  catalogo: readonly Producto[],
  modo: ModoEntrega
): ResumenCarrito => {
  let cantidadTotal = 0;
  let subtotal = 0;
  for (const item of items) {
    const detalle = detallarItem(item, catalogo);
    if (!detalle) continue;
    cantidadTotal += item.cantidad;
    subtotal += detalle.subtotal;
  }
  const envio = calcularEnvio(subtotal, modo);
  const faltaParaEnvioGratis =
    modo === "delivery" ? Math.max(0, LOCAL.envio.gratisDesde - subtotal) : 0;
  return { cantidadTotal, subtotal, envio, faltaParaEnvioGratis, total: subtotal + envio };
};

// Lee la forma de un item sin confiar en nada; una nota que no es texto se ignora.
const leerNuevoItem = (valor: unknown): NuevoItem | null => {
  if (typeof valor !== "object" || valor === null) return null;
  const v = valor as Record<string, unknown>;
  const valido =
    typeof v.productoId === "string" &&
    typeof v.tamanioId === "string" &&
    Array.isArray(v.extrasIds) &&
    v.extrasIds.every((e) => typeof e === "string") &&
    typeof v.cantidad === "number" &&
    Number.isFinite(v.cantidad);
  if (!valido) return null;
  return {
    productoId: v.productoId as string,
    tamanioId: v.tamanioId as string,
    extrasIds: v.extrasIds as string[],
    cantidad: v.cantidad as number,
    ...(typeof v.nota === "string" ? { nota: v.nota } : {}),
  };
};

// Para lo leído de storage: descarta lo mal formado o que ya no existe en el
// catálogo, limita cantidades, recalcula lineaId y une líneas repetidas.
export const sanearItems = (
  crudos: readonly unknown[],
  catalogo: readonly Producto[]
): ItemCarrito[] => {
  let items: ItemCarrito[] = [];
  for (const crudo of crudos) {
    const nuevo = leerNuevoItem(crudo);
    if (!nuevo) continue;
    const item = crearItem(nuevo);
    if (!detallarItem(item, catalogo)) continue;
    items = agregarItem(items, item);
  }
  return items;
};
