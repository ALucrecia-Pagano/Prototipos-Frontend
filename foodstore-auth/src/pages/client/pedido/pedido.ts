import { RUTAS } from "../../../utils/navigate";

// Seguimiento provisorio (E1). El stepper animado llega en E9.
const numeroPedido = document.querySelector<HTMLParagraphElement>("#numero-pedido");
const linkMisPedidos = document.querySelector<HTMLAnchorElement>("#link-mis-pedidos");
const linkLanding = document.querySelector<HTMLAnchorElement>("#link-landing");

if (linkMisPedidos) linkMisPedidos.href = RUTAS.misPedidos;
if (linkLanding) linkLanding.href = RUTAS.landing;

const id = new URLSearchParams(window.location.search).get("id");

// textContent: el id viene de la URL y nunca se inserta como HTML.
if (numeroPedido && id) {
  numeroPedido.textContent = `Pedido ${id}: el seguimiento animado llega pronto.`;
}
