import { conVolver } from "../../domain/rutas";
import { Rol } from "../../types/Rol";
import { textoBienvenida } from "../../domain/sesion";
import { avisar } from "../../ui/toast";
import { getSession, tomarBienvenida } from "../../utils/localStorage";
import { navigate, RUTAS } from "../../utils/navigate";

// Checkout provisorio (E1): prueba el recorrido "confirmar → login → volver".
// El formulario, el carrito y la creación del pedido llegan en E5.
const estadoSesion = document.querySelector<HTMLParagraphElement>("#estado-sesion");
const mensaje = document.querySelector<HTMLParagraphElement>("#mensaje");
const botonConfirmar = document.querySelector<HTMLButtonElement>("#confirmar");
const linkLanding = document.querySelector<HTMLAnchorElement>("#link-landing");

if (linkLanding) linkLanding.href = RUTAS.landing;

const sesion = getSession();

if (estadoSesion && sesion) {
  estadoSesion.textContent = `Ingresaste como ${sesion.email}.`;
}

const bienvenida = tomarBienvenida();
if (bienvenida && sesion) avisar(textoBienvenida(bienvenida));

botonConfirmar?.addEventListener("click", () => {
  const actual = getSession();

  // Sin sesión: login y vuelta al checkout.
  if (!actual) {
    navigate(conVolver(RUTAS.login, "checkout"));
    return;
  }

  if (!mensaje) return;

  // El admin no compra.
  if (actual.role === Rol.ADMIN) {
    mensaje.textContent = "Para pedir, ingresá con una cuenta de cliente.";
    return;
  }

  mensaje.textContent =
    "¡Listo! Acá se va a crear tu pedido cuando esté el checkout completo.";
});
