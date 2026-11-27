import { conVolver } from "../domain/rutas";
import { leerBorrador } from "../store/borrador";
import { carrito, sesion } from "../store/instancias";
import { mesaActiva } from "../store/mesa";
import type { ModoEntrega } from "../types/Pedido";
import { getSession } from "../utils/localStorage";
import { RUTAS } from "../utils/navigate";
import { icono } from "./iconos";
import { conectarLineas, detallesDe, lineasHtml, totalesHtml } from "./lineasCarrito";

// Drawer del carrito (3.8, E5): <dialog> modal (el resto de la página queda
// inerte, Escape cierra, el foco vuelve al botón que lo abrió). Panel derecho
// de 420 px en desktop, pantalla completa en mobile.

export interface DrawerCarrito {
  abrir(disparador?: HTMLElement | null): void;
}

// Modo con el que se muestran los totales: el del QR de mesa o el del borrador.
const modoActual = (): ModoEntrega =>
  mesaActiva(window.location.search, sesion) !== null ? "local" : (leerBorrador(sesion)?.modo ?? "delivery");

// "Ir a pagar": con sesión va al checkout; sin sesión, ida y vuelta por el login.
export const destinoIrAPagar = (): string =>
  getSession() ? RUTAS.checkout : conVolver(RUTAS.login, "checkout");

export const montarDrawerCarrito = (): DrawerCarrito => {
  const dialogo = document.createElement("dialog");
  dialogo.id = "drawer-carrito";
  dialogo.className = "drawer";
  dialogo.setAttribute("aria-labelledby", "drawer-titulo");
  dialogo.innerHTML = `
    <div class="drawer__panel">
      <div class="drawer__cabecera">
        <h2 id="drawer-titulo" class="drawer__titulo" tabindex="-1">Tu pedido</h2>
        <button type="button" class="btn btn--icono" data-cerrar-drawer aria-label="Cerrar tu pedido">${icono("cerrar")}</button>
      </div>
      <div class="drawer__cuerpo" data-drawer-cuerpo></div>
      <div class="drawer__pie" data-drawer-pie></div>
    </div>`;
  document.body.append(dialogo);

  const cuerpo = dialogo.querySelector<HTMLElement>("[data-drawer-cuerpo]")!;
  const pie = dialogo.querySelector<HTMLElement>("[data-drawer-pie]")!;
  const titulo = dialogo.querySelector<HTMLElement>("#drawer-titulo")!;
  let disparador: HTMLElement | null = null;

  const { restaurarFoco } = conectarLineas(cuerpo, () => titulo);

  const pintar = (): void => {
    const detalles = detallesDe(carrito.estado().items);
    if (detalles.length === 0) {
      cuerpo.innerHTML = `
        <div class="vacio">
          <span class="vacio__icono" aria-hidden="true">${icono("plancha")}</span>
          <p class="vacio__titulo">La plancha está esperando</p>
          <p class="vacio__texto">Todavía no sumaste nada. Elegí algo de la carta y lo preparamos al toque.</p>
        </div>`;
      pie.innerHTML = `<a class="btn btn--borde drawer__accion" href="${RUTAS.carta}" data-ver-carta-drawer>Ver la carta</a>`;
    } else {
      const modo = modoActual();
      cuerpo.innerHTML = lineasHtml(detalles);
      pie.innerHTML = `
        ${totalesHtml(carrito.resumen(modo), modo)}
        <a class="btn btn--primario drawer__accion" href="${destinoIrAPagar()}">Ir a pagar${icono("flecha-derecha", "btn__flecha")}</a>`;
    }
    restaurarFoco();
  };

  carrito.suscribir(() => {
    if (dialogo.open) pintar();
  });

  const cerrar = (): void => {
    if (dialogo.open) dialogo.close();
  };

  dialogo.querySelector("[data-cerrar-drawer]")?.addEventListener("click", cerrar);
  // Click en el fondo (fuera del panel) cierra.
  dialogo.addEventListener("click", (e) => {
    if (e.target === dialogo) cerrar();
    // "Ver la carta" desde la landing: cierra y deja que el ancla haga su trabajo.
    if ((e.target as Element).closest("[data-ver-carta-drawer]")) cerrar();
  });
  dialogo.addEventListener("close", () => {
    document.documentElement.classList.remove("con-drawer");
    const volverA = disparador;
    disparador = null;
    if (volverA?.isConnected) volverA.focus();
  });

  const abrir = (origen?: HTMLElement | null): void => {
    disparador = origen ?? (document.activeElement as HTMLElement | null);
    pintar();
    document.documentElement.classList.add("con-drawer");
    dialogo.showModal();
    titulo.focus();
  };

  // El botón "Tu pedido" del header abre el drawer en vez de ir al checkout.
  document.querySelectorAll<HTMLAnchorElement>("[data-pedido]").forEach((link) => {
    link.setAttribute("aria-haspopup", "dialog");
    link.setAttribute("aria-controls", dialogo.id);
    link.addEventListener("click", (e) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
      e.preventDefault();
      abrir(link);
    });
  });

  return { abrir };
};
