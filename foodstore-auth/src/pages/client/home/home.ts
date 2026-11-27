import { CATALOGO } from "../../../data/catalogo";
import { detalleLinea, textoRepetido, vistaPedido, type VistaPedido } from "../../../domain/misPedidos";
import { esFinal, repetirPedido } from "../../../domain/pedido";
import { formatearARS } from "../../../domain/dinero";
import { PLACEHOLDER_PRODUCTO } from "../../../assets/imagenes";
import { dejarAvisoCarrito } from "../../../store/avisoPendiente";
import { carrito, pedidos, sesion } from "../../../store/instancias";
import type { EstadoPedido, LineaPedido, ModoEntrega, Pedido } from "../../../types/Pedido";
import { montarDrawerCarrito } from "../../../ui/drawerCarrito";
import { montarHeader } from "../../../ui/header";
import { icono, type NombreIcono } from "../../../ui/iconos";
import { escapar, imagenProducto } from "../../../ui/tarjetaProducto";
import { anunciar, avisar } from "../../../ui/toast";
import { getSession } from "../../../utils/localStorage";
import { RUTAS, navigate } from "../../../utils/navigate";

// "Mis pedidos" (E9): pedidos del cliente con sesión, del más nuevo al más viejo.
// Estado, textos y "Repetir pedido" salen del dominio (pedido.ts, misPedidos.ts).

const $ = <T extends Element>(sel: string): T | null => document.querySelector<T>(sel);

const lista = $<HTMLOListElement>("#mp-lista");
const vacio = $<HTMLElement>("#mp-vacio");
const email = getSession()?.email ?? "";

// — Links a la landing —
const RUTA_POR_DATO: Record<string, string> = {
  landing: RUTAS.landing,
  carta: RUTAS.carta,
  armado: `${RUTAS.landing}#armado`,
  local: `${RUTAS.landing}#local`,
};
document.querySelectorAll<HTMLAnchorElement>("a[data-ruta]").forEach((a) => {
  const ruta = RUTA_POR_DATO[a.dataset.ruta ?? ""];
  if (ruta) a.href = ruta;
});

montarHeader();
montarDrawerCarrito();

// — Pintado —

const ICONO_ESTADO: Readonly<Record<EstadoPedido, NombreIcono>> = {
  recibido: "recibido",
  en_plancha: "plancha",
  en_camino: "moto",
  entregado: "entregado",
  cancelado: "cancelado",
};

const iconoEstado = (estado: EstadoPedido, modo: ModoEntrega): NombreIcono =>
  estado === "en_camino" && modo !== "delivery" ? "check" : ICONO_ESTADO[estado];

const badgeHtml = (v: VistaPedido, modo: ModoEntrega): string =>
  `<span class="badge badge--${v.estado} mp-pedido__estado" data-estado="${v.estado}">${icono(
    iconoEstado(v.estado, modo),
    "badge__icono"
  )}<span class="visually-hidden">Estado: </span>${escapar(v.etiqueta)}</span>`;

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

const pedidoHtml = (p: Pedido, i: number, ahora: Date, abierto: boolean): string => {
  const v = vistaPedido(p, ahora);
  const id = escapar(v.id);
  const lineasId = `mp-lineas-${i}`;
  return `
    <li class="mp-pedido" data-pedido-id="${id}">
      <article class="mp-pedido__tarjeta" aria-labelledby="mp-pedido-${i}">
        <div class="mp-pedido__cabecera">
          <h2 class="mp-pedido__numero num" id="mp-pedido-${i}"><span class="visually-hidden">Pedido </span>${id}</h2>
          ${badgeHtml(v, p.entrega.modo)}
        </div>
        <p class="mp-pedido__meta"><time datetime="${escapar(p.creadoEn)}">${escapar(v.fecha)}</time><span aria-hidden="true"> · </span><span class="visually-hidden">, </span>${escapar(v.modo)}</p>
        <p class="mp-pedido__resumen">${escapar(v.cantidad)}<span aria-hidden="true"> · </span><span class="visually-hidden">, total </span><strong class="num">${escapar(v.total)}</strong></p>
        <button type="button" class="mp-pedido__desplegar" data-desplegar="${id}" aria-expanded="${abierto}" aria-controls="${lineasId}">
          <span>${abierto ? "Ocultar productos" : "Ver productos"}</span><span class="visually-hidden"> del pedido ${id}</span>
          <svg class="mp-pedido__chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M6 9l6 6 6-6"/></svg>
        </button>
        <ul class="mp-pedido__lineas" id="${lineasId}" role="list" ${abierto ? "" : "hidden"}>
          ${p.lineas.map(lineaHtml).join("")}
        </ul>
        <div class="mp-pedido__acciones">
          <a class="btn btn--borde" href="${escapar(RUTAS.seguimiento(p.id))}" data-foco="seguir:${id}">Ver seguimiento<span class="visually-hidden"> del pedido ${id}</span></a>
          <button type="button" class="btn btn--primario" data-repetir="${id}" data-foco="repetir:${id}">Repetir pedido<span class="visually-hidden"> ${id}</span></button>
        </div>
      </article>
    </li>`;
};

