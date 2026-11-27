import { conMovimiento, gsap } from "./setup";

// 3.5 Tarjetas apiladas: el apilado en sí es CSS (position: sticky con top
// escalonado, solo sin reduced-motion). Acá, con scrub, la tarjeta tapada baja
// a scale(0.92) y brightness(0.6) mientras sube la siguiente, y la foto hace
// un leve parallax.
//
// Los inicios/fines se calculan con la posición NATURAL de cada tarjeta (top
// de la lista + altos previos + gap): medir un elemento sticky mientras está
// pegado daría su posición desplazada y desfasaría el scrub.

export const montarApiladas = (): void => {
  conMovimiento(() => {
    const lista = document.querySelector<HTMLElement>("#categorias-lista");
    const items = lista ? [...lista.querySelectorAll<HTMLElement>(".apilada")] : [];
    if (!lista || items.length === 0) return;

    const topNatural = (i: number): number => {
      const gap = parseFloat(getComputedStyle(lista).rowGap) || 0;
      let y = lista.getBoundingClientRect().top + window.scrollY;
      for (let j = 0; j < i; j += 1) y += items[j].offsetHeight + gap;
      return y;
    };
    const topPegado = (i: number): number => parseFloat(getComputedStyle(items[i]).top) || 0;

    items.forEach((li, i) => {
      const cuerpo = li.querySelector<HTMLElement>(".apilada__cuerpo");
      const foto = li.querySelector<HTMLElement>(".apilada__foto");
      const siguiente = i + 1 < items.length ? i + 1 : null;

      if (cuerpo && siguiente !== null) {
        gsap.fromTo(
          cuerpo,
          { scale: 1, filter: "brightness(1)" },
          {
            scale: 0.92,
            filter: "brightness(0.6)",
            ease: "none",
            scrollTrigger: {
              start: () => topNatural(siguiente) - window.innerHeight,
              end: () => topNatural(siguiente) - topPegado(siguiente),
              scrub: true,
            },
          }
        );
      }

      if (foto) {
        gsap.fromTo(
          foto,
          { yPercent: -5 },
          {
            yPercent: 5,
            ease: "none",
            scrollTrigger: {
              start: () => topNatural(i) - window.innerHeight,
              end: () => topNatural(i) - topPegado(i) + li.offsetHeight,
              scrub: true,
            },
          }
        );
      }
    });
    // Sin refresh al cargar las fotos: en modo animado cada tarjeta tiene alto
    // fijo (80svh en mobile), así que las imágenes lazy no mueven las posiciones.
  });
};
