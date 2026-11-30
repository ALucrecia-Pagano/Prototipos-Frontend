// Lógica pura de la escena del hero (sin DOM ni GSAP, testeable): solo la
// comida sobre fondo negro. El plato activo es el protagonista y los vecinos
// viajan por un arco centrado debajo de él: al cambiar de producto (60° por
// paso) el activo sale rotando hacia un costado y el vecino entra desde el otro.

export interface Punto {
  readonly x: number;
  readonly y: number;
}

// Rectángulo útil de la escena (px dentro de la sección).
export interface Zona {
  readonly izq: number;
  readonly der: number;
  readonly arriba: number;
  readonly abajo: number;
}

export interface GeometriaEscena {
  readonly tamanio: number; // diámetro de la caja del plato activo (foto + anillo de texto)
  readonly lectura: Punto; // centro del plato activo
  readonly centroArco: Punto; // centro del arco por el que viajan los platos (debajo del activo)
  readonly radioOrbita: number;
}

export interface GeometriaCompacta extends GeometriaEscena {
  readonly altoZona: number; // alto que se reserva en el flujo para plato + vecinos
}

export const FRACCION_ALTO_PLATO = 0.6; // escritorio: el plato ocupa ≈ 60 % del alto de la escena
export const RADIO_ORBITA = 0.8; // × tamaño del plato
export const ESCALA_VECINO = 0.4;
const ESCALA_MINIMA = 0.25;
const ANGULO_PASO = Math.PI / 3; // 60° de arco por producto
const ROTACION_POR_PASO = 36; // grados de giro propio del plato por producto de distancia
const ROTACION_MAX = 54;
const DISTANCIA_VISIBLE = 1.6; // más allá de esto el plato ya no se ve

// Cuánto baja el borde inferior de un vecino respecto del centro del activo
// (en tamaños de plato): R·(1 − cos 60°) + mitad del vecino = 0,4 + 0,2.
const BAJADA_VECINO = RADIO_ORBITA * (1 - Math.cos(ANGULO_PASO)) + ESCALA_VECINO / 2;
// Alto total del conjunto (borde superior del activo → borde inferior de los vecinos).
const ALTO_CONJUNTO = 0.5 + BAJADA_VECINO;

const entre = (v: number, min: number, max: number): number => Math.min(max, Math.max(min, v));

const conArco = (tamanio: number, lectura: Punto): GeometriaEscena => {
  const radioOrbita = RADIO_ORBITA * tamanio;
  return { tamanio, lectura, radioOrbita, centroArco: { x: lectura.x, y: lectura.y + radioOrbita } };
};

// Borde inferior (px) de lo más bajo que se dibuja en reposo: los vecinos.
export const bordeInferiorPlatos = (g: GeometriaEscena): number => g.lectura.y + BAJADA_VECINO * g.tamanio;

// Escritorio: plato centrado en la zona derecha (a la derecha de la columna de
// texto); el conjunto activo + vecinos se centra en vertical dentro de la zona.
export const geometriaEscritorio = (altoEscena: number, zona: Zona): GeometriaEscena => {
  const alto = Math.max(1, zona.abajo - zona.arriba);
  const ancho = Math.max(1, zona.der - zona.izq);
  const tamanio = Math.min(FRACCION_ALTO_PLATO * altoEscena, alto / ALTO_CONJUNTO, 0.86 * ancho);
  const sobra = alto - ALTO_CONJUNTO * tamanio;
  return conArco(tamanio, { x: (zona.izq + zona.der) / 2, y: zona.arriba + sobra / 2 + tamanio / 2 });
};

// Mobile / tablet vertical: el plato ocupa casi todo el ancho; la zona del
// flujo reserva lo justo para que los vecinos se asomen a los costados.
export const geometriaCompacta = (ancho: number, altoVentana: number, arribaZona: number): GeometriaCompacta => {
  const tamanio = Math.min(0.86 * ancho, 0.42 * altoVentana);
  return {
    ...conArco(tamanio, { x: ancho / 2, y: arribaZona + tamanio / 2 }),
    altoZona: ALTO_CONJUNTO * tamanio,
  };
};

export interface Pose {
  readonly x: number; // centro del plato
  readonly y: number;
  readonly escala: number;
  readonly rotacion: number; // grados
  readonly opacidad: number;
  readonly z: number;
}

// d = distancia en productos al activo (producto − giro): 0 activo, ±1 vecinos.
export const poseDelPlato = (d: number, g: GeometriaEscena): Pose => {
  const a = Math.abs(d);
  const angulo = d * ANGULO_PASO;
  const escala = a <= 1 ? 1 - (1 - ESCALA_VECINO) * a : Math.max(ESCALA_MINIMA, ESCALA_VECINO - 0.3 * (a - 1));
  return {
    x: g.centroArco.x + g.radioOrbita * Math.sin(angulo),
    y: g.centroArco.y - g.radioOrbita * Math.cos(angulo),
    escala,
    rotacion: entre(ROTACION_POR_PASO * d, -ROTACION_MAX, ROTACION_MAX),
    opacidad: a <= 1 ? 1 : entre(1 - (a - 1) / (DISTANCIA_VISIBLE - 1), 0, 1),
    z: Math.round(100 - 10 * a),
  };
};

// Sentido del cambio de producto: 1 = avanza (sale por la izquierda, entra por
// la derecha), -1 = retrocede, 0 = no cambia.
export const direccionDeGiro = (anterior: number, nuevo: number): -1 | 0 | 1 =>
  nuevo > anterior ? 1 : nuevo < anterior ? -1 : 0;

// Línea de ayuda debajo de la escena: cursor en escritorio, deslizar en táctil.
export const textoAyudaGiro = (punteroFino: boolean): string =>
  punteroFino ? "Llevá el cursor hacia un costado para girar" : "Deslizá para girar";
