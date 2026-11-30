// Cálculos puros de E8 (sin GSAP ni DOM): contadores de "La plancha".
// Los usa motion/contadores.ts.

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
