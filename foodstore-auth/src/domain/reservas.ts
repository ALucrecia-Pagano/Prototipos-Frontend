import { LOCAL } from "../data/local";

// Reservas de la landing (demo: no se envía nada). Puro; trabaja con la fecha
// local del navegador porque el formulario la muestra así.

export interface DatosReserva {
  readonly dia: string; // "2026-11-28"
  readonly hora: string; // "21:00", una de LOCAL.reservas.franjas
  readonly personas: string; // lo que vino del select/input
  readonly nombre: string;
  readonly celular: string; // opcional
}

export type CampoReserva = keyof DatosReserva;
export type ErroresReserva = Partial<Record<CampoReserva, string>>;

const { min: MIN_PERSONAS, max: MAX_PERSONAS } = LOCAL.reservas.personas;

export const MENSAJES_RESERVA = {
  dia: "Elegí un día en que estemos abiertos.",
  hora: "Elegí uno de los horarios disponibles.",
  personas: `Reservamos de ${MIN_PERSONAS} a ${MAX_PERSONAS} personas. Para grupos más grandes, llamanos.`,
  nombre: "Contanos a nombre de quién va la reserva.",
  celular: "Revisá el celular: solo números, con al menos 8 dígitos.",
} as const;

const DIAS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
const MESES = [
  "enero", "febrero", "marzo", "abril", "mayo", "junio",
  "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre",
];

const dos = (n: number): string => String(n).padStart(2, "0");
const aValor = (d: Date): string => `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`;
const inicioDelDia = (d: Date): Date => new Date(d.getFullYear(), d.getMonth(), d.getDate());

// "2026-11-28" → Date local; null si no es una fecha real.
const leerDia = (valor: string): Date | null => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(valor);
  if (!m) return null;
  const fecha = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return aValor(fecha) === valor ? fecha : null;
};

const abre = (d: Date): boolean => (LOCAL.reservas.diasAbierto as readonly number[]).includes(d.getDay());

const minutos = (hora: string): number => {
  const [h, m] = hora.split(":").map(Number);
  return h * 60 + m;
};

export const textoDia = (valor: string): string => {
  const d = leerDia(valor);
  return d ? `${DIAS[d.getDay()]} ${d.getDate()} de ${MESES[d.getMonth()]}` : valor;
};

// Franjas de ese día; si es hoy, solo las que empiezan con anticipación suficiente.
export const franjasDisponibles = (dia: string, ahora: Date): readonly string[] => {
  const fecha = leerDia(dia);
  if (!fecha || !abre(fecha)) return [];
  const hoy = inicioDelDia(ahora);
  const diferencia = Math.round((fecha.getTime() - hoy.getTime()) / 86_400_000);
  if (diferencia < 0 || diferencia >= LOCAL.reservas.diasAdelante) return [];
  if (diferencia > 0) return LOCAL.reservas.franjas;
  const desde = ahora.getHours() * 60 + ahora.getMinutes() + LOCAL.reservas.anticipacionMinutos;
  return LOCAL.reservas.franjas.filter((f) => minutos(f) >= desde);
};

export interface OpcionDia {
  readonly valor: string;
  readonly texto: string;
}

// Los próximos días (hoy incluido) en que abre y quedan franjas.
export const diasReservables = (ahora: Date): readonly OpcionDia[] => {
  const hoy = inicioDelDia(ahora);
  const opciones: OpcionDia[] = [];
  for (let i = 0; i < LOCAL.reservas.diasAdelante; i++) {
    const valor = aValor(new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() + i));
    if (franjasDisponibles(valor, ahora).length === 0) continue;
    const prefijo = i === 0 ? "Hoy, " : i === 1 ? "Mañana, " : "";
    opciones.push({ valor, texto: `${prefijo}${textoDia(valor)}` });
  }
  return opciones;
};

const esCelularValido = (celular: string): boolean =>
  /^[0-9+\-\s()]+$/.test(celular) && celular.replace(/\D/g, "").length >= 8;

export const erroresReserva = (datos: DatosReserva, ahora: Date): ErroresReserva => {
  const errores: ErroresReserva = {};
  const franjas = franjasDisponibles(datos.dia, ahora);
  if (franjas.length === 0) errores.dia = MENSAJES_RESERVA.dia;
  // Con el día mal, la hora solo se marca si además falta (no se puede juzgar).
  const horaMal = franjas.length === 0 ? datos.hora === "" : !franjas.includes(datos.hora);
  if (horaMal) errores.hora = MENSAJES_RESERVA.hora;

  const personas = /^\d+$/.test(datos.personas) ? Number(datos.personas) : NaN;
  if (!(personas >= MIN_PERSONAS && personas <= MAX_PERSONAS)) errores.personas = MENSAJES_RESERVA.personas;

  if (datos.nombre.trim() === "") errores.nombre = MENSAJES_RESERVA.nombre;
  if (datos.celular.trim() !== "" && !esCelularValido(datos.celular.trim())) errores.celular = MENSAJES_RESERVA.celular;
  return errores;
};

export const textoConfirmacion = (datos: DatosReserva): string =>
  `¡Listo, ${datos.nombre.trim()}! Te esperamos el ${textoDia(datos.dia)} a las ${datos.hora}`;
