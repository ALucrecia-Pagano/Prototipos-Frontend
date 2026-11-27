// Lo mínimo de Web Storage que usan los stores; inyectable para testear.
export interface StorageLike {
  getItem(clave: string): string | null;
  setItem(clave: string, valor: string): void;
  removeItem(clave: string): void;
}

// Claves propias: prefijo fs: y versión (D10: users y userData no se tocan).
export const CLAVES = {
  carrito: "fs:carrito:v2", // v2 (D24): cambiaron ids del catálogo (hotdog-crispy, volcan-ddl…)
  pedidos: "fs:pedidos:v1",
  secuencia: "fs:pedidos:secuencia:v1",
  mesa: "fs:mesa:v1",
  borrador: "fs:checkout:borrador:v1", // formulario del checkout (sessionStorage)
  pistaRueda: "fs:rueda-pista:v1",
  avisoCarrito: "fs:aviso-carrito:v1", // "Repetir pedido" → landing (sessionStorage)
  llamados: "fs:llamados:v1", // servicio en mesa: mozo, cuenta, pedidos rápidos (E11)
} as const;

// Versiones anteriores que ya no se leen: se borran al arrancar para no dejar
// basura en el origen compartido de GitHub Pages.
export const CLAVES_OBSOLETAS: readonly string[] = ["fs:carrito:v1"];

export const crearStorageMemoria = (): StorageLike => {
  const datos = new Map<string, string>();
  return {
    getItem: (clave) => datos.get(clave) ?? null,
    setItem: (clave, valor) => {
      datos.set(clave, valor);
    },
    removeItem: (clave) => {
      datos.delete(clave);
    },
  };
};

// Acceder a localStorage puede tirar (modo privado estricto, cookies bloqueadas):
// en ese caso la demo sigue funcionando en memoria.
export const storageSeguro = (obtener: () => StorageLike): StorageLike => {
  try {
    return obtener();
  } catch {
    return crearStorageMemoria();
  }
};

const borrarSinRomper = (storage: StorageLike, clave: string): void => {
  try {
    storage.removeItem(clave);
  } catch {
    // Si ni siquiera se puede borrar, se ignora: la próxima lectura vuelve a validar.
  }
};

export const limpiarObsoletas = (storage: StorageLike): void => {
  for (const clave of CLAVES_OBSOLETAS) borrarSinRomper(storage, clave);
};

// Lee y valida. `validar` devuelve el valor (posiblemente saneado) o null si la
// forma no sirve. JSON corrupto o forma inválida → se limpia la clave y null.
export const leerJSON = <T>(
  storage: StorageLike,
  clave: string,
  validar: (valor: unknown) => T | null
): T | null => {
  let crudo: string | null;
  try {
    crudo = storage.getItem(clave);
  } catch {
    return null;
  }
  if (crudo === null) return null;

  try {
    const valido = validar(JSON.parse(crudo));
    if (valido === null) borrarSinRomper(storage, clave);
    return valido;
  } catch {
    borrarSinRomper(storage, clave);
    return null;
  }
};

// false si no se pudo guardar (cuota llena, storage bloqueado).
export const escribirJSON = (storage: StorageLike, clave: string, valor: unknown): boolean => {
  try {
    storage.setItem(clave, JSON.stringify(valor));
    return true;
  } catch {
    return false;
  }
};
