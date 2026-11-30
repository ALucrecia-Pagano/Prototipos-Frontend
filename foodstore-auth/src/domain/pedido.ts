import type { ItemCarrito, NuevoItem } from "../types/Carrito";
import type {
  CambioEstado,
  Entrega,
  EstadoPedido,
  LineaPedido,
  MetodoPago,
  ModoEntrega,
  Pedido,
} from "../types/Pedido";
import type { Producto } from "../types/Producto";
import { calcularEnvio, crearLineaId, detallarItem } from "./carrito";
import { validarEntrega } from "./entrega";

// — Máquina de estados —
// recibido → en_plancha → en_camino → entregado; cualquiera no final → cancelado.

const SIGUIENTE: Readonly<Record<EstadoPedido, EstadoPedido | null>> = {
  recibido: "en_plancha",
  en_plancha: "en_camino",
  en_camino: "entregado",
  entregado: null,
  cancelado: null,
};

export const esFinal = (estado: EstadoPedido): boolean =>
  estado === "entregado" || estado === "cancelado";

export const siguienteEstado = (estado: EstadoPedido): EstadoPedido | null =>
  SIGUIENTE[estado];

export const transicionesPosibles = (desde: EstadoPedido): EstadoPedido[] => {
  const siguiente = SIGUIENTE[desde];
  return siguiente === null ? [] : [siguiente, "cancelado"];
};

export const puedeTransicionar = (desde: EstadoPedido, hacia: EstadoPedido): boolean =>
  transicionesPosibles(desde).includes(hacia);

// D19: un solo lugar para el texto de cada estado según el modo de entrega.
// Solo cambian los textos visibles: el modelo de estados es el mismo.
const ETIQUETA_EN_CAMINO: Readonly<Record<ModoEntrega, string>> = {
  delivery: "En camino",
  retiro: "Listo para retirar",
  local: "En camino a tu mesa",
};

const ETIQUETA_ENTREGADO: Readonly<Record<ModoEntrega, string>> = {
  delivery: "Entregado",
  retiro: "Retirado",
  local: "En tu mesa",
};

export const etiquetaEstado = (estado: EstadoPedido, modo: ModoEntrega): string => {
  switch (estado) {
    case "recibido":
      return "Recibido";
    case "en_plancha":
      return "En la plancha";
    case "en_camino":
      return ETIQUETA_EN_CAMINO[modo];
    case "entregado":
      return ETIQUETA_ENTREGADO[modo];
    case "cancelado":
      return "Cancelado";
  }
};

// — Simulación (D8) —
// Duración de cada paso: acumulado desde un pedido nuevo = 6 s / 15 s / 30 s.
export const DURACION_PASO_MS: Readonly<Record<"recibido" | "en_plancha" | "en_camino", number>> = {
  recibido: 6_000,
  en_plancha: 9_000,
  en_camino: 15_000,
};

// Estado que se ve ahora: avanza desde simulacion.estadoInicial según el tiempo
// transcurrido. Sin simulación (la apagó el admin) o en un final, el guardado.
export const estadoVisible = (pedido: Pedido, ahora: Date): EstadoPedido => {
  const { simulacion } = pedido;
  if (simulacion === null || esFinal(pedido.estado)) return pedido.estado;

  const desde = Date.parse(simulacion.desde);
  let restante = Number.isNaN(desde) ? 0 : Math.max(0, ahora.getTime() - desde);
  let estado = simulacion.estadoInicial;
  while (estado === "recibido" || estado === "en_plancha" || estado === "en_camino") {
    const duracion = DURACION_PASO_MS[estado];
    if (restante < duracion) break;
    restante -= duracion;
    estado = SIGUIENTE[estado] ?? estado;
  }
  return estado;
};

const registrar = (
  pedido: Pedido,
  estado: EstadoPedido,
  ahora: Date,
  por: CambioEstado["por"]
): Pick<Pedido, "estado" | "historial"> => ({
  estado,
  historial: [...pedido.historial, { estado, en: ahora.toISOString(), por }],
});

// "Adelantar (demo)": del estado visible al siguiente; el reloj sigue desde ahí
// con los mismos tiempos. Si el admin apagó la simulación, no se vuelve a encender.
export const adelantar = (pedido: Pedido, ahora: Date): Pedido => {
  const siguiente = SIGUIENTE[estadoVisible(pedido, ahora)];
  if (siguiente === null) return pedido;
  return {
    ...pedido,
    ...registrar(pedido, siguiente, ahora, "demo"),
    simulacion:
      pedido.simulacion === null
        ? null
        : { desde: ahora.toISOString(), estadoInicial: siguiente },
  };
};

// Cambio manual del admin: se valida contra el estado visible (lo que ve en el
// panel) y apaga la simulación. Transición inválida → null.
export const cambiarEstado = (
  pedido: Pedido,
  nuevo: EstadoPedido,
  ahora: Date
): Pedido | null => {
  if (!puedeTransicionar(estadoVisible(pedido, ahora), nuevo)) return null;
  return { ...pedido, ...registrar(pedido, nuevo, ahora, "admin"), simulacion: null };
};

