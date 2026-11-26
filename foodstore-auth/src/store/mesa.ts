import { esMesaValida, resolverMesa } from "../domain/entrega";
import { CLAVES, escribirJSON, leerJSON, type StorageLike } from "./persistencia";

// QR de mesa simulado (D19). Se usa con sessionStorage: la mesa vale para esta
// pestaña y sobrevive la ida y vuelta al login, pero no queda para otra visita.
// Una mesa válida en la URL manda; si no hay (o es inválida), vale la guardada.
export const mesaActiva = (search: string, sesion: StorageLike): number | null => {
  const deLaUrl = resolverMesa(search);
  if (deLaUrl !== null) {
    escribirJSON(sesion, CLAVES.mesa, deLaUrl);
    return deLaUrl;
  }
  return leerJSON(sesion, CLAVES.mesa, (v) =>
    typeof v === "number" && esMesaValida(v) ? v : null
  );
};

// Para cuando la persona cambia de modo o el pedido ya se confirmó.
export const olvidarMesa = (sesion: StorageLike): void => {
  try {
    sesion.removeItem(CLAVES.mesa);
  } catch {
    // Sin storage no hay nada que olvidar.
  }
};
