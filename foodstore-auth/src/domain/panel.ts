import { LOCAL } from "../data/local";
import type { Entrega, EstadoPedido, MetodoPago, ModoEntrega, Pedido } from "../types/Pedido";
import { textoModo } from "./misPedidos";
import { estadoVisible, transicionesPosibles } from "./pedido";

// Panel admin (E10): cálculos y textos puros. El estado de cada pedido es siempre
// estadoVisible (lo mismo que ve el cliente); las transiciones salen de pedido.ts.

export type FiltroEstado = EstadoPedido | "todos";
export type FiltroModo = ModoEntrega | "todos";

export interface FiltroPanel {
  readonly estado: FiltroEstado;
  readonly modo: FiltroModo;
}

// "Hoy" según el reloj local del navegador.
export const esDeHoy = (iso: string, ahora: Date): boolean => {
  const fecha = new Date(iso);
  if (Number.isNaN(fecha.getTime())) return false;
  return (
    fecha.getFullYear() === ahora.getFullYear() &&
    fecha.getMonth() === ahora.getMonth() &&
    fecha.getDate() === ahora.getDate()
  );
};

// — KPIs —
// Todos sobre los pedidos de hoy: hoy = enCurso + entregados + cancelados.
// Facturación: total de los pedidos de hoy que no se cancelaron.
export interface KpisPanel {
  readonly hoy: number;
  readonly enCurso: number;
  readonly entregados: number;
  readonly cancelados: number;
  readonly facturacion: number;
}

export const calcularKpis = (pedidos: readonly Pedido[], ahora: Date): KpisPanel => {
  let enCurso = 0;
  let entregados = 0;
  let cancelados = 0;
  let facturacion = 0;
  for (const p of pedidos) {
    if (!esDeHoy(p.creadoEn, ahora)) continue;
    const estado = estadoVisible(p, ahora);
    if (estado === "cancelado") cancelados += 1;
    else {
      facturacion += p.total;
      if (estado === "entregado") entregados += 1;
      else enCurso += 1;
    }
  }
  return { hoy: enCurso + entregados + cancelados, enCurso, entregados, cancelados, facturacion };
};

// — Filtros —

const cumpleEstado = (p: Pedido, estado: FiltroEstado, ahora: Date): boolean =>
  estado === "todos" || estadoVisible(p, ahora) === estado;

const cumpleModo = (p: Pedido, modo: FiltroModo): boolean => modo === "todos" || p.entrega.modo === modo;

// Del más nuevo al más viejo.
export const filtrarPedidos = (
  pedidos: readonly Pedido[],
  filtro: FiltroPanel,
  ahora: Date
): Pedido[] =>
  pedidos
    .filter((p) => cumpleModo(p, filtro.modo) && cumpleEstado(p, filtro.estado, ahora))
    .sort((a, b) => b.creadoEn.localeCompare(a.creadoEn));

export const FILTROS_ESTADO: readonly FiltroEstado[] = [
  "todos",
  "recibido",
  "en_plancha",
  "en_camino",
  "entregado",
  "cancelado",
];
export const FILTROS_MODO: readonly FiltroModo[] = ["todos", "delivery", "retiro", "local"];

// Cuántos pedidos mostraría cada chip, con el otro filtro aplicado.
export const contarPorEstado = (
  pedidos: readonly Pedido[],
  modo: FiltroModo,
  ahora: Date
): Record<FiltroEstado, number> => {
  const cuenta = Object.fromEntries(FILTROS_ESTADO.map((e) => [e, 0])) as Record<FiltroEstado, number>;
  for (const p of pedidos) {
    if (!cumpleModo(p, modo)) continue;
    cuenta.todos += 1;
    cuenta[estadoVisible(p, ahora)] += 1;
  }
  return cuenta;
};

