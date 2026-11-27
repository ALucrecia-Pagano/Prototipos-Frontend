// Cálculos puros de E8 (sin GSAP ni DOM): contadores de "La plancha" y ritmo
// de la cinta. Los usan motion/contadores.ts y motion/cinta.ts.

// --- Contadores ---

export interface Cifra {
  readonly valor: number;
  readonly sufijo: string; // " °C", " h", " %", " min"
}

export const partirCifra = (texto: string): Cifra | null => {
  const m = /^(\d+)(.*)$/s.exec(texto.trim());
  if (!m) return null;
  return { valor: Number(m[1]), sufijo: m[2] };
};

export const cifraEnProgreso = (c: Cifra, progreso: number): string => {
  const t = Math.min(1, Math.max(0, progreso));
  return `${Math.round(c.valor * t)}${c.sufijo}`;
};

// --- Cinta: velocidad y dirección según el scroll ---

export type Direccion = 1 | -1;

// Velocidad de scroll (px/s) por debajo de la cual no se cambia de sentido.
export const UMBRAL_DIRECCION = 80;
// Cuántos px/s de scroll suman 1× a la velocidad base.
export const PX_S_POR_RITMO = 900;
// Tope de aceleración (en múltiplos de la velocidad base).
export const RITMO_MAX = 5;

export const direccionCinta = (previa: Direccion, velocidad: number): Direccion => {
  if (velocidad > UMBRAL_DIRECCION) return 1;
  if (velocidad < -UMBRAL_DIRECCION) return -1;
  return previa;
};

export const ritmoObjetivo = (direccion: Direccion, velocidad: number): number =>
  direccion * Math.min(RITMO_MAX, 1 + Math.abs(velocidad) / PX_S_POR_RITMO);

export const suavizar = (actual: number, objetivo: number, fraccion: number): number =>
  actual + (objetivo - actual) * fraccion;
