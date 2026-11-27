import {
  SECUENCIA_INICIAL,
  adelantar as adelantarPedido,
  cambiarEstado as cambiarEstadoPedido,
  siguienteId,
} from "../domain/pedido";
import type { EstadoPedido, Pedido } from "../types/Pedido";
import type { CanalCambios } from "./canal";
import { CLAVES, escribirJSON, leerJSON, type StorageLike } from "./persistencia";

export const EVENTO_PEDIDOS = "fs:pedidos";

// — Validación de lo leído (localStorage es editable desde DevTools) —

const ESTADOS: readonly string[] = ["recibido", "en_plancha", "en_camino", "entregado", "cancelado"];
const PAGOS: readonly string[] = ["efectivo", "tarjeta", "transferencia"];
const AUTORES: readonly string[] = ["sistema", "admin", "demo"];

type Registro = Record<string, unknown>;

const esObjeto = (v: unknown): v is Registro => typeof v === "object" && v !== null;
const esTexto = (v: unknown): v is string => typeof v === "string";
const esNumero = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const esListaDeTextos = (v: unknown): boolean => Array.isArray(v) && v.every(esTexto);
const esEstado = (v: unknown): boolean => esTexto(v) && ESTADOS.includes(v);

const esLinea = (v: unknown): boolean =>
  esObjeto(v) &&
  esTexto(v.productoId) &&
  esTexto(v.tamanioId) &&
  esListaDeTextos(v.extrasIds) &&
  esTexto(v.nombre) &&
  esTexto(v.tamanio) &&
  esListaDeTextos(v.extras) &&
  esNumero(v.precioUnitario) &&
  esNumero(v.cantidad) &&
  (v.nota === undefined || esTexto(v.nota));

const esEntrega = (v: unknown): boolean => {
  if (!esObjeto(v) || !esTexto(v.nombre)) return false;
  switch (v.modo) {
    case "delivery":
      return (
        esTexto(v.telefono) &&
        esTexto(v.direccion) &&
        esTexto(v.zona) &&
        (v.referencia === undefined || esTexto(v.referencia))
      );
    case "retiro":
      return esTexto(v.telefono);
    case "local":
      return esNumero(v.mesa);
    default:
      return false;
  }
};

const esCambio = (v: unknown): boolean =>
  esObjeto(v) && esEstado(v.estado) && esTexto(v.en) && esTexto(v.por) && AUTORES.includes(v.por);

const esSimulacion = (v: unknown): boolean =>
  v === null || (esObjeto(v) && esTexto(v.desde) && esEstado(v.estadoInicial));

export const esPedido = (v: unknown): v is Pedido =>
  esObjeto(v) &&
  v.version === 1 &&
  esTexto(v.id) &&
  esTexto(v.clienteEmail) &&
  esTexto(v.creadoEn) &&
  Array.isArray(v.lineas) &&
  v.lineas.every(esLinea) &&
  esNumero(v.subtotal) &&
  esNumero(v.envio) &&
  esNumero(v.total) &&
  esEntrega(v.entrega) &&
  esTexto(v.pago) &&
  PAGOS.includes(v.pago) &&
  (v.nota === undefined || esTexto(v.nota)) &&
  esEstado(v.estado) &&
  Array.isArray(v.historial) &&
  v.historial.every(esCambio) &&
  esSimulacion(v.simulacion);

// — Store —

export interface PedidosStore {
  todos(): readonly Pedido[]; // en orden de creación
  buscar(id: string): Pedido | null;
  delCliente(email: string): readonly Pedido[]; // más nuevo primero
  reservarId(): string; // "FS-1001", "FS-1002"…
  agregar(pedido: Pedido): boolean; // false si el id ya existe
  cambiarEstado(id: string, nuevo: EstadoPedido): Pedido | null; // admin; null si no se puede
  adelantar(id: string): Pedido | null; // "Adelantar (demo)"; null si no cambió nada
  reemplazar(pedidos: readonly Pedido[]): void; // "Cargar pedidos de ejemplo"
  vaciar(): void; // conserva la secuencia: los ids no se reutilizan
  suscribir(fn: (pedidos: readonly Pedido[]) => void): () => void;
  destruir(): void;
}

