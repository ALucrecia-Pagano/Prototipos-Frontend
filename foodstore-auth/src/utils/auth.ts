import { clearSession } from "./localStorage";
import { LOGIN_ROUTE, navigate } from "./navigate";

// La lógica de zonas vive en domain/rutas.ts (pura y testeada).
export { obtenerZona } from "../domain/rutas";
export type { Zona } from "../domain/rutas";

export const logout = () => {
  clearSession();
  navigate(LOGIN_ROUTE);
};
