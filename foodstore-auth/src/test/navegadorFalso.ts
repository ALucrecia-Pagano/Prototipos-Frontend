import type { CanalCambios } from "../store/canal";
import { crearStorageMemoria, type StorageLike } from "../store/persistencia";

export interface PestaniaFalsa {
  readonly storage: StorageLike;
  readonly canal: CanalCambios;
  readonly emitidos: Array<{ nombre: string; detalle: unknown }>;
}

// Varias pestañas que comparten un mismo localStorage. Como en el navegador,
// escribir desde una pestaña dispara `storage` en todas las demás (no en ella).
export const crearNavegadorFalso = () => {
  const compartido = crearStorageMemoria();
  const oyentes = new Map<number, Set<(clave: string | null) => void>>();
  let siguiente = 0;

  const avisarAOtras = (origen: number, clave: string | null): void => {
    for (const [id, fns] of oyentes) if (id !== origen) for (const fn of fns) fn(clave);
  };

  const pestania = (): PestaniaFalsa => {
    const id = siguiente++;
    oyentes.set(id, new Set());
    const emitidos: PestaniaFalsa["emitidos"] = [];
    return {
      storage: {
        getItem: (clave) => compartido.getItem(clave),
        setItem: (clave, valor) => {
          compartido.setItem(clave, valor);
          avisarAOtras(id, clave);
        },
        removeItem: (clave) => {
          compartido.removeItem(clave);
          avisarAOtras(id, clave);
        },
      },
      canal: {
        emitir: (nombre, detalle) => {
          emitidos.push({ nombre, detalle });
        },
        alCambiarStorage: (fn) => {
          oyentes.get(id)?.add(fn);
          return () => oyentes.get(id)?.delete(fn);
        },
      },
      emitidos,
    };
  };

  // Escribe "a mano" (como alguien editando en DevTools) y avisa a todas las pestañas.
  const escribirDesdeAfuera = (clave: string, valor: string): void => {
    compartido.setItem(clave, valor);
    avisarAOtras(-1, clave);
  };

  // localStorage.clear() en otra pestaña: el evento llega con key null.
  const limpiarDesdeAfuera = (claves: readonly string[]): void => {
    for (const clave of claves) compartido.removeItem(clave);
    avisarAOtras(-1, null);
  };

  return { compartido, pestania, escribirDesdeAfuera, limpiarDesdeAfuera };
};
