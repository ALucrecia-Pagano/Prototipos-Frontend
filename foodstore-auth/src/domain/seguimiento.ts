import type { Entrega, EstadoPedido, ModoEntrega, Pedido } from "../types/Pedido";
import { horaRetiroEstimada } from "./checkout";
import { nombreZona, textoPago } from "./panel";
import { esFinal, estadoVisible, etiquetaEstado } from "./pedido";

// Seguimiento (E9): qué se muestra del pedido en cada momento. El estado sale
// de estadoVisible (D8) y los textos de etiquetaEstado (D19); acá no se
// recalcula la simulación, solo se arma la vista.

export type EstadoPaso = Exclude<EstadoPedido, "cancelado">;
export type FasePaso = "hecho" | "actual" | "pendiente";

export const PASOS_SEGUIMIENTO: readonly EstadoPaso[] = [
  "recibido",
  "en_plancha",
  "en_camino",
  "entregado",
];

export interface PasoSeguimiento {
  readonly estado: EstadoPaso;
  readonly etiqueta: string;
  readonly fase: FasePaso;
}

const indicePaso = (estado: EstadoPedido): number =>
  estado === "cancelado" ? -1 : PASOS_SEGUIMIENTO.indexOf(estado);

export const pasosSeguimiento = (estado: EstadoPedido, modo: ModoEntrega): PasoSeguimiento[] => {
  const actual = indicePaso(estado);
  return PASOS_SEGUIMIENTO.map((paso, i) => ({
    estado: paso,
    etiqueta: etiquetaEstado(paso, modo),
    fase: actual < 0 || i > actual ? "pendiente" : i === actual ? "actual" : "hecho",
  }));
};

// 0 en "Recibido", 1 en "Entregado": la barra une los centros de los pasos.
export const progresoSeguimiento = (estado: EstadoPedido): number =>
  Math.max(0, indicePaso(estado)) / (PASOS_SEGUIMIENTO.length - 1);

// Solo el tercer paso cambia según el modo (D19); el resto dice lo mismo.
const COMPLEMENTO_EN_CAMINO: Readonly<Record<ModoEntrega, string>> = {
  delivery: "La moto ya salió para tu casa.",
  retiro: "Pasá a buscarlo por el mostrador.",
  local: "Ya sale de la cocina para tu mesa.",
};

const COMPLEMENTO_ENTREGADO: Readonly<Record<ModoEntrega, string>> = {
  delivery: "Que lo disfrutes.",
  retiro: "Que lo disfrutes.",
  local: "Servido. ¡Buen provecho!",
};

const COMPLEMENTO: Readonly<Record<"recibido" | "en_plancha" | "cancelado", string>> = {
  recibido: "Ya tenemos tu pedido y en un ratito va a la plancha.",
  en_plancha: "Tu pedido se está cocinando.",
  cancelado: "Este pedido no se va a preparar.",
};

const complemento = (estado: EstadoPedido, modo: ModoEntrega): string => {
  if (estado === "en_camino") return COMPLEMENTO_EN_CAMINO[modo];
  if (estado === "entregado") return COMPLEMENTO_ENTREGADO[modo];
  return COMPLEMENTO[estado];
};

// Frase del estado actual (aria-live): siempre arranca con el texto del paso.
export const fraseEstado = (estado: EstadoPedido, modo: ModoEntrega): string =>
  `${etiquetaEstado(estado, modo)}. ${complemento(estado, modo)}`;

export interface ServicioMesa {
  readonly mesa: number;
  readonly cuentaDestacada: boolean; // "Pedir la cuenta" resalta al llegar a "En tu mesa"
}

// Barra "Mesa N" del seguimiento (llamar al mozo / pedir la cuenta): solo en
// pedidos de mesa no cancelados, desde que se crean. Usa la mesa del pedido si
// coincide con la mesa activa (QR) o si no hay mesa activa; si la persona ya
// está en otra mesa, no se ofrece para no avisar a la mesa equivocada.
export const servicioMesa = (pedido: Pedido, estado: EstadoPedido, mesaActiva: number | null): ServicioMesa | null => {
  const { entrega } = pedido;
  if (entrega.modo !== "local" || estado === "cancelado") return null;
  if (mesaActiva !== null && mesaActiva !== entrega.mesa) return null;
  return { mesa: entrega.mesa, cuentaDestacada: estado === "entregado" };
};

export const esDelCliente = (pedido: Pedido | null, email: string): pedido is Pedido => {
  const objetivo = email.trim().toLowerCase();
  return pedido !== null && objetivo !== "" && pedido.clienteEmail === objetivo;
};

export const textoEntregaSeguimiento = (entrega: Entrega): string => {
  switch (entrega.modo) {
    case "delivery":
      return `Delivery a ${entrega.direccion}, ${nombreZona(entrega.zona)}`;
    case "retiro":
      return "Retiro en el local";
    case "local":
      return `Mesa ${entrega.mesa}`;
  }
};

const PREFIJO_HORA: Readonly<Record<ModoEntrega, string>> = {
  delivery: "Llega a las",
  retiro: "Listo a las",
  local: "En tu mesa a las",
};

// Misma estimación que el checkout (creación + 30 min, redondeada a 5 min).
export const textoHoraEstimada = (pedido: Pedido, estado: EstadoPedido): string | null => {
  if (esFinal(estado)) return null;
  const creado = new Date(pedido.creadoEn);
  if (Number.isNaN(creado.getTime())) return null;
  return `${PREFIJO_HORA[pedido.entrega.modo]} ${horaRetiroEstimada(creado)} aprox.`;
};

export interface VistaSeguimiento {
  readonly estado: EstadoPedido;
  readonly etiqueta: string;
  readonly frase: string;
  readonly pasos: readonly PasoSeguimiento[];
  readonly progreso: number; // 0…1
  readonly conMoto: boolean; // solo delivery en "En camino"
  readonly puedeAdelantar: boolean; // oculto en estados finales
  readonly simulado: boolean; // false cuando el admin tomó el pedido
  readonly enCurso: boolean; // la simulación todavía puede cambiar el estado
  readonly horaEstimada: string | null;
  readonly entrega: string;
  readonly pago: string;
}

export const vistaSeguimiento = (pedido: Pedido, ahora: Date): VistaSeguimiento => {
  const estado = estadoVisible(pedido, ahora);
  const { modo } = pedido.entrega;
  const final = esFinal(estado);
  return {
    estado,
    etiqueta: etiquetaEstado(estado, modo),
    frase: fraseEstado(estado, modo),
    pasos: pasosSeguimiento(estado, modo),
    progreso: progresoSeguimiento(estado),
    conMoto: modo === "delivery" && estado === "en_camino",
    puedeAdelantar: !final,
    simulado: pedido.simulacion !== null,
    enCurso: pedido.simulacion !== null && !final,
    horaEstimada: textoHoraEstimada(pedido, estado),
    entrega: textoEntregaSeguimiento(pedido.entrega),
    pago: textoPago(pedido.pago),
  };
};
