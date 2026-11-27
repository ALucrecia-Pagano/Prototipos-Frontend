import { crearRuedaPlancha } from "../ui/plancha";
import {
  destinoAlSoltar,
  giroArrastrando,
  pasoMasCercano,
  procesarRueda,
  pxPorPaso,
  RUEDA_INICIAL,
  velocidadHorizontal,
  type Muestra,
} from "./arrastre";
import { conMovimiento, gsap, iniciarMovimiento } from "./setup";

// La rueda del hero (3.1, E6): una RUEDA GIGANTE de plancha de hierro cuyo
// centro queda fuera de la pantalla; solo se ve un arco enorme y los 6
// destacados viajan montados sobre ella, uno cada 60°. Cada paso gira la rueda
// entera 60°: el siguiente sube a la posición de lectura y el activo sale.
//
// La rueda NO gira con el scroll: la sección tiene su altura natural y el
// scroll vertical de la página es 100 % nativo. Gira cuando la persona la
// arrastra hacia un costado (mouse, dedo o lápiz: pointer events), con el
// deltaX del trackpad, con las flechas, los puntos o las teclas ← →. Siempre
// de a 60° y termina alineada a un producto. Reduced-motion: no se monta
// nada; queda el carrusel estático de E4.

export interface DepsRuedaAnimada {
  readonly alCambiarPaso: (paso: number) => void; // aria-current de slides y puntos
  readonly alVolverAEstatico: (paso: number) => void; // re-sincroniza el carrusel
  readonly alAnunciar: (paso: number) => void; // aviso aria-live: solo cuando lo provoca la persona
}

export interface RuedaAnimada {
  // Lleva al paso (puntos y flechas). false si la rueda no está animada.
  irAPaso(paso: number): boolean;
}

// --- Geometría (pura) ---

export interface Punto {
  readonly x: number;
  readonly y: number;
}

export interface Geometria {
  readonly centro: Punto;
  readonly radioOrbita: number; // donde van montados los productos
  readonly radioRueda: number; // borde de la plancha
  readonly lectura: Punto; // centro del producto activo
  readonly anguloLectura: number; // rad, horario desde las 12
  readonly tamanio: number; // lado del producto activo
}

// El activo (lectura), el siguiente y el centro forman un triángulo
// equilátero: con 60° por paso, la distancia entre dos productos vecinos es
// igual al radio de la órbita. Así el siguiente siempre cae donde se pidió
// (asomando por el borde) en cualquier tamaño de ventana.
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
    ny = -ny; // el centro va por debajo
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

// areaArriba/areaAbajo: zona libre debajo de la fila del título (en px desde
// el borde superior de la sección). El activo se centra y se dimensiona ahí
// adentro, así nunca sube hasta el título aunque la pantalla sea baja.
export const geometriaDesktop = (
  ancho: number,
  alto: number,
  areaArriba = 0.1 * alto,
  areaAbajo = alto
): Geometria => {
  const disponible = Math.max(1, areaAbajo - areaArriba);
  const lectura = { x: 0.66 * ancho, y: areaArriba + disponible / 2 };
  return geometriaDesde(
    lectura,
    { x: 0.98 * ancho, y: Math.max(0.93 * alto, lectura.y + 0.32 * alto) },
    (c) => c.y - 0.05 * alto, // el arco toca casi el borde superior
    Math.min(0.3 * ancho, 0.48 * alto, 0.94 * disponible)
  );
};

export const geometriaMobile = (ancho: number, lecturaY: number, tamanio: number): Geometria =>
  geometriaDesde(
    { x: 0.5 * ancho, y: lecturaY },
    { x: 0.97 * ancho, y: lecturaY + 1.9 * tamanio },
    (_c, r) => r * 1.2,
    tamanio
  );

// Escala y opacidad según la distancia (en pasos) a la posición de lectura.
export const escalaPorDistancia = (d: number): number => {
  const a = Math.abs(d);
  return a <= 1 ? 1 - 0.32 * a : Math.max(0.5, 0.68 - 0.18 * (a - 1));
};

