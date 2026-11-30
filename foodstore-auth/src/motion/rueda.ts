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
import {
  direccionDeGiro,
  geometriaCompacta,
  geometriaEscritorio,
  poseDelPlato,
  textoAyudaGiro,
  type GeometriaEscena,
  type Zona,
} from "./escena";
import { conMovimiento, gsap, iniciarMovimiento } from "./setup";

// La rueda del hero (3.1, E6): solo la comida girando sobre fondo negro. El
// PLATO activo es el protagonista (≈ 60 % del alto de la escena en escritorio,
// casi todo el ancho en mobile) con su anillo de texto "PLANCHA & HORNO ·
// MENDOZA" girando lento; los vecinos se asoman chicos y atenuados a los
// costados, sin anillo. Al cambiar de producto los platos viajan por un arco:
// el activo sale rotando hacia un costado mientras entra el vecino por el otro.
// Gira por la POSICIÓN del cursor sin clic (escritorio con puntero fino, solo en
// la zona de los platos: el costado define la velocidad, con inercia y acomodo
// al frenar), por arrastre, flechas, puntos, teclado y swipe táctil.

export interface DepsRuedaAnimada {
  readonly alCambiarPaso: (paso: number) => void; // aria-current de slides y puntos
  readonly alVolverAEstatico: (paso: number) => void; // re-sincroniza el carrusel
  readonly alAnunciar: (paso: number) => void; // aviso aria-live al acomodar el producto
}

export interface RuedaAnimada {
  irAPaso(paso: number): boolean;
}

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

const UMBRAL_ARRASTRE_PX = 6;
const DURACION_ACOMODO_CURSOR_S = 0.7; // acomodo (power2.out) al frenar el giro por cursor

