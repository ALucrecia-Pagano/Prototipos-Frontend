import { nombreVisible } from "../domain/sesion";
import { carrito } from "../store/instancias";
import { Rol } from "../types/Rol";
import { logout } from "../utils/auth";
import { getSession } from "../utils/localStorage";
import { HOME_POR_ROL, RUTAS } from "../utils/navigate";

// Header fijo (3.0): contador del pedido conectado al store, acceso según la
// sesión y menú mobile en <dialog>. El drawer del carrito llega en E5; hasta
// entonces "Tu pedido" lleva al checkout.

const textoProductos = (n: number): string => (n === 1 ? "producto" : "productos");

export const cantidadEnPedido = (): number => carrito.resumen("delivery").cantidadTotal;

const pintarContador = (raiz: ParentNode): void => {
  const n = cantidadEnPedido();
  raiz.querySelectorAll<HTMLElement>("[data-contador]").forEach((el) => {
    el.textContent = String(n);
  });
  raiz.querySelectorAll<HTMLElement>("[data-contador-texto]").forEach((el) => {
    el.textContent = ` ${textoProductos(n)}`;
  });
  raiz.querySelectorAll<HTMLElement>("[data-pedido]").forEach((el) => {
    el.classList.toggle("header__pedido--vacio", n === 0);
  });
};

const pintarAcceso = (raiz: ParentNode): void => {
  const sesion = getSession();
  raiz.querySelectorAll<HTMLAnchorElement>("[data-acceso]").forEach((link) => {
    if (sesion) {
      link.href = HOME_POR_ROL[sesion.role];
      link.textContent = sesion.role === Rol.ADMIN ? "Panel" : "Mis pedidos";
    } else {
      link.href = RUTAS.login;
      link.textContent = "Ingresar";
    }
  });
  raiz.querySelectorAll<HTMLElement>("[data-usuario]").forEach((el) => {
    el.hidden = sesion === null;
    el.textContent = sesion ? nombreVisible(sesion.email) : "";
    if (sesion) el.title = sesion.email;
  });
  raiz.querySelectorAll<HTMLButtonElement>("[data-salir]").forEach((boton) => {
    boton.hidden = sesion === null;
    boton.addEventListener("click", () => logout());
  });
};

const montarMenuMobile = (): void => {
  const dialogo = document.querySelector<HTMLDialogElement>("#menu-mobile");
  const abrir = document.querySelector<HTMLButtonElement>("#abrir-menu");
  if (!dialogo || !abrir) return;

  abrir.addEventListener("click", () => {
    dialogo.showModal();
    abrir.setAttribute("aria-expanded", "true");
  });
  dialogo.addEventListener("close", () => {
    abrir.setAttribute("aria-expanded", "false");
    // Si se cerró con un link de la nav, el foco ya está yendo a la sección.
    if (!dialogo.dataset.navegando) abrir.focus();
    delete dialogo.dataset.navegando;
  });
  dialogo.querySelector("[data-cerrar-menu]")?.addEventListener("click", () => dialogo.close());
  dialogo.querySelectorAll<HTMLAnchorElement>("a[href^='#']").forEach((link) => {
    link.addEventListener("click", () => {
      dialogo.dataset.navegando = "1";
      dialogo.close();
    });
  });
  // Al pasar a desktop el menú no tiene sentido abierto.
  window.matchMedia("(min-width: 1024px)").addEventListener("change", (e) => {
    if (e.matches && dialogo.open) dialogo.close();
  });
};

export const montarHeader = (): void => {
  document.querySelectorAll<HTMLAnchorElement>("[data-ir-checkout]").forEach((a) => {
    a.href = RUTAS.checkout;
  });
  pintarAcceso(document);
  pintarContador(document);
  // Cambios propios y de otras pestañas (evento storage) llegan por acá.
  carrito.suscribir(() => pintarContador(document));
  montarMenuMobile();
};

// Texto del anuncio al agregar (3.0): "Agregaste La Clásica Smash. Tu pedido tiene 2 productos."
export const textoAgregado = (nombre: string): string => {
  const n = cantidadEnPedido();
  return `Agregaste ${nombre}. Tu pedido tiene ${n} ${textoProductos(n)}.`;
};
