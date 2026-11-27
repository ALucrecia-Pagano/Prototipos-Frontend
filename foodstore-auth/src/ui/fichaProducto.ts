import { buscarProducto, CATALOGO } from "../data/catalogo";
import {
  CANTIDAD_MAXIMA,
  CANTIDAD_MINIMA,
  NOTA_MAXIMA,
  crearLineaId,
  detallarItem,
} from "../domain/carrito";
import { formatearARS } from "../domain/dinero";
import type { NuevoItem } from "../types/Carrito";
import type { Alergeno, Producto } from "../types/Producto";
import { icono, type NombreIcono } from "./iconos";
import { escapar, etiquetasHtml, imagenProducto, nombreConAcento } from "./tarjetaProducto";

// Ficha de producto (3.7) en <dialog>: tamaño, extras, cantidad y aclaración,
// con el precio del botón recalculado en vivo por domain/carrito.
// Deep link: #producto=<id> la abre al cargar; "Atrás" la cierra.

const PREFIJO_HASH = "#producto=";

const ALERGENOS: Record<Alergeno, { texto: string; icono: NombreIcono | null }> = {
  gluten: { texto: "Gluten", icono: "gluten" },
  lacteos: { texto: "Lácteos", icono: "lacteos" },
  huevo: { texto: "Huevo", icono: "huevo" },
  soja: { texto: "Soja", icono: null },
  mostaza: { texto: "Mostaza", icono: null },
  sesamo: { texto: "Sésamo", icono: null },
  "frutos-secos": { texto: "Frutos secos", icono: null },
  sulfitos: { texto: "Sulfitos", icono: null },
};

const ICONO_ALERTA =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.8v5M12 16.2h.01"/></svg>';

export const idDesdeHash = (hash: string): string | null =>
  hash.startsWith(PREFIJO_HASH) ? decodeURIComponent(hash.slice(PREFIJO_HASH.length)) : null;

// Precio del botón: el subtotal de la línea según domain/carrito (null si la combinación no existe).
export const precioDeSeleccion = (seleccion: NuevoItem): number | null =>
  detallarItem(
    { ...seleccion, lineaId: crearLineaId(seleccion.productoId, seleccion.tamanioId, seleccion.extrasIds) },
    CATALOGO
  )?.subtotal ?? null;

const masPrecio = (monto: number): string => (monto > 0 ? `+${formatearARS(monto)}` : "");