const entre = (v: number, min: number, max: number): number => Math.min(max, Math.max(min, v));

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
    const desktop = c.escena;
    const consultaPunteroFino = window.matchMedia("(hover: hover) and (pointer: fine)");
    const consultaReducir = window.matchMedia("(prefers-reduced-motion: reduce)");
    seccion.classList.add("rueda--animada", desktop ? "rueda--escena" : "rueda--compacta");

    // --- Capas: fondo liso con un degradé suave detrás del plato activo ---
    const fondo = crear("div", "rueda__fondo");
    const capaProductos = crear("div", "rueda__productos");
    // Zona interactiva exclusiva de los platos en escritorio (lado derecho)
    const zonaRueda = crear("div", "rueda__zona-rueda");
    for (const capa of [fondo, capaProductos, zonaRueda]) capa.setAttribute("aria-hidden", "true");
    seccion.prepend(fondo, capaProductos, zonaRueda);

    // Mobile: hueco en el flujo para el plato activo y sus vecinos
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

    // Línea de ayuda chica debajo de la escena (sin fondo); cambia según puntero fino o táctil
    const ayuda = crear("p", "rueda__ayuda", textoAyudaGiro(consultaPunteroFino.matches));
    ayuda.setAttribute("aria-hidden", "true");
    (desktop ? seccion : carrusel).append(ayuda);

    // --- Estado y render de la escena ---
    const estado = { giro: 0 };
    let g: GeometriaEscena = geometriaEscritorio(900, { izq: 600, der: 1440, arriba: 200, abajo: 840 });
    const setX = montajes.map((m) => gsap.quickSetter(m, "x", "px") as (v: number) => void);
    const setY = montajes.map((m) => gsap.quickSetter(m, "y", "px") as (v: number) => void);

    const render = (): void => {
      const giro = estado.giro;
      for (let k = 0; k < n; k += 1) {
        const pose = poseDelPlato(k - giro, g);
        setX[k](pose.x - g.tamanio / 2);
        setY[k](pose.y - g.tamanio / 2);
        const montaje = montajes[k];
        montaje.style.opacity = String(pose.opacidad);
        montaje.style.zIndex = String(pose.z);
        const plato = platos[k];
        if (plato) {
          plato.style.scale = String(pose.escala);
          plato.style.rotate = `${pose.rotacion.toFixed(2)}deg`;
        }
      }
    };

    const svh = medirSvh();
    const layout = (): void => {
      const ancho = seccion.clientWidth;
      const rectSeccion = seccion.getBoundingClientRect();
      if (desktop) {
        // Medir con la escena en su alto base (100svh): el crecimiento se recalcula cada vez
        seccion.style.removeProperty("--rueda-crecer");
        const arriba = carrusel.getBoundingClientRect().top - rectSeccion.top;
        const libreAbajo = parseFloat(getComputedStyle(carrusel).paddingBottom) || 0;
        // Ni el plato ni sus vecinos bajan hasta la línea de ayuda (anclada al fondo de la escena)
        const arribaAyuda = ayuda.getBoundingClientRect().top - rectSeccion.top - 12;
        const areaAbajo = Math.min(arriba + carrusel.clientHeight - libreAbajo, arribaAyuda);

        // Límite derecho de la columna izquierda (texto + controles) para no pisar ni activar giro ahí
        const textoEl = slides[Math.max(0, pasoMostrado)]?.querySelector<HTMLElement>(".rueda__texto");
        const derTexto = textoEl ? textoEl.getBoundingClientRect().right - rectSeccion.left : 0.4 * ancho;
        const derControles = controles ? controles.getBoundingClientRect().right - rectSeccion.left : 0;
        const limiteIzq = Math.max(derTexto, derControles, 0.42 * ancho) + 16;

        const zonaEscena: Zona = { izq: limiteIzq, der: ancho, arriba, abajo: areaAbajo };
        const escritorio = geometriaEscritorio(seccion.clientHeight, zonaEscena);
        g = escritorio;
        // Pantallas bajas: si el plato mínimo no entra, la escena crece hacia abajo
        // (la línea de ayuda, anclada al fondo, baja con ella)
        if (escritorio.crecer > 0) seccion.style.setProperty("--rueda-crecer", `${Math.ceil(escritorio.crecer)}px`);

        Object.assign(zonaRueda.style, {
          display: "block",
          left: `${Math.round(limiteIzq)}px`,
          top: `${Math.round(arriba)}px`,
          right: "0px",
          bottom: "0px",
        });

        // Los vecinos se desvanecen contra la columna de texto en vez de pisarla
        const respiro = g.lectura.x - g.tamanio / 2 - limiteIzq;
        capaProductos.style.setProperty("--productos-izq", `${Math.round(limiteIzq)}px`);
        capaProductos.style.setProperty("--productos-fade", `${Math.round(entre(respiro - 2, 0, 40))}px`);

        // Línea de ayuda centrada bajo el plato activo
        ayuda.style.left = `${Math.round(g.lectura.x)}px`;
      } else {
        seccion.style.removeProperty("--rueda-crecer");
        zonaRueda.style.display = "none";
        ayuda.style.removeProperty("left");
        capaProductos.style.removeProperty("--productos-izq");
        capaProductos.style.removeProperty("--productos-fade");
        const top = zona.getBoundingClientRect().top - rectSeccion.top;
        const compacta = geometriaCompacta(ancho, svh, top);
        g = compacta;
        seccion.style.setProperty("--rueda-tamanio", `${Math.round(g.tamanio)}px`);
        seccion.style.setProperty("--rueda-zona", `${Math.round(compacta.altoZona)}px`);
      }

      fondo.style.setProperty("--lx", `${Math.round(g.lectura.x)}px`);
      fondo.style.setProperty("--ly", `${Math.round(g.lectura.y)}px`);
      montajes.forEach((m) => Object.assign(m.style, { width: `${g.tamanio}px`, height: `${g.tamanio}px` }));
      render();
    };

    // --- Sincronización del producto activo (texto izquierdo, contador, tono, aria-live) ---
    const textos = slides.map((s) => Array.from(s.querySelectorAll<HTMLElement>(".rueda__texto > :not(.rueda__contador)")));
    const tonos = slides.map((s) => s.style.getPropertyValue("--tono").trim() || "#a87c56");

    textos.forEach((t, i) => gsap.set(t, i === 0 ? { opacity: 1, x: 0, y: 0 } : { opacity: 0, x: 0, y: 24 }));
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
        textos.forEach((t, j) => gsap.set(t, j === paso ? { opacity: 1, x: 0, y: 0 } : { opacity: 0, x: 0, y: 24 }));
        gsap.set(fondo, { "--tono-rueda": tonos[paso] });
        if (columna) gsap.set(columna, { yPercent: (-100 * paso) / n });
        return;
      }

      gsap.killTweensOf(textos[anterior]);
      gsap.killTweensOf(textos[paso]);
      // El texto acompaña el sentido del giro: sale hacia donde sale el plato y entra del lado contrario
      const dir = direccionDeGiro(anterior, paso);
      gsap.to(textos[anterior], { opacity: 0, x: -18 * dir, duration: 0.2, stagger: 0.02, ease: "power1.in" });
      gsap.fromTo(
        textos[paso],
        { opacity: 0, x: 26 * dir, y: 0 },
        { opacity: 1, x: 0, y: 0, duration: 0.34, delay: 0.08, stagger: 0.04, ease: "power2.out" }
      );
      gsap.to(fondo, { "--tono-rueda": tonos[paso], duration: 0.42, ease: "power2.out", overwrite: "auto" });
      if (columna) {
        gsap.to(columna, { yPercent: (-100 * paso) / n, duration: 0.38, ease: "power2.out", overwrite: "auto" });
      }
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
      }
      sincronizarProducto(paso, false);
      anunciarSiCambio(paso);

      const distancia = Math.abs(paso - estado.giro);
      if (distancia < 0.002) {
        estado.giro = paso;
        render();
        return;
      }
      const duracion = duracionFija ?? Math.min(1.02, 0.66 + 0.14 * distancia);
      animacion = gsap.to(estado, {
        giro: paso,
        duration: duracion,
        ease: "power2.out",
        overwrite: "auto",
        onUpdate: render,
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
      ayuda.textContent = textoAyudaGiro(consultaPunteroFino.matches);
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
      actualizarObjetivoCursor(e.clientX);
    });

    escuchar(zonaRueda, "pointermove", (e) => {
      if (!cursorHabilitado(e) || arrastre || e.buttons !== 0) return;
      actualizarObjetivoCursor(e.clientX);
    });

    // Al salir de la zona (o entrar a la columna de texto) frena con inercia y se acomoda
    escuchar(zonaRueda, "pointerleave", (e) => {
      if (!desktop || e.pointerType === "touch") return;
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
        try {
          seccion.setPointerCapture(e.pointerId);
        } catch {
          // sigue sin captura
        }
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
      platos.forEach((p) => {
        p?.style.removeProperty("scale");
        p?.style.removeProperty("rotate");
      });
      for (const { nodo, padre, antes } of mudanzas) {
        nodo.querySelectorAll("img, svg").forEach((el) => el.removeAttribute("draggable"));
        padre.insertBefore(nodo, antes);
      }
      for (const capa of [fondo, capaProductos, zonaRueda, zona, rodillo, ayuda]) capa.remove();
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
      seccion.style.removeProperty("--rueda-zona");
      seccion.style.removeProperty("--rueda-crecer");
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
