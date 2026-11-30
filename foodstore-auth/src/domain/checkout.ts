import { LOCAL } from "../data/local";
import type { SessionUser } from "../types/IUser";
import type { Entrega, MetodoPago, ModoEntrega } from "../types/Pedido";
import { Rol } from "../types/Rol";
import { formatearARS } from "./dinero";

// Lógica pura del checkout y del drawer (E5): qué se arma con el formulario,
// qué hacer al confirmar y los textos que dependen de los totales. La UI solo
// lee el DOM, llama a estas funciones y pinta.

// Lo que tiene el formulario tal cual (todo texto; la mesa se escribe).
export interface FormularioCheckout {
  readonly modo: ModoEntrega;
  readonly nombre: string;
  readonly telefono: string;
  readonly direccion: string;
  readonly referencia: string;
  readonly zona: string;
  readonly mesa: string;
  readonly pago: MetodoPago;
  readonly nota: string;
}

export const MODOS: readonly ModoEntrega[] = ["delivery", "retiro", "local"];
export const PAGOS: readonly MetodoPago[] = ["efectivo", "tarjeta", "transferencia"];

export const FORMULARIO_VACIO: FormularioCheckout = {
  modo: "delivery",
  nombre: "",
  telefono: "",
  direccion: "",
  referencia: "",
  zona: "",
  mesa: "",
  pago: "efectivo",
  nota: "",
};

const ENTERO_ESTRICTO = /^[1-9][0-9]*$/;

// Formulario → Entrega del dominio (lo valida `erroresEntrega` / `crearPedido`).
export const armarEntrega = (f: FormularioCheckout): Entrega => {
  switch (f.modo) {
    case "delivery": {
      const referencia = f.referencia.trim();
      return {
        modo: "delivery",
        nombre: f.nombre,
        telefono: f.telefono,
        direccion: f.direccion,
        zona: f.zona,
        ...(referencia ? { referencia } : {}),
      };
    }
    case "retiro":
      return { modo: "retiro", nombre: f.nombre, telefono: f.telefono };
    case "local": {
      const mesa = f.mesa.trim();
      return { modo: "local", nombre: f.nombre, mesa: ENTERO_ESTRICTO.test(mesa) ? Number(mesa) : Number.NaN };
    }
  }
};

export type DecisionConfirmacion = "login" | "admin" | "confirmar";

// Sin sesión → login (con borrador y vuelta al checkout); el admin no compra.
export const decidirConfirmacion = (sesion: SessionUser | null): DecisionConfirmacion => {
  if (!sesion) return "login";
  return sesion.role === Rol.ADMIN ? "admin" : "confirmar";
};

// Borrador leído de sessionStorage: valida modo y pago; los campos de texto que
// falten quedan vacíos, pero uno que no sea texto invalida todo.
export const leerFormulario = (valor: unknown): FormularioCheckout | null => {
  if (typeof valor !== "object" || valor === null) return null;
  const v = valor as Record<string, unknown>;
  if (!MODOS.includes(v.modo as ModoEntrega) || !PAGOS.includes(v.pago as MetodoPago)) return null;
  const textos = ["nombre", "telefono", "direccion", "referencia", "zona", "mesa", "nota"] as const;
  const leido: Record<string, string> = {};
  for (const campo of textos) {
    const x = v[campo];
    if (x === undefined) leido[campo] = "";
    else if (typeof x === "string") leido[campo] = x;
    else return null;
  }
  return { ...(leido as Omit<FormularioCheckout, "modo" | "pago">), modo: v.modo as ModoEntrega, pago: v.pago as MetodoPago };
};

export interface DatosIniciales {
  readonly borrador: FormularioCheckout | null;
  readonly mesa: number | null; // mesa activa del QR simulado (D19)
  readonly nombreCuenta: string | null; // solo un nombre real guardado (nunca derivado del email)
}

// Con mesa activa el checkout arranca en modo local con esa mesa (D19).
export const formularioInicial = ({ borrador, mesa, nombreCuenta }: DatosIniciales): FormularioCheckout => {
  const base = borrador ?? FORMULARIO_VACIO;
  const nombre = base.nombre.trim() ? base.nombre : (nombreCuenta ?? "");
  const conNombre = { ...base, nombre };
  return mesa !== null ? { ...conNombre, modo: "local", mesa: String(mesa) } : conNombre;
};

// — Textos de envío (drawer y checkout) —

export const textoEnvio = (envio: number, modo: ModoEntrega): string => {
  if (modo !== "delivery") return "Sin envío";
  return envio === 0 ? "Gratis" : formatearARS(envio);
};

export const textoFaltaEnvio = (falta: number, subtotal: number, modo: ModoEntrega): string | null => {
  if (modo !== "delivery" || subtotal === 0) return null;
  return falta > 0 ? `Te faltan ${formatearARS(falta)} para el envío gratis` : "¡Tenés envío gratis!";
};

export const progresoEnvioGratis = (subtotal: number): number =>
  Math.min(1, Math.max(0, subtotal / LOCAL.envio.gratisDesde));

// — Retiro: hora estimada (ahora + 30 min, redondeada hacia arriba a 5 min) —

const DEMORA_RETIRO_MIN = 30;
const dos = (n: number): string => String(n).padStart(2, "0");

export const horaRetiroEstimada = (ahora: Date): string => {
  const ms5 = 5 * 60 * 1000;
  const lista = new Date(Math.ceil((ahora.getTime() + DEMORA_RETIRO_MIN * 60 * 1000) / ms5) * ms5);
  return `${dos(lista.getHours())}:${dos(lista.getMinutes())}`;
};

// — Nombres accesibles de los controles de cada línea —

export interface EtiquetasLinea {
  readonly sumar: string;
  readonly restar: string;
  readonly quitar: string;
  readonly cantidad: string;
}

export const etiquetasLinea = (nombre: string, cantidad: number): EtiquetasLinea => ({
  sumar: `Sumar una ${nombre}`,
  restar: `Restar una ${nombre}`,
  quitar: `Quitar ${nombre} del pedido`,
  cantidad: `${cantidad} ${cantidad === 1 ? "unidad" : "unidades"} de ${nombre}`,
});
