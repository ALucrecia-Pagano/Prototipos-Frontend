import { Rol } from "../../../types/Rol";
import type { IUser } from "../../../types/IUser";
import { conVolver, datosVolverAuth, destinoTrasLogin, resolverVolver } from "../../../domain/rutas";
import { nombreVisible } from "../../../domain/sesion";
import {
  findUserByEmail,
  getUsers,
  guardarBienvenida,
  saveSession,
  saveUsers,
} from "../../../utils/localStorage";
import { navigate, RUTAS, rutaDeDestino } from "../../../utils/navigate";

type TipoMensaje = "error" | "exito";

const form = document.querySelector<HTMLFormElement>("#form-registro");
const mensaje = document.querySelector<HTMLParagraphElement>("#mensaje");
const linkVolver = document.querySelector<HTMLAnchorElement>("#link-volver");
const linkMarca = document.querySelector<HTMLAnchorElement>("#link-marca");
const linkLogin = document.querySelector<HTMLAnchorElement>("#link-login");

// Destino validado contra la lista blanca; se conserva hasta volver al login.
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

if (linkLogin && volver) {
  linkLogin.href = conVolver(linkLogin.href, volver);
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

// Validación simple de formato de email.
const esEmailValido = (email: string): boolean => {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
};

if (form) {
  form.addEventListener("submit", (e: SubmitEvent) => {
    e.preventDefault();

    const formData = new FormData(form);
    const email = leerCampo(formData, "email");
    const password = leerCampo(formData, "password");
    const confirmPassword = leerCampo(formData, "confirmPassword");

    // a) Campos vacíos.
    if (!email || !password || !confirmPassword) {
      mostrarMensaje("Completá todos los campos.", "error");
      return;
    }

    // b) Formato de email.
    if (!esEmailValido(email)) {
      mostrarMensaje("Ingresá un email válido.", "error");
      return;
    }

    // c) Longitud mínima de la contraseña.
    if (password.length < 6) {
      mostrarMensaje(
        "La contraseña debe tener al menos 6 caracteres.",
        "error"
      );
      return;
    }

    // d) Confirmación de contraseña.
    if (password !== confirmPassword) {
      mostrarMensaje("Las contraseñas no coinciden.", "error");
      return;
    }

    // e) Email ya registrado.
    if (findUserByEmail(email)) {
      mostrarMensaje("Ya existe una cuenta con ese email.", "error");
      return;
    }

    const nuevoUsuario: IUser = {
      email: email.toLowerCase(),
      password,
      role: Rol.CLIENT,
    };

    // Igual que tras el login: queda con la sesión iniciada y va a pedir
    // (a la carta, o de vuelta al checkout si vino de ahí).
    saveUsers([...getUsers(), nuevoUsuario]);
    saveSession({ email: nuevoUsuario.email, role: nuevoUsuario.role });
    guardarBienvenida(nombreVisible(nuevoUsuario.email));
    mostrarMensaje("Cuenta creada. ¡Ya podés pedir!", "exito");
    form.reset();
    navigate(rutaDeDestino(destinoTrasLogin(nuevoUsuario.role, volver)));
  });
}
