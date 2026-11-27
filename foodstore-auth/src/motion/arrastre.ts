// Lógica pura del giro por arrastre de la rueda (sin DOM ni GSAP, testeable).
// La rueda se mide en "pasos": 1 paso = 60° = un producto. El giro continuo
// (0 … pasos) acompaña al dedo/mouse; al soltar se asienta en un paso entero.
// Cada gesto mueve la rueda COMO MUCHO un producto, sea rápido o lento: un
// swipe largo o con mucha inercia no se saltea productos.

const PX_PASO_MIN = 140;
const PX_PASO_MAX = 320;
const RESISTENCIA_BORDE = 0.35; // más allá del límite del gesto el giro rinde el 35 % al principio…
const EXCESO_MAX = 0.5; // …y nunca pasa de medio paso (banda elástica)
const INERCIA_MS = 140; // cuánto "sigue" la rueda después de soltar, a la velocidad del gesto
const VELOCIDAD_FLICK = 0.3; // px/ms: por encima es un empujón, aunque el arrastre sea corto
const MIN_ARRASTRE_FLICK = 0.05; // en pasos (≈ 14 px): un temblor del mouse no es un empujón
const VENTANA_VELOCIDAD_MS = 100;

const entre = (v: number, min: number, max: number): number => Math.min(max, Math.max(min, v));

// Cuántos px de arrastre horizontal equivalen a un paso: proporcional al ancho
// de la sección, para que se sienta parecido en celular y en monitor grande.
export const pxPorPaso = (ancho: number): number => entre(0.28 * ancho, PX_PASO_MIN, PX_PASO_MAX);

export const pasoMasCercano = (giro: number, pasos: number): number => entre(Math.round(giro), 0, pasos);

// Cuánto se deja pasar más allá de un límite: crece suave y satura en EXCESO_MAX.
const elastico = (exceso: number): number => {
  const resistido = exceso * RESISTENCIA_BORDE;
  return (EXCESO_MAX * resistido) / (EXCESO_MAX + resistido);
};

// Giro mientras se arrastra. dx < 0 (hacia la izquierda) avanza. Sigue al dedo
// 1:1 hasta el producto vecino (o el primero/último) y de ahí ofrece resistencia,
// así lo que se ve coincide con dónde se va a asentar al soltar.
export const giroArrastrando = (base: number, dx: number, pxPaso: number, pasos: number): number => {
  const inicio = pasoMasCercano(base, pasos);
  const min = Math.max(0, inicio - 1);
  const max = Math.min(pasos, inicio + 1);
  const crudo = base - dx / pxPaso;
  if (crudo < min) return min - elastico(min - crudo);
  if (crudo > max) return max + elastico(crudo - max);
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

// Paso en el que se asienta la rueda al soltar: el de partida o uno de sus
// vecinos, nunca más lejos (un gesto = un producto). Avanza si el giro
// proyectado con un poco de inercia pasa la mitad del camino, o si fue un
// empujón corto y rápido en la misma dirección del arrastre.
export const destinoAlSoltar = ({ giro, inicio, vx, pxPaso, pasos }: EntradaSoltar): number => {
  const recorrido = giro - inicio;
  const proyectado = recorrido + entre((-vx * INERCIA_MS) / pxPaso, -1, 1);
  let direccion = Math.abs(proyectado) >= 0.5 ? Math.sign(proyectado) : 0;
  const empujon =
    Math.abs(vx) >= VELOCIDAD_FLICK &&
    Math.abs(recorrido) >= MIN_ARRASTRE_FLICK &&
    Math.sign(-vx) === Math.sign(recorrido);
  if (empujon) direccion = Math.sign(recorrido);
  return entre(inicio + direccion, 0, pasos);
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

// --- Giro por POSICIÓN del cursor sin clic (escritorio: hover + pointer fine) ---
// La distancia horizontal del cursor al centro de la zona de la rueda define la
// VELOCIDAD de giro (no el desplazamiento): así se recorren todos los productos
// sin llevar el cursor más allá de la pantalla. Unidades: pasos (productos) / s.

export const ZONA_MUERTA_CURSOR = 0.15; // fracción del ancho de la zona, centrada: ahí la rueda queda quieta
export const VELOCIDAD_MAX_CURSOR = 1 / 1.2; // en el borde: ~1 producto cada 1,2 s
const CURVA_CURSOR = 2; // ease-in cuadrática: cerca del centro gira muy lento
const TAU_ACELERAR_S = 0.35; // inercia al arrancar (constante de tiempo exponencial)
const TAU_FRENAR_S = 0.22; // inercia al frenar (un poco más rápida)
const V_ACOMODO = 0.12; // por debajo de esta velocidad (sin objetivo) se acomoda en el producto

// Velocidad objetivo (pasos/s, con signo: derecha avanza) según la posición x
// del cursor en una zona que empieza en `izquierda` y mide `ancho` px.
export const velocidadPorPosicion = (x: number, izquierda: number, ancho: number): number => {
  if (ancho <= 0) return 0;
  const u = entre((x - (izquierda + ancho / 2)) / (ancho / 2), -1, 1); // -1 … 1
  const fuera = Math.abs(u) - ZONA_MUERTA_CURSOR;
  if (fuera <= 0) return 0;
  const t = fuera / (1 - ZONA_MUERTA_CURSOR);
  return Math.sign(u) * VELOCIDAD_MAX_CURSOR * t ** CURVA_CURSOR;
};

// ¿Tiene sentido girar? Hay velocidad y no empuja contra el primero/último.
export const puedeGirarCursor = (giro: number, vObjetivo: number, pasos: number): boolean =>
  vObjetivo !== 0 && !(giro <= 0 && vObjetivo < 0) && !(giro >= pasos && vObjetivo > 0);

export interface EstadoGiroCursor {
  readonly giro: number;
  readonly v: number; // pasos/s
}

export interface ResultadoGiroCursor {
  readonly estado: EstadoGiroCursor;
  readonly acomodo: number | null; // producto en el que asentarse (fin del giro), o null si sigue girando
}

// Un cuadro de la animación: la velocidad se acerca a la objetivo con inercia
// (arranque y frenado suaves), el giro se integra y se limita a [0, pasos].
// Sin objetivo y casi frenada, pide acomodar en el producto más cercano.
export const avanzarGiroCursor = (
  est: EstadoGiroCursor,
  vObjetivo: number,
  dt: number,
  pasos: number
): ResultadoGiroCursor => {
  const frenando = vObjetivo === 0 || Math.sign(vObjetivo) !== Math.sign(est.v);
  const tau = frenando && est.v !== 0 ? TAU_FRENAR_S : TAU_ACELERAR_S;
  const v = est.v + (vObjetivo - est.v) * (1 - Math.exp(-dt / tau));
  const crudo = est.giro + v * dt;
  if (crudo <= 0 && v <= 0) return { estado: { giro: 0, v: 0 }, acomodo: 0 };
  if (crudo >= pasos && v >= 0) return { estado: { giro: pasos, v: 0 }, acomodo: pasos };
  const giro = entre(crudo, 0, pasos);
  if (vObjetivo === 0 && Math.abs(v) < V_ACOMODO) {
    return { estado: { giro, v }, acomodo: pasoMasCercano(giro, pasos) };
  }
  return { estado: { giro, v }, acomodo: null };
};
