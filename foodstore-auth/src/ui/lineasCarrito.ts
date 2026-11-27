import { CATALOGO } from "../data/catalogo";
import { detallarItem, CANTIDAD_MAXIMA, type DetalleItem } from "../domain/carrito";
import { etiquetasLinea, progresoEnvioGratis, textoEnvio, textoFaltaEnvio } from "../domain/checkout";
import { formatearARS } from "../domain/dinero";
import { carrito } from "../store/instancias";
import type { ItemCarrito, ResumenCarrito } from "../types/Carrito";
import type { ModoEntrega } from "../types/Pedido";
import { icono } from "./iconos";
import { escapar, imagenProducto } from "./tarjetaProducto";
import { avisar } from "./toast";

// Resumen del pedido compartido por el drawer y el checkout (E5): líneas con
// foto, tamaño, extras, stepper y quitar; totales y barra de envío gratis.
// Los cálculos salen del dominio (detallarItem, carrito.resumen); acá solo se pinta.

export const detallesDe = (items: readonly ItemCarrito[]): DetalleItem[] =>
  items.map((i) => detallarItem(i, CATALOGO)).filter((d): d is DetalleItem => d !== null);

const lineaHtml = (d: DetalleItem): string => {
  const { item, producto, tamanio, extras } = d;
  const et = etiquetasLinea(producto.nombre, item.cantidad);
  const linea = escapar(item.lineaId);
  const detalle = [
    producto.tamanios.length > 1 ? tamanio.nombre : "",
    extras.length ? `con ${extras.map((e) => e.nombre).join(", ")}` : "",
  ]
    .filter(Boolean)
    .map(escapar)
    .join(" · ");
  return `
    <li class="linea" data-linea="${linea}">
      ${imagenProducto(producto, { clase: "linea__foto", ancho: 72, alto: 72 })}
      <div class="linea__info">
        <p class="linea__nombre">${escapar(producto.nombre)}</p>
        ${detalle ? `<p class="linea__detalle">${detalle}</p>` : ""}
        ${item.nota ? `<p class="linea__detalle linea__nota">“${escapar(item.nota)}”</p>` : ""}
        <p class="linea__unitario"><span class="visually-hidden">Precio por unidad: </span>${formatearARS(d.precioUnitario)} c/u</p>
      </div>
      <div class="linea__acciones">
        <div class="cantidad" role="group" aria-label="Cantidad de ${escapar(producto.nombre)}">
          <button type="button" class="cantidad__boton" data-accion="restar" data-linea="${linea}" aria-label="${escapar(et.restar)}">${icono("menos")}</button>
          <span class="cantidad__valor num" aria-label="${escapar(et.cantidad)}">${item.cantidad}</span>
          <button type="button" class="cantidad__boton" data-accion="sumar" data-linea="${linea}" aria-label="${escapar(et.sumar)}" ${
            item.cantidad >= CANTIDAD_MAXIMA ? 'aria-disabled="true"' : ""
          }>${icono("mas")}</button>
        </div>
        <p class="linea__precio num"><span class="visually-hidden">Subtotal: </span>${formatearARS(d.subtotal)}</p>
        <button type="button" class="linea__quitar" data-accion="quitar" data-linea="${linea}" aria-label="${escapar(et.quitar)}">Quitar</button>
      </div>
    </li>`;
};

export const lineasHtml = (detalles: readonly DetalleItem[]): string =>
  `<ul class="lineas" role="list">${detalles.map(lineaHtml).join("")}</ul>`;

// Totales: subtotal, envío según el modo, barra de envío gratis (solo delivery) y total.
export const totalesHtml = (r: ResumenCarrito, modo: ModoEntrega): string => {
  const falta = textoFaltaEnvio(r.faltaParaEnvioGratis, r.subtotal, modo);
  const barra =
    falta !== null
      ? `<div class="envio-gratis">
          <p class="envio-gratis__texto">${escapar(falta)}</p>
          <div class="envio-gratis__barra" aria-hidden="true"><span style="width:${Math.round(progresoEnvioGratis(r.subtotal) * 100)}%"></span></div>
        </div>`
      : "";
  return `
    ${barra}
    <dl class="totales">
      <div class="totales__fila"><dt>Subtotal</dt><dd class="num">${formatearARS(r.subtotal)}</dd></div>
      <div class="totales__fila"><dt>Envío</dt><dd class="num">${escapar(textoEnvio(r.envio, modo))}</dd></div>
      <div class="totales__fila totales__fila--total"><dt>Total</dt><dd class="num">${formatearARS(r.total)}</dd></div>
    </dl>`;
};

// Quita una línea y ofrece "Deshacer" (vuelve a agregarla tal cual estaba).
const quitarConDeshacer = (lineaId: string): void => {
  const quitado = carrito.quitar(lineaId);
  if (!quitado) return;
  const nombre = detallarItem(quitado, CATALOGO)?.producto.nombre ?? "el producto";
  const { lineaId: _id, ...nuevo } = quitado;
  avisar(`Quitaste ${nombre} del pedido.`, {
    texto: "Deshacer",
    etiqueta: `Deshacer: volver a agregar ${nombre}`,
    alHacer: () => {
      carrito.agregar(nuevo);
      avisar(`Volviste a agregar ${nombre}.`);
    },
  });
};

// Delegación de eventos para − / + / quitar dentro de `contenedor`. Restar con
// una sola unidad quita la línea (con deshacer). Tras repintar, el foco vuelve
// al mismo control (o a `focoSiDesaparece` si la línea ya no está).
export const conectarLineas = (contenedor: HTMLElement, focoSiDesaparece: () => HTMLElement | null): {
  restaurarFoco: () => void;
} => {
  let pendiente: { linea: string; accion: string } | null = null;

  contenedor.addEventListener("click", (e) => {
    const boton = (e.target as Element).closest<HTMLButtonElement>("[data-accion][data-linea]");
    if (!boton || !contenedor.contains(boton) || boton.getAttribute("aria-disabled") === "true") return;
    const linea = boton.dataset.linea ?? "";
    const accion = boton.dataset.accion ?? "";
    const item = carrito.estado().items.find((i) => i.lineaId === linea);
    if (!item) return;
    pendiente = { linea, accion };
    if (accion === "sumar") carrito.cambiarCantidad(linea, item.cantidad + 1);
    else if (accion === "restar" && item.cantidad > 1) carrito.cambiarCantidad(linea, item.cantidad - 1);
    else quitarConDeshacer(linea);
  });

  const restaurarFoco = (): void => {
    if (!pendiente) return;
    const { linea, accion } = pendiente;
    pendiente = null;
    const mismo = Array.from(contenedor.querySelectorAll<HTMLElement>("[data-accion][data-linea]")).find(
      (b) => b.dataset.linea === linea && b.dataset.accion === accion
    );
    (mismo ?? focoSiDesaparece())?.focus();
  };

  return { restaurarFoco };
};
