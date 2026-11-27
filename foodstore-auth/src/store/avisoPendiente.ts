import { CLAVES, escribirJSON, leerJSON, type StorageLike } from "./persistencia";

// "Repetir pedido" (D20) arma el carrito en "Mis pedidos" y lleva a la landing:
// el aviso viaja en sessionStorage y la landing lo toma una sola vez para
// abrir el drawer del carrito y mostrar el toast.

export interface AvisoCarrito {
  readonly texto: string;
}

export const dejarAvisoCarrito = (sesion: StorageLike, texto: string): void => {
  escribirJSON(sesion, CLAVES.avisoCarrito, { texto });
};

export const tomarAvisoCarrito = (sesion: StorageLike): AvisoCarrito | null => {
  const aviso = leerJSON(sesion, CLAVES.avisoCarrito, (v) =>
    typeof v === "object" && v !== null && typeof (v as AvisoCarrito).texto === "string"
      ? { texto: (v as AvisoCarrito).texto }
      : null
  );
  try {
    sesion.removeItem(CLAVES.avisoCarrito);
  } catch {
    // Sin storage no hay nada que borrar.
  }
  return aviso;
};
