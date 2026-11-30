// Textos de la sesión del cliente (puros, testeables). La cuenta no guarda un
// nombre: se deriva de la parte local del email ("ana.perez@…" → "Ana").

const NOMBRE_GENERICO = "cliente";

export const nombreVisible = (email: string): string => {
  const local = email.split("@")[0] ?? "";
  const primero = local.split(/[._+-]/).find((t) => t.length > 0) ?? "";
  if (!primero) return NOMBRE_GENERICO;
  return primero.charAt(0).toLocaleUpperCase("es") + primero.slice(1).toLocaleLowerCase("es");
};

// Nombre real de la cuenta, si se guardó uno. A diferencia de nombreVisible, no
// se deriva del email: sirve para precargar formularios ("Luz123" no es un nombre).
export const nombreGuardado = (cuenta: { readonly email: string; readonly nombre?: unknown }): string | null =>
  typeof cuenta.nombre === "string" && cuenta.nombre.trim() ? cuenta.nombre.trim() : null;

export const textoBienvenida = (nombre: string): string => `¡Hola, ${nombre}! Ya podés hacer tu pedido`;