const plantilla = (p: Producto): string => {
  const leyendaTamanio = p.categoria === "combos" ? "Acompañamiento" : "Tamaño";
  const tamanios =
    p.tamanios.length > 1
      ? `<fieldset class="ficha__grupo">
          <legend class="ficha__leyenda">${leyendaTamanio}</legend>
          ${p.tamanios
            .map(
              (t, i) => `<label class="opcion">
                <input type="radio" name="tamanio" value="${escapar(t.id)}" ${i === 0 ? "checked" : ""}>
                <span class="opcion__texto">${escapar(t.nombre)}${
                  t.detalle ? ` <span class="opcion__detalle">${escapar(t.detalle)}</span>` : ""
                }</span>
                <span class="opcion__precio num">${masPrecio(t.precioExtra)}</span>
              </label>`
            )
            .join("")}
        </fieldset>`
      : `<input type="hidden" name="tamanio" value="${escapar(p.tamanios[0].id)}">`;

  const extras =
    p.extras.length > 0
      ? `<fieldset class="ficha__grupo">
          <legend class="ficha__leyenda">Extras <span class="ficha__opcional">opcionales</span></legend>
          ${p.extras
            .map(
              (e) => `<label class="opcion">
                <input type="checkbox" name="extra" value="${escapar(e.id)}">
                <span class="opcion__texto">${escapar(e.nombre)}</span>
                <span class="opcion__precio num">${masPrecio(e.precio)}</span>
              </label>`
            )
            .join("")}
        </fieldset>`
      : "";

  const alergenos =
    p.alergenos.length > 0
      ? `<div class="ficha__bloque">
          <h3 class="ficha__subtitulo">Alérgenos</h3>
          <ul class="ficha__chips">${p.alergenos
            .map((a) => {
              const info = ALERGENOS[a];
              return `<li class="chip chip--alergeno">${info.icono ? icono(info.icono) : ICONO_ALERTA}<span>${info.texto}</span></li>`;
            })
            .join("")}</ul>
        </div>`
      : "";

  return `
    <form class="ficha__form" novalidate>
      <div class="ficha__cabecera">
        <button type="button" class="btn btn--icono ficha__cerrar" data-cerrar-ficha aria-label="Cerrar">${icono("cerrar")}</button>
      </div>
      <div class="ficha__scroll">
        <div class="ficha__media">
          ${imagenProducto(p, { clase: "ficha__foto", ancho: 800, alto: 800 })}
        </div>
        <div class="ficha__contenido">
          ${p.linea ? `<p class="ficha__linea">${escapar(p.linea)}</p>` : ""}
          <h2 id="ficha-titulo" class="ficha__titulo">${nombreConAcento(p)}</h2>
          ${etiquetasHtml(p)}
          <p class="ficha__desc">${escapar(p.descripcion)}</p>
          <div class="ficha__bloque">
            <h3 class="ficha__subtitulo">Ingredientes</h3>
            <ul class="ficha__chips">${p.ingredientes
              .map((i) => `<li class="chip chip--ingrediente">${escapar(i)}</li>`)
              .join("")}</ul>
          </div>
          ${alergenos}
          ${tamanios}
          ${extras}
          <div class="ficha__grupo ficha__grupo--fila">
            <label class="ficha__leyenda" for="ficha-cantidad">Cantidad</label>
            <div class="stepper">
              <button type="button" class="btn btn--icono stepper__btn" data-paso="-1" aria-label="Restar uno" aria-controls="ficha-cantidad">${icono("menos")}</button>
              <input id="ficha-cantidad" class="stepper__valor num" type="number" name="cantidad" inputmode="numeric" min="${CANTIDAD_MINIMA}" max="${CANTIDAD_MAXIMA}" value="1">
              <button type="button" class="btn btn--icono stepper__btn" data-paso="1" aria-label="Sumar uno" aria-controls="ficha-cantidad">${icono("mas")}</button>
            </div>
          </div>
          <div class="campo ficha__grupo">
            <label class="campo__label" for="ficha-nota">Aclaración <span class="ficha__opcional">opcional</span></label>
            <textarea id="ficha-nota" class="campo__input ficha__nota" name="nota" maxlength="${NOTA_MAXIMA}" rows="2" placeholder="Ej.: sin pepinos" aria-describedby="ficha-nota-ayuda"></textarea>
            <p id="ficha-nota-ayuda" class="campo__ayuda"><span data-nota-restante>${NOTA_MAXIMA}</span> caracteres disponibles</p>
          </div>
        </div>
      </div>
      <div class="ficha__pie">
        <button type="submit" class="btn btn--primario ficha__agregar">
          <span>Agregar al pedido</span><span class="btn__sep" aria-hidden="true">·</span><span class="btn__precio" data-precio-ficha></span>
        </button>
      </div>
    </form>`;
};

const limitar = (n: number): number =>
  Math.min(CANTIDAD_MAXIMA, Math.max(CANTIDAD_MINIMA, Number.isFinite(n) ? Math.trunc(n) : CANTIDAD_MINIMA));

const leerSeleccion = (form: HTMLFormElement, p: Producto): NuevoItem => {
  const datos = new FormData(form);
  const nota = String(datos.get("nota") ?? "");
  return {
    productoId: p.id,
    tamanioId: String(datos.get("tamanio") ?? p.tamanios[0].id),
    extrasIds: datos.getAll("extra").map(String),
    cantidad: limitar(Number(datos.get("cantidad"))),
    ...(nota.trim() ? { nota } : {}),
  };
};

export interface Ficha {
  abrir(productoId: string, disparador?: HTMLElement | null): void;
}

