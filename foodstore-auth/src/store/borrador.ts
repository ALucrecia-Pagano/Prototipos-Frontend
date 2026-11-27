import { leerFormulario, type FormularioCheckout } from "../domain/checkout";
import { CLAVES, escribirJSON, leerJSON, type StorageLike } from "./persistencia";

// Borrador del checkout en sessionStorage (E5): sobrevive la ida y vuelta al
// login y "Seguir pidiendo", pero no queda para otra visita.

export const guardarBorrador = (sesion: StorageLike, formulario: FormularioCheckout): void => {
  escribirJSON(sesion, CLAVES.borrador, formulario);
};

export const leerBorrador = (sesion: StorageLike): FormularioCheckout | null =>
  leerJSON(sesion, CLAVES.borrador, leerFormulario);

export const olvidarBorrador = (sesion: StorageLike): void => {
  try {
    sesion.removeItem(CLAVES.borrador);
  } catch {
    // Sin storage no hay nada que olvidar.
  }
};
