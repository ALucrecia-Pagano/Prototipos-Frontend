import { urlIngrediente } from "../../assets/imagenes";
import { buscarProducto, CATALOGO, CATEGORIAS, destacados } from "../../data/catalogo";
import { TARJETAS_CATEGORIAS } from "../../data/apiladas";
import { LOCAL } from "../../data/local";
import { armarTarjetasCategorias, textoOpciones } from "../../domain/categoriasApiladas";
import { formatearARS, precioUnitario } from "../../domain/dinero";
import { textoBienvenida } from "../../domain/sesion";
import { tomarAvisoCarrito } from "../../store/avisoPendiente";
import { carrito, sesion } from "../../store/instancias";
import { mesaActiva } from "../../store/mesa";
import type { NuevoItem } from "../../types/Carrito";
import type { CategoriaId, Producto } from "../../types/Producto";
import { montarFicha } from "../../ui/fichaProducto";
import { montarDrawerCarrito } from "../../ui/drawerCarrito";
import { montarReserva } from "../../ui/formReserva";
import { montarHeader, textoAgregado } from "../../ui/header";
import { icono } from "../../ui/iconos";
import { montarPanelMesa } from "../../ui/panelMesa";
import {
  escapar,
  imagenProducto,
  nombreConAcento,
  precioDesde,
  tarjetaProducto,
  textoConAcento,
} from "../../ui/tarjetaProducto";
import { avisar, anunciar } from "../../ui/toast";
import { getSession, tomarBienvenida } from "../../utils/localStorage";

// Landing (E4): versión estática completa. Las animaciones de scroll (rueda,
// cinta, armado, plancha, apiladas) llegan en E6–E8 sobre este mismo HTML.

const $ = <T extends Element>(sel: string): T | null => document.querySelector<T>(sel);

const reducirMovimiento = (): boolean => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// --- Agregar al pedido (ficha y "+") ---

const agregar = (nuevo: NuevoItem, p: Producto): void => {
  carrito.agregar(nuevo);
  avisar(textoAgregado(p.nombre));
};

const agregarRapido = (p: Producto): void =>
  agregar({ productoId: p.id, tamanioId: p.tamanios[0].id, extrasIds: [], cantidad: 1 }, p);

const ficha = montarFicha({ alAgregar: agregar });

// --- 3.1 Rueda (versión estática: carrusel con scroll-snap) ---

const dosDigitos = (n: number): string => String(n).padStart(2, "0");

const FRASE_PLATO = "PLANCHA & HORNO · MENDOZA · ".repeat(3).trimEnd();

const anilloPlatoHtml = (): string =>
  `<svg class="rueda__plato-anillo" viewBox="0 0 240 240" aria-hidden="true" focusable="false"><g class="rueda__plato-anillo-giro"><text class="rueda__plato-texto" font-size="7.2" letter-spacing="3.5"><textPath href="#plato-anillo-camino" textLength="656" lengthAdjust="spacing">${escapar(FRASE_PLATO)}</textPath></text></g></svg>`;

// Recortes decorativos estáticos alrededor del plato cuando queda el carrusel (reduced-motion).
const RECORTES_ESTATICOS: readonly { id: string; x: number; y: number; escala: number; soloDesktop?: boolean }[] = [
  { id: "albahaca", x: -0.82, y: -0.66, escala: 0.44 },
  { id: "aji", x: 0.84, y: -0.62, escala: 0.4 },
  { id: "ajo-dientes", x: -0.9, y: 0.34, escala: 0.34, soloDesktop: true },
  { id: "hoja-albahaca", x: 0.9, y: 0.28, escala: 0.36, soloDesktop: true },
  { id: "ajo-cabeza", x: 0.14, y: 0.94, escala: 0.36, soloDesktop: true },
];

const flotantesEstaticosHtml = (): string =>
  RECORTES_ESTATICOS.map((r) => ({ r, url: urlIngrediente(r.id) }))
    .filter((x): x is { r: (typeof RECORTES_ESTATICOS)[number]; url: string } => x.url !== null)
    .map(
      ({ r, url }) =>
        `<span class="rueda__flotante rueda__flotante--estatico${r.soloDesktop ? " rueda__flotante--desktop" : ""}" aria-hidden="true" style="--x: ${r.x}; --y: ${r.y}; --escala: ${r.escala}"><img class="rueda__flotante-img" src="${url}" alt="" width="400" height="400" loading="lazy" decoding="async"></span>`
    )
    .join("");

