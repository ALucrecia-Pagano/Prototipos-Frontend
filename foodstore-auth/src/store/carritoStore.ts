import {
  agregarItem,
  cambiarCantidad as cambiarCantidadItems,
  detallarItem,
  quitarItem,
  resumir,
  sanearItems,
} from "../domain/carrito";
import type { EstadoCarrito, ItemCarrito, NuevoItem, ResumenCarrito } from "../types/Carrito";
import type { ModoEntrega } from "../types/Pedido";
import type { Producto } from "../types/Producto";
import type { CanalCambios } from "./canal";
import { CLAVES, escribirJSON, leerJSON, type StorageLike } from "./persistencia";

export const EVENTO_CARRITO = "fs:carrito";

export interface CarritoStore {
  estado(): EstadoCarrito;
  resumen(modo: ModoEntrega): ResumenCarrito;
  agregar(item: NuevoItem): void; // si la línea existe, suma cantidad
  cambiarCantidad(lineaId: string, cantidad: number): void; // 0 → quita
  quitar(lineaId: string): ItemCarrito | null; // devuelve lo quitado para "Deshacer"
  vaciar(): void;
  suscribir(fn: (estado: EstadoCarrito) => void): () => void;
  destruir(): void; // deja de escuchar otras pestañas
}

export interface DepsCarrito {
  readonly storage: StorageLike;
  readonly catalogo: readonly Producto[];
  readonly canal?: CanalCambios;
  readonly ahora?: () => Date;
}

// Valida la forma guardada; los items se sanean contra el catálogo actual.
const leerItemsCrudos = (valor: unknown): readonly unknown[] | null => {
  if (typeof valor !== "object" || valor === null) return null;
  const v = valor as Record<string, unknown>;
  return v.version === 1 && Array.isArray(v.items) ? v.items : null;
};

export const crearCarritoStore = ({
  storage,
  catalogo,
  canal,
  ahora = () => new Date(),
}: DepsCarrito): CarritoStore => {
  const suscriptores = new Set<(estado: EstadoCarrito) => void>();

  const nuevoEstado = (items: readonly ItemCarrito[]): EstadoCarrito => ({
    version: 1,
    items,
    actualizado: ahora().toISOString(),
  });

  // Lee del storage; si hubo que descartar o corregir algo, reescribe la versión limpia.
  const cargar = (): EstadoCarrito => {
    const crudos = leerJSON(storage, CLAVES.carrito, leerItemsCrudos);
    if (crudos === null) return nuevoEstado([]);
    const items = sanearItems(crudos, catalogo);
    const estado = nuevoEstado(items);
    if (JSON.stringify(items) !== JSON.stringify(crudos)) {
      escribirJSON(storage, CLAVES.carrito, estado);
    }
    return estado;
  };

  let actual = cargar();

  const notificar = (): void => {
    for (const fn of suscriptores) fn(actual);
    canal?.emitir(EVENTO_CARRITO, actual);
  };

  const guardar = (items: readonly ItemCarrito[]): void => {
    actual = nuevoEstado(items);
    escribirJSON(storage, CLAVES.carrito, actual);
    notificar();
  };

  const dejarDeEscuchar = canal?.alCambiarStorage((clave) => {
    if (clave !== null && clave !== CLAVES.carrito) return;
    actual = cargar();
    notificar();
  });

  return {
    estado: () => actual,
    resumen: (modo) => resumir(actual.items, catalogo, modo),
    agregar: (item) => {
      const [nuevo] = agregarItem([], item);
      if (!detallarItem(nuevo, catalogo)) return;
      guardar(agregarItem(actual.items, item));
    },
    cambiarCantidad: (lineaId, cantidad) => {
      guardar(cambiarCantidadItems(actual.items, lineaId, cantidad));
    },
    quitar: (lineaId) => {
      const { items, quitado } = quitarItem(actual.items, lineaId);
      if (quitado) guardar(items);
      return quitado;
    },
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