export interface DepsPedidos {
  readonly storage: StorageLike;
  readonly canal?: CanalCambios;
  readonly ahora?: () => Date;
}

const numeroDeId = (id: string): number => {
  const coincidencia = /^FS-(\d+)$/.exec(id);
  return coincidencia ? Number(coincidencia[1]) : SECUENCIA_INICIAL;
};

export const crearPedidosStore = ({
  storage,
  canal,
  ahora = () => new Date(),
}: DepsPedidos): PedidosStore => {
  const suscriptores = new Set<(pedidos: readonly Pedido[]) => void>();

  const cargar = (): readonly Pedido[] => {
    const crudos = leerJSON(storage, CLAVES.pedidos, (v) => (Array.isArray(v) ? v : null));
    if (crudos === null) return [];
    const validos = crudos.filter(esPedido);
    if (validos.length !== crudos.length) escribirJSON(storage, CLAVES.pedidos, validos);
    return validos;
  };

  let actual = cargar();

  const notificar = (): void => {
    for (const fn of suscriptores) fn(actual);
    canal?.emitir(EVENTO_PEDIDOS, actual);
  };

  const guardar = (pedidos: readonly Pedido[]): void => {
    actual = pedidos;
    escribirJSON(storage, CLAVES.pedidos, actual);
    notificar();
  };

  // Aplica un cambio puro a un pedido; si no cambió nada, no escribe.
  const actualizar = (id: string, cambio: (p: Pedido) => Pedido | null): Pedido | null => {
    const original = actual.find((p) => p.id === id);
    if (!original) return null;
    const nuevo = cambio(original);
    if (nuevo === null || nuevo === original) return null;
    guardar(actual.map((p) => (p.id === id ? nuevo : p)));
    return nuevo;
  };

  const dejarDeEscuchar = canal?.alCambiarStorage((clave) => {
    if (clave !== null && clave !== CLAVES.pedidos) return;
    actual = cargar();
    notificar();
  });

  return {
    todos: () => actual,
    buscar: (id) => actual.find((p) => p.id === id) ?? null,
    delCliente: (email) => {
      const objetivo = email.trim().toLowerCase();
      return actual
        .filter((p) => p.clienteEmail === objetivo)
        .sort((a, b) => b.creadoEn.localeCompare(a.creadoEn));
    },
    reservarId: () => {
      // Se relee la secuencia (otra pestaña pudo avanzarla) y nunca se queda
      // por detrás de un pedido existente.
      const guardada =
        leerJSON(storage, CLAVES.secuencia, (v) => (Number.isInteger(v) ? (v as number) : null)) ??
        SECUENCIA_INICIAL;
      const ultimo = Math.max(guardada, ...actual.map((p) => numeroDeId(p.id)));
      const { secuencia, id } = siguienteId(ultimo);
      escribirJSON(storage, CLAVES.secuencia, secuencia);
      return id;
    },
    agregar: (pedido) => {
      if (actual.some((p) => p.id === pedido.id)) return false;
      guardar([...actual, pedido]);
      return true;
    },
    cambiarEstado: (id, nuevo) => actualizar(id, (p) => cambiarEstadoPedido(p, nuevo, ahora())),
    adelantar: (id) => actualizar(id, (p) => adelantarPedido(p, ahora())),
    reemplazar: (pedidos) => guardar(pedidos.filter(esPedido)),
    vaciar: () => guardar([]),
    suscribir: (fn) => {
      suscriptores.add(fn);
      return () => suscriptores.delete(fn);
    },
    destruir: () => {
      dejarDeEscuchar?.();
      suscriptores.clear();
    },
  };
};