const slideRueda = (p: Producto, i: number, total: number): string => `
  <li class="rueda__slide" id="rueda-${p.id}" style="--tono: ${escapar(p.destacado?.tono ?? "#a87c56")}">
    <article class="rueda__producto" aria-roledescription="producto" aria-label="${i + 1} de ${total}">
      <div class="rueda__visual">
        <svg class="rueda__plancha" viewBox="0 0 400 400" aria-hidden="true" focusable="false"><use href="#svg-plancha"></use></svg>
        <div class="rueda__plato">
          ${anilloPlatoHtml()}
          ${imagenProducto(p, { clase: "rueda__foto", ancho: 800, alto: 800, prioridad: i === 0 })}
        </div>
        ${flotantesEstaticosHtml()}
      </div>
      <div class="rueda__texto">
        <p class="rueda__contador num" aria-hidden="true">${dosDigitos(i + 1)} <span>— ${dosDigitos(total)}</span></p>
        <h2 class="rueda__nombre">${nombreConAcento(p)}</h2>
        <p class="rueda__desc">${escapar(p.descripcion)}</p>
        <ul class="rueda__chips" aria-label="Ingredientes">${p.ingredientes
          .slice(0, 4)
          .map((ing) => `<li class="chip chip--ingrediente">${escapar(ing)}</li>`)
          .join("")}</ul>
        <p class="rueda__precio num">${precioDesde(p)}</p>
        <button type="button" class="btn btn--primario rueda__cta" data-abrir-ficha="${p.id}" aria-haspopup="dialog">
          Ver y pedir<span class="visually-hidden"> ${escapar(p.nombre)}</span>${icono("flecha-derecha", "btn__flecha")}
        </button>
      </div>
    </article>
  </li>`;

interface CarruselRueda {
  marcar(i: number): void; // aria-current en slide y punto
  anunciar(i: number): void; // aviso aria-live (solo cuando el cambio lo provoca la persona)
  ir(i: number, inmediato?: boolean): void; // scroll del carrusel estático
  alNavegar(fn: (i: number) => boolean): void; // la rueda animada toma puntos y flechas
}

const montarRueda = (): CarruselRueda | null => {
  const lista = $<HTMLOListElement>("#rueda-lista");
  const puntos = $<HTMLElement>("#rueda-puntos");
  if (!lista) return null;
  const productos = destacados();
  lista.innerHTML = productos.map((p, i) => slideRueda(p, i, productos.length)).join("");
  if (puntos) {
    puntos.innerHTML = productos
      .map(
        (p, i) =>
          `<li><button type="button" class="rueda__punto" data-ir-slide="${i}" aria-controls="rueda-lista" aria-label="Ver producto ${i + 1} de ${productos.length}: ${escapar(p.nombre)}"></button></li>`
      )
      .join("");
  }

  let actual = 0;
  const marcar = (i: number): void => {
    actual = i;
    lista.querySelectorAll<HTMLElement>(".rueda__slide").forEach((s, j) => {
      if (j === i) s.setAttribute("aria-current", "true");
      else s.removeAttribute("aria-current");
    });
    puntos?.querySelectorAll<HTMLButtonElement>(".rueda__punto").forEach((b, j) => {
      if (j === i) b.setAttribute("aria-current", "true");
      else b.removeAttribute("aria-current");
    });
  };
  const ir = (i: number, inmediato = false): void => {
    const n = productos.length;
    const destino = ((i % n) + n) % n;
    lista.scrollTo({ left: destino * lista.clientWidth, behavior: inmediato || reducirMovimiento() ? "auto" : "smooth" });
    marcar(destino);
  };
  // Si la rueda animada está activa, puntos y flechas llevan a su paso.
  let navegarAnimada: (i: number) => boolean = () => false;
  const navegar = (i: number): void => {
    if (!navegarAnimada(i)) ir(i);
  };

  $("#rueda-anterior")?.addEventListener("click", () => navegar(actual - 1));
  $("#rueda-siguiente")?.addEventListener("click", () => navegar(actual + 1));
  puntos?.addEventListener("click", (e) => {
    const b = (e.target as Element).closest<HTMLButtonElement>("[data-ir-slide]");
    if (!b) return;
    const i = Number(b.dataset.irSlide);
    navegar(i);
  });

  let cuadro = 0;
  lista.addEventListener("scroll", () => {
    cancelAnimationFrame(cuadro);
    cuadro = requestAnimationFrame(() => {
      const i = Math.round(lista.scrollLeft / Math.max(1, lista.clientWidth));
      if (i !== actual) marcar(Math.min(productos.length - 1, Math.max(0, i)));
    });
  });
  // Las imágenes de ingredientes que fallen se quitan sin dejar rastro.
  lista.querySelectorAll<HTMLImageElement>(".rueda__flotante-img").forEach((img) => {
    img.addEventListener("error", () => img.closest(".rueda__flotante")?.remove(), { once: true });
  });
  marcar(0);
  const anuncio = $<HTMLElement>("#rueda-anuncio");
  const anunciar = (i: number): void => {
    const p = productos[i];
    if (anuncio && p) anuncio.textContent = `Producto ${i + 1} de ${productos.length}: ${p.nombre}`;
  };
  return {
    marcar,
    anunciar,
    ir,
    alNavegar: (fn) => {
      navegarAnimada = fn;
    },
  };
};

