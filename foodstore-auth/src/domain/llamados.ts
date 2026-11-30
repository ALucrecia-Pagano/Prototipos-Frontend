import { esMesaValida } from "./entrega";

// Servicio en mesa (E11): llamar al mozo, pedir la cuenta y pedidos rápidos.
// Todo puro: el store guarda la lista y la página solo pinta.

export type TipoLlamado = "mozo" | "cuenta" | "agua" | "servilletas" | "cubiertos" | "hielo";
export type PagoCuenta = "efectivo" | "tarjeta" | "qr";
// pendiente: nadie lo vio · en_camino: el admin lo atendió · listo: resuelto (sale del panel).
export type EstadoLlamado = "pendiente" | "en_camino" | "listo";

export interface Llamado {
  readonly version: 1;
  readonly id: string; // "L-12-cuenta-…"
  readonly mesa: number;
  readonly tipo: TipoLlamado;
  readonly pago?: PagoCuenta; // solo en "cuenta"
  readonly mensaje?: string; // solo en "mozo": "¿Qué necesitás?" (texto plano, ≤ 120)
  readonly creadoEn: string; // ISO
  readonly estado: EstadoLlamado;
  readonly atendidoEn?: string;
}

export const COOLDOWN_MS = 30_000;
export const MENSAJE_MAX = 120;

export const TIPOS_LLAMADO: readonly TipoLlamado[] = ["mozo", "cuenta", "agua", "servilletas", "cubiertos", "hielo"];
export const PEDIDOS_RAPIDOS: readonly TipoLlamado[] = ["agua", "servilletas", "cubiertos", "hielo"];
export const PAGOS_CUENTA: readonly PagoCuenta[] = ["efectivo", "tarjeta", "qr"];
const ESTADOS: readonly EstadoLlamado[] = ["pendiente", "en_camino", "listo"];

export const NOMBRE_TIPO: Readonly<Record<TipoLlamado, string>> = {
  mozo: "Mozo",
  cuenta: "Cuenta",
  agua: "Agua",
  servilletas: "Servilletas",
  cubiertos: "Cubiertos",
  hielo: "Hielo",
};

export const NOMBRE_PAGO: Readonly<Record<PagoCuenta, string>> = {
  efectivo: "efectivo",
  tarjeta: "tarjeta",
  qr: "QR",
};

const esTipo = (v: unknown): v is TipoLlamado => TIPOS_LLAMADO.includes(v as TipoLlamado);
const esPago = (v: unknown): v is PagoCuenta => PAGOS_CUENTA.includes(v as PagoCuenta);

// — Mensaje opcional del mozo —

