import { direccionCinta, ritmoObjetivo, suavizar, type Direccion } from "./calculos";
import { conMovimiento, gsap, ScrollTrigger } from "./setup";

// 3.2 Cinta: el loop es una animación CSS (.cinta--loop .cinta__pista); acá se
// arma la copia aria-hidden y el botón de pausa, y se modula su playbackRate
// con la velocidad del scroll (acelera al scrollear, se invierte al subir).
// Con reduced-motion no se monta nada: queda el texto estático, sin copia ni botón.

const ICONO_PAUSA =
  '<svg class="cinta__pausa-icono cinta__pausa-icono--pausa" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="currentColor" d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z"/></svg>';
const ICONO_PLAY =
  '<svg class="cinta__pausa-icono cinta__pausa-icono--play" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="currentColor" d="M8 5.5v13l10.5-6.5z"/></svg>';

// Margen de iteraciones hacia atrás: una animación con playbackRate negativo
// termina al llegar a currentTime 0, así que se la mantiene lejos del inicio.
const MARGEN_VUELTAS = 1000;

export const montarCinta = (): void => {
  conMovimiento(() => {
    const seccion = document.querySelector<HTMLElement>("#cinta");
    const ventana = seccion?.querySelector<HTMLElement>(".cinta__ventana");
    const texto = ventana?.querySelector<HTMLElement>(".cinta__texto");
    if (!seccion || !ventana || !texto) return;

    const pista = document.createElement("div");
    pista.className = "cinta__pista";
    const copia = texto.cloneNode(true) as HTMLElement;
    copia.setAttribute("aria-hidden", "true");
    ventana.replaceChildren(pista);
    pista.append(texto, copia);

    const boton = document.createElement("button");
    boton.type = "button";
    boton.className = "btn btn--icono cinta__pausa";
    boton.setAttribute("aria-label", "Pausar la cinta");
    boton.setAttribute("aria-pressed", "false");
    boton.innerHTML = ICONO_PAUSA + ICONO_PLAY;
    seccion.append(boton);
    seccion.classList.add("cinta--loop");

    const alPulsar = (): void => {
      const pausada = boton.getAttribute("aria-pressed") !== "true";
      boton.setAttribute("aria-pressed", String(pausada));
      seccion.classList.toggle("cinta--pausada", pausada);
    };
    boton.addEventListener("click", alPulsar);

    const animacion = pista.getAnimations()[0] as CSSAnimation | undefined;
    const duracion = Number(animacion?.effect?.getTiming().duration) || 0;
    if (animacion && duracion > 0) animacion.currentTime = duracion * MARGEN_VUELTAS;

    let direccion: Direccion = 1;
    let velocidad = 0;
    let ritmo = 1;
    const sensor = ScrollTrigger.create({
      start: 0,
      end: "max",
      onUpdate: (self) => {
        velocidad = self.getVelocity();
        direccion = direccionCinta(direccion, velocidad);
      },
    });

    // La velocidad leída decae sola cuando se deja de scrollear y el ritmo la
    // sigue suavizado, así no hay saltos.
    const latir = (): void => {
      if (!animacion) return;
      velocidad = suavizar(velocidad, 0, 0.08);
      const siguiente = suavizar(ritmo, ritmoObjetivo(direccion, velocidad), 0.12);
      if (Math.abs(siguiente - ritmo) < 0.001) return;
      ritmo = siguiente;
      animacion.playbackRate = ritmo;
      const t = Number(animacion.currentTime ?? 0);
      if (ritmo < 0 && t < duracion * 10) animacion.currentTime = t + duracion * MARGEN_VUELTAS;
    };
    gsap.ticker.add(latir);

    return () => {
      gsap.ticker.remove(latir);
      sensor.kill();
      boton.removeEventListener("click", alPulsar);
      boton.remove();
      seccion.classList.remove("cinta--loop", "cinta--pausada");
      ventana.replaceChildren(texto);
    };
  });
};