// --- 3.3 Armá tu burger: tarjeta final ---

const montarArmado = (): void => {
  const destino = $<HTMLElement>("#armado-tarjeta");
  const p = buscarProducto("smash-clasica");
  if (!destino || !p) return;
  destino.innerHTML = `
    <div class="armado__tarjeta-media">${imagenProducto(p, { clase: "armado__foto", ancho: 800, alto: 800 })}</div>
    <div class="armado__tarjeta-info">
      <h3 class="armado__tarjeta-nombre">${nombreConAcento(p)}</h3>
      <p class="armado__tarjeta-precio num">${formatearARS(precioUnitario(p, p.tamanios[0].id, []) ?? p.precioBase)}</p>
      <div class="armado__acciones">
        <button type="button" class="btn btn--borde" data-abrir-ficha="${p.id}" aria-haspopup="dialog">Personalizarla</button>
        <button type="button" class="btn btn--primario" data-agregar-rapido="${p.id}">Agregar al pedido${icono("flecha-derecha", "btn__flecha")}</button>
      </div>
    </div>`;
};

// --- 3.5 Categorías en tarjetas apiladas ---
// Cantidad y "desde $ X" se calculan del catálogo (domain/categoriasApiladas).
// El apilado (sticky) es CSS; motion/apiladas.ts suma escala, brillo y parallax.

const montarCategorias = (): void => {
  const lista = $<HTMLOListElement>("#categorias-lista");
  if (!lista) return;
  const tarjetas = armarTarjetasCategorias(TARJETAS_CATEGORIAS, CATEGORIAS, CATALOGO);
  lista.innerHTML = tarjetas
    .map((t, i) => {
      const c = t.categoria;
      return `
      <li class="apilada apilada--${t.tono}" style="--i: ${i}">
        <article class="apilada__cuerpo" aria-labelledby="apilada-${c.id}">
          <div class="apilada__texto">
            <p class="apilada__numero num" aria-hidden="true">${t.numero}</p>
            <h3 id="apilada-${c.id}" class="apilada__nombre">${textoConAcento(c.nombre, c.acento, "apilada__acento")}</h3>
            <p class="apilada__frase">${escapar(t.frase)}</p>
            <p class="apilada__opciones num">${escapar(textoOpciones(t.cantidad, t.desde))}</p>
            <button type="button" class="btn btn--borde apilada__cta" data-ver-categoria="${c.id}" aria-controls="carta-grilla">Ver en la carta<span class="visually-hidden">: ${escapar(c.nombre)}</span>${icono("flecha-derecha", "btn__flecha")}</button>
          </div>
          <div class="apilada__media"><div class="apilada__marco">${imagenProducto(t.insignia, { clase: "apilada__foto", ancho: 800, alto: 800 })}</div></div>
        </article>
      </li>`;
    })
    .join("");
};

// --- 3.6 Carta completa con filtros ---

type Filtro = CategoriaId | "todo";

const textoMostrando = (filtro: Filtro, n: number): string => {
  if (filtro === "todo") return `Mostrando ${n} ${n === 1 ? "producto" : "productos"}`;
  const nombre = CATEGORIAS.find((c) => c.id === filtro)?.nombre.toLowerCase() ?? "";
  return n === 1 ? `Mostrando 1 producto de ${nombre}` : `Mostrando ${n} ${nombre}`;
};

