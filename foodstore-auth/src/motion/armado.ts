import { conMovimiento, gsap } from "./setup";

// Parallax vertical muy sutil en la foto vertical de capas de #armado.
// Con prefers-reduced-motion no se monta y la imagen queda fija.
export const montarParallaxArmado = (): void => {
  conMovimiento(() => {
    const seccion = document.querySelector<HTMLElement>("#armado");
    const foto = seccion?.querySelector<HTMLImageElement>(".armado__burger-foto");
    if (!seccion || !foto) return;

    gsap.set(foto, { scale: 1.09, yPercent: -3.5 });
    gsap.to(foto, {
      yPercent: 3.5,
      ease: "none",
      scrollTrigger: {
        trigger: seccion,
        start: "top bottom",
        end: "bottom top",
        scrub: true,
      },
    });
  });
};
