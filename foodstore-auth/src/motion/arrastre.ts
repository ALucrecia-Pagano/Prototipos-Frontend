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

// --- Giro por desplazamiento del cursor sin clic (escritorio: hover + pointer fine) ---

export const PX_POR_PASO_CURSOR = 120; // ~120 px horizontales = 1 producto (derecha avanza, izquierda retrocede)
export const PAUSA_ACOMODO_CURSOR_MS = 200; // quietud tras la cual se acomoda en el producto más cercano
const UMBRAL_CURSOR_PX = 8; // pequeño margen contra temblores involuntarios antes de iniciar giro

export const giroPorCursor = (
  base: number,
  dx: number,
  pasos: number,
  pxPaso = PX_POR_PASO_CURSOR
): number => {
  const crudo = base + dx / pxPaso;
  if (crudo < 0) return -elastico(-crudo);
  if (crudo > pasos) return pasos + elastico(crudo - pasos);
  return crudo;
};

export interface EstadoCursor {
  readonly dentro: boolean;
  readonly girando: boolean;
  readonly anclaX: number;
  readonly ultimoX: number;
  readonly base: number;
  readonly giro: number;
  readonly ultimoMovimiento: number;
}

export const CURSOR_INICIAL: EstadoCursor = {
  dentro: false,
  girando: false,
  anclaX: 0,
  ultimoX: 0,
  base: 0,
  giro: 0,
  ultimoMovimiento: Number.NEGATIVE_INFINITY,
};

export const entrarZonaCursor = (x: number, giroActual: number, ahora: number): EstadoCursor => ({
  dentro: true,
  girando: false,
  anclaX: x,
  ultimoX: x,
  base: giroActual,
  giro: giroActual,
  ultimoMovimiento: ahora,
});

export interface ResultadoMovimientoCursor {
  readonly estado: EstadoCursor;
  readonly giro: number;
  readonly inicioGiro: boolean;
}

export const moverCursorEnZona = (
  est: EstadoCursor,
  x: number,
  pasos: number,
  ahora: number,
  pxPaso = PX_POR_PASO_CURSOR
): ResultadoMovimientoCursor => {
  const origen = est.dentro ? est : entrarZonaCursor(x, est.giro, ahora);
  const dx = x - origen.anclaX;
  if (!origen.girando && Math.abs(dx) < UMBRAL_CURSOR_PX) {
    return {
      estado: { ...origen, ultimoX: x },
      giro: origen.giro,
      inicioGiro: false,
    };
  }
  const giro = giroPorCursor(origen.base, dx, pasos, pxPaso);
  return {
    estado: {
      dentro: true,
      girando: true,
      anclaX: origen.anclaX,
      ultimoX: x,
      base: origen.base,
      giro,
      ultimoMovimiento: ahora,
    },
    giro,
    inicioGiro: !origen.girando,
  };
};

export interface ResultadoAcomodoCursor {
  readonly estado: EstadoCursor;
  readonly destino: number | null;
}

export const acomodoPorPausaCursor = (
  est: EstadoCursor,
  pasos: number,
  ahora: number,
  pausaMs = PAUSA_ACOMODO_CURSOR_MS
): ResultadoAcomodoCursor => {
  if (!est.dentro || !est.girando || ahora - est.ultimoMovimiento < pausaMs) {
    return { estado: est, destino: null };
  }
  const destino = pasoMasCercano(est.giro, pasos);
  return {
    estado: {
      dentro: true,
      girando: false,
      anclaX: est.ultimoX,
      ultimoX: est.ultimoX,
      base: destino,
      giro: destino,
      ultimoMovimiento: ahora,
    },
    destino,
  };
};

export const acomodoAlSalirCursor = (est: EstadoCursor, pasos: number): ResultadoAcomodoCursor => {
  if (!est.dentro) return { estado: CURSOR_INICIAL, destino: null };
  if (est.girando || est.giro !== Math.round(est.giro)) {
    return { estado: CURSOR_INICIAL, destino: pasoMasCercano(est.giro, pasos) };
  }
  return { estado: CURSOR_INICIAL, destino: null };
};
