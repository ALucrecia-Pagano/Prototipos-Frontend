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

// Ciclo de los contadores: suben de 0 cada vez que la sección entra en
// pantalla y vuelven a 0 (sin animar) cuando sale del todo. "entrar" mientras
// ya cuenta o ya terminó (sin haber salido) no reinicia nada.

export type FaseContador = "en-cero" | "contando" | "completo";
export type EventoContador = "entrar" | "terminar" | "salir";
export interface PasoContador {
  readonly fase: FaseContador;
  readonly accion: "animar" | "resetear" | null;
}

export const pasoContador = (fase: FaseContador, evento: EventoContador): PasoContador => {
  if (evento === "salir") return fase === "en-cero" ? { fase, accion: null } : { fase: "en-cero", accion: "resetear" };
  if (evento === "terminar") return fase === "contando" ? { fase: "completo", accion: null } : { fase, accion: null };
  return fase === "en-cero" ? { fase: "contando", accion: "animar" } : { fase, accion: null };
};

// ¿Se ve alguna parte del bloque? Al saltar el scroll de golpe (anclas, recarga)
// ScrollTrigger dispara entrar y salir juntos; esto decide con la posición real.
export const cifrasEnPantalla = (r: { readonly top: number; readonly bottom: number }, altoVentana: number): boolean =>
  r.top < altoVentana && r.bottom > 0;
