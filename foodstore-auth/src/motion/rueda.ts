import { urlIngrediente } from "../assets/imagenes";
import { CLAVES, storageSeguro } from "../store/persistencia";
import { CLIP_PATH_PIZARRA, URL_PIZARRA, crearRuedaPlancha } from "../ui/plancha";
import {
  RUEDA_INICIAL,
  avanzarGiroCursor,
  destinoAlSoltar,
  giroArrastrando,
  pasoMasCercano,
  procesarRueda,
  puedeGirarCursor,
  pxPorPaso,
  velocidadHorizontal,
  velocidadPorPosicion,
  type Muestra,
} from "./arrastre";
import { conMovimiento, gsap, iniciarMovimiento } from "./setup";

// La rueda del hero (3.1, E6): tabla gigante de pizarra negra con borde partido
// a mano, anillo de texto en caramelo, platos con su propio texto circular lento,
// recortes de ingredientes flotando alrededor con parallax y giro tanto por la
// POSICIÓN del cursor sin clic (escritorio con puntero fino, solo en la zona de
// la rueda: el costado define la velocidad, con inercia y acomodo al frenar)
// como por arrastre, flechas, puntos, teclado y swipe táctil.

export interface DepsRuedaAnimada {
  readonly alCambiarPaso: (paso: number) => void; // aria-current de slides y puntos
  readonly alVolverAEstatico: (paso: number) => void; // re-sincroniza el carrusel
  readonly alAnunciar: (paso: number) => void; // aviso aria-live al acomodar el producto
}

export interface RuedaAnimada {
  irAPaso(paso: number): boolean;
}

// --- Geometría (pura) ---

export interface Punto {
  readonly x: number;
  readonly y: number;
}

export interface Geometria {
  readonly centro: Punto;
  readonly radioOrbita: number;
  readonly radioRueda: number;
  readonly lectura: Punto;
  readonly anguloLectura: number;
  readonly tamanio: number;
}

export const geometriaDesde = (
  lectura: Punto,
  siguiente: Punto,
  radioRueda: (c: Punto, r: number) => number,
  tamanio: number
): Geometria => {
  const dx = siguiente.x - lectura.x;
  const dy = siguiente.y - lectura.y;
  const lado = Math.hypot(dx, dy);
  let nx = -dy / lado;
  let ny = dx / lado;
  if (ny < 0) {
    nx = -nx;
    ny = -ny;
  }
  const altura = (lado * Math.sqrt(3)) / 2;
  const centro = { x: (lectura.x + siguiente.x) / 2 + nx * altura, y: (lectura.y + siguiente.y) / 2 + ny * altura };
  return {
    centro,
    radioOrbita: lado,
    radioRueda: radioRueda(centro, lado),
    lectura,
    anguloLectura: Math.atan2(lectura.x - centro.x, centro.y - lectura.y),
    tamanio,
  };
};

// Desktop (>= 768): la tabla queda del lado derecho y su tope superior nunca
// invade .rueda__intro ("Los destacados de la casa" y "Ver toda la carta").
// El radio abraza la órbita de platos + anillo del plato + margen para el texto
// curvo del borde, evitando superposiciones en todas las resoluciones.
export const geometriaDesktop = (
  ancho: number,
  alto: number,
  areaArriba = 0.18 * alto,
  areaAbajo = 0.92 * alto,
  limiteIzq = 0.43 * ancho
): Geometria => {
  const disponible = Math.max(1, areaAbajo - areaArriba);
  const tamanio = Math.min(0.24 * ancho, 0.42 * alto, 0.52 * disponible);
  const lecturaX = Math.min(
    ancho - 0.54 * tamanio,
    Math.max(0.735 * ancho, Math.min(0.765 * ancho, limiteIzq + 1.46 * tamanio))
  );
  const lecturaYMin = areaArriba + 0.78 * tamanio + 12;
  const lecturaYMax = Math.max(lecturaYMin, areaAbajo - 0.52 * tamanio);
  const lectura = {
    x: lecturaX,
    y: Math.min(lecturaYMax, Math.max(lecturaYMin, areaArriba + disponible * 0.49)),
  };
  const siguiente = { x: lectura.x + 1.18 * tamanio, y: lectura.y + 0.62 * tamanio };
  return geometriaDesde(
    lectura,
    siguiente,
    (c, r) => Math.min(c.y - (areaArriba + 10), (r + 0.52 * tamanio) / 0.89),
    tamanio
  );
};

// Mobile (< 768): plato centrado arriba dentro de .rueda__zona con aire arriba y
// abajo para que el borde de la tabla ni el texto curvo pisen el título ni los controles.
export const geometriaMobile = (ancho: number, lecturaY: number, tamanio: number): Geometria => {
  const lectura = { x: 0.5 * ancho, y: lecturaY };
  const siguiente = { x: lectura.x + 1.38 * tamanio, y: lecturaY + 0.68 * tamanio };
  return geometriaDesde(lectura, siguiente, (_c, r) => (r + 0.54 * tamanio) / 0.88, tamanio);
};

