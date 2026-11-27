import type { Categoria, CategoriaId, Producto } from "../types/Producto";
import { formatearARS, precioUnitario } from "./dinero";

// Tarjetas apiladas de #categorias (3.5): cantidad y "desde $ X" salen del
// catálogo, nunca a mano, así la landing no se desactualiza al cambiar la carta.

export type TonoTarjeta = "carbon" | "caramelo" | "pizarra";

export interface ConfigTarjetaCategoria {
  readonly categoria: CategoriaId;
  readonly frase: string;
  readonly insignia: string; // id del producto cuya foto ilustra la tarjeta
  readonly tono: TonoTarjeta;
}

export interface TarjetaCategoria {
  readonly categoria: Categoria;
  readonly numero: string; // "01/06"
  readonly frase: string;
  readonly cantidad: number;
  readonly desde: number;
  readonly insignia: Producto;
  readonly tono: TonoTarjeta;
}

const dosDigitos = (n: number): string => String(n).padStart(2, "0");

export const textoOpciones = (cantidad: number, desde: number): string =>
  `${cantidad} ${cantidad === 1 ? "opción" : "opciones"} desde ${formatearARS(desde)}`;

const precioDefault = (p: Producto): number => precioUnitario(p, p.tamanios[0].id, []) ?? p.precioBase;

export const armarTarjetasCategorias = (
  config: readonly ConfigTarjetaCategoria[],
  categorias: readonly Categoria[],
  catalogo: readonly Producto[]
): TarjetaCategoria[] => {
  const validas = config.flatMap((c) => {
    const categoria = categorias.find((x) => x.id === c.categoria);
    const productos = catalogo.filter((p) => p.categoria === c.categoria);
    if (!categoria || productos.length === 0) return [];
    const insignia = productos.find((p) => p.id === c.insignia) ?? productos[0];
    return [
      {
        categoria,
        frase: c.frase,
        cantidad: productos.length,
        desde: Math.min(...productos.map(precioDefault)),
        insignia,
        tono: c.tono,
      },
    ];
  });
  return validas.map((t, i) => ({ ...t, numero: `${dosDigitos(i + 1)}/${dosDigitos(validas.length)}` }));
};
