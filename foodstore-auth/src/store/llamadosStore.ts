import {
  atender as atenderLlamado,
  crearLlamado,
  esLlamado,
  llamadosActivos,
  podar,
  registrar,
  segundosDeEspera,
  ultimoDeMesa,
  type ErrorLlamado,
  type Llamado,
  type PagoCuenta,
  type TipoLlamado,
} from "../domain/llamados";
import type { CanalCambios } from "./canal";
import { CLAVES, escribirJSON, leerJSON, type StorageLike } from "./persistencia";

export const EVENTO_LLAMADOS = "fs:llamados";

export type ResultadoLlamar =
  | { readonly ok: true; readonly llamado: Llamado }
  | { readonly ok: false; readonly error: "espera"; readonly segundos: number }
  | { readonly ok: false; readonly error: ErrorLlamado };

export interface LlamadosStore {
  todos(): readonly Llamado[];
  activos(): readonly Llamado[]; // para el panel: sin los resueltos, pendientes primero
  deMesa(mesa: number, tipo: TipoLlamado): Llamado | null; // el activo, para el cliente
  espera(mesa: number, tipo: TipoLlamado): number; // segundos de cooldown (0 = libre)
  llamar(pedido: { mesa: number; tipo: TipoLlamado; pago?: PagoCuenta; mensaje?: string }): ResultadoLlamar;
  atender(id: string): Llamado | null; // admin: "Atender" → el cliente ve "En camino"
  resolver(id: string): boolean; // admin: "Listo" → sale del panel
  suscribir(fn: (llamados: readonly Llamado[]) => void): () => void;
  destruir(): void;
}

export interface DepsLlamados {
  readonly storage: StorageLike;
  readonly canal?: CanalCambios;
  readonly ahora?: () => Date;
}

// Mismo patrón que pedidosStore: localStorage compartido + evento `storage`
// para enterarse de lo que hace la otra pestaña (cliente en la mesa ↔ admin).
export const crearLlamadosStore = ({ storage, canal, ahora = () => new Date() }: DepsLlamados): LlamadosStore => {
  const suscriptores = new Set<(llamados: readonly Llamado[]) => void>();

  const cargar = (): readonly Llamado[] => {
    const crudos = leerJSON(storage, CLAVES.llamados, (v) => (Array.isArray(v) ? v : null));
    if (crudos === null) return [];
    const validos = crudos.filter(esLlamado);
    if (validos.length !== crudos.length) escribirJSON(storage, CLAVES.llamados, validos);
    return validos;
  };

  let actual = cargar();

  const notificar = (): void => {
    for (const fn of suscriptores) fn(actual);
    canal?.emitir(EVENTO_LLAMADOS, actual);
  };

  const guardar = (llamados: readonly Llamado[]): void => {
    actual = podar(llamados, ahora());
    escribirJSON(storage, CLAVES.llamados, actual);
    notificar();
  };

  const dejarDeEscuchar = canal?.alCambiarStorage((clave) => {
    if (clave !== null && clave !== CLAVES.llamados) return;
    actual = cargar();
    notificar();
  });

  return {
    todos: () => actual,
    activos: () => llamadosActivos(actual),
    deMesa: (mesa, tipo) => ultimoDeMesa(actual, mesa, tipo),
    espera: (mesa, tipo) => segundosDeEspera(actual, mesa, tipo, ahora()),
    llamar: ({ mesa, tipo, pago, mensaje }) => {
      const momento = ahora();
      const r = crearLlamado({ mesa, tipo, pago, mensaje, ahora: momento });
      if (!r.ok) return r;
      const segundos = segundosDeEspera(actual, mesa, tipo, momento);
      if (segundos > 0) return { ok: false, error: "espera", segundos };
      guardar(registrar(actual, r.llamado));
      return r;
    },
    atender: (id) => {
      const original = actual.find((l) => l.id === id);
      if (!original) return null;
      const nuevo = atenderLlamado(original, ahora());
      if (nuevo === original) return null;
      guardar(actual.map((l) => (l.id === id ? nuevo : l)));
      return nuevo;
    },
    resolver: (id) => {
      const original = actual.find((l) => l.id === id);
      if (!original || original.estado === "listo") return false;
      guardar(actual.map((l): Llamado => (l.id === id ? { ...l, estado: "listo" } : l)));
      return true;
    },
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