const delCliente = (): readonly Pedido[] => (email ? pedidos.delCliente(email) : []);

// Para anunciar cambios de estado (otra pestaña, simulación) sin repetir el inicial.
const ultimoEstado = new Map<string, EstadoPedido>();

const anunciarCambios = (lista: readonly Pedido[], ahora: Date): void => {
  const cambios: string[] = [];
  for (const p of lista) {
    const v = vistaPedido(p, ahora);
    const antes = ultimoEstado.get(p.id);
    if (antes !== undefined && antes !== v.estado) cambios.push(`Pedido ${v.id}: ${v.etiqueta}.`);
    ultimoEstado.set(p.id, v.estado);
  }
  if (cambios.length) anunciar(cambios.join(" "));
};

// Repinta conservando qué pedidos estaban desplegados y dónde estaba el foco.
const pintar = (): void => {
  if (!lista || !vacio) return;
  const mios = delCliente();
  const ahora = new Date();

  const abiertos = new Set(
    Array.from(lista.querySelectorAll<HTMLElement>("[data-desplegar][aria-expanded='true']")).map(
      (b) => b.dataset.desplegar ?? ""
    )
  );
  const activo = document.activeElement as HTMLElement | null;
  const foco = lista.contains(activo) ? (activo?.dataset.foco ?? null) : null;

  vacio.hidden = mios.length > 0;
  lista.hidden = mios.length === 0;
  lista.innerHTML = mios.map((p, i) => pedidoHtml(p, i, ahora, abiertos.has(p.id))).join("");

  if (foco) {
    Array.from(lista.querySelectorAll<HTMLElement>("[data-foco]"))
      .find((el) => el.dataset.foco === foco)
      ?.focus();
  }
  anunciarCambios(mios, ahora);
};

// La simulación (D8) avanza con el tiempo: cada segundo se actualiza solo el
// chip de los pedidos que siguen en curso, sin tocar el resto de la tarjeta.
const actualizarEstados = (): void => {
  if (!lista) return;
  const mios = delCliente();
  const ahora = new Date();
  for (const p of mios) {
    if (p.simulacion === null || esFinal(p.estado)) continue;
    const v = vistaPedido(p, ahora);
    const tarjeta = Array.from(lista.querySelectorAll<HTMLElement>("[data-pedido-id]")).find(
      (el) => el.dataset.pedidoId === p.id
    );
    const chip = tarjeta?.querySelector<HTMLElement>("[data-estado]");
    if (chip && chip.dataset.estado !== v.estado) chip.outerHTML = badgeHtml(v, p.entrega.modo);
  }
  anunciarCambios(mios, ahora);
};

// — Acciones —

const repetir = (id: string): void => {
  const pedido = pedidos.buscar(id);
  if (!pedido || pedido.clienteEmail !== email.toLowerCase()) return;
  const resultado = repetirPedido(pedido, CATALOGO);
  const texto = textoRepetido(resultado);
  if (resultado.items.length === 0) {
    avisar(texto, { texto: "Ver la carta", alHacer: () => navigate(RUTAS.carta) });
    return;
  }
  for (const item of resultado.items) carrito.agregar(item);
  dejarAvisoCarrito(sesion, texto);
  navigate(RUTAS.landing);
};

lista?.addEventListener("click", (e) => {
  const objetivo = e.target as Element;

  const desplegar = objetivo.closest<HTMLButtonElement>("[data-desplegar]");
  if (desplegar) {
    const abierto = desplegar.getAttribute("aria-expanded") !== "true";
    desplegar.setAttribute("aria-expanded", String(abierto));
    const texto = desplegar.querySelector("span");
    if (texto) texto.textContent = abierto ? "Ocultar productos" : "Ver productos";
    const panel = document.getElementById(desplegar.getAttribute("aria-controls") ?? "");
    if (panel) panel.hidden = !abierto;
    return;
  }

  const boton = objetivo.closest<HTMLButtonElement>("[data-repetir]");
  if (boton) repetir(boton.dataset.repetir ?? "");
});

pintar();
// Cambios propios y de otras pestañas (el admin cambia un estado): llegan por el store.
pedidos.suscribir(() => pintar());
window.setInterval(actualizarEstados, 1000);
