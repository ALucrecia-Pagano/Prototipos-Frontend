// Cómo se entera el resto de la página (y las otras pestañas) de un cambio.
// Inyectable: en el navegador es window; en los tests, un canal falso.
export interface CanalCambios {
  // Avisa a componentes sueltos de esta pestaña (p. ej. "fs:carrito").
  emitir(nombre: string, detalle: unknown): void;
  // Escucha el evento `storage` (cambios hechos en otra pestaña). Devuelve cómo dejar de escuchar.
  alCambiarStorage(fn: (clave: string | null) => void): () => void;
}

export const canalVentana = (ventana: EventTarget): CanalCambios => ({
  emitir: (nombre, detalle) => {
    ventana.dispatchEvent(new CustomEvent(nombre, { detail: detalle }));
  },
  alCambiarStorage: (fn) => {
    const manejar = (evento: Event): void => {
      fn((evento as StorageEvent).key);
    };
    ventana.addEventListener("storage", manejar);
    return () => ventana.removeEventListener("storage", manejar);
  },
});
