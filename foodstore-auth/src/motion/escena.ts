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

export interface GeometriaEscritorio extends GeometriaEscena {
  readonly crecer: number; // px que la escena debe crecer hacia abajo para que entre el plato mínimo (0 si entra)
}

export interface GeometriaCompacta extends GeometriaEscena {
  readonly altoZona: number; // alto que se reserva en el flujo para plato + vecinos
}

export const FRACCION_ALTO_PLATO = 0.6; // escritorio: el plato ocupa ≈ 60 % del alto de la escena
export const RADIO_ORBITA = 0.8; // × tamaño del plato
export const ESCALA_VECINO = 0.4;
export const TAMANIO_MINIMO_PLATO = 220; // px: el plato activo nunca se achica por debajo de esto
const FRACCION_MINIMA_ANCHO = 0.6; // … salvo que el ancho disponible sea chico: 60 % de ese ancho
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

// Tamaño mínimo del plato activo: 220 px, o el 60 % del ancho disponible si es
// menor (así nunca es más ancho que su lugar). En pantallas bajas el alto que
// queda después del texto y los controles puede dar ≤ 0: el plato no se achica
// a nada, la escena crece hacia abajo.
export const tamanioMinimoPlato = (anchoDisponible: number): number =>
  Math.min(TAMANIO_MINIMO_PLATO, FRACCION_MINIMA_ANCHO * Math.max(0, anchoDisponible));

// Escritorio: plato centrado en la zona derecha (a la derecha de la columna de
// texto); el conjunto activo + vecinos se centra en vertical dentro de la zona.
// Si ni el mínimo entra por alto, `crecer` dice cuánto alargar la escena.
export const geometriaEscritorio = (altoEscena: number, zona: Zona): GeometriaEscritorio => {
  const alto = Math.max(0, zona.abajo - zona.arriba);
  const ancho = Math.max(1, zona.der - zona.izq);
  const ideal = Math.min(FRACCION_ALTO_PLATO * altoEscena, alto / ALTO_CONJUNTO, 0.86 * ancho);
  const tamanio = Math.max(tamanioMinimoPlato(ancho), ideal);
  const sobra = alto - ALTO_CONJUNTO * tamanio;
  return {
    ...conArco(tamanio, { x: (zona.izq + zona.der) / 2, y: zona.arriba + Math.max(0, sobra) / 2 + tamanio / 2 }),
    // desde el borde real de la zona (puede quedar por encima de `arriba`)
    crecer: Math.max(0, zona.arriba + ALTO_CONJUNTO * tamanio - zona.abajo),
  };
};

// Mobile / tablet vertical: el plato ocupa casi todo el ancho; la zona del
// flujo reserva lo justo para que los vecinos se asomen a los costados (con
// el plato mínimo en celulares horizontales, la zona y el hero crecen).
export const geometriaCompacta = (ancho: number, altoVentana: number, arribaZona: number): GeometriaCompacta => {
  const tamanio = Math.max(tamanioMinimoPlato(ancho), Math.min(0.86 * ancho, 0.42 * altoVentana));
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
