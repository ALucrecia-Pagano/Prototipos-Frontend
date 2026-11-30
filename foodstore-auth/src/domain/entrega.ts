import { LOCAL } from "../data/local";
import type { Entrega } from "../types/Pedido";

export const PARAM_MESA = "mesa";

export const esMesaValida = (mesa: number): boolean =>
  Number.isInteger(mesa) && mesa >= LOCAL.mesas.min && mesa <= LOCAL.mesas.max;

// Solo dígitos, sin ceros a la izquierda ni signos: "12" sí; "012", "+5", "1e1", " 12" no.
const ENTERO_ESTRICTO = /^[1-9][0-9]*$/;

// QR de mesa simulado (D19): `?mesa=N` con N entero de 1 a 12 (LOCAL.mesas).
export const resolverMesa = (search: string): number | null => {
  const valor = new URLSearchParams(search).get(PARAM_MESA);
  if (valor === null || !ENTERO_ESTRICTO.test(valor)) return null;
  const mesa = Number(valor);
  return esMesaValida(mesa) ? mesa : null;
};

// Opciones del <select> del checkout cuando no se llegó por QR.
export const mesasDisponibles = (): number[] =>
  Array.from({ length: LOCAL.mesas.max - LOCAL.mesas.min + 1 }, (_, i) => LOCAL.mesas.min + i);

const TELEFONO_MIN_DIGITOS = 8;

const tieneTexto = (valor: string): boolean => valor.trim().length > 0;

// Validación simple: solo dígitos, espacios, guiones, paréntesis y +, con al menos 8 dígitos.
const esTelefonoValido = (telefono: string): boolean =>
  /^[0-9+\-\s()]+$/.test(telefono) &&
  telefono.replace(/\D/g, "").length >= TELEFONO_MIN_DIGITOS;

const esZonaValida = (zona: string): boolean => LOCAL.zonas.some((z) => z.id === zona);

export type CampoEntrega = "nombre" | "telefono" | "direccion" | "zona" | "mesa";
export type ErroresEntrega = Partial<Record<CampoEntrega, string>>;

export const MENSAJES_ENTREGA = {
  nombre: "Contanos tu nombre.",
  telefonoVacio: "Dejanos un teléfono para avisarte.",
  telefonoInvalido: "Revisá el teléfono: solo números, con al menos 8 dígitos.",
  direccion: "Indicá la dirección de entrega.",
  zona: "Elegí tu zona de entrega.",
  mesa: `Elegí tu mesa (del ${LOCAL.mesas.min} al ${LOCAL.mesas.max}).`,
} as const;

const errorTelefono = (telefono: string): string | null => {
  if (!tieneTexto(telefono)) return MENSAJES_ENTREGA.telefonoVacio;
  return esTelefonoValido(telefono) ? null : MENSAJES_ENTREGA.telefonoInvalido;
};

// Qué pide cada modo (D19): delivery todo; retiro nombre y teléfono; local
// nombre y mesa. Devuelve un mensaje por campo con problemas (vacío = válido).
export const erroresEntrega = (entrega: Entrega): ErroresEntrega => {
  const errores: ErroresEntrega = {};
  if (!tieneTexto(entrega.nombre)) errores.nombre = MENSAJES_ENTREGA.nombre;
  switch (entrega.modo) {
    case "delivery": {
      const tel = errorTelefono(entrega.telefono);
      if (tel) errores.telefono = tel;
      if (!tieneTexto(entrega.direccion)) errores.direccion = MENSAJES_ENTREGA.direccion;
      if (!esZonaValida(entrega.zona)) errores.zona = MENSAJES_ENTREGA.zona;
      break;
    }
    case "retiro": {
      const tel = errorTelefono(entrega.telefono);
      if (tel) errores.telefono = tel;
      break;
    }
    case "local":
      if (!esMesaValida(entrega.mesa)) errores.mesa = MENSAJES_ENTREGA.mesa;
      break;
  }
  return errores;
};

export const validarEntrega = (entrega: Entrega): boolean =>
  Object.keys(erroresEntrega(entrega)).length === 0;