// Texto plano: sin etiquetas HTML ni < > sueltos, sin caracteres de control y
// con los espacios juntados. No se corta (eso lo decide quien llama).
const normalizarMensaje = (texto: string): string =>
  texto
    .replace(/<[/!]?[a-zA-Z!][^>]*>/g, " ")
    .replace(/[<>]/g, " ")
    .replace(/[\u0000-\u001f\u007f]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

// Para el campo del panel: limpio y cortado en MENSAJE_MAX.
export const limpiarMensaje = (texto: string): string => normalizarMensaje(texto).slice(0, MENSAJE_MAX).trim();

const esMensajeValido = (tipo: unknown, mensaje: unknown): boolean =>
  mensaje === undefined ||
  (tipo === "mozo" &&
    typeof mensaje === "string" &&
    mensaje.length > 0 &&
    mensaje.length <= MENSAJE_MAX &&
    normalizarMensaje(mensaje) === mensaje);

// — Crear y validar —

export interface NuevoLlamado {
  readonly mesa: number;
  readonly tipo: TipoLlamado;
  readonly pago?: PagoCuenta;
  readonly mensaje?: string;
  readonly ahora: Date;
}

export type ErrorLlamado = "mesa" | "tipo" | "pago" | "mensaje";

export type ResultadoLlamado =
  | { readonly ok: true; readonly llamado: Llamado }
  | { readonly ok: false; readonly error: ErrorLlamado };

// La cuenta necesita forma de pago; el resto no la lleva.
const pagoValido = (tipo: TipoLlamado, pago: unknown): boolean =>
  tipo === "cuenta" ? esPago(pago) : pago === undefined;

export const crearLlamado = ({ mesa, tipo, pago, mensaje, ahora }: NuevoLlamado): ResultadoLlamado => {
  if (!esMesaValida(mesa)) return { ok: false, error: "mesa" };
  if (!esTipo(tipo)) return { ok: false, error: "tipo" };
  if (!pagoValido(tipo, pago)) return { ok: false, error: "pago" };
  // Vacío (o solo espacios/HTML) = sin mensaje; largo de más = error, no se corta en silencio.
  const texto = mensaje === undefined ? "" : normalizarMensaje(String(mensaje));
  if (texto !== "" && (tipo !== "mozo" || texto.length > MENSAJE_MAX)) return { ok: false, error: "mensaje" };
  const base = {
    version: 1 as const,
    id: `L-${mesa}-${tipo}-${ahora.getTime().toString(36)}`,
    mesa,
    tipo,
    creadoEn: ahora.toISOString(),
    estado: "pendiente" as const,
  };
  if (tipo === "cuenta") return { ok: true, llamado: { ...base, pago } };
  return { ok: true, llamado: texto !== "" ? { ...base, mensaje: texto } : base };
};

// localStorage se puede editar a mano: se valida todo lo leído.
export const esLlamado = (v: unknown): v is Llamado => {
  if (typeof v !== "object" || v === null) return false;
  const l = v as Record<string, unknown>;
  return (
    l.version === 1 &&
    typeof l.id === "string" &&
    typeof l.mesa === "number" &&
    esMesaValida(l.mesa) &&
    esTipo(l.tipo) &&
    pagoValido(l.tipo, l.pago) &&
    esMensajeValido(l.tipo, l.mensaje) &&
    typeof l.creadoEn === "string" &&
    ESTADOS.includes(l.estado as EstadoLlamado) &&
    (l.atendidoEn === undefined || typeof l.atendidoEn === "string")
  );
};

// — Reglas —

const mismaMesaYTipo = (l: Llamado, mesa: number, tipo: TipoLlamado): boolean => l.mesa === mesa && l.tipo === tipo;
const esActivo = (l: Llamado): boolean => l.estado !== "listo";
const ms = (iso: string): number => new Date(iso).getTime();

// Segundos que faltan para poder repetir ese llamado (0 = ya se puede). Cuenta
// también los resueltos: marcar "Listo" no habilita a spamear.
export const segundosDeEspera = (
  llamados: readonly Llamado[],
  mesa: number,
  tipo: TipoLlamado,
  ahora: Date
): number => {
  const ultimo = Math.max(-Infinity, ...llamados.filter((l) => mismaMesaYTipo(l, mesa, tipo)).map((l) => ms(l.creadoEn)));
  const restante = ultimo + COOLDOWN_MS - ahora.getTime();
  return restante > 0 ? Math.ceil(restante / 1000) : 0;
};

// Insistir no duplica: el nuevo reemplaza al activo del mismo tipo en esa mesa.
export const registrar = (llamados: readonly Llamado[], nuevo: Llamado): readonly Llamado[] => [
  ...llamados.filter((l) => !(esActivo(l) && mismaMesaYTipo(l, nuevo.mesa, nuevo.tipo))),
  nuevo,
];

export const atender = (llamado: Llamado, ahora: Date): Llamado =>
  llamado.estado === "pendiente" ? { ...llamado, estado: "en_camino", atendidoEn: ahora.toISOString() } : llamado;

// Los resueltos solo se guardan mientras dura su cooldown.
export const podar = (llamados: readonly Llamado[], ahora: Date): readonly Llamado[] =>
  llamados.filter((l) => esActivo(l) || ms(l.creadoEn) + COOLDOWN_MS > ahora.getTime());

// — Vistas —

// Para el panel: pendientes primero; dentro de cada grupo, el que espera hace más.
export const llamadosActivos = (llamados: readonly Llamado[]): readonly Llamado[] =>
  llamados
    .filter(esActivo)
    .sort((a, b) => {
      const prioridad = Number(a.estado !== "pendiente") - Number(b.estado !== "pendiente");
      return prioridad !== 0 ? prioridad : a.creadoEn.localeCompare(b.creadoEn);
    });

export const contarPendientes = (llamados: readonly Llamado[]): number =>
  llamados.filter((l) => l.estado === "pendiente").length;

export const ultimoDeMesa = (llamados: readonly Llamado[], mesa: number, tipo: TipoLlamado): Llamado | null =>
  llamados.find((l) => esActivo(l) && mismaMesaYTipo(l, mesa, tipo)) ?? null;

// — Textos —

export const textoTipo = (l: Llamado): string =>
  l.tipo === "cuenta" && l.pago ? `Cuenta · ${NOMBRE_PAGO[l.pago]}` : NOMBRE_TIPO[l.tipo];

// Tarjeta del admin: el mozo muestra lo que pidieron ("Mozo: “¿me traen otra salsa?”").
export const textoDetalle = (l: Llamado): string =>
  l.tipo === "mozo" && l.mensaje ? `${NOMBRE_TIPO.mozo}: “${l.mensaje}”` : textoTipo(l);

// aria-live del admin: siempre corto, sin el mensaje.
export const textoAnuncio = (l: Llamado): string => {
  switch (l.tipo) {
    case "mozo":
      return `Mesa ${l.mesa} llama al mozo`;
    case "cuenta":
      return `Mesa ${l.mesa} pide la cuenta`;
    default:
      return `Mesa ${l.mesa} pide ${NOMBRE_TIPO[l.tipo].toLowerCase()}`;
  }
};

const TEXTO_ESTADO: Readonly<Record<EstadoLlamado, string>> = {
  pendiente: "Avisamos al mozo",
  en_camino: "En camino",
  listo: "Listo",
};

export const textoEstadoCliente = (estado: EstadoLlamado): string => TEXTO_ESTADO[estado];

export const haceCuanto = (desdeIso: string, ahora: Date): string => {
  const minutos = Math.floor((ahora.getTime() - ms(desdeIso)) / 60_000);
  if (minutos < 1) return "recién";
  if (minutos < 60) return `hace ${minutos} min`;
  return `hace ${Math.floor(minutos / 60)} h`;
};