// — Numeración —
export const SECUENCIA_INICIAL = 1000;
const PREFIJO_ID = "FS-";

export const siguienteId = (ultimo: number): { secuencia: number; id: string } => {
  const base =
    Number.isInteger(ultimo) && ultimo >= SECUENCIA_INICIAL ? ultimo : SECUENCIA_INICIAL;
  const secuencia = base + 1;
  return { secuencia, id: `${PREFIJO_ID}${secuencia}` };
};

// — Crear pedido —
export interface DatosPedido {
  readonly id: string;
  readonly items: readonly ItemCarrito[];
  readonly catalogo: readonly Producto[];
  readonly entrega: Entrega;
  readonly pago: MetodoPago;
  readonly clienteEmail: string;
  readonly ahora: Date;
  readonly nota?: string; // para la cocina
}

export const NOTA_PEDIDO_MAXIMA = 200;

const textoOpcional = (valor: string | undefined, maximo = Infinity): string | undefined => {
  const limpio = valor?.trim().slice(0, maximo).trim();
  return limpio ? limpio : undefined;
};

export type ResultadoPedido =
  | { readonly ok: true; readonly pedido: Pedido }
  | { readonly ok: false; readonly error: "carrito-vacio" | "entrega-invalida" };

const limpiarEntrega = (entrega: Entrega): Entrega => {
  switch (entrega.modo) {
    case "delivery": {
      const referencia = textoOpcional(entrega.referencia);
      return {
        modo: "delivery",
        nombre: entrega.nombre.trim(),
        telefono: entrega.telefono.trim(),
        direccion: entrega.direccion.trim(),
        zona: entrega.zona,
        ...(referencia ? { referencia } : {}),
      };
    }
    case "retiro":
      return { modo: "retiro", nombre: entrega.nombre.trim(), telefono: entrega.telefono.trim() };
    case "local":
      return { modo: "local", nombre: entrega.nombre.trim(), mesa: entrega.mesa };
  }
};

export const crearPedido = (datos: DatosPedido): ResultadoPedido => {
  const lineas: LineaPedido[] = [];
  for (const item of datos.items) {
    const detalle = detallarItem(item, datos.catalogo);
    if (!detalle) continue;
    lineas.push({
      productoId: item.productoId,
      tamanioId: item.tamanioId,
      extrasIds: [...item.extrasIds],
      nombre: detalle.producto.nombre,
      tamanio: detalle.tamanio.nombre,
      extras: detalle.extras.map((e) => e.nombre),
      precioUnitario: detalle.precioUnitario,
      cantidad: item.cantidad,
      ...(item.nota ? { nota: item.nota } : {}),
    });
  }
  if (lineas.length === 0) return { ok: false, error: "carrito-vacio" };

  const entrega = limpiarEntrega(datos.entrega);
  if (!validarEntrega(entrega)) return { ok: false, error: "entrega-invalida" };

  const subtotal = lineas.reduce((suma, l) => suma + l.precioUnitario * l.cantidad, 0);
  const envio = calcularEnvio(subtotal, entrega.modo);
  const en = datos.ahora.toISOString();
  const nota = textoOpcional(datos.nota, NOTA_PEDIDO_MAXIMA);

  return {
    ok: true,
    pedido: {
      version: 1,
      id: datos.id,
      clienteEmail: datos.clienteEmail.trim().toLowerCase(),
      creadoEn: en,
      lineas,
      subtotal,
      envio,
      total: subtotal + envio,
      entrega,
      pago: datos.pago,
      ...(nota ? { nota } : {}),
      estado: "recibido",
      historial: [{ estado: "recibido", en, por: "sistema" }],
      simulacion: { desde: en, estadoInicial: "recibido" },
    },
  };
};

// — Repetir pedido (D20) —
// Arma los ítems para el carrito desde los ids de cada línea. No lleva precios:
// el carrito los calcula del catálogo actual. Lo que ya no existe va a `descartadas`.
export const repetirPedido = (
  pedido: Pedido,
  catalogo: readonly Producto[]
): { items: NuevoItem[]; descartadas: LineaPedido[] } => {
  const items: NuevoItem[] = [];
  const descartadas: LineaPedido[] = [];
  for (const linea of pedido.lineas) {
    const item: NuevoItem = {
      productoId: linea.productoId,
      tamanioId: linea.tamanioId,
      extrasIds: [...linea.extrasIds],
      cantidad: linea.cantidad,
      ...(linea.nota ? { nota: linea.nota } : {}),
    };
    const vigente = detallarItem(
      { ...item, lineaId: crearLineaId(item.productoId, item.tamanioId, item.extrasIds) },
      catalogo
    );
    if (vigente) items.push(item);
    else descartadas.push(linea);
  }
  return { items, descartadas };
};
