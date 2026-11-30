import { cifraEnProgreso, cifrasEnPantalla, partirCifra, pasoContador, type EventoContador, type FaseContador } from "./calculos";
import { conMovimiento, gsap, ScrollTrigger } from "./setup";

// 3.4 La plancha: las cifras suben de 0 al valor final CADA VEZ que entran en
// pantalla (bajando o volviendo a subir) y, cuando la sección sale del todo,
// vuelven a 0 sin animación para la próxima entrada (ciclo en calculos.ts).
// El orbe de fuego crece y rota atado al scroll (scrub).
// Accesibilidad: el valor final queda en el DOM (visually-hidden, nunca cambia
// ni se vuelve a anunciar) y el número que se anima es aria-hidden. Con reduced-motion no se monta: cifras finales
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
    let fase: FaseContador = "en-cero";
    const pintar = (): void =>
      animados.forEach(({ el, cifra }) => (el.textContent = cifraEnProgreso(cifra, progreso.t)));

    const avisar = (evento: EventoContador): void => {
      const paso = pasoContador(fase, evento);
      fase = paso.fase;
      if (paso.accion === "animar") {
        conteo?.kill();
        progreso.t = 0;
        conteo = gsap.to(progreso, {
          t: 1,
          duration: 1.6,
          ease: "power2.out",
          onUpdate: pintar,
          onComplete: () => avisar("terminar"),
        });
      } else if (paso.accion === "resetear") {
        conteo?.kill();
        conteo = null;
        progreso.t = 0;
        pintar();
      }
    };

    const cifras = seccion.querySelector(".plancha__cifras") ?? seccion;
    const seVe = (): boolean => cifrasEnPantalla(cifras.getBoundingClientRect(), window.innerHeight);
    // Arranca cuando las cifras ya se ven bien (bajando o subiendo)...
    const disparador = ScrollTrigger.create({
      trigger: cifras,
      start: "top 85%",
      end: "bottom 15%",
      onEnter: () => seVe() && avisar("entrar"),
      onEnterBack: () => seVe() && avisar("entrar"),
    });
    // ...y vuelve a 0 solo cuando salieron por completo de la pantalla.
    const salida = ScrollTrigger.create({
      trigger: cifras,
      start: "top bottom",
      end: "bottom top",
      onLeave: () => !seVe() && avisar("salir"),
      onLeaveBack: () => !seVe() && avisar("salir"),
    });

    return () => {
      disparador.kill();
      salida.kill();
      conteo?.kill();
      valores.forEach((dd, i) => (dd.textContent = originales[i]));
    };
  });
};
