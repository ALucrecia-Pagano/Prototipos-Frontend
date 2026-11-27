// Rueda gigante de la plancha de hierro (D5, E6). El carrusel estático sigue
// usando el <symbol id="svg-plancha"> chico de index.html; esta es la versión a
// escala de la escena animada: hierro con degradé, marcas radiales que salen
// del centro (para que el giro se perciba), anillos de desgaste, brillo
// metálico y el anillo de texto sobre el borde. Se dibuja en un viewBox de
// 1000 × 1000 y el CSS la escala al diámetro real.

const NS = "http://www.w3.org/2000/svg";
const FRASE = "FOOD STORE · PLANCHA & HORNO · MENDOZA · ";

const el = <K extends keyof SVGElementTagNameMap>(
  tag: K,
  attrs: Record<string, string | number>
): SVGElementTagNameMap[K] => {
  const nodo = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) nodo.setAttribute(k, String(v));
  return nodo;
};

const marcasRadiales = (): string => {
  const lineas: string[] = [];
  for (let i = 0; i < 72; i += 1) {
    const a = (i * 5 * Math.PI) / 180;
    const larga = i % 3 === 0;
    const desde = larga ? 110 : 260;
    const hasta = larga ? 458 : 440;
    const [s, c] = [Math.sin(a), Math.cos(a)];
    const p = (r: number): string => `${(500 + r * s).toFixed(1)} ${(500 - r * c).toFixed(1)}`;
    lineas.push(`M${p(desde)}L${p(hasta)}`);
  }
  return lineas.join("");
};

export interface RuedaPlancha {
  readonly raiz: SVGSVGElement;
}

export const crearRuedaPlancha = (): RuedaPlancha => {
  const svg = el("svg", { viewBox: "0 0 1000 1000", class: "rueda__rueda-svg", "aria-hidden": "true", focusable: "false" });
  const defs = el("defs", {});
  defs.innerHTML = `
    <radialGradient id="rueda-hierro" cx="58%" cy="22%" r="80%">
      <stop offset="0" stop-color="#3b2d25"/>
      <stop offset="0.45" stop-color="#211812"/>
      <stop offset="1" stop-color="#0e0a08"/>
    </radialGradient>
    <linearGradient id="rueda-brillo" x1="0.2" y1="0" x2="0.8" y2="1">
      <stop offset="0" stop-color="#f3ebe1" stop-opacity="0.13"/>
      <stop offset="0.35" stop-color="#f3ebe1" stop-opacity="0"/>
      <stop offset="0.65" stop-color="#f3ebe1" stop-opacity="0"/>
      <stop offset="1" stop-color="#f3ebe1" stop-opacity="0.05"/>
    </linearGradient>
    <path id="rueda-borde" d="M500 500m-472 0a472 472 0 1 1 944 0a472 472 0 1 1-944 0"/>`;
  svg.append(defs);

  svg.append(el("circle", { cx: 500, cy: 500, r: 500, fill: "url(#rueda-hierro)" }));
  // Marcas radiales: una sombra y un filo claro corrido, como surcos de la plancha.
  svg.append(el("path", { d: marcasRadiales(), stroke: "#070504", "stroke-opacity": 0.55, "stroke-width": 2.4, "stroke-linecap": "round" }));
  const filo = el("path", { d: marcasRadiales(), stroke: "#e7c9a6", "stroke-opacity": 0.07, "stroke-width": 1.2, "stroke-linecap": "round" });
  filo.setAttribute("transform", "rotate(0.6 500 500)");
  svg.append(filo);
  // Anillos de desgaste y borde
  for (const [r, op] of [[150, 0.09], [300, 0.06], [440, 0.1]] as const) {
    svg.append(el("circle", { cx: 500, cy: 500, r, fill: "none", stroke: "#e7c9a6", "stroke-opacity": op, "stroke-width": 1.5 }));
  }
  svg.append(el("circle", { cx: 500, cy: 500, r: 497, fill: "none", stroke: "#4a3a30", "stroke-width": 6 }));
  svg.append(el("circle", { cx: 500, cy: 500, r: 500, fill: "url(#rueda-brillo)" }));

  // Anillo de texto sobre el borde: letras espaciadas, baja opacidad.
  const texto = el("text", { class: "rueda__rueda-texto", "font-size": 11, "letter-spacing": 7 });
  const camino = el("textPath", { href: "#rueda-borde", textLength: 2950, lengthAdjust: "spacing" });
  camino.textContent = FRASE.repeat(7);
  texto.append(camino);
  svg.append(texto);

  return { raiz: svg };
};