let aplicarFiltro: (filtro: Filtro, anunciarlo: boolean) => void = () => undefined;

const montarCarta = (): void => {
  const filtros = $<HTMLElement>("#carta-filtros");
  const grilla = $<HTMLUListElement>("#carta-grilla");
  const estado = $<HTMLElement>("#carta-estado");
  if (!filtros || !grilla) return;

  const opciones: { id: Filtro; nombre: string }[] = [
    { id: "todo", nombre: "Todo" },
    ...CATEGORIAS.map((c) => ({ id: c.id, nombre: c.nombre })),
  ];
  filtros.innerHTML = opciones
    .map(
      (o) =>
        `<li><button type="button" class="chip chip--filtro" data-filtro="${o.id}" aria-pressed="${o.id === "todo"}" aria-controls="carta-grilla"><span class="chip__check" aria-hidden="true">${icono("check")}</span>${escapar(o.nombre)}</button></li>`
    )
    .join("");
  grilla.innerHTML = CATALOGO.map(tarjetaProducto).join("");

  aplicarFiltro = (filtro, anunciarlo) => {
    let visibles = 0;
    grilla.querySelectorAll<HTMLElement>(".tarjeta").forEach((t) => {
      const ver = filtro === "todo" || t.dataset.categoria === filtro;
      t.hidden = !ver;
      if (ver) visibles += 1;
    });
    filtros.querySelectorAll<HTMLButtonElement>("[data-filtro]").forEach((b) => {
      b.setAttribute("aria-pressed", String(b.dataset.filtro === filtro));
    });
    const texto = textoMostrando(filtro, visibles);
    if (estado) estado.textContent = texto;
    if (anunciarlo) anunciar(texto);
  };

  filtros.addEventListener("click", (e) => {
    const b = (e.target as Element).closest<HTMLButtonElement>("[data-filtro]");
    if (b) aplicarFiltro(b.dataset.filtro as Filtro, true);
  });
  aplicarFiltro("todo", false);
};

// --- 3.9 El local: datos desde data/local.ts (fuente única) ---

const montarLocal = (): void => {
  const poner = (clave: string, texto: string): void => {
    document.querySelectorAll<HTMLElement>(`[data-local="${clave}"]`).forEach((el) => {
      el.textContent = texto;
    });
  };
  poner("direccion", LOCAL.direccion);
  poner("horario", LOCAL.horario);
  poner("telefono", `${LOCAL.telefono} (ficticio)`);
  poner("redes", LOCAL.redes.map((r) => `${r.red} ${r.usuario}`).join(" · "));
  const franjas = LOCAL.reservas.franjas;
  poner("franjas", `Reservas de ${franjas[0]} a ${franjas[franjas.length - 1]}, cada media hora. Los lunes cerramos.`);
  poner(
    "envio",
    `${formatearARS(LOCAL.envio.costo)} · gratis desde ${formatearARS(LOCAL.envio.gratisDesde)}. Retiro y salón sin costo.`
  );
  const zonas = $<HTMLElement>('[data-local="zonas"]');
  if (zonas) zonas.innerHTML = LOCAL.zonas.map((z) => `<li class="chip chip--ingrediente">${escapar(z.nombre)}</li>`).join("");
};

// Scroll programático: siempre nativo (la página no tiene scroll suave propio).
const desplazarA = (selector: string): void => {
  $(selector)?.scrollIntoView({ behavior: reducirMovimiento() ? "auto" : "smooth" });
};

// --- Delegación: abrir ficha, agregar rápido, ver categoría ---

document.addEventListener("click", (e) => {
  const objetivo = e.target as Element;
  const abrir = objetivo.closest<HTMLElement>("[data-abrir-ficha]");
  if (abrir) {
    ficha.abrir(abrir.dataset.abrirFicha ?? "", abrir);
    return;
  }
  const rapido = objetivo.closest<HTMLElement>("[data-agregar-rapido]");
  if (rapido) {
    const p = buscarProducto(rapido.dataset.agregarRapido ?? "");
    if (p) agregarRapido(p);
    return;
  }
  // "Ver toda la carta": salta la rueda entera y deja el foco en el título de la carta.
  const verCarta = objetivo.closest<HTMLElement>("[data-ver-carta]");
  if (verCarta) {
    e.preventDefault();
    desplazarA("#carta");
    $<HTMLElement>("#carta-titulo")?.focus({ preventScroll: true });
    return;
  }
  const verCat = objetivo.closest<HTMLElement>("[data-ver-categoria]");
  if (verCat) {
    aplicarFiltro(verCat.dataset.verCategoria as Filtro, true);
    const titulo = $<HTMLElement>("#carta-titulo");
    desplazarA("#carta");
    titulo?.focus({ preventScroll: true });
  }
});

