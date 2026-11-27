import { etiquetaEstado } from "../domain/pedido";
import type { EstadoPedido, ModoEntrega } from "../types/Pedido";
import { icono, type NombreIcono } from "./iconos";
import { escapar } from "./tarjetaProducto";

// Badge de estado de un pedido (ícono + texto + color): el mismo en "Mis pedidos"
// y en el panel admin. El texto sale de etiquetaEstado (D19).

const ICONO_ESTADO: Readonly<Record<EstadoPedido, NombreIcono>> = {
  recibido: "recibido",
  en_plancha: "plancha",
  en_camino: "moto",
  entregado: "entregado",
  cancelado: "cancelado",
};

// La moto solo tiene sentido en delivery; retiro y mesa muestran un tilde.
export const iconoEstado = (estado: EstadoPedido, modo: ModoEntrega): NombreIcono =>
  estado === "en_camino" && modo !== "delivery" ? "check" : ICONO_ESTADO[estado];

export const badgeEstado = (estado: EstadoPedido, modo: ModoEntrega, clase = ""): string =>
  `<span class="badge badge--${estado}${clase ? ` ${clase}` : ""}" data-estado="${estado}">${icono(
    iconoEstado(estado, modo),
    "badge__icono"
  )}<span class="visually-hidden">Estado: </span>${escapar(etiquetaEstado(estado, modo))}</span>`;
