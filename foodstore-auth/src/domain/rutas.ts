import { Rol } from "../types/Rol";
import type { SessionUser } from "../types/IUser";

// Zonas de la aplicación:
// - admin / client: protegidas por rol.
// - auth: login y registro (con sesión, se redirige al home o a `volver`).
// - abierta: landing, checkout y cualquier otra página pública.
export type Zona = Rol | "auth" | "abierta";

// Determina la zona según la ruta. Funciona igual en dev ("/") y en el
// build de GitHub Pages ("/Prototipos-Frontend/foodstore-demo/").
export const obtenerZona = (path: string): Zona => {
  if (path.includes("/admin/")) return Rol.ADMIN;
  if (path.includes("/client/")) return Rol.CLIENT;
  if (path.includes("/auth/")) return "auth";
  return "abierta";
};

// Lista blanca de destinos a los que se puede volver después del login.
// `volver` nunca es una URL: es una clave que se traduce con RUTAS.
export const DESTINOS_VOLVER = ["checkout"] as const;
export type DestinoVolver = (typeof DESTINOS_VOLVER)[number];

export const PARAM_VOLVER = "volver";

const esDestinoVolver = (valor: string): valor is DestinoVolver =>
  (DESTINOS_VOLVER as readonly string[]).includes(valor);

// Lee `volver` de un query string y lo valida contra la lista blanca.
export const resolverVolver = (search: string): DestinoVolver | null => {
  const valor = new URLSearchParams(search).get(PARAM_VOLVER);
  if (valor === null) return null;
  return esDestinoVolver(valor) ? valor : null;
};

// Agrega `volver` a una ruta para que sobreviva el recorrido login ↔ registro.
export const conVolver = (ruta: string, volver: DestinoVolver | null): string => {
  if (volver === null) return ruta;
  const separador = ruta.includes("?") ? "&" : "?";
  return `${ruta}${separador}${PARAM_VOLVER}=${encodeURIComponent(volver)}`;
};

// Adónde ir después de un login (o registro) exitoso: el cliente vuelve al
// destino pedido (si lo hay) o va directo a la carta a pedir; el admin
// siempre va a su panel.
export const destinoTrasLogin = (
  rol: Rol,
  volver: DestinoVolver | null
): Rol.ADMIN | "carta" | DestinoVolver => {
  if (rol === Rol.ADMIN) return Rol.ADMIN;
  return volver ?? "carta";
};

export type DestinoRedireccion = "landing" | "carta" | "login" | Rol | DestinoVolver;

export interface DatosVolverAuth {
  readonly destino: "landing" | DestinoVolver;
  readonly texto: string;
}

const TEXTO_POR_VOLVER: Readonly<Record<DestinoVolver, string>> = {
  checkout: "Volver al pedido",
};

// Enlace superior de login/registro: vuelve al pedido si `volver` está en la
// lista blanca, o a la carta principal en cualquier otro caso.
export const datosVolverAuth = (volver: DestinoVolver | null): DatosVolverAuth =>
  volver !== null
    ? { destino: volver, texto: TEXTO_POR_VOLVER[volver] }
    : { destino: "landing", texto: "Volver a la carta" };

export type DecisionAcceso =
  | { tipo: "mostrar" }
  | { tipo: "redirigir"; destino: DestinoRedireccion };

// Decide qué hacer al cargar una página según su zona, la sesión y `volver`.
export const decidirAcceso = (
  zona: Zona,
  sesion: SessionUser | null,
  volver: DestinoVolver | null
): DecisionAcceso => {
  if (zona === "abierta") return { tipo: "mostrar" };

  if (zona === "auth") {
    if (!sesion) return { tipo: "mostrar" };
    return { tipo: "redirigir", destino: destinoTrasLogin(sesion.role, volver) };
  }

  // Zonas protegidas (admin o client).
  if (!sesion) return { tipo: "redirigir", destino: "login" };
  if (sesion.role !== zona) return { tipo: "redirigir", destino: sesion.role };
  return { tipo: "mostrar" };
};