export const escalaPorDistancia = (d: number, total = 6): number => {
  const cruda = Math.abs(d);
  const a = total > 0 ? Math.min(cruda, Math.abs(total - cruda)) : cruda;
  return a <= 1 ? 1 - 0.36 * a : Math.max(0.5, 0.64 - 0.14 * (a - 1));
};

const crear = <K extends keyof HTMLElementTagNameMap>(tag: K, clase: string, html = ""): HTMLElementTagNameMap[K] => {
  const el = document.createElement(tag);
  el.className = clase;
  el.innerHTML = html;
  return el;
};

const medirSvh = (): number => {
  const sonda = crear("div", "rueda__sonda-svh");
  document.body.append(sonda);
  const alto = sonda.offsetHeight || window.innerHeight;
  sonda.remove();
  return alto;
};

const ICONO_ARRASTRE =
  '<svg class="rueda__indicador-flechas" viewBox="0 0 48 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M12 5 3 12l9 7M3 12h42M36 5l9 7-9 7"/></svg>';

const ICONO_PISTA_CURSOR =
  '<svg class="rueda__pista-icono" viewBox="0 0 20 14" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M5.5 2.5 1.5 7l4 4.5M1.5 7h17M14.5 2.5 18.5 7l-4 4.5"/></svg>';

const UMBRAL_ARRASTRE_PX = 6;
const DURACION_ACOMODO_CURSOR_S = 0.7; // acomodo (power2.out) al frenar el giro por cursor
const DURACION_PISTA_MS = 4000;

interface ConfigFlotante {
  readonly id: string;
  readonly velocidad: number; // parallax distinto cada uno, menor que el giro de la tabla
  readonly duracionFlote: number; // s
  readonly demoraFlote: number; // s
  readonly enMobile: boolean;
  readonly posDesktop: (g: Geometria, limiteIzq: number, areaArriba: number, ancho: number, areaAbajo: number) => {
    x: number;
    y: number;
    lado: number;
  };
  readonly posMobile: (g: Geometria, topZona: number, ancho: number) => { x: number; y: number; lado: number };
}

const entre = (v: number, min: number, max: number): number => Math.min(max, Math.max(min, v));

const puntoEnTabla = (g: Geometria, gradosDesdeLectura: number, factorOrbita: number): Punto => {
  const ang = g.anguloLectura + (gradosDesdeLectura * Math.PI) / 180;
  const r = g.radioOrbita * factorOrbita;
  return {
    x: g.centro.x + r * Math.sin(ang),
    y: g.centro.y - r * Math.cos(ang),
  };
};

// 5 recortes distribuidos en abanico por toda la pizarra visible (distintos
// ángulos y distancias radiales al centro de la tabla, siempre fuera de platos,
// textos y controles); en mobile quedan los primeros 2, más chicos.
const CONFIG_FLOTANTES: readonly ConfigFlotante[] = [
  {
    id: "albahaca",
    velocidad: 0.55,
    duracionFlote: 6.8,
    demoraFlote: 0,
    enMobile: true,
    posDesktop: (g, limiteIzq, areaArriba, ancho, areaAbajo) => {
      const lado = entre(0.125 * g.tamanio, 30, 48);
      const p = puntoEnTabla(g, -31, 1.06);
      return {
        x: entre(p.x, limiteIzq + lado * 0.75, ancho - lado * 0.75),
        y: entre(p.y, areaArriba + lado * 0.85, areaAbajo - lado * 0.85),
        lado,
      };
    },
    posMobile: (g, topZona, ancho) => {
      const lado = entre(0.115 * g.tamanio, 22, 30);
      const p = puntoEnTabla(g, -29, 0.99);
      return {
        x: entre(p.x, lado * 0.75, ancho - lado * 0.75),
        y: Math.max(topZona + lado * 0.75, p.y),
        lado,
      };
    },
  },
  {
    id: "aji",
    velocidad: 0.38,
    duracionFlote: 7.6,
    demoraFlote: -2.1,
    enMobile: true,
    posDesktop: (g, limiteIzq, areaArriba, ancho, areaAbajo) => {
      const lado = entre(0.12 * g.tamanio, 28, 44);
      const p = puntoEnTabla(g, 31, 1.06);
      return {
        x: entre(p.x, limiteIzq + lado * 0.75, ancho - lado * 0.75),
        y: entre(p.y, areaArriba + lado * 0.85, areaAbajo - lado * 0.85),
        lado,
      };
    },
    posMobile: (g, topZona, ancho) => {
      const lado = entre(0.11 * g.tamanio, 20, 28);
      const p = puntoEnTabla(g, 29, 0.99);
      return {
        x: entre(p.x, lado * 0.75, ancho - lado * 0.75),
        y: Math.max(topZona + lado * 0.75, p.y),
        lado,
      };
    },
  },
  {
    id: "ajo-dientes",
    velocidad: 0.28,
    duracionFlote: 8.4,
    demoraFlote: -3.5,
    enMobile: false,
    posDesktop: (g, limiteIzq, areaArriba, ancho, areaAbajo) => {
      const lado = entre(0.11 * g.tamanio, 26, 40);
      const p = puntoEnTabla(g, -45, 0.62);
      return {
        x: entre(p.x, limiteIzq + lado * 0.75, ancho - lado * 0.75),
        y: entre(p.y, areaArriba + lado * 0.85, areaAbajo - lado * 0.85),
        lado,
      };
    },
    posMobile: (g) => ({ x: g.lectura.x, y: g.lectura.y, lado: 24 }),
  },
  {
    id: "hoja-albahaca",
    velocidad: 0.46,
    duracionFlote: 7.2,
    demoraFlote: -1.4,
    enMobile: false,
    posDesktop: (g, limiteIzq, areaArriba, ancho, areaAbajo) => {
      const lado = entre(0.11 * g.tamanio, 26, 42);
      const p = puntoEnTabla(g, 43, 0.6);
      return {
        x: entre(p.x, limiteIzq + lado * 0.75, ancho - lado * 0.75),
        y: entre(p.y, areaArriba + lado * 0.85, areaAbajo - lado * 0.85),
        lado,
      };
    },
    posMobile: (g) => ({ x: g.lectura.x, y: g.lectura.y, lado: 24 }),
  },
  {
    id: "ajo-cabeza",
    velocidad: 0.32,
    duracionFlote: 8.9,
    demoraFlote: -4.2,
    enMobile: false,
    posDesktop: (g, limiteIzq, areaArriba, ancho, areaAbajo) => {
      const lado = entre(0.115 * g.tamanio, 26, 42);
      const p = puntoEnTabla(g, -8, 0.44);
      return {
        x: entre(p.x, limiteIzq + lado * 0.75, ancho - lado * 0.75),
        y: entre(p.y, areaArriba + lado * 0.85, areaAbajo - lado * 0.85),
        lado,
      };
    },
    posMobile: (g) => ({ x: g.lectura.x, y: g.lectura.y, lado: 24 }),
  },
];

