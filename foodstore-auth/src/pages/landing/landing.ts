import { Rol } from "../../types/Rol";
import { logout } from "../../utils/auth";
import { getSession } from "../../utils/localStorage";
import { HOME_POR_ROL, RUTAS } from "../../utils/navigate";

// Landing provisoria (E1): links según la sesión. Se reemplaza en E4.
const linkCheckout = document.querySelector<HTMLAnchorElement>("#link-checkout");
const linkCuenta = document.querySelector<HTMLAnchorElement>("#link-cuenta");
const estadoSesion = document.querySelector<HTMLParagraphElement>("#estado-sesion");
const botonLogout = document.querySelector<HTMLButtonElement>("#logoutButton");

const sesion = getSession();

if (linkCheckout) linkCheckout.href = RUTAS.checkout;

if (linkCuenta) {
  if (sesion) {
    linkCuenta.href = HOME_POR_ROL[sesion.role];
    linkCuenta.textContent = sesion.role === Rol.ADMIN ? "Panel" : "Mis pedidos";
  } else {
    linkCuenta.href = RUTAS.login;
  }
}

if (estadoSesion && sesion) {
  estadoSesion.textContent = `Ingresaste como ${sesion.email}.`;
}

if (botonLogout && sesion) {
  botonLogout.hidden = false;
  botonLogout.addEventListener("click", () => {
    logout();
  });
}