export const montarFicha = (deps: {
  alAgregar: (nuevo: NuevoItem, producto: Producto) => void;
}): Ficha => {
  const dialogo = document.querySelector<HTMLDialogElement>("#ficha");
  if (!dialogo) return { abrir: () => undefined };

  let disparador: HTMLElement | null = null;
  let empujoHistorial = false;

  const cerrar = (): void => {
    if (dialogo.open) dialogo.close();
  };

  const conectar = (p: Producto): void => {
    const form = dialogo.querySelector<HTMLFormElement>(".ficha__form");
    if (!form) return;
    const cantidad = form.querySelector<HTMLInputElement>("#ficha-cantidad");
    const precio = form.querySelector<HTMLElement>("[data-precio-ficha]");
    const boton = form.querySelector<HTMLButtonElement>(".ficha__agregar");
    const nota = form.querySelector<HTMLTextAreaElement>("#ficha-nota");
    const restante = form.querySelector<HTMLElement>("[data-nota-restante]");

    const recalcular = (): void => {
      const seleccion = leerSeleccion(form, p);
      const total = precioDeSeleccion(seleccion);
      if (precio) precio.textContent = total === null ? "" : formatearARS(total);
      if (boton) boton.setAttribute("aria-label", `Agregar al pedido, ${total === null ? "" : formatearARS(total)}`);
    };

    form.addEventListener("input", recalcular);
    form.addEventListener("change", () => {
      if (cantidad) cantidad.value = String(limitar(Number(cantidad.value)));
      recalcular();
    });
    form.querySelectorAll<HTMLButtonElement>("[data-paso]").forEach((b) => {
      b.addEventListener("click", () => {
        if (!cantidad) return;
        cantidad.value = String(limitar(Number(cantidad.value) + Number(b.dataset.paso)));
        recalcular();
      });
    });
    nota?.addEventListener("input", () => {
      if (restante) restante.textContent = String(NOTA_MAXIMA - nota.value.length);
    });
    form.querySelector("[data-cerrar-ficha]")?.addEventListener("click", cerrar);
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const seleccion = leerSeleccion(form, p);
      if (precioDeSeleccion(seleccion) === null) return;
      cerrar();
      deps.alAgregar(seleccion, p);
    });
    recalcular();
  };

  const mostrar = (p: Producto): void => {
    dialogo.innerHTML = plantilla(p);
    conectar(p);
    if (!dialogo.open) dialogo.showModal();
    dialogo.querySelector<HTMLElement>(".ficha__scroll")?.scrollTo(0, 0);
  };

  // Al cerrar (Esc, botón o agregar): limpia el hash y devuelve el foco.
  dialogo.addEventListener("close", () => {
    if (idDesdeHash(location.hash) !== null) {
      if (empujoHistorial) history.back();
      else history.replaceState(history.state, "", location.pathname + location.search);
    }
    empujoHistorial = false;
    const volverA = disparador;
    disparador = null;
    if (volverA?.isConnected) volverA.focus();
  });

  // Click en el fondo (fuera del panel) también cierra.
  dialogo.addEventListener("click", (e) => {
    if (e.target === dialogo) cerrar();
  });

  // "Atrás" / "Adelante" o un hash escrito a mano.
  const sincronizarConUrl = (): void => {
    const id = idDesdeHash(location.hash);
    const p = id ? buscarProducto(id) : undefined;
    if (p && !dialogo.open) {
      empujoHistorial = false;
      mostrar(p);
    } else if (!p && dialogo.open) {
      empujoHistorial = false; // el historial ya se movió
      dialogo.close();
    }
  };
  window.addEventListener("popstate", sincronizarConUrl);
  window.addEventListener("hashchange", sincronizarConUrl);

  const abrir = (productoId: string, origen?: HTMLElement | null): void => {
    const p = buscarProducto(productoId);
    if (!p) return;
    disparador = origen ?? null;
    if (idDesdeHash(location.hash) !== p.id) {
      history.pushState({ ficha: p.id }, "", `${PREFIJO_HASH}${encodeURIComponent(p.id)}`);
      empujoHistorial = true;
    }
    mostrar(p);
  };

  // Deep link al cargar.
  sincronizarConUrl();

  return { abrir };
};
