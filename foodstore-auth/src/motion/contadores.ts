import { cifraEnProgreso, partirCifra } from "./calculos";
import { conMovimiento, gsap, ScrollTrigger } from "./setup";

// 3.4 La plancha: las cifras suben de 0 al valor final una sola vez al entrar
// en pantalla y el orbe de fuego crece y rota atado al scroll (scrub).
// Accesibilidad: el valor final queda en el DOM (visually-hidden) y el número
// que se anima es aria-hidden. Con reduced-motion no se monta: cifras finales
// y orbe estático, tal como vienen en el HTML.

export const montarPlancha = (): void => {
  conMovimiento(() => {
    const seccion = document.querySelector<HTMLElement>("#plancha");
    if (!seccion) return;

    const orbe = seccion.querySelector<HTMLElement>(".plancha__orbe");
    if (orbe) {
      gsap.fromTo(
        orbe,
        { scale: 0.75, rotation: -18 },
        {
          scale: 1.2,
          rotation: 24,
          ease: "none",
          scrollTrigger: { trigger: seccion, start: "top bottom", end: "bottom top", scrub: true },
        }
      );
    }

    const valores = [...seccion.querySelectorAll<HTMLElement>(".cifra__valor")];
    const originales = valores.map((dd) => dd.textContent ?? "");
    const animados: { el: HTMLElement; cifra: NonNullable<ReturnType<typeof partirCifra>> }[] = [];
    valores.forEach((dd, i) => {
      const final = originales[i].trim();
      const cifra = partirCifra(final);
      if (!cifra) return;
      const oculto = document.createElement("span");
      oculto.className = "visually-hidden";
      oculto.textContent = final;
      const visible = document.createElement("span");
      visible.className = "cifra__animado";
      visible.setAttribute("aria-hidden", "true");
      visible.textContent = cifraEnProgreso(cifra, 0);
      dd.replaceChildren(oculto, visible);
      animados.push({ el: visible, cifra });
    });

    const progreso = { t: 0 };
    let conteo: gsap.core.Tween | null = null;
    const contar = (): void => {
      conteo = gsap.to(progreso, {
        t: 1,
        duration: 1.6,
        ease: "power2.out",
        onUpdate: () => animados.forEach(({ el, cifra }) => (el.textContent = cifraEnProgreso(cifra, progreso.t))),
      });
    };
    const disparador = ScrollTrigger.create({
      trigger: seccion.querySelector(".plancha__cifras") ?? seccion,
      start: "top 85%",
      once: true,
      onEnter: contar,
    });

    return () => {
      disparador.kill();
      conteo?.kill();
      valores.forEach((dd, i) => (dd.textContent = originales[i]));
    };
  });
};
