import { crearPedido } from "../domain/pedido";
import type { NuevoItem } from "../types/Carrito";
import type { CambioEstado, Entrega, EstadoPedido, MetodoPago, Pedido } from "../types/Pedido";
import type { Producto } from "../types/Producto";
import { crearLineaId } from "../domain/carrito";
import { CATALOGO } from "./catalogo";

// "Cargar pedidos de ejemplo" (E10): 6 pedidos de clientes ficticios, en los
// tres modos y en estados distintos, armados con crearPedido y productos reales
// de la carta (precios del catálogo actual). Quedan sin simulación (como si el
// admin ya los hubiera tocado), así sus estados no se mueven solos.

export const DOMINIO_EJEMPLO = "ejemplo.foodstore.demo";

export const esPedidoEjemplo = (pedido: Pedido): boolean =>
  pedido.clienteEmail.endsWith(`@${DOMINIO_EJEMPLO}`);

interface Receta {
  readonly cliente: string; // parte local del email
  readonly minutosAtras: number;
  readonly estado: EstadoPedido;
  readonly entrega: Entrega;
  readonly pago: MetodoPago;
  readonly items: readonly NuevoItem[];
  readonly nota?: string;
}

const ORDEN: readonly EstadoPedido[] = ["recibido", "en_plancha", "en_camino", "entregado"];

const RECETAS: readonly Receta[] = [
  {
    cliente: "lucia.ferreyra",
    minutosAtras: 95,
    estado: "entregado",
    entrega: {
      modo: "delivery",
      nombre: "Lucía Ferreyra",
      telefono: "261 555-0142",
      direccion: "Av. Colón 820, piso 3 B",
      zona: "ciudad",
      referencia: "Timbre que dice Ferreyra",
    },
    pago: "tarjeta",
    items: [
      { productoId: "smash-clasica", tamanioId: "doble", extrasIds: ["bacon"], cantidad: 2 },
      { productoId: "papas-clasicas", tamanioId: "grande", extrasIds: ["cheddar"], cantidad: 1 },
      { productoId: "limonada", tamanioId: "1l", extrasIds: [], cantidad: 1 },
    ],
  },
  {
    cliente: "martin.godoy",
    minutosAtras: 70,
    estado: "cancelado",
    entrega: { modo: "retiro", nombre: "Martín Godoy", telefono: "261 555-0198" },
    pago: "efectivo",
    items: [{ productoId: "muzza-casa", tamanioId: "grande", extrasIds: [], cantidad: 1 }],
  },
  {
    cliente: "sofia.quiroga",
    minutosAtras: 32,
    estado: "en_camino",
    entrega: {
      modo: "delivery",
      nombre: "Sofía Quiroga",
      telefono: "261 555-0175",
      direccion: "Belgrano 1250",
      zona: "godoy-cruz",
      referencia: "Portón verde",
    },
    pago: "transferencia",
    items: [
      { productoId: "ahumada", tamanioId: "simple", extrasIds: ["huevo"], cantidad: 1 },
      { productoId: "huerta", tamanioId: "simple", extrasIds: [], cantidad: 1, nota: "Sin cebolla" },
      { productoId: "batatas-alioli", tamanioId: "grande", extrasIds: [], cantidad: 1 },
    ],
  },
  {
    cliente: "familia.ortiz",
    minutosAtras: 18,
    estado: "en_camino",
    entrega: { modo: "local", nombre: "Familia Ortiz", mesa: 12 },
    pago: "efectivo",
    items: [
      { productoId: "combo-familiar", tamanioId: "papas-clasicas", extrasIds: [], cantidad: 1 },
      { productoId: "gaseosa", tamanioId: "1l", extrasIds: [], cantidad: 2 },
    ],
    nota: "Traer los platos de los chicos primero",
  },
  {
    cliente: "diego.funes",
    minutosAtras: 9,
    estado: "en_plancha",
    entrega: { modo: "retiro", nombre: "Diego Funes", telefono: "261 555-0110" },
    pago: "tarjeta",
    items: [
      { productoId: "brasa-picante", tamanioId: "triple", extrasIds: ["cheddar-extra"], cantidad: 1 },
      { productoId: "nachos-cheddar", tamanioId: "mediana", extrasIds: [], cantidad: 1 },
    ],
  },
  {
    cliente: "valentina.rios",
    minutosAtras: 2,
    estado: "recibido",
    entrega: { modo: "local", nombre: "Valentina Ríos", mesa: 7 },
    pago: "tarjeta",
    items: [
      { productoId: "fugazzeta", tamanioId: "chica", extrasIds: [], cantidad: 1 },
      { productoId: "drink-mojito", tamanioId: "unico", extrasIds: [], cantidad: 2 },
      { productoId: "volcan-chocolate", tamanioId: "porcion", extrasIds: [], cantidad: 1 },
    ],
    nota: "Postre al final, por favor",
  },
];

// recibido → … → estado final, repartidos entre la creación y ahora.
const historialHasta = (estado: EstadoPedido, desde: Date, ahora: Date): CambioEstado[] => {
  const pasos: EstadoPedido[] =
    estado === "cancelado" ? ["recibido", "cancelado"] : ORDEN.slice(0, ORDEN.indexOf(estado) + 1);
  const lapso = (ahora.getTime() - desde.getTime()) / pasos.length;
  return pasos.map((e, i) => ({
    estado: e,
    en: new Date(desde.getTime() + Math.round(lapso * i)).toISOString(),
    por: i === 0 ? "sistema" : "admin",
  }));
};

const conLineaId = (item: NuevoItem) => ({
  ...item,
  lineaId: crearLineaId(item.productoId, item.tamanioId, item.extrasIds),
});

// Un pedido por id recibido (hasta 6). Los ids los reserva el store.
export const generarPedidosEjemplo = (
  ids: readonly string[],
  ahora: Date,
  catalogo: readonly Producto[] = CATALOGO
): Pedido[] =>
  RECETAS.slice(0, ids.length).map((receta, i) => {
    const creado = new Date(ahora.getTime() - receta.minutosAtras * 60_000);
    const resultado = crearPedido({
      id: ids[i] ?? "",
      items: receta.items.map(conLineaId),
      catalogo,
      entrega: receta.entrega,
      pago: receta.pago,
      clienteEmail: `${receta.cliente}@${DOMINIO_EJEMPLO}`,
      ahora: creado,
      ...(receta.nota ? { nota: receta.nota } : {}),
    });
    if (!resultado.ok) throw new Error(`Pedido de ejemplo inválido (${receta.cliente}): ${resultado.error}`);
    return {
      ...resultado.pedido,
      estado: receta.estado,
      historial: historialHasta(receta.estado, creado, ahora),
      simulacion: null,
    };
  });

export const CANTIDAD_EJEMPLOS = RECETAS.length;