export const contarPorModo = (
  pedidos: readonly Pedido[],
  estado: FiltroEstado,
  ahora: Date
): Record<FiltroModo, number> => {
  const cuenta = Object.fromEntries(FILTROS_MODO.map((m) => [m, 0])) as Record<FiltroModo, number>;
  for (const p of pedidos) {
    if (!cumpleEstado(p, estado, ahora)) continue;
    cuenta.todos += 1;
    cuenta[p.entrega.modo] += 1;
  }
  return cuenta;
};

// Texto de los chips de filtro. El de en_camino agrupa los tres textos del cliente.
export const TEXTO_FILTRO_ESTADO: Readonly<Record<FiltroEstado, string>> = {
  todos: "Todos",
  recibido: "Recibido",
  en_plancha: "En la plancha",
  en_camino: "En camino / Listo / A la mesa",
  entregado: "Entregado / Retirado / En la mesa",
  cancelado: "Cancelado",
};

export const TEXTO_FILTRO_MODO: Readonly<Record<FiltroModo, string>> = {
  todos: "Todos",
  delivery: "Delivery",
  retiro: "Retiro",
  local: "Mesa",
};

// — Acciones —

export const accionesPosibles = (pedido: Pedido, ahora: Date): EstadoPedido[] =>
  transicionesPosibles(estadoVisible(pedido, ahora));

const ACCION_EN_CAMINO: Readonly<Record<ModoEntrega, string>> = {
  delivery: "Enviar",
  retiro: "Marcar listo para retirar",
  local: "Llevar a la mesa",
};

const ACCION_ENTREGADO: Readonly<Record<ModoEntrega, string>> = {
  delivery: "Marcar entregado",
  retiro: "Marcar retirado",
  local: "Marcar en la mesa",
};

export const textoAccion = (hacia: EstadoPedido, modo: ModoEntrega): string => {
  switch (hacia) {
    case "recibido":
      return "Marcar recibido";
    case "en_plancha":
      return "Pasar a la plancha";
    case "en_camino":
      return ACCION_EN_CAMINO[modo];
    case "entregado":
      return ACCION_ENTREGADO[modo];
    case "cancelado":
      return "Cancelar";
  }
};

// — Textos —

export const nombreZona = (id: string): string => LOCAL.zonas.find((z) => z.id === id)?.nombre ?? id;

export const textoModoPanel = (entrega: Entrega): string => {
  switch (entrega.modo) {
    case "delivery":
      return `Delivery · ${nombreZona(entrega.zona)}`;
    case "retiro":
      return "Retiro";
    case "local":
      return textoModo(entrega);
  }
};

export const textoNuevoPedido = (pedido: Pedido): string => {
  const { entrega } = pedido;
  switch (entrega.modo) {
    case "delivery":
      return `Nuevo pedido ${pedido.id}, delivery a ${nombreZona(entrega.zona)}`;
    case "retiro":
      return `Nuevo pedido ${pedido.id}, para retirar`;
    case "local":
      return `Nuevo pedido ${pedido.id}, mesa ${entrega.mesa}`;
  }
};

const TEXTO_PAGO: Readonly<Record<MetodoPago, string>> = {
  efectivo: "Efectivo",
  tarjeta: "Tarjeta",
  transferencia: "Transferencia",
};

export const textoPago = (pago: MetodoPago): string => TEXTO_PAGO[pago];

// "20:40". La zona se puede fijar (tests); por defecto, la del navegador.
export const horaPedido = (iso: string, zonaHoraria?: string): string => {
  const fecha = new Date(iso);
  if (Number.isNaN(fecha.getTime())) return "--:--";
  return new Intl.DateTimeFormat("es-AR", {
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    ...(zonaHoraria ? { timeZone: zonaHoraria } : {}),
  }).format(fecha);
};

// Pedidos que llegaron desde la última vez (otra pestaña, ejemplos).
export const pedidosNuevos = (conocidos: ReadonlySet<string>, pedidos: readonly Pedido[]): Pedido[] =>
  pedidos.filter((p) => !conocidos.has(p.id));
