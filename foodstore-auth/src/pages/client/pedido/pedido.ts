import { CATALOGO } from "../../../data/catalogo";
import { PLACEHOLDER_PRODUCTO } from "../../../assets/imagenes";
import { formatearARS } from "../../../domain/dinero";
import { textoEnvio } from "../../../domain/checkout";
import { detalleLinea } from "../../../domain/misPedidos";
import { esDelCliente, servicioMesa, vistaSeguimiento, type VistaSeguimiento } from "../../../domain/seguimiento";
import { pedidos, sesion } from "../../../store/instancias";
import { mesaActiva } from "../../../store/mesa";
import type { LineaPedido, Pedido } from "../../../types/Pedido";
import { badgeEstado, iconoEstado } from "../../../ui/badgeEstado";
import { montarDrawerCarrito } from "../../../ui/drawerCarrito";
import { montarHeader } from "../../../ui/header";
import { icono } from "../../../ui/iconos";
import { montarPanelMesa, type PanelMesa } from "../../../ui/panelMesa";
import { escapar, imagenProducto } from "../../../ui/tarjetaProducto";
import { getSession } from "../../../utils/localStorage";
import { RUTAS } from "../../../utils/navigate";

// Seguimiento (E9): estado, textos y simulación salen del dominio
// (seguimiento.ts → estadoVisible / etiquetaEstado). Acá solo se pinta.

const $ = <T extends HTMLElement>(id: string): T | null => document.getElementById(id) as T | null;

const id = new URLSearchParams(window.location.search).get("id") ?? "";
const email = getSession()?.email ?? "";

const el = {
  titulo: $("sg-titulo"),
  numero: $("sg-numero"),
  hora: $("sg-hora"),
  noEncontrado: $("sg-no-encontrado"),
  contenido: $("sg-contenido"),
  frase: $("sg-frase"),
  progreso: $("sg-progreso"),
  barra: document.querySelector<HTMLElement>(".sg__barra"),
  pasos: $<HTMLOListElement>("sg-pasos"),
  camino: $("sg-camino"),
  cancelado: $("sg-cancelado"),
  nota: $("sg-nota"),
  adelantar: $<HTMLButtonElement>("sg-adelantar"),
  mesa: $("sg-mesa"),
  mesaNumero: $("sg-mesa-numero"),
  llamarMozo: $<HTMLButtonElement>("sg-llamar-mozo"),
  pedirCuenta: $<HTMLButtonElement>("sg-pedir-cuenta"),
  lineas: $<HTMLUListElement>("sg-lineas"),
  entrega: $("sg-entrega"),
  pago: $("sg-pago"),
  notaCocinaFila: $("sg-nota-cocina-fila"),
  notaCocina: $("sg-nota-cocina"),
  subtotal: $("sg-subtotal"),
  envio: $("sg-envio"),
  total: $("sg-total"),
};

// — Links —
const RUTA_POR_DATO: Record<string, string> = {
  landing: RUTAS.landing,
  carta: RUTAS.carta,
  local: `${RUTAS.landing}#local`,
  "mis-pedidos": RUTAS.misPedidos,
};
document.querySelectorAll<HTMLAnchorElement>("a[data-ruta]").forEach((a) => {
  const ruta = RUTA_POR_DATO[a.dataset.ruta ?? ""];
  if (ruta) a.href = ruta;
});

montarHeader();
montarDrawerCarrito();

// — Resumen (no cambia con el estado: se pinta una vez) —

const fotoLinea = (linea: LineaPedido): string => {
  const producto = CATALOGO.find((p) => p.id === linea.productoId);
  return producto
    ? imagenProducto(producto, { clase: "mp-linea__foto", ancho: 56, alto: 56 })
    : `<img class="mp-linea__foto mp-linea__foto--placeholder" src="${PLACEHOLDER_PRODUCTO}" alt="" width="56" height="56" loading="lazy" decoding="async">`;
};

const lineaHtml = (linea: LineaPedido): string => {
  const detalle = detalleLinea(linea, CATALOGO);
  return `
    <li class="mp-linea">
      ${fotoLinea(linea)}
      <div class="mp-linea__info">
        <p class="mp-linea__nombre">${escapar(linea.nombre)}</p>
        ${detalle ? `<p class="mp-linea__detalle">${escapar(detalle)}</p>` : ""}
        ${linea.nota ? `<p class="mp-linea__detalle mp-linea__nota">“${escapar(linea.nota)}”</p>` : ""}
      </div>
      <p class="mp-linea__cantidad num"><span class="visually-hidden">Cantidad: </span>× ${linea.cantidad}</p>
      <p class="mp-linea__precio num"><span class="visually-hidden">Subtotal: </span>${formatearARS(
        linea.precioUnitario * linea.cantidad
      )}</p>
    </li>`;
};

const pintarResumen = (p: Pedido, v: VistaSeguimiento): void => {
  if (el.numero) el.numero.textContent = p.id;
  document.title = `Pedido ${p.id} | Food Store`;
  if (el.lineas) el.lineas.innerHTML = p.lineas.map(lineaHtml).join("");
  if (el.entrega) el.entrega.textContent = v.entrega;
  if (el.pago) el.pago.textContent = v.pago;
  if (el.notaCocinaFila && el.notaCocina) {
    el.notaCocinaFila.hidden = !p.nota;
    el.notaCocina.textContent = p.nota ?? "";
  }
  if (el.subtotal) el.subtotal.textContent = formatearARS(p.subtotal);
  if (el.envio) el.envio.textContent = textoEnvio(p.envio, p.entrega.modo);
  if (el.total) el.total.textContent = formatearARS(p.total);
};

// — Estado —

