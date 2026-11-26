import { LOCAL } from "../data/local";
import type { Entrega } from "../types/Pedido";

export const PARAM_MESA = "mesa";

export const esMesaValida = (mesa: number): boolean =>
  Number.isInteger(mesa) && mesa >= LOCAL.mesas.min && mesa <= LOCAL.mesas.max;

// Solo dígitos, sin ceros a la izquierda ni signos: "12" sí; "012", "+5", "1e1", " 12" no.
const ENTERO_ESTRICTO = /^[1-9][0-9]*$/;

// QR de mesa simulado (D19): `?mesa=N` con N entero de 1 a 40.
export const resolverMesa = (search: string): number | null => {
  const valor = new URLSearchParams(search).get(PARAM_MESA);
  if (valor === null || !ENTERO_ESTRICTO.test(valor)) return null;
  const mesa = Number(valor);
  return esMesaValida(mesa) ? mesa : null;
};

const TELEFONO_MIN_DIGITOS = 8;

const tieneTexto = (valor: string): boolean => valor.trim().length > 0;

// Validación simple: solo dígitos, espacios, guiones, paréntesis y +, con al menos 8 dígitos.
const esTelefonoValido = (telefono: string): boolean =>
  /^[0-9+\-\s()]+$/.test(telefono) &&
  telefono.replace(/\D/g, "").length >= TELEFONO_MIN_DIGITOS;

const esZonaValida = (zona: string): boolean => LOCAL.zonas.some((z) => z.id === zona);

// Qué pide cada modo (D19): delivery todo; retiro nombre y teléfono; local nombre y mesa.
export const validarEntrega = (entrega: Entrega): boolean => {
  if (!tieneTexto(entrega.nombre)) return false;
  switch (entrega.modo) {
    case "delivery":
      return (
        esTelefonoValido(entrega.telefono) &&
        tieneTexto(entrega.direccion) &&
        esZonaValida(entrega.zona)
      );
    case "retiro":
      return esTelefonoValido(entrega.telefono);
    case "local":
      return esMesaValida(entrega.mesa);
  }
};
