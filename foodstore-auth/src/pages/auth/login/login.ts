import { conVolver, datosVolverAuth, destinoTrasLogin, resolverVolver } from "../../../domain/rutas";
import { nombreVisible } from "../../../domain/sesion";
import { Rol } from "../../../types/Rol";
import {
  findUserByEmail,
  guardarBienvenida,
  saveSession,
  tomarEmailPendiente,
  USUARIOS_DEMO,
  type CuentaDemo,
} from "../../../utils/localStorage";
import { navigate, RUTAS, rutaDeDestino } from "../../../utils/navigate";

type TipoMensaje = "error" | "exito";

const form = document.querySelector<HTMLFormElement>("#form-login");
const mensaje = document.querySelector<HTMLParagraphElement>("#mensaje");
const subtitulo = document.querySelector<HTMLParagraphElement>("#subtitulo");
const linkVolver = document.querySelector<HTMLAnchorElement>("#link-volver");
const linkMarca = document.querySelector<HTMLAnchorElement>("#link-marca");
const linkRegistro = document.querySelector<HTMLAnchorElement>("#link-registro");
const inputEmail = document.querySelector<HTMLInputElement>("#email");
const inputPassword = document.querySelector<HTMLInputElement>("#password");
const botonesDemo = document.querySelectorAll<HTMLButtonElement>("[data-cuenta-demo]");

// Destino validado contra la lista blanca (null si no hay o no es válido).
const volver = resolverVolver(window.location.search);
const infoVolver = datosVolverAuth(volver);

if (linkVolver) {
  linkVolver.href = rutaDeDestino(infoVolver.destino);
  const etiqueta = linkVolver.querySelector<HTMLElement>("[data-volver-texto]");
  if (etiqueta) etiqueta.textContent = infoVolver.texto;
}

if (linkMarca) {
  linkMarca.href = RUTAS.landing;
}

// Muestra un mensaje con el estilo correspondiente al tipo.
const mostrarMensaje = (texto: string, tipo: TipoMensaje): void => {
  if (!mensaje) return;
  mensaje.textContent = texto;
  mensaje.className = `auth__message auth__message--${tipo}`;
};

// Lee un campo del formulario como string recortado.
const leerCampo = (formData: FormData, campo: string): string => {
  const valor = formData.get(campo);
  return typeof valor === "string" ? valor.trim() : "";
};

const esCuentaDemo = (valor: string | undefined): valor is CuentaDemo =>
  valor !== undefined && Object.hasOwn(USUARIOS_DEMO, valor);

// El link a registro conserva `volver` para no perder el recorrido.
if (linkRegistro && volver) {
  linkRegistro.href = conVolver(linkRegistro.href, volver);
}

if (subtitulo && volver === "checkout") {
  subtitulo.textContent = "Ingresá para confirmar tu pedido.";
}

// Email recién registrado: se deja prellenado y el foco va a la contraseña.
const emailPendiente = tomarEmailPendiente();
if (emailPendiente && inputEmail) {
  inputEmail.value = emailPendiente;
  inputPassword?.focus();
}

if (form) {
  form.addEventListener("submit", (e: SubmitEvent) => {
    e.preventDefault();

    const formData = new FormData(form);
    const email = leerCampo(formData, "email");
    const password = leerCampo(formData, "password");

    // a) Campos vacíos.
    if (!email || !password) {
      mostrarMensaje("Completá todos los campos.", "error");
      return;
    }

    // b) Credenciales inválidas: mismo mensaje para no revelar cuál falló.
    const usuario = findUserByEmail(email);
    if (!usuario || usuario.password !== password) {
      mostrarMensaje("Email o contraseña incorrectos.", "error");
      return;
    }

    // c) Sesión y redirección: el cliente va a `volver` o directo a la carta
    // (con un saludo al llegar); el admin, a su panel.
    saveSession({ email: usuario.email, role: usuario.role });
    if (usuario.role === Rol.CLIENT) guardarBienvenida(nombreVisible(usuario.email));
    navigate(rutaDeDestino(destinoTrasLogin(usuario.role, volver)));
  });

  // Acceso rápido con cuentas demo: completa el formulario y usa el mismo flujo.
  botonesDemo.forEach((boton) => {
    boton.addEventListener("click", () => {
      const cuenta = boton.dataset.cuentaDemo;
      if (!esCuentaDemo(cuenta) || !inputEmail || !inputPassword) return;
      inputEmail.value = USUARIOS_DEMO[cuenta].email;
      inputPassword.value = USUARIOS_DEMO[cuenta].password;
      form.requestSubmit();
    });
  });
}
