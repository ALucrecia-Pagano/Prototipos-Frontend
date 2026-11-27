export type EstadoPedido =
  | "recibido"
  | "en_plancha"
  | "en_camino"
  | "entregado"
  | "cancelado";

// D19: delivery, retiro o comer en el local.
export type ModoEntrega = "delivery" | "retiro" | "local";

export type MetodoPago = "efectivo" | "tarjeta" | "transferencia"; // simulado

// Copia congelada al confirmar. Los ids permiten "Repetir pedido" (D20);
// los nombres y el precio quedan como estaban en el momento de la compra.
export interface LineaPedido {
  readonly productoId: string;
  readonly tamanioId: string;
  readonly extrasIds: readonly string[];
  readonly nombre: string;
  readonly tamanio: string;
  readonly extras: readonly string[];
  readonly precioUnitario: number;
  readonly cantidad: number;
  readonly nota?: string;
}

export interface CambioEstado {
  readonly estado: EstadoPedido;
  readonly en: string; // ISO
  readonly por: "sistema" | "admin" | "demo";
}

export type Entrega =
  | {
      readonly modo: "delivery";
      readonly nombre: string;
      readonly telefono: string;
      readonly direccion: string;
      readonly zona: string;
      readonly referencia?: string; // "Portón verde, timbre 2" (opcional)
    }
  | { readonly modo: "retiro"; readonly nombre: string; readonly telefono: string }
  | { readonly modo: "local"; readonly nombre: string; readonly mesa: number };

export interface Simulacion {
  readonly desde: string; // ISO: momento desde el que corre el reloj
  readonly estadoInicial: EstadoPedido; // estado en ese momento (cambia con "Adelantar")
}

export interface Pedido {
  readonly version: 1;
  readonly id: string; // "FS-1001"
  readonly clienteEmail: string; // de la sesión, en minúsculas
  readonly creadoEn: string;
  readonly lineas: readonly LineaPedido[];
  readonly subtotal: number;
  readonly envio: number;
  readonly total: number;
  readonly entrega: Entrega;
  readonly pago: MetodoPago;
  readonly nota?: string; // nota para la cocina (opcional, ≤ 200)
  readonly estado: EstadoPedido; // último estado guardado
  readonly historial: readonly CambioEstado[];
  readonly simulacion: Simulacion | null; // null cuando el admin lo tocó
}
