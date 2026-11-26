import type { Producto } from "../types/Producto";

const FORMATO_ARS = new Intl.NumberFormat("es-AR", {
  style: "currency",
  currency: "ARS",
  maximumFractionDigits: 0,
});

// Precios en pesos enteros: 14900 → "$ 14.900".
export const formatearARS = (monto: number): string => FORMATO_ARS.format(monto);

// precioBase + extra del tamaño + Σ extras (cada extra cuenta una vez).
// Devuelve null si el tamaño o algún extra no existen en el producto.
export const precioUnitario = (
  producto: Producto,
  tamanioId: string,
  extrasIds: readonly string[]
): number | null => {
  const tamanio = producto.tamanios.find((t) => t.id === tamanioId);
  if (!tamanio) return null;

  let total = producto.precioBase + tamanio.precioExtra;
  for (const id of new Set(extrasIds)) {
    const extra = producto.extras.find((e) => e.id === id);
    if (!extra) return null;
    total += extra.precio;
  }
  return total;
};
