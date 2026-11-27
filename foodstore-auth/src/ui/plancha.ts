import pizarraUrl from "../assets/texturas/pizarra.webp";

// Tabla gigante de pizarra negra partida a mano (viewBox 1000 × 1000).
// La textura WebP (1400 × 1400) se importa con Vite para respetar la base de
// GitHub Pages y se aplica como background-image estática en .rueda__rueda,
// recortada por el mismo contorno levemente irregular que dibuja el aro exterior.

const NS = "http://www.w3.org/2000/svg";
const FRASE = "FOOD STORE · PLANCHA & HORNO · MENDOZA · ";
const VERTICES_BORDE = 96;

export const URL_PIZARRA: string = pizarraUrl;

const el = <K extends keyof SVGElementTagNameMap>(
  tag: K,
  attrs: Record<string, string | number>
): SVGElementTagNameMap[K] => {
  const nodo = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) nodo.setAttribute(k, String(v));
  return nodo;
};

// Variación radial sutil (~0.5 %–1.1 %): de lejos se lee como un círculo, de
// cerca tiene facetas suaves como pizarra partida a mano.
const modulacionPizarra = (angulo: number): number =>
  0.0042 * Math.sin(3 * angulo + 0.4) +
  0.0031 * Math.cos(7 * angulo - 1.1) +
  0.0024 * Math.sin(11 * angulo + 2.3) +
  0.0018 * Math.cos(17 * angulo - 0.7) +
  0.0012 * Math.sin(23 * angulo + 1.5);

export const CLIP_PATH_PIZARRA: string = (() => {
  const puntos: string[] = [];
  for (let i = 0; i < VERTICES_BORDE; i += 1) {
    const a = (i * 2 * Math.PI) / VERTICES_BORDE;
    const r = 49.4 * (1 + modulacionPizarra(a));
    const x = 50 + r * Math.sin(a);
    const y = 50 - r * Math.cos(a);
    puntos.push(`${x.toFixed(2)}% ${y.toFixed(2)}%`);
  }
  return `polygon(${puntos.join(", ")})`;
})();

const contornoPizarraSvg = (radioBase: number): string => {
  const comandos: string[] = [];
  for (let i = 0; i < VERTICES_BORDE; i += 1) {
    const a = (i * 2 * Math.PI) / VERTICES_BORDE;
    const r = radioBase * (1 + modulacionPizarra(a));
    const x = 500 + r * Math.sin(a);
    const y = 500 - r * Math.cos(a);
    comandos.push(`${i === 0 ? "M" : "L"}${x.toFixed(1)} ${y.toFixed(1)}`);
  }
  comandos.push("Z");
  return comandos.join("");
};

const marcasRadiales = (): string => {
  const lineas: string[] = [];
  for (let i = 0; i < 72; i += 1) {
    const a = (i * 5 * Math.PI) / 180;
    const larga = i % 3 === 0;
    const desde = larga ? 120 : 270;
    const hasta = larga ? 448 : 432;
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
  const svg = el("svg", {
    viewBox: "0 0 1000 1000",
    class: "rueda__rueda-svg",
    "aria-hidden": "true",
    focusable: "false",
  });
  const defs = el("defs", {});
  defs.innerHTML = `<path id="rueda-borde" d="M500 500m-466 0a466 466 0 1 1 932 0a466 466 0 1 1-932 0"/>`;
  svg.append(defs);

  // Líneas radiales y aros internos en caramelo de baja opacidad
  svg.append(
    el("path", {
      d: marcasRadiales(),
      stroke: "var(--c-pizarra-linea)",
      "stroke-width": 1.5,
      "stroke-linecap": "round",
    })
  );
  for (const [r, op] of [
    [160, 0.55],
    [310, 0.45],
    [444, 0.7],
  ] as const) {
    svg.append(
      el("circle", {
        cx: 500,
        cy: 500,
        r,
        fill: "none",
        stroke: "var(--c-pizarra-linea)",
        "stroke-opacity": op,
        "stroke-width": 1.3,
      })
    );
  }

  // Relieve exterior siguiendo exactamente el borde partido de la pizarra
  svg.append(
    el("path", {
      d: contornoPizarraSvg(493.2),
      fill: "none",
      stroke: "var(--c-pizarra-aro)",
      "stroke-width": 5,
      "stroke-linejoin": "round",
    })
  );
  svg.append(
    el("path", {
      d: contornoPizarraSvg(488.5),
      fill: "none",
      stroke: "var(--c-pizarra-aro-fino)",
      "stroke-width": 1.3,
      "stroke-linejoin": "round",
    })
  );

  // Anillo de texto curvo sobre el borde en caramelo con baja opacidad
  const texto = el("text", { class: "rueda__rueda-texto", "font-size": 11, "letter-spacing": 6.5 });
  const camino = el("textPath", { href: "#rueda-borde", textLength: 2898, lengthAdjust: "spacing" });
  camino.textContent = FRASE.repeat(7).trimEnd();
  texto.append(camino);
  svg.append(texto);

  return { raiz: svg };
};