const montarVolverArriba = (): void => {
  const boton = $<HTMLButtonElement>("#volver-arriba");
  if (!boton) return;
  boton.hidden = false;
  let visible = false;
  let cuadro = 0;

  const actualizar = (): void => {
    cuadro = 0;
    const mostrar = window.scrollY > window.innerHeight;
    if (mostrar === visible) return;
    visible = mostrar;
    boton.classList.toggle("volver-arriba--visible", mostrar);
  };

  const encolar = (): void => {
    if (cuadro) return;
    cuadro = requestAnimationFrame(actualizar);
  };

  window.addEventListener("scroll", encolar, { passive: true });
  window.addEventListener("resize", encolar, { passive: true });
  boton.addEventListener("click", () => {
    window.scrollTo({ top: 0, behavior: reducirMovimiento() ? "auto" : "smooth" });
  });
  actualizar();
};

// QR de mesa simulado (D19): `?mesa=N` válido queda guardado para el checkout
// y habilita el servicio en mesa (E11: mozo, cuenta, pedidos rápidos).
const mesa = mesaActiva(window.location.search, sesion);
if (mesa !== null) montarPanelMesa(mesa);

montarHeader();
const drawer = montarDrawerCarrito();
const carruselRueda = montarRueda();
montarArmado();
montarCategorias();
montarCarta();
montarLocal();
montarReserva();
montarVolverArriba();

// Llegada tras ingresar/registrarse (#carta): la carta se arma con JS y la
// rueda ajusta su alto al montar, así que se vuelve a ubicar la sección ya
// con el layout final y se saluda al cliente una sola vez.
const llegarALaCarta = (): void => {
  if (window.location.hash !== "#carta") return;
  requestAnimationFrame(() => {
    $("#carta")?.scrollIntoView({ behavior: "auto" });
    $<HTMLElement>("#carta-titulo")?.focus({ preventScroll: true });
  });
};
llegarALaCarta();

const bienvenida = tomarBienvenida();
const sesionActual = getSession();
if (bienvenida && sesionActual) avisar(textoBienvenida(bienvenida));

// Llegada desde "Repetir pedido" (D20): el carrito ya está armado; se abre el
// drawer para revisarlo y se avisa qué se sumó (y qué ya no está en la carta).
const avisoCarrito = tomarAvisoCarrito(sesion);
if (avisoCarrito) {
  drawer.abrir($<HTMLElement>(".header__pedido"));
  avisar(avisoCarrito.texto);
}

const anio = $<HTMLElement>("#footer-anio");
if (anio) anio.textContent = String(new Date().getFullYear());

// --- Movimiento (E6): GSAP se carga aparte y solo si se puede animar ---
// Con reduced-motion no se descargan y queda el carrusel estático de E4.

let movimientoCargado = false;
const cargarMovimiento = async (): Promise<void> => {
  if (movimientoCargado) return;
  movimientoCargado = true;
  const [{ montarRuedaAnimada }, { montarParallaxArmado }, { montarCinta }, { montarPlancha }, { montarApiladas }] =
    await Promise.all([
      import("../../motion/rueda"),
      import("../../motion/armado"),
      import("../../motion/cinta"),
      import("../../motion/contadores"),
      import("../../motion/apiladas"),
    ]);
  montarParallaxArmado();
  montarCinta();
  montarPlancha();
  montarApiladas();
  if (!carruselRueda) return;
  const rueda = montarRuedaAnimada({
    alCambiarPaso: (paso) => carruselRueda.marcar(paso),
    alVolverAEstatico: (paso) => carruselRueda.ir(paso, true),
    alAnunciar: (paso) => carruselRueda.anunciar(paso),
  });
  carruselRueda.alNavegar((i) => rueda.irAPaso(i));
};

const puedeAnimar = window.matchMedia("(prefers-reduced-motion: no-preference)");
if (puedeAnimar.matches) void cargarMovimiento();
else puedeAnimar.addEventListener("change", (e) => e.matches && void cargarMovimiento());