export const montarRuedaAnimada = (deps: DepsRuedaAnimada): RuedaAnimada => {
  iniciarMovimiento();
  let navegar: ((paso: number) => void) | null = null;
  let totalPasos = 0;

  conMovimiento((c) => {
    const seccion = document.querySelector<HTMLElement>("#rueda");
    const carrusel = seccion?.querySelector<HTMLElement>(".rueda__carrusel");
    const controles = seccion?.querySelector<HTMLElement>(".rueda__controles");
    const lista = document.querySelector<HTMLOListElement>("#rueda-lista");
    const puntos = document.querySelector<HTMLElement>("#rueda-puntos");
    const slides = lista ? Array.from(lista.querySelectorAll<HTMLElement>(".rueda__slide")) : [];
    if (!seccion || !carrusel || !lista || slides.length < 2) return;

    const n = slides.length;
    const pasos = n - 1;
    totalPasos = pasos;
    const desktop = c.desktop;
    const consultaPunteroFino = window.matchMedia("(hover: hover) and (pointer: fine)");
    const consultaReducir = window.matchMedia("(prefers-reduced-motion: reduce)");
    seccion.classList.add("rueda--animada", desktop ? "rueda--escena" : "rueda--compacta");

    // --- Capas de la escena ---
    const fondo = crear("div", "rueda__fondo");
    const sombraRueda = crear("div", "rueda__sombra-tabla");
    const rueda = crear("div", "rueda__rueda");
    rueda.style.setProperty("--pizarra-img", `url("${URL_PIZARRA}")`);
    rueda.style.clipPath = CLIP_PATH_PIZARRA;
    rueda.append(crearRuedaPlancha().raiz);
    const humo = crear("div", "rueda__humo");
    const capaProductos = crear("div", "rueda__productos");
    const capaFlotantes = crear("div", "rueda__flotantes-escena");
    const oscuro = crear("div", "rueda__oscuro");
    // Zona interactiva exclusiva de la rueda en escritorio (plato y tabla, lado derecho)
    const zonaRueda = crear("div", "rueda__zona-rueda");
    for (const capa of [fondo, sombraRueda, rueda, oscuro, humo, capaProductos, capaFlotantes, zonaRueda]) {
      capa.setAttribute("aria-hidden", "true");
    }
    seccion.prepend(fondo, sombraRueda, rueda, oscuro, humo, capaProductos, capaFlotantes, zonaRueda);

    // Ingredientes flotantes alrededor de la tabla
    const nodosFlotantes = CONFIG_FLOTANTES.map((cfg) => {
      const url = urlIngrediente(cfg.id);
      if (!url) return null;
      const nodo = crear(
        "div",
        "rueda__flotante rueda__flotante--escena",
        `<img class="rueda__flotante-img" src="${url}" alt="" width="400" height="400" loading="lazy" decoding="async" draggable="false" style="--dur-flote: ${cfg.duracionFlote}s; --demora-flote: ${cfg.demoraFlote}s">`
      );
      nodo.querySelector("img")?.addEventListener("error", () => nodo.remove(), { once: true });
      capaFlotantes.append(nodo);
      return { cfg, nodo };
    }).filter((x): x is { cfg: ConfigFlotante; nodo: HTMLDivElement } => x !== null);

    // Mobile: hueco en el flujo para el plato activo y el arco superior de la tabla
    const zona = crear("div", "rueda__zona");
    zona.setAttribute("aria-hidden", "true");
    carrusel.prepend(zona);

    // El contenedor cuadrado .rueda__plato (foto + anillo concéntrico) se muda al montaje
    const mudanzas: { nodo: Element; padre: Node; antes: Node | null }[] = [];
    const montajes = slides.map((s) => {
      const montaje = crear("div", "rueda__montaje");
      const plato = s.querySelector(".rueda__plato");
      if (plato) {
        mudanzas.push({ nodo: plato, padre: plato.parentNode as Node, antes: plato.nextSibling });
        plato.querySelectorAll("img, svg").forEach((el) => el.setAttribute("draggable", "false"));
        montaje.append(plato);
      }
      capaProductos.append(montaje);
      return montaje;
    });
    const platos = montajes.map((m) => m.querySelector<HTMLElement>(".rueda__plato"));
    const fotos = montajes.map((m) => m.querySelector<HTMLImageElement>(".rueda__foto"));

    // Contador con rodillo ("01 — 06")
    const digitos = slides.map((_, i) => `<span>${String(i + 1).padStart(2, "0")}</span>`).join("");
    const rodillo = crear(
      "p",
      "rueda__rodillo num",
      `<span class="rueda__rodillo-ventana"><span class="rueda__rodillo-columna">${digitos}</span></span><span class="rueda__rodillo-total">— ${String(n).padStart(2, "0")}</span>`
    );
    rodillo.setAttribute("aria-hidden", "true");
    puntos?.before(rodillo);
    const columna = rodillo.querySelector<HTMLElement>(".rueda__rodillo-columna");

    const flechas = [
      { boton: document.querySelector<HTMLButtonElement>("#rueda-anterior"), label: "Producto anterior" },
      { boton: document.querySelector<HTMLButtonElement>("#rueda-siguiente"), label: "Producto siguiente" },
    ];
    flechas.forEach(({ boton, label }) => boton?.setAttribute("aria-label", label));

    const teniaTabindex = carrusel.getAttribute("tabindex");
    carrusel.setAttribute("tabindex", "0");

    // Texto de ayuda inferior: cambia según puntero fino (escritorio) vs táctil
    const textoAyuda = (): string =>
      consultaPunteroFino.matches
        ? "Llevá el cursor hacia un costado para girar la tabla"
        : "Deslizá hacia un costado para girar la tabla";

    const indicador = crear(
      "div",
      "rueda__indicador",
      `<span class="rueda__indicador-texto">${textoAyuda()}</span>${ICONO_ARRASTRE}`
    );
    indicador.setAttribute("aria-hidden", "true");
    (desktop ? seccion : carrusel).append(indicador);
    const indicadorTextoEl = indicador.querySelector<HTMLElement>(".rueda__indicador-texto");
    let indicadorOculto = false;
    const ocultarIndicador = (): void => {
      if (indicadorOculto) return;
      indicadorOculto = true;
      gsap.to(indicador, { autoAlpha: 0, duration: 0.3 });
    };

    // Pastilla flotante sutil junto al cursor ("Deslizá el cursor")
    const sesion = storageSeguro(() => window.sessionStorage);
    let pistaDescartada = sesion.getItem(CLAVES.pistaRueda) === "1";
    const pista = crear("div", "rueda__pista-cursor", `${ICONO_PISTA_CURSOR}<span>Deslizá el cursor</span>`);
    pista.setAttribute("aria-hidden", "true");
    if (desktop && !pistaDescartada) seccion.append(pista);

    const moverPistaX = gsap.quickTo(pista, "x", { duration: 0.22, ease: "power3.out" });
    const moverPistaY = gsap.quickTo(pista, "y", { duration: 0.22, ease: "power3.out" });
    let timerPista = 0;
    let pistaMostrada = false;

    const posicionarPista = (clientX: number, clientY: number, inmediato: boolean): void => {
      if (consultaReducir.matches) return;
      const rect = seccion.getBoundingClientRect();
      const anchoPista = pista.offsetWidth || 148;
      const altoPista = pista.offsetHeight || 32;
      const x = entre(clientX - rect.left + 16, 12, Math.max(12, rect.width - anchoPista - 12));
      const y = entre(clientY - rect.top + 18, 12, Math.max(12, rect.height - altoPista - 12));
      if (inmediato) gsap.set(pista, { x, y });
      else {
        moverPistaX(x);
        moverPistaY(y);
      }
    };

    const descartarPistaDefinitivo = (): void => {
      if (pistaDescartada) return;
      pistaDescartada = true;
      window.clearTimeout(timerPista);
      try {
        sesion.setItem(CLAVES.pistaRueda, "1");
      } catch {
        // continúa en memoria si sessionStorage está restringido
      }
      pista.classList.remove("rueda__pista-cursor--visible");
    };

    const mostrarPista = (clientX: number, clientY: number): void => {
      if (pistaDescartada || !desktop || !consultaPunteroFino.matches) return;
      posicionarPista(clientX, clientY, !pistaMostrada);
      pista.classList.add("rueda__pista-cursor--visible");
      if (!pistaMostrada) {
        pistaMostrada = true;
        timerPista = window.setTimeout(descartarPistaDefinitivo, DURACION_PISTA_MS);
      }
    };

    const ocultarPistaTemporal = (): void => {
      pista.classList.remove("rueda__pista-cursor--visible");
    };

    // --- Estado y render de la escena ---
    const estado = { giro: 0 };
    let g: Geometria = geometriaDesktop(1440, 900);
    const anclasFlotantes: { x: number; y: number }[] = nodosFlotantes.map(() => ({ x: 0, y: 0 }));

    const setX = montajes.map((m) => gsap.quickSetter(m, "x", "px") as (v: number) => void);
    const setY = montajes.map((m) => gsap.quickSetter(m, "y", "px") as (v: number) => void);
    const setGiro = gsap.quickSetter(rueda, "rotation", "deg") as (v: number) => void;
    const setFlotX = nodosFlotantes.map(({ nodo }) => gsap.quickSetter(nodo, "x", "px") as (v: number) => void);
    const setFlotY = nodosFlotantes.map(({ nodo }) => gsap.quickSetter(nodo, "y", "px") as (v: number) => void);
    const setFlotRot = nodosFlotantes.map(({ nodo }) => gsap.quickSetter(nodo, "rotation", "deg") as (v: number) => void);

    let girandoActivo = false;
    const marcarWillChange = (activo: boolean): void => {
      if (activo === girandoActivo) return;
      girandoActivo = activo;
      rueda.style.willChange = activo ? "transform" : "auto";
    };

    const render = (): void => {
      const giro = estado.giro;
      setGiro(-60 * giro);
      for (let k = 0; k < n; k += 1) {
        const d = k - giro;
        const angulo = g.anguloLectura + (d * Math.PI) / 3;
        setX[k](g.centro.x + g.radioOrbita * Math.sin(angulo) - g.tamanio / 2);
        setY[k](g.centro.y - g.radioOrbita * Math.cos(angulo) - g.tamanio / 2);
        const plato = platos[k];
        if (plato) plato.style.scale = String(escalaPorDistancia(d, n));
      }
      // Parallax suave de los ingredientes flotantes (menor que la tabla y distinto por pieza)
      const rel = giro - pasos / 2;
      for (let i = 0; i < nodosFlotantes.length; i += 1) {
        const vel = nodosFlotantes[i].cfg.velocidad;
        setFlotX[i](anclasFlotantes[i].x - rel * vel * 8);
        setFlotY[i](anclasFlotantes[i].y + rel * vel * 4);
        setFlotRot[i](-rel * vel * 7);
      }
    };

    const svh = medirSvh();
    const layout = (): void => {
      const ancho = seccion.clientWidth;
      const rectSeccion = seccion.getBoundingClientRect();
      if (desktop) {
        const arriba = carrusel.getBoundingClientRect().top - rectSeccion.top;
        const libreAbajo = parseFloat(getComputedStyle(carrusel).paddingBottom) || 0;
        const areaAbajo = arriba + carrusel.clientHeight - libreAbajo;

        // Límite derecho de la columna izquierda (texto + controles) para no pisar ni activar giro ahí
        const textoEl = slides[Math.max(0, pasoMostrado)]?.querySelector<HTMLElement>(".rueda__texto");
        const derTexto = textoEl ? textoEl.getBoundingClientRect().right - rectSeccion.left : 0.4 * ancho;
        const derControles = controles ? controles.getBoundingClientRect().right - rectSeccion.left : 0;
        const limiteIzq = Math.max(derTexto, derControles, 0.42 * ancho) + 16;

        g = geometriaDesktop(ancho, seccion.clientHeight, arriba, areaAbajo, limiteIzq);

        Object.assign(zonaRueda.style, {
          display: "block",
          left: `${Math.round(limiteIzq)}px`,
          top: `${Math.round(arriba)}px`,
          right: "0px",
          bottom: "0px",
        });

        // Indicador inferior centrado bajo el plato activo, dentro de la zona de la rueda
        indicador.style.left = `${Math.round(g.lectura.x)}px`;

        nodosFlotantes.forEach(({ cfg, nodo }, i) => {
          nodo.hidden = false;
          const pos = cfg.posDesktop(g, limiteIzq, arriba, ancho, areaAbajo);
          anclasFlotantes[i] = { x: pos.x - pos.lado / 2, y: pos.y - pos.lado / 2 };
          Object.assign(nodo.style, { width: `${Math.round(pos.lado)}px`, height: `${Math.round(pos.lado)}px` });
        });
      } else {
        zonaRueda.style.display = "none";
        indicador.style.removeProperty("left");
        const tamanio = Math.min(0.56 * ancho, 0.33 * svh, 252);
        seccion.style.setProperty("--rueda-tamanio", `${Math.round(tamanio)}px`);
        const top = zona.getBoundingClientRect().top - rectSeccion.top;
        g = geometriaMobile(ancho, top + 0.9 * tamanio, tamanio);
        seccion.style.setProperty("--oscuro-desde", `${Math.round(g.lectura.y + tamanio * 0.52)}px`);

        nodosFlotantes.forEach(({ cfg, nodo }, i) => {
          nodo.hidden = !cfg.enMobile;
          const pos = cfg.posMobile(g, top, ancho);
          anclasFlotantes[i] = { x: pos.x - pos.lado / 2, y: pos.y - pos.lado / 2 };
          Object.assign(nodo.style, { width: `${Math.round(pos.lado)}px`, height: `${Math.round(pos.lado)}px` });
        });
      }

      const r = g.radioRueda;
      const cajaTabla = {
        width: `${2 * r}px`,
        height: `${2 * r}px`,
        left: `${g.centro.x - r}px`,
        top: `${g.centro.y - r}px`,
      };
      Object.assign(rueda.style, cajaTabla);
      Object.assign(sombraRueda.style, cajaTabla);
      montajes.forEach((m) => Object.assign(m.style, { width: `${g.tamanio}px`, height: `${g.tamanio}px` }));
      Object.assign(humo.style, {
        width: `${g.tamanio * 1.2}px`,
        height: `${g.tamanio * 1.2}px`,
        left: `${g.lectura.x - g.tamanio * 0.6}px`,
        top: `${g.lectura.y - g.tamanio * 0.6}px`,
      });
      render();
    };

    // --- Sincronización del producto activo (texto izquierdo, contador, tono, aria-live) ---
    const textos = slides.map((s) => Array.from(s.querySelectorAll<HTMLElement>(".rueda__texto > :not(.rueda__contador)")));
    const tonos = slides.map((s) => s.style.getPropertyValue("--tono").trim() || "#a87c56");

    textos.forEach((t, i) => gsap.set(t, i === 0 ? { opacity: 1, y: 0 } : { opacity: 0, y: 24 }));
    gsap.set(fondo, { "--tono-rueda": tonos[0] });

    let pasoMostrado = -1;
    let ultimoAnunciado = 0;

    const precargar = (k: number): void => {
      const img = fotos[k];
      if (img && img.loading === "lazy") img.loading = "eager";
    };

    const anunciarSiCambio = (paso: number): void => {
      if (paso === ultimoAnunciado) return;
      ultimoAnunciado = paso;
      deps.alAnunciar(paso);
    };

    const sincronizarProducto = (paso: number, inmediato: boolean): void => {
      if (paso === pasoMostrado) return;
      const anterior = pasoMostrado;
      pasoMostrado = paso;

      slides.forEach((s, j) => {
        s.inert = j !== paso;
        s.classList.toggle("rueda__slide--activa", j === paso);
      });
      montajes.forEach((m, j) => {
        m.classList.toggle("rueda__montaje--activo", j === paso);
      });
      flechas[0].boton?.setAttribute("aria-disabled", String(paso === 0));
      flechas[1].boton?.setAttribute("aria-disabled", String(paso === pasos));
      precargar(paso - 1);
      precargar(paso + 1);
      deps.alCambiarPaso(paso);

      if (inmediato || anterior < 0) {
        textos.forEach((t, j) => gsap.set(t, j === paso ? { opacity: 1, y: 0 } : { opacity: 0, y: 24 }));
        gsap.set(fondo, { "--tono-rueda": tonos[paso] });
        if (columna) gsap.set(columna, { yPercent: (-100 * paso) / n });
        return;
      }

      gsap.killTweensOf(textos[anterior]);
      gsap.killTweensOf(textos[paso]);
      gsap.to(textos[anterior], { opacity: 0, y: -18, duration: 0.2, stagger: 0.02, ease: "power1.in" });
      gsap.fromTo(
        textos[paso],
        { opacity: 0, y: 22 },
        { opacity: 1, y: 0, duration: 0.34, delay: 0.08, stagger: 0.04, ease: "power2.out" }
      );
      gsap.to(fondo, { "--tono-rueda": tonos[paso], duration: 0.42, ease: "power2.out", overwrite: "auto" });
      if (columna) {
        gsap.to(columna, { yPercent: (-100 * paso) / n, duration: 0.38, ease: "power2.out", overwrite: "auto" });
      }
      gsap.fromTo(
        humo,
        { opacity: 0.55, scale: 0.95 },
        { opacity: 0.95, scale: 1.04, duration: 0.28, yoyo: true, repeat: 1, overwrite: "auto" }
      );
    };

    // --- Acomodo suave en el producto destino ---
    let animacion: gsap.core.Tween | null = null;
    let objetivo = 0;
    // Giro continuo por posición del cursor: velocidad actual (pasos/s) y la
    // objetivo según el costado; un tick de GSAP integra mientras dura el giro.
    let vCursor = 0;
    let vObjetivoCursor = 0;
    let girandoCursor = false;

    const detenerGiroCursor = (): void => {
      if (!girandoCursor) return;
      girandoCursor = false;
      vCursor = 0;
      gsap.ticker.remove(tickCursor);
    };

    // duracion: fija para el acomodo tras el giro por cursor (~0,7 s); si no,
    // proporcional a la distancia (flechas, teclado, arrastre, puntos).
    const asentar = (destino: number, duracionFija?: number): void => {
      const paso = entre(destino, 0, pasos);
      detenerGiroCursor();
      animacion?.kill();
      objetivo = paso;
      if (paso !== pasoMostrado || Math.abs(paso - estado.giro) > 0.08) {
        ocultarIndicador();
        descartarPistaDefinitivo();
      }
      sincronizarProducto(paso, false);
      anunciarSiCambio(paso);

      const distancia = Math.abs(paso - estado.giro);
      if (distancia < 0.002) {
        estado.giro = paso;
        render();
        marcarWillChange(false);
        return;
      }
      marcarWillChange(true);
      const duracion = duracionFija ?? Math.min(1.02, 0.66 + 0.14 * distancia);
      animacion = gsap.to(estado, {
        giro: paso,
        duration: duracion,
        ease: "power2.out",
        overwrite: "auto",
        onUpdate: render,
        onComplete: () => {
          marcarWillChange(false);
        },
      });
    };
    navegar = (paso) => asentar(paso);

    function tickCursor(_tiempo: number, deltaMs: number): void {
      const dt = Math.min(deltaMs, 100) / 1000; // una pestaña en pausa no da un salto enorme
      const r = avanzarGiroCursor({ giro: estado.giro, v: vCursor }, vObjetivoCursor, dt, pasos);
      vCursor = r.estado.v;
      estado.giro = r.estado.giro;
      render();
      // Recién al frenar se acomoda y cambian texto, contador y aria-live
      if (r.acomodo !== null) asentar(r.acomodo, DURACION_ACOMODO_CURSOR_S);
    }

    const iniciarGiroCursor = (): void => {
      if (girandoCursor) return;
      girandoCursor = true;
      // Si venía acomodándose, parte de donde está sin perder el movimiento
      animacion?.kill();
      vCursor = 0;
      ocultarIndicador();
      descartarPistaDefinitivo();
      marcarWillChange(true);
      gsap.ticker.add(tickCursor);
    };

    const limpiezas: (() => void)[] = [];
    const escuchar = <K extends keyof HTMLElementEventMap>(
      el: HTMLElement,
      tipo: K,
      fn: (e: HTMLElementEventMap[K]) => void,
      opciones?: AddEventListenerOptions
    ): void => {
      el.addEventListener(tipo, fn as EventListener, opciones);
      limpiezas.push(() => el.removeEventListener(tipo, fn as EventListener, opciones));
    };

    const alCambiarPuntero = (): void => {
      if (indicadorTextoEl) indicadorTextoEl.textContent = textoAyuda();
    };
    consultaPunteroFino.addEventListener("change", alCambiarPuntero);
    limpiezas.push(() => consultaPunteroFino.removeEventListener("change", alCambiarPuntero));

    // --- 1. Giro con el cursor sin clic (solo escritorio + hover fine + zona de la rueda) ---
    let arrastre: {
      id: number;
      x0: number;
      y0: number;
      base: number;
      inicio: number;
      activo: boolean;
      muestras: Muestra[];
    } | null = null;

    const cursorHabilitado = (e: PointerEvent): boolean =>
      desktop && consultaPunteroFino.matches && !consultaReducir.matches && e.pointerType !== "touch";

    const actualizarObjetivoCursor = (clientX: number): void => {
      const r = zonaRueda.getBoundingClientRect();
      vObjetivoCursor = velocidadPorPosicion(clientX, r.left, r.width);
      if (!girandoCursor && puedeGirarCursor(estado.giro, vObjetivoCursor, pasos)) iniciarGiroCursor();
    };

    escuchar(zonaRueda, "pointerenter", (e) => {
      if (!cursorHabilitado(e) || arrastre) return;
      mostrarPista(e.clientX, e.clientY);
      actualizarObjetivoCursor(e.clientX);
    });

    escuchar(zonaRueda, "pointermove", (e) => {
      if (!cursorHabilitado(e) || arrastre || e.buttons !== 0) return;
      if (!pistaDescartada) mostrarPista(e.clientX, e.clientY);
      actualizarObjetivoCursor(e.clientX);
    });

    // Al salir de la zona (o entrar a la columna de texto) frena con inercia y se acomoda
    escuchar(zonaRueda, "pointerleave", (e) => {
      if (!desktop || e.pointerType === "touch") return;
      ocultarPistaTemporal();
      vObjetivoCursor = 0;
    });

    // --- 2. Arrastre con clic (mouse) y swipe de a un producto (táctil / lápiz) ---
    let anularClick = false;
    let vencimientoClick = 0;
    const anchoSeccion = (): number => seccion.clientWidth;

    const alBajar = (e: PointerEvent): void => {
      if (!e.isPrimary || e.button !== 0 || arrastre) return;
      if ((e.target as Element | null)?.closest("a, button")) return;
      vObjetivoCursor = 0;
      detenerGiroCursor();
      animacion?.kill();
      const base = estado.giro;
      arrastre = {
        id: e.pointerId,
        x0: e.clientX,
        y0: e.clientY,
        base,
        inicio: pasoMasCercano(base, pasos),
        activo: false,
        muestras: [],
      };
    };

    const alMover = (e: PointerEvent): void => {
      if (!arrastre || e.pointerId !== arrastre.id) return;
      const dx = e.clientX - arrastre.x0;
      const dy = e.clientY - arrastre.y0;
      if (!arrastre.activo) {
        if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) {
          arrastre = null;
          if (estado.giro !== Math.round(estado.giro)) asentar(pasoMasCercano(estado.giro, pasos));
          return;
        }
        if (Math.abs(dx) < UMBRAL_ARRASTRE_PX) return;
        arrastre.activo = true;
        seccion.classList.add("rueda--arrastrando");
        marcarWillChange(true);
        try {
          seccion.setPointerCapture(e.pointerId);
        } catch {
          // sigue sin captura
        }
        ocultarIndicador();
        descartarPistaDefinitivo();
      }
      arrastre.muestras.push({ x: e.clientX, t: performance.now() });
      if (arrastre.muestras.length > 12) arrastre.muestras.shift();
      estado.giro = giroArrastrando(arrastre.base, dx, pxPorPaso(anchoSeccion()), pasos);
      render();
    };

    const terminar = (e: PointerEvent, cancelado: boolean): void => {
      if (!arrastre || e.pointerId !== arrastre.id) return;
      const a = arrastre;
      arrastre = null;
      if (!a.activo) {
        if (estado.giro !== Math.round(estado.giro)) asentar(pasoMasCercano(estado.giro, pasos));
        return;
      }
      seccion.classList.remove("rueda--arrastrando");
      if (seccion.hasPointerCapture(e.pointerId)) seccion.releasePointerCapture(e.pointerId);
      anularClick = true;
      window.clearTimeout(vencimientoClick);
      vencimientoClick = window.setTimeout(() => (anularClick = false), 350);
      const destino = cancelado
        ? pasoMasCercano(estado.giro, pasos)
        : destinoAlSoltar({
            giro: estado.giro,
            inicio: a.inicio,
            vx: velocidadHorizontal(a.muestras, performance.now()),
            pxPaso: pxPorPaso(anchoSeccion()),
            pasos,
          });
      asentar(destino);
    };

    const alSoltar = (e: PointerEvent): void => terminar(e, false);
    const alCancelar = (e: PointerEvent): void => terminar(e, true);
    const alClick = (e: MouseEvent): void => {
      if (!anularClick) return;
      anularClick = false;
      e.preventDefault();
      e.stopPropagation();
    };
    escuchar(seccion, "pointerdown", alBajar);
    escuchar(seccion, "pointermove", alMover);
    escuchar(seccion, "pointerup", alSoltar);
    escuchar(seccion, "pointercancel", alCancelar);
    escuchar(seccion, "click", alClick, { capture: true });
    escuchar(seccion, "dragstart", (e) => e.preventDefault());

    // Trackpad: solo en la zona de la rueda en desktop (o toda la sección en mobile)
    let ruedaEstado = RUEDA_INICIAL;
    escuchar(
      desktop ? zonaRueda : seccion,
      "wheel",
      (e) => {
        const k = e.deltaMode === 1 ? 16 : 1;
        const r = procesarRueda(ruedaEstado, e.deltaX * k, e.deltaY * k, e.timeStamp);
        ruedaEstado = r.estado;
        if (r.consumir) e.preventDefault();
        if (r.paso !== 0 && !arrastre?.activo) asentar(objetivo + r.paso);
      },
      { passive: false }
    );

    // Teclas ← → con el foco en la rueda o en sus controles
    escuchar(carrusel, "keydown", (e) => {
      if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
      e.preventDefault();
      asentar(objetivo + (e.key === "ArrowRight" ? 1 : -1));
    });

    const alRedimensionar = (): void => layout();
    window.addEventListener("resize", alRedimensionar);
    const observador = new ResizeObserver(alRedimensionar);
    observador.observe(seccion);
    void document.fonts?.ready.then(alRedimensionar);
    limpiezas.push(() => {
      window.removeEventListener("resize", alRedimensionar);
      observador.disconnect();
      window.clearTimeout(vencimientoClick);
      window.clearTimeout(timerPista);
      detenerGiroCursor();
      animacion?.kill();
    });

    sincronizarProducto(0, true);
    estado.giro = 0;
    layout();

    return () => {
      const ultimoPaso = Math.max(0, pasoMostrado);
      navegar = null;
      limpiezas.forEach((f) => f());
      platos.forEach((p) => p?.style.removeProperty("scale"));
      for (const { nodo, padre, antes } of mudanzas) {
        nodo.querySelectorAll("img, svg").forEach((el) => el.removeAttribute("draggable"));
        padre.insertBefore(nodo, antes);
      }
      for (const capa of [
        fondo,
        sombraRueda,
        rueda,
        humo,
        capaProductos,
        capaFlotantes,
        oscuro,
        zonaRueda,
        zona,
        rodillo,
        indicador,
        pista,
      ]) {
        capa.remove();
      }
      if (teniaTabindex === null) carrusel.removeAttribute("tabindex");
      else carrusel.setAttribute("tabindex", teniaTabindex);
      flechas.forEach(({ boton }) => {
        boton?.removeAttribute("aria-label");
        boton?.removeAttribute("aria-disabled");
      });
      slides.forEach((s) => {
        s.inert = false;
        s.classList.remove("rueda__slide--activa");
      });
      seccion.classList.remove("rueda--animada", "rueda--escena", "rueda--compacta", "rueda--arrastrando");
      seccion.style.removeProperty("--rueda-tamanio");
      seccion.style.removeProperty("--oscuro-desde");
      deps.alVolverAEstatico(ultimoPaso);
    };
  });

  return {
    irAPaso: (paso) => {
      if (!navegar) return false;
      navegar(entre(paso, 0, totalPasos));
      return true;
    },
  };
};