const pasoHtml = (paso: VistaSeguimiento["pasos"][number], i: number, v: VistaSeguimiento, p: Pedido): string => {
  const fase = paso.fase;
  const textoFase = fase === "hecho" ? "completado" : fase === "actual" ? "actual" : "pendiente";
  return `
    <li class="sg-paso sg-paso--${fase}" data-estado="${paso.estado}"${fase === "actual" ? ' aria-current="step"' : ""}>
      <span class="sg-paso__icono">${icono(fase === "hecho" ? "check" : iconoEstado(paso.estado, p.entrega.modo))}</span>
      <span class="sg-paso__texto">${escapar(paso.etiqueta)}</span>
      <span class="visually-hidden">: paso ${i + 1} de ${v.pasos.length}, ${textoFase}</span>
    </li>`;
};

// — Servicio en mesa (pedidos de mesa) —
// La mesa activa (QR de esta pestaña) se lee una vez; el panel se monta la
// primera vez que hace falta, sin botón flotante: lo abre la barra "Mesa N".
const mesaDeLaPestania = mesaActiva(window.location.search, sesion);
let panelMesa: { mesa: number; panel: PanelMesa } | null = null;

const panelDe = (mesa: number): PanelMesa => {
  if (panelMesa?.mesa !== mesa) panelMesa = { mesa, panel: montarPanelMesa(mesa, { conBotonFlotante: false }) };
  return panelMesa.panel;
};

const pintarMesa = (p: Pedido, v: VistaSeguimiento): void => {
  const servicio = servicioMesa(p, v.estado, mesaDeLaPestania);
  if (el.mesa) el.mesa.hidden = servicio === null;
  if (!servicio) return;
  if (el.mesaNumero) el.mesaNumero.textContent = String(servicio.mesa);
  // Al llegar a "En tu mesa", "Pedir la cuenta" pasa a ser el botón destacado.
  el.pedirCuenta?.classList.toggle("btn--primario", servicio.cuentaDestacada);
  el.pedirCuenta?.classList.toggle("btn--borde", !servicio.cuentaDestacada);
};

const abrirServicio = (seccion: "mozo" | "cuenta", origen: HTMLElement | null): void => {
  const p = pedidos.buscar(id);
  if (!esDelCliente(p, email)) return;
  const servicio = servicioMesa(p, vistaSeguimiento(p, new Date()).estado, mesaDeLaPestania);
  if (servicio) panelDe(servicio.mesa).abrir(seccion, origen);
};

el.llamarMozo?.addEventListener("click", () => abrirServicio("mozo", el.llamarMozo));
el.pedirCuenta?.addEventListener("click", () => abrirServicio("cuenta", el.pedirCuenta));

const NOTA_SIMULADA = "Seguimiento simulado: el estado avanza solo cada unos segundos.";
const NOTA_EN_VIVO = "Seguimiento simulado: ahora lo actualiza el local en vivo.";

let resumenPintado = false;
let ultimaClave = "";

const pintar = (): void => {
  const p = pedidos.buscar(id);
  const mio = esDelCliente(p, email);
  if (el.noEncontrado) el.noEncontrado.hidden = mio;
  if (el.contenido) el.contenido.hidden = !mio;
  if (!mio) {
    if (el.numero) el.numero.textContent = "";
    if (el.hora) el.hora.hidden = true;
    ultimaClave = "";
    resumenPintado = false;
    return;
  }

  const v = vistaSeguimiento(p, new Date());
  if (!resumenPintado) {
    pintarResumen(p, v);
    resumenPintado = true;
  }

  // Solo se toca el DOM si cambió algo visible: así aria-live anuncia cambios reales.
  const clave = `${v.estado}|${v.simulado}`;
  if (clave === ultimaClave) return;
  ultimaClave = clave;

  const cancelado = v.estado === "cancelado";
  if (el.frase) el.frase.textContent = v.frase;
  if (el.hora) {
    el.hora.hidden = v.horaEstimada === null;
    el.hora.textContent = v.horaEstimada ?? "";
  }

  if (el.progreso) el.progreso.hidden = cancelado;
  if (el.barra) {
    const actual = v.pasos.findIndex((paso) => paso.fase === "actual");
    el.barra.style.setProperty("--progreso", String(v.progreso));
    el.barra.setAttribute("aria-valuenow", String(actual + 1));
    el.barra.setAttribute("aria-valuetext", `Paso ${actual + 1} de ${v.pasos.length}: ${v.etiqueta}`);
  }
  if (el.pasos) el.pasos.innerHTML = v.pasos.map((paso, i) => pasoHtml(paso, i, v, p)).join("");
  if (el.camino) el.camino.hidden = !v.conMoto;

  if (el.cancelado) {
    el.cancelado.hidden = !cancelado;
    el.cancelado.innerHTML = cancelado ? badgeEstado("cancelado", p.entrega.modo, "sg__badge") : "";
  }

  pintarMesa(p, v);

  if (el.nota) el.nota.textContent = v.simulado ? NOTA_SIMULADA : NOTA_EN_VIVO;
  if (el.adelantar) {
    // Si el foco estaba en el botón y se oculta (estado final), pasa al título.
    if (!v.puedeAdelantar && document.activeElement === el.adelantar) el.titulo?.focus();
    el.adelantar.hidden = !v.puedeAdelantar;
  }
};

el.adelantar?.addEventListener("click", () => {
  const p = pedidos.buscar(id);
  if (esDelCliente(p, email)) pedidos.adelantar(id);
});

pintar();
// Adelantar y los cambios del admin en otra pestaña (evento storage) llegan por el store.
pedidos.suscribir(() => pintar());
// La simulación (D8) avanza con el tiempo, sin recargar.
window.setInterval(pintar, 250);