export const opacidadPorDistancia = (d: number): number => {
  if (d >= 0) return d <= 1 ? 1 - 0.58 * d : Math.max(0, 0.42 * (2 - d)); // el siguiente al 42 %
  return Math.max(0, 1 + 1.25 * d); // el anterior se apaga hacia la izquierda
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

const UMBRAL_ARRASTRE_PX = 6; // desplazamiento mínimo para que sea un arrastre y no un clic

export const montarRuedaAnimada = (deps: DepsRuedaAnimada): RuedaAnimada => {
  iniciarMovimiento();
  let navegar: ((paso: number) => void) | null = null;
  let totalPasos = 0;

  conMovimiento((c) => {
    const seccion = document.querySelector<HTMLElement>("#rueda");
    const carrusel = seccion?.querySelector<HTMLElement>(".rueda__carrusel");
    const lista = document.querySelector<HTMLOListElement>("#rueda-lista");
    const puntos = document.querySelector<HTMLElement>("#rueda-puntos");
    const slides = lista ? Array.from(lista.querySelectorAll<HTMLElement>(".rueda__slide")) : [];
    if (!seccion || !carrusel || !lista || slides.length < 2) return;

    const n = slides.length;
    const pasos = n - 1;
    totalPasos = pasos;
    const desktop = c.desktop;
    seccion.classList.add("rueda--animada", desktop ? "rueda--escena" : "rueda--compacta");

    // --- Capas de la escena (solo existen en la versión animada) ---
    const fondo = crear("div", "rueda__fondo");
    const rueda = crear("div", "rueda__rueda");
    rueda.append(crearRuedaPlancha().raiz);
    const humo = crear("div", "rueda__humo");
    const capaProductos = crear("div", "rueda__productos");
    const oscuro = crear("div", "rueda__oscuro");
    for (const capa of [fondo, rueda, humo, capaProductos, oscuro]) capa.setAttribute("aria-hidden", "true");
    seccion.prepend(fondo, rueda, humo, capaProductos, oscuro);

    // Mobile: hueco en el flujo para el producto activo (el texto va debajo).
    const zona = crear("div", "rueda__zona");
    zona.setAttribute("aria-hidden", "true");
    carrusel.prepend(zona);

    // Los productos (foto + flotantes) se mudan a montajes sobre la rueda y
    // vuelven a su slide al revertir.
    const mudanzas: { nodo: Element; padre: Node; antes: Node | null }[] = [];
    const montajes = slides.map((s) => {
      const montaje = crear("div", "rueda__montaje");
      s.querySelectorAll(".rueda__foto, .rueda__flotante").forEach((nodo) => {
        mudanzas.push({ nodo, padre: nodo.parentNode as Node, antes: nodo.nextSibling });
        nodo.setAttribute("draggable", "false"); // el arrastre nativo de imágenes le robaría el gesto a la rueda
        montaje.append(nodo);
      });
      capaProductos.append(montaje);
      return montaje;
    });
    const fotos = montajes.map((m) => m.querySelector<HTMLImageElement>(".rueda__foto"));

    // Contador con rodillo
    const digitos = slides.map((_, i) => `<span>${String(i + 1).padStart(2, "0")}</span>`).join("");
    const rodillo = crear(
      "p",
      "rueda__rodillo num",
      `<span class="rueda__rodillo-ventana"><span class="rueda__rodillo-columna">${digitos}</span></span><span class="rueda__rodillo-total">— ${String(n).padStart(2, "0")}</span>`
    );
    rodillo.setAttribute("aria-hidden", "true");
    puntos?.before(rodillo);
    const columna = rodillo.querySelector<HTMLElement>(".rueda__rodillo-columna");

    // Flechas: en la escena animada son botones de ícono con aria-label.
    const flechas = [
      { boton: document.querySelector<HTMLButtonElement>("#rueda-anterior"), label: "Producto anterior" },
      { boton: document.querySelector<HTMLButtonElement>("#rueda-siguiente"), label: "Producto siguiente" },
    ];
    flechas.forEach(({ boton, label }) => boton?.setAttribute("aria-label", label));

    // El carrusel se puede enfocar para girarlo con ← → (el foco visible lo da el CSS).
    const teniaTabindex = carrusel.getAttribute("tabindex");
    carrusel.setAttribute("tabindex", "0");

    // Indicador: desaparece con el primer giro
    const indicador = crear(
      "div",
      "rueda__indicador",
      `<span class="rueda__indicador-texto">${
        desktop ? "Arrastrá hacia un costado para girar la tabla" : "Deslizá para girar la tabla"
      }</span>${ICONO_ARRASTRE}`
    );
    indicador.setAttribute("aria-hidden", "true");
    (desktop ? seccion : carrusel).append(indicador);
    let indicadorOculto = false;
    const ocultarIndicador = (): void => {
      if (indicadorOculto) return;
      indicadorOculto = true;
      gsap.to(indicador, { autoAlpha: 0, duration: 0.3 });
    };

    // --- Estado y render ---
    const estado = { giro: 0 }; // en pasos (1 paso = 60°); sigue al arrastre en tiempo real
    let g: Geometria = geometriaDesktop(1440, 900);
    const setX = montajes.map((m) => gsap.quickSetter(m, "x", "px") as (v: number) => void);
    const setY = montajes.map((m) => gsap.quickSetter(m, "y", "px") as (v: number) => void);
    const setS = montajes.map((m) => gsap.quickSetter(m, "scale") as (v: number) => void);
    const setO = montajes.map((m) => gsap.quickSetter(m, "opacity") as (v: number) => void);
    const setGiro = gsap.quickSetter(rueda, "rotation", "deg") as (v: number) => void;

    const render = (): void => {
      const giro = estado.giro;
      setGiro(-60 * giro);
      for (let k = 0; k < n; k += 1) {
        const d = k - giro;
        const angulo = g.anguloLectura + (d * Math.PI) / 3;
        setX[k](g.centro.x + g.radioOrbita * Math.sin(angulo) - g.tamanio / 2);
        setY[k](g.centro.y - g.radioOrbita * Math.cos(angulo) - g.tamanio / 2);
        setS[k](escalaPorDistancia(d));
        setO[k](opacidadPorDistancia(d));
      }
    };

    const svh = medirSvh();
    const layout = (): void => {
      const ancho = seccion.clientWidth;
      if (desktop) {
        const arriba = carrusel.getBoundingClientRect().top - seccion.getBoundingClientRect().top;
        const libreAbajo = parseFloat(getComputedStyle(carrusel).paddingBottom) || 0;
        g = geometriaDesktop(ancho, seccion.clientHeight, arriba, arriba + carrusel.clientHeight - libreAbajo);
      } else {
        const tamanio = Math.min(0.55 * ancho, 0.34 * svh, 280);
        seccion.style.setProperty("--rueda-tamanio", `${Math.round(tamanio)}px`);
        const top = zona.getBoundingClientRect().top - seccion.getBoundingClientRect().top;
        g = geometriaMobile(ancho, top + 8 + tamanio / 2, tamanio);
        seccion.style.setProperty("--oscuro-desde", `${Math.round(g.lectura.y + tamanio / 2 - 24)}px`);
      }
      const r = g.radioRueda;
      Object.assign(rueda.style, {
        width: `${2 * r}px`,
        height: `${2 * r}px`,
        left: `${g.centro.x - r}px`,
        top: `${g.centro.y - r}px`,
      });
      montajes.forEach((m) => Object.assign(m.style, { width: `${g.tamanio}px`, height: `${g.tamanio}px` }));
      Object.assign(humo.style, {
        width: `${g.tamanio * 1.25}px`,
        height: `${g.tamanio * 1.25}px`,
        left: `${g.lectura.x - g.tamanio * 0.625}px`,
        top: `${g.lectura.y - g.tamanio * 0.625}px`,
      });
      render();
    };

    // --- Textos, fondo, contador ---
    const textos = slides.map((s) => Array.from(s.querySelectorAll<HTMLElement>(".rueda__texto > :not(.rueda__contador)")));
    const flotantes = montajes.map((m) => Array.from(m.querySelectorAll<HTMLElement>(".rueda__flotante")));
    const tonos = slides.map((s) => s.style.getPropertyValue("--tono").trim() || "#a87c56");
    const profundidad = (el: Element): number => Number((el as HTMLElement).dataset.profundidad ?? 0.5);

    textos.forEach((t, i) => gsap.set(t, i === 0 ? { opacity: 1, y: 0 } : { opacity: 0, y: 28 }));
    flotantes.forEach((fl, i) => fl.length && gsap.set(fl, { opacity: i === 0 ? 1 : 0 }));
    gsap.set(fondo, { "--tono-rueda": tonos[0] });

    // 1 unidad de tiempo = 1 paso; el tiempo de la línea ES el giro (lineal, así
    // la rueda acompaña al dedo 1:1). El easing va en el asentado, no acá.
    const tl = gsap.timeline({ paused: true, defaults: { ease: "none" } });
    for (let i = 0; i < pasos; i += 1) {
      tl.to(textos[i], { opacity: 0, y: -24, duration: 0.35, stagger: 0.03, ease: "power1.in" }, i);
      tl.to(textos[i + 1], { opacity: 1, y: 0, duration: 0.45, stagger: 0.06, ease: "power2.out" }, i + 0.45);
      if (flotantes[i].length) {
        tl.to(flotantes[i], { opacity: 0, yPercent: (_k: number, el: Element) => -120 * profundidad(el), duration: 0.8 }, i);
      }
      if (flotantes[i + 1].length) {
        tl.fromTo(
          flotantes[i + 1],
          { opacity: 0, yPercent: (_k: number, el: Element) => 120 * profundidad(el) },
          { opacity: 1, yPercent: 0, duration: 1, ease: "power2.out" },
          i + 0.2
        );
      }
      tl.to(fondo, { "--tono-rueda": tonos[i + 1], duration: 1 }, i);
      if (columna) tl.to(columna, { yPercent: (-100 * (i + 1)) / n, duration: 0.5, ease: "power2.inOut" }, i + 0.25);
      tl.fromTo(humo, { opacity: 0.55, scale: 0.94 }, { opacity: 1, scale: 1.06, duration: 0.5, yoyo: true, repeat: 1 }, i);
    }

    // --- Paso activo: inert, aria-current, precarga de vecinos ---
    let pasoActual = -1;
    const precargar = (k: number): void => {
      const img = fotos[k];
      if (img && img.loading === "lazy") img.loading = "eager";
    };
    const marcar = (paso: number): void => {
      if (paso === pasoActual) return;
      pasoActual = paso;
      slides.forEach((s, j) => {
        s.inert = j !== paso;
        s.classList.toggle("rueda__slide--activa", j === paso);
      });
      flechas[0].boton?.setAttribute("aria-disabled", String(paso === 0));
      flechas[1].boton?.setAttribute("aria-disabled", String(paso === pasos));
      precargar(paso - 1);
      precargar(paso + 1);
      deps.alCambiarPaso(paso);
    };
    tl.eventCallback("onUpdate", () => {
      estado.giro = tl.time();
      render();
      marcar(pasoMasCercano(estado.giro, pasos));
    });

    // --- Giro: arrastre en vivo + asentado en el producto más cercano ---
    let animacion: gsap.core.Tween | null = null;
    let objetivo = 0; // paso al que va (o en el que está) la rueda
    let ultimoAnunciado = 0;
    const anunciarSiCambio = (paso: number): void => {
      if (paso === ultimoAnunciado) return;
      ultimoAnunciado = paso;
      deps.alAnunciar(paso);
    };

    // Fija el giro continuo (en pasos); fuera de rango la línea queda en el
    // borde y el resto es solo el "elástico" visual.
    const fijarGiro = (giro: number): void => {
      tl.time(Math.min(pasos, Math.max(0, giro)), false);
      if (giro !== tl.time()) {
        estado.giro = giro;
        render();
      }
    };

    const asentar = (destino: number): void => {
      const paso = Math.min(pasos, Math.max(0, destino));
      animacion?.kill();
      objetivo = paso;
      const distancia = Math.abs(paso - estado.giro);
      if (paso !== pasoActual) ocultarIndicador();
      rueda.style.willChange = "transform";
      const alTerminar = (): void => {
        rueda.style.willChange = "auto";
        anunciarSiCambio(paso);
      };
      const duracion = Math.min(1.2, 0.4 + 0.22 * distancia);
      if (estado.giro < 0 || estado.giro > pasos) {
        // Soltó pasado del borde: vuelve del elástico sin saltar.
        animacion = gsap.to(estado, { giro: paso, duration: 0.45, ease: "power3.out", onUpdate: render, onComplete: alTerminar });
      } else {
        animacion = tl.tweenTo(paso, { duration: duracion, ease: "power3.out", onComplete: alTerminar });
      }
    };
    navegar = asentar;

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

    // Arrastre con pointer events (mouse, dedo y lápiz). El gesto vertical no
    // se toca: touch-action: pan-y deja el scroll vertical al navegador y un
    // arrastre del mouse que va más hacia arriba/abajo se descarta.
    let arrastre: {
      id: number;
      x0: number;
      y0: number;
      base: number;
      inicio: number;
      activo: boolean;
      muestras: Muestra[];
    } | null = null;
    let anularClick = false;
    let vencimientoClick = 0;
    const ancho = (): number => seccion.clientWidth;

    const alBajar = (e: PointerEvent): void => {
      if (!e.isPrimary || e.button !== 0 || arrastre) return;
      animacion?.kill(); // agarrar la rueda en pleno giro la frena
      const base = estado.giro;
      arrastre = { id: e.pointerId, x0: e.clientX, y0: e.clientY, base, inicio: pasoMasCercano(base, pasos), activo: false, muestras: [] };
    };
    const alMover = (e: PointerEvent): void => {
      if (!arrastre || e.pointerId !== arrastre.id) return;
      const dx = e.clientX - arrastre.x0;
      const dy = e.clientY - arrastre.y0;
      if (!arrastre.activo) {
        if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) {
          arrastre = null; // gesto vertical: no es de la rueda
          if (estado.giro !== Math.round(estado.giro)) asentar(pasoMasCercano(estado.giro, pasos));
          return;
        }
        if (Math.abs(dx) < UMBRAL_ARRASTRE_PX) return;
        arrastre.activo = true;
        seccion.classList.add("rueda--arrastrando");
        try {
          seccion.setPointerCapture(e.pointerId);
        } catch {
          // el puntero ya terminó: se sigue sin captura
        }
        ocultarIndicador();
      }
      arrastre.muestras.push({ x: e.clientX, t: performance.now() });
      if (arrastre.muestras.length > 12) arrastre.muestras.shift();
      fijarGiro(giroArrastrando(arrastre.base, dx, pxPorPaso(ancho()), pasos));
    };
    const terminar = (e: PointerEvent, cancelado: boolean): void => {
      if (!arrastre || e.pointerId !== arrastre.id) return;
      const a = arrastre;
      arrastre = null;
      if (!a.activo) {
        // Fue un clic común; si agarró la rueda en pleno giro, la deja asentarse.
        if (estado.giro !== Math.round(estado.giro)) asentar(pasoMasCercano(estado.giro, pasos));
        return;
      }
      seccion.classList.remove("rueda--arrastrando");
      if (seccion.hasPointerCapture(e.pointerId)) seccion.releasePointerCapture(e.pointerId);
      // Si el arrastre termina sobre un botón, ese click no cuenta (con mouse
      // sí se genera; con touch no, por eso la bandera vence sola).
      anularClick = true;
      window.clearTimeout(vencimientoClick);
      vencimientoClick = window.setTimeout(() => (anularClick = false), 350);
      const destino = cancelado
        ? pasoMasCercano(estado.giro, pasos)
        : destinoAlSoltar({
            giro: estado.giro,
            inicio: a.inicio,
            vx: velocidadHorizontal(a.muestras, performance.now()),
            pxPaso: pxPorPaso(ancho()),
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

    // Trackpad: solo el deltaX dominante gira (un gesto = un paso). El scroll
    // vertical nunca se bloquea: ni se consume ni se mira.
    let ruedaEstado = RUEDA_INICIAL;
    escuchar(
      seccion,
      "wheel",
      (e) => {
        const k = e.deltaMode === 1 ? 16 : 1; // líneas → px (Firefox)
        const r = procesarRueda(ruedaEstado, e.deltaX * k, e.deltaY * k, e.timeStamp);
        ruedaEstado = r.estado;
        if (r.consumir) e.preventDefault(); // evita el "atrás" del navegador con el swipe lateral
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

    // El layout depende del tamaño de la sección y de las tipografías.
    const alRedimensionar = (): void => layout();
    window.addEventListener("resize", alRedimensionar);
    const observador = new ResizeObserver(alRedimensionar);
    observador.observe(seccion);
    void document.fonts?.ready.then(alRedimensionar);
    limpiezas.push(() => {
      window.removeEventListener("resize", alRedimensionar);
      observador.disconnect();
      window.clearTimeout(vencimientoClick);
      animacion?.kill();
    });

    layout();
    tl.time(0, false);
    estado.giro = 0;
    render();
    marcar(0);

    // gsap.matchMedia revierte tweens y sets; acá se limpia el DOM.
    return () => {
      const ultimoPaso = Math.max(0, pasoActual);
      navegar = null;
      limpiezas.forEach((f) => f());
      for (const { nodo, padre, antes } of mudanzas) {
        nodo.removeAttribute("draggable");
        padre.insertBefore(nodo, antes);
      }
      for (const capa of [fondo, rueda, humo, capaProductos, oscuro, zona, rodillo, indicador]) capa.remove();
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
      navegar(Math.min(totalPasos, Math.max(0, paso)));
      return true;
    },
  };
};
