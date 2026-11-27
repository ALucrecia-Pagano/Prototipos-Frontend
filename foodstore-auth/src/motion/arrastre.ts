// Lógica pura del giro por arrastre de la rueda (sin DOM ni GSAP, testeable).
// La rueda se mide en "pasos": 1 paso = 60° = un producto. El giro continuo
// (0 … pasos) acompaña al dedo/mouse; al soltar se asienta en un paso entero.

const PX_PASO_MIN = 140;
const PX_PASO_MAX = 320;
const RESISTENCIA_BORDE = 0.35; // más allá del primer/último producto el giro rinde el 35 %
const INERCIA_MS = 140; // cuánto "sigue" la rueda después de soltar, a la velocidad del gesto
const VELOCIDAD_FLICK = 0.3; // px/ms: por encima es un empujón, aunque el arrastre sea corto
const MIN_ARRASTRE_FLICK = 0.05; // en pasos (≈ 14 px): un temblor del mouse no es un empujón
const VENTANA_VELOCIDAD_MS = 100;

const entre = (v: number, min: number, max: number): number => Math.min(max, Math.max(min, v));

// Cuántos px de arrastre horizontal equivalen a un paso: proporcional al ancho
// de la sección, para que se sienta parecido en celular y en monitor grande.
export const pxPorPaso = (ancho: number): number => entre(0.28 * ancho, PX_PASO_MIN, PX_PASO_MAX);

export const pasoMasCercano = (giro: number, pasos: number): number => entre(Math.round(giro), 0, pasos);

// Giro mientras se arrastra. dx < 0 (hacia la izquierda) avanza.
export const giroArrastrando = (base: number, dx: number, pxPaso: number, pasos: number): number => {
  const crudo = base - dx / pxPaso;
  if (crudo < 0) return crudo * RESISTENCIA_BORDE;
  if (crudo > pasos) return pasos + (crudo - pasos) * RESISTENCIA_BORDE;
  return crudo;
};

export interface Muestra {
  readonly x: number;
  readonly t: number; // ms
}

// Velocidad horizontal (px/ms, con signo) sobre las muestras de los últimos 100 ms.
export const velocidadHorizontal = (muestras: readonly Muestra[], ahora: number): number => {
  const recientes = muestras.filter((m) => m.t > ahora - VENTANA_VELOCIDAD_MS);
  if (recientes.length < 2) return 0;
  const primera = recientes[0];
  const ultima = recientes[recientes.length - 1];
  const dt = ultima.t - primera.t;
  return dt <= 0 ? 0 : (ultima.x - primera.x) / dt;
};

export interface EntradaSoltar {
  readonly giro: number; // giro continuo al soltar
  readonly inicio: number; // paso en el que empezó el arrastre
  readonly vx: number; // px/ms con signo (negativo = hacia la izquierda)
  readonly pxPaso: number;
  readonly pasos: number;
}

// Paso en el que se asienta la rueda al soltar: el más cercano al giro
// proyectado con un poco de inercia (como mucho un paso extra); y si fue un
// empujón corto y rápido, avanza al menos un paso en esa dirección.
export const destinoAlSoltar = ({ giro, inicio, vx, pxPaso, pasos }: EntradaSoltar): number => {
  const inercia = entre((-vx * INERCIA_MS) / pxPaso, -1, 1);
  let destino = Math.round(giro + inercia);
  if (Math.abs(vx) >= VELOCIDAD_FLICK && Math.abs(giro - inicio) >= MIN_ARRASTRE_FLICK) {
    destino = vx < 0 ? Math.max(destino, inicio + 1) : Math.min(destino, inicio - 1);
  }
  return entre(destino, 0, pasos);
};

// --- Trackpad: wheel con deltaX dominante ---

const UMBRAL_RUEDA_PX = 40; // deltaX acumulado que cuenta como un paso
const PAUSA_RUEDA_MS = 160; // sin eventos por este tiempo = terminó el gesto (y su inercia)

export interface EstadoRueda {
  readonly acumulado: number;
  readonly ultimo: number; // ms del último evento
  readonly bloqueado: boolean; // ya dio un paso en este gesto
}

export const RUEDA_INICIAL: EstadoRueda = { acumulado: 0, ultimo: Number.NEGATIVE_INFINITY, bloqueado: false };

export interface ResultadoRueda {
  readonly estado: EstadoRueda;
  readonly paso: -1 | 0 | 1;
  readonly consumir: boolean; // true = preventDefault (evita el "atrás" del navegador)
}

// Un gesto de trackpad da UN paso (la inercia posterior no suma). El scroll
// vertical (deltaY dominante) no se toca ni se consume jamás.
export const procesarRueda = (est: EstadoRueda, deltaX: number, deltaY: number, ahora: number): ResultadoRueda => {
  if (deltaX === 0 || Math.abs(deltaX) <= Math.abs(deltaY)) return { estado: est, paso: 0, consumir: false };
  const nuevoGesto = ahora - est.ultimo > PAUSA_RUEDA_MS;
  const base = nuevoGesto ? { acumulado: 0, bloqueado: false } : est;
  if (base.bloqueado) return { estado: { acumulado: 0, ultimo: ahora, bloqueado: true }, paso: 0, consumir: true };
  const acumulado = base.acumulado + deltaX;
  if (Math.abs(acumulado) >= UMBRAL_RUEDA_PX) {
    return { estado: { acumulado: 0, ultimo: ahora, bloqueado: true }, paso: acumulado > 0 ? 1 : -1, consumir: true };
  }
  return { estado: { acumulado, ultimo: ahora, bloqueado: false }, paso: 0, consumir: true };
};
