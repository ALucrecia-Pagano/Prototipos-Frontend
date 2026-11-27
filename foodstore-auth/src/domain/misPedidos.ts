import type { NuevoItem } from "../types/Carrito";
import type { Entrega, EstadoPedido, LineaPedido, Pedido } from "../types/Pedido";
import type { Producto } from "../types/Producto";
import { formatearARS } from "./dinero";
import { estadoVisible, etiquetaEstado } from "./pedido";

// "Mis pedidos" (E9): textos de cada pedido. Los cálculos de estado y de
// "Repetir pedido" ya viven en pedido.ts; acá solo se arma lo que se muestra.

export const textoModo = (entrega: Entrega): string => {
  switch (entrega.modo) {
    case "delivery":
      return "Delivery";
    case "retiro":
      return "Retiro en el local";
    case "local":
      return `Mesa ${entrega.mesa}`;
  }
};

export const cantidadDeProductos = (pedido: Pedido): number =>
  pedido.lineas.reduce((suma, l) => suma + l.cantidad, 0);

export const textoCantidad = (n: number): string => `${n} ${n === 1 ? "producto" : "productos"}`;

// "26/11/2026 · 20:40". La zona se puede fijar (tests); por defecto, la del navegador.
export const fechaHoraPedido = (iso: string, zonaHoraria?: string): string => {
  const fecha = new Date(iso);
  if (Number.isNaN(fecha.getTime())) return "Fecha desconocida";
  const opciones = zonaHoraria ? { timeZone: zonaHoraria } : {};
  const dia = new Intl.DateTimeFormat("es-AR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    ...opciones,
  }).format(fecha);
  const hora = new Intl.DateTimeFormat("es-AR", {
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    ...opciones,
  }).format(fecha);
  return `${dia} · ${hora}`;
};

// "Doble · con Bacon, Huevo". Como en el carrito, el tamaño se omite si el
// producto tiene uno solo; si el producto ya no existe, se muestra igual.
export const detalleLinea = (linea: LineaPedido, catalogo: readonly Producto[]): string => {
  const producto = catalogo.find((p) => p.id === linea.productoId);
  const mostrarTamanio = !producto || producto.tamanios.length > 1;
  return [mostrarTamanio ? linea.tamanio : "", linea.extras.length ? `con ${linea.extras.join(", ")}` : ""]
    .filter(Boolean)
    .join(" · ");
};

export interface VistaPedido {
  readonly id: string;
  readonly fecha: string;
  readonly modo: string;
  readonly estado: EstadoPedido; // el visible ahora (D8)
  readonly etiqueta: string; // D19
  readonly cantidad: string;
  readonly total: string;
}

export const vistaPedido = (pedido: Pedido, ahora: Date, zonaHoraria?: string): VistaPedido => {
  const estado = estadoVisible(pedido, ahora);
  return {
    id: pedido.id,
    fecha: fechaHoraPedido(pedido.creadoEn, zonaHoraria),
    modo: textoModo(pedido.entrega),
    estado,
    etiqueta: etiquetaEstado(estado, pedido.entrega.modo),
    cantidad: textoCantidad(cantidadDeProductos(pedido)),
    total: formatearARS(pedido.total),
  };
};

const listaConY = (nombres: readonly string[]): string =>
  nombres.length <= 1 ? nombres.join("") : `${nombres.slice(0, -1).join(", ")} y ${nombres[nombres.length - 1]}`;

// Aviso tras "Repetir pedido" (D20): qué se sumó y qué ya no está en la carta.
export const textoRepetido = (r: {
  readonly items: readonly NuevoItem[];
  readonly descartadas: readonly LineaPedido[];
}): string => {
  if (r.items.length === 0) {
    return "Ninguno de esos productos sigue en la carta. Mirá lo que hay hoy en la plancha.";
  }
  const sumados = `Sumamos ${textoCantidad(r.items.reduce((s, i) => s + i.cantidad, 0))} a tu pedido.`;
  if (r.descartadas.length === 0) return sumados;
  const verbo = r.descartadas.length === 1 ? "está" : "están";
  return `${sumados} Ya no ${verbo} en la carta: ${listaConY(r.descartadas.map((l) => l.nombre))}.`;
};
