import { urlProducto, tieneFoto } from "../assets/imagenes";
import { formatearARS, precioUnitario } from "../domain/dinero";
import type { Etiqueta, Producto } from "../types/Producto";
import { icono } from "./iconos";

// Piezas de HTML compartidas por la rueda, la carta, las categorías y la ficha.

export const escapar = (texto: string): string =>
  texto
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

// "La Clásica Smash" + "Smash" → "La Clásica <em>Smash</em>" (la última aparición: "Hambur<em>guesas</em>").
export const textoConAcento = (texto: string, acento: string | undefined, claseEm: string): string => {
  const i = acento ? texto.lastIndexOf(acento) : -1;
  if (!acento || i < 0) return escapar(texto);
  return `${escapar(texto.slice(0, i))}<em class="${claseEm}">${escapar(acento)}</em>${escapar(
    texto.slice(i + acento.length)
  )}`;
};

// La cursiva del nombre de un producto va en brasa (D24).
export const nombreConAcento = (p: Producto): string =>
  textoConAcento(p.nombre, p.acento, "acento-producto");

// Precio del tamaño por defecto, sin extras. "desde" si hay más de un tamaño.
export const precioDesde = (p: Producto): string => {
  const base = precioUnitario(p, p.tamanios[0].id, []) ?? p.precioBase;
  return p.tamanios.some((t) => t.precioExtra > 0) ? `desde ${formatearARS(base)}` : formatearARS(base);
};

interface OpcionesImagen {
  readonly clase: string;
  readonly ancho: number;
  readonly alto: number;
  readonly prioridad?: boolean; // solo la primera foto de la rueda
}

// Siempre con width, height y alt. Lazy salvo la foto prioritaria.
// El placeholder (D15) es decorativo: el nombre del producto está al lado.
export const imagenProducto = (p: Producto, o: OpcionesImagen): string => {
  const conFoto = tieneFoto(p.imagen.id);
  const carga = o.prioridad
    ? 'loading="eager" fetchpriority="high"'
    : 'loading="lazy"';
  const clase = conFoto ? o.clase : `${o.clase} ${o.clase}--placeholder`;
  const alt = conFoto ? escapar(p.imagen.alt) : "";
  return `<img class="${clase}" src="${urlProducto(p.imagen.id)}" alt="${alt}" width="${o.ancho}" height="${o.alto}" ${carga} decoding="async">`;
};

const SVG_NUEVO =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M12 3.5l1.9 5.2 5.6.3-4.4 3.5 1.5 5.4L12 14.8l-4.6 3.1 1.5-5.4L4.5 9l5.6-.3z"/></svg>';
const SVG_COMPARTIR =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><circle cx="8.5" cy="9" r="3"/><circle cx="16" cy="9.5" r="2.5"/><path d="M3.5 19c.8-3 2.8-4.6 5-4.6s4.2 1.6 5 4.6"/><path d="M14.5 14.6c2.6-.4 4.9.9 6 4.4"/></svg>';

const ETIQUETAS: Record<Etiqueta, { texto: string; icono: string }> = {
  veggie: { texto: "Veggie", icono: icono("veggie") },
  vegana: { texto: "Vegana", icono: icono("vegana") },
  picante: { texto: "Picante", icono: icono("picante") },
  nuevo: { texto: "Nuevo", icono: SVG_NUEVO },
  "para-compartir": { texto: "Para compartir", icono: SVG_COMPARTIR },
};

export const etiquetasHtml = (p: Producto): string =>
  p.etiquetas.length === 0
    ? ""
    : `<ul class="etiquetas" aria-label="Etiquetas">${p.etiquetas
        .map(
          (e) =>
            `<li class="etiqueta etiqueta--${e}">${ETIQUETAS[e].icono}<span>${ETIQUETAS[e].texto}</span></li>`
        )
        .join("")}</ul>`;

// Tarjeta de la carta: el nombre es el botón que abre la ficha (y se estira
// sobre toda la tarjeta); el "+" agrega rápido con el tamaño por defecto.
export const tarjetaProducto = (p: Producto): string => `
  <li class="tarjeta" data-categoria="${p.categoria}" data-producto="${p.id}">
    <article class="tarjeta__cuerpo">
      <div class="tarjeta__media tarjeta__media--${p.categoria}">
        ${imagenProducto(p, { clase: "tarjeta__foto", ancho: 800, alto: 800 })}
      </div>
      <div class="tarjeta__info">
        ${p.linea ? `<p class="tarjeta__linea">${escapar(p.linea)}</p>` : ""}
        <h3 class="tarjeta__nombre">
          <button type="button" class="tarjeta__abrir" data-abrir-ficha="${p.id}" aria-haspopup="dialog">${nombreConAcento(p)}</button>
        </h3>
        <p class="tarjeta__desc">${escapar(p.descripcion)}</p>
        ${etiquetasHtml(p)}
        <div class="tarjeta__pie">
          <p class="tarjeta__precio num">${precioDesde(p)}</p>
          <button type="button" class="btn btn--icono tarjeta__mas" data-agregar-rapido="${p.id}" aria-label="Agregar ${escapar(p.nombre)}">${icono("mas")}</button>
        </div>
      </div>
    </article>
  </li>`;
