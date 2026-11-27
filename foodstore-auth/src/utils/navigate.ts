import { Rol } from "../types/Rol";
import type { DestinoRedireccion, DestinoVolver } from "../domain/rutas";

// "/" en desarrollo, subcarpeta de GitHub Pages en el build
export const BASE = import.meta.env.BASE_URL;

export const LOGIN_ROUTE = `${BASE}src/pages/auth/login/login.html`;

export const HOME_POR_ROL: Record<Rol, string> = {
  [Rol.ADMIN]: `${BASE}src/pages/admin/home/home.html`,
  [Rol.CLIENT]: `${BASE}src/pages/client/home/home.html`,
};

// Registro central de rutas de la app.
export const RUTAS = {
  landing: BASE,
  carta: `${BASE}#carta`, // ancla de la sección de carta en la landing
  login: LOGIN_ROUTE,
  registro: `${BASE}src/pages/auth/registro/registro.html`,
  checkout: `${BASE}src/pages/checkout/checkout.html`,
  misPedidos: HOME_POR_ROL[Rol.CLIENT],
  panelAdmin: HOME_POR_ROL[Rol.ADMIN],
  seguimiento: (id: string): string =>
    `${BASE}src/pages/client/pedido/pedido.html?id=${encodeURIComponent(id)}`,
} as const;

// Traducción de cada destino de `volver` a su ruta real.
const RUTA_POR_VOLVER: Record<DestinoVolver, string> = {
  checkout: RUTAS.checkout,
};

export const rutaDeDestino = (destino: DestinoRedireccion): string => {
  if (destino === "landing") return RUTAS.landing;
  if (destino === "carta") return RUTAS.carta;
  if (destino === "login") return LOGIN_ROUTE;
  if (destino === Rol.ADMIN || destino === Rol.CLIENT) return HOME_POR_ROL[destino];
  return RUTA_POR_VOLVER[destino];
};

export const navigate = (route: string) => {
  window.location.href = route;
};
