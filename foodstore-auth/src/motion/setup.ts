import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

// Motor de movimiento de la landing (E6, reutilizado por E7–E8).
// Convención (sección 3): todo se monta dentro de gsap.matchMedia con
// (prefers-reduced-motion: no-preference); sin JS o con reduced-motion la
// página queda en su versión estática completa. GSAP se importa SOLO desde
// src/motion/ y solo lo carga la landing.
//
// Sin scroll suave propio: el scroll vertical de la página es 100 % nativo (la
// rueda del hero gira arrastrando, no con el scroll). Se sacó Lenis porque solo
// existía para el pin y el snap de la rueda, y interceptar la rueda del mouse
// para suavizarla no aporta nada al resto de la página.

gsap.registerPlugin(ScrollTrigger);

// En el celular, mostrar/ocultar la barra del navegador cambia el alto de la
// ventana: no recalculamos todo por eso (evita saltos en las piezas con scroll).
ScrollTrigger.config({ ignoreMobileResize: true });

export { gsap, ScrollTrigger };

export const CONSULTAS = {
  animar: "(prefers-reduced-motion: no-preference)",
  reducir: "(prefers-reduced-motion: reduce)",
  desktop: "(min-width: 768px)",
  mobile: "(max-width: 767.98px)",
  // Escena del hero (texto a la izquierda, plato a la derecha): apaisada. En
  // tablet vertical el hero usa el diseño compacto (plato casi a todo el ancho).
  escena: "(min-width: 768px) and (min-aspect-ratio: 1/1)",
} as const;

export interface CondicionesMovimiento {
  readonly animar: boolean;
  readonly reducir: boolean;
  readonly desktop: boolean;
  readonly mobile: boolean;
  readonly escena: boolean;
}

// Un único matchMedia compartido por todas las piezas animadas.
const mm = gsap.matchMedia();

export type LimpiezaMovimiento = (() => void) | void;

// Monta una pieza solo cuando se puede animar; gsap.matchMedia revierte sus
// tweens y ScrollTriggers (y llama a la limpieza) si cambia la preferencia o
// el breakpoint.
export const conMovimiento = (
  montar: (c: CondicionesMovimiento) => LimpiezaMovimiento
): void => {
  mm.add(CONSULTAS, (contexto) => {
    const c = contexto.conditions as unknown as CondicionesMovimiento;
    if (!c.animar) return;
    return montar(c);
  });
};

let iniciado = false;

// Se llama una vez desde la landing antes de montar las piezas.
export const iniciarMovimiento = (): void => {
  if (iniciado) return;
  iniciado = true;
  mm.add(CONSULTAS.animar, () => {
    document.documentElement.classList.add("con-movimiento");
    return () => document.documentElement.classList.remove("con-movimiento");
  });
};
