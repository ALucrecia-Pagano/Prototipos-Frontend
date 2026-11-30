import { LOCAL } from "../data/local";
import {
  diasReservables,
  erroresReserva,
  franjasDisponibles,
  textoConfirmacion,
  type CampoReserva,
  type DatosReserva,
  type ErroresReserva,
} from "../domain/reservas";
import { icono } from "./iconos";
import { anunciar } from "./toast";

// Reserva de demo (E11). No guarda ni envía nada: valida inline (mismo patrón
// que el checkout) y muestra la confirmación dentro del panel. El formulario
// vive en <dialog id="panel-reserva">, que abren el botón "Reservar" del header
// y el enlace de "El local" (cualquier [data-abrir-reserva]).

const CAMPOS: readonly CampoReserva[] = ["dia", "hora", "personas", "nombre", "celular"];

const opcion = (valor: string, texto: string, elegido = false): string =>
  `<option value="${valor}"${elegido ? " selected" : ""}>${texto}</option>`;

export const montarReserva = (): void => {
  const form = document.querySelector<HTMLFormElement>("#reserva-form");
  const ok = document.querySelector<HTMLElement>("#reserva-ok");
  const okTexto = document.querySelector<HTMLElement>("#reserva-ok-texto");
  const okDetalle = document.querySelector<HTMLElement>("#reserva-ok-detalle");
  if (!form || !ok || !okTexto || !okDetalle) return;

  const control = (c: CampoReserva): HTMLInputElement | HTMLSelectElement =>
    form.elements.namedItem(c) as HTMLInputElement | HTMLSelectElement;
  const dia = control("dia") as HTMLSelectElement;
  const hora = control("hora") as HTMLSelectElement;
  const personas = control("personas") as HTMLSelectElement;
  let intento = false; // después del primer envío, los errores se corrigen en vivo

  const pintarHoras = (): void => {
    const previa = hora.value;
    const franjas = franjasDisponibles(dia.value, new Date());
    hora.innerHTML =
      opcion("", franjas.length ? "Elegí un horario" : "Primero el día") +
      franjas.map((f) => opcion(f, f, f === previa)).join("");
  };

  const pintarOpciones = (): void => {
    const previo = dia.value;
    dia.innerHTML =
      opcion("", "Elegí un día") +
      diasReservables(new Date())
        .map((d) => opcion(d.valor, d.texto, d.valor === previo))
        .join("");
    const { min, max } = LOCAL.reservas.personas;
    personas.innerHTML = Array.from({ length: max - min + 1 }, (_, i) => {
      const n = min + i;
      return opcion(String(n), n === 1 ? "1 persona" : `${n} personas`, n === 2);
    }).join("");
    pintarHoras();
  };

  const leer = (): DatosReserva => ({
    dia: dia.value,
    hora: hora.value,
    personas: personas.value,
    nombre: control("nombre").value,
    celular: control("celular").value,
  });

  const pintarErrores = (errores: ErroresReserva): void => {
    for (const c of CAMPOS) {
      const texto = errores[c] ?? "";
      const msg = form.querySelector<HTMLElement>(`#error-reserva-${c}`);
      if (msg) msg.innerHTML = texto ? `${icono("cancelado")}<span>${texto}</span>` : "";
      if (texto) control(c).setAttribute("aria-invalid", "true");
      else control(c).removeAttribute("aria-invalid");
    }
  };

  dia.addEventListener("change", pintarHoras);
  form.addEventListener("input", () => {
    if (intento) pintarErrores(erroresReserva(leer(), new Date()));
  });
  form.addEventListener("change", () => {
    if (intento) pintarErrores(erroresReserva(leer(), new Date()));
  });

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    intento = true;
    // Por si la página quedó abierta y "hoy" ya no tiene franjas.
    pintarOpciones();
    const datos = leer();
    const errores = erroresReserva(datos, new Date());
    pintarErrores(errores);
    const primero = CAMPOS.find((c) => errores[c]);
    if (primero) {
      control(primero).focus();
      anunciar(`Revisá la reserva: ${errores[primero]}`);
      return;
    }
    const cantidad = Number(datos.personas);
    okTexto.textContent = `${textoConfirmacion(datos)}.`;
    okDetalle.textContent = `Mesa para ${cantidad === 1 ? "1 persona" : `${cantidad} personas`} en ${LOCAL.direccion}. Recordá: es una demo, no se envió nada.`;
    form.hidden = true;
    ok.hidden = false;
    okTexto.focus();
  });

  document.querySelector("#reserva-otra")?.addEventListener("click", () => {
    form.reset();
    intento = false;
    pintarErrores({});
    pintarOpciones();
    ok.hidden = true;
    form.hidden = false;
    dia.focus();
  });

  pintarOpciones();
};

// Panel de reserva: mismo comportamiento que el drawer del carrito (<dialog>
// modal, foco atrapado, Escape o click en el fondo cierran y el foco vuelve a
// quien lo abrió).
export const montarPanelReserva = (): { abrir(origen?: HTMLElement | null): void } | null => {
  const dialogo = document.querySelector<HTMLDialogElement>("#panel-reserva");
  const titulo = dialogo?.querySelector<HTMLElement>("#reserva-titulo");
  if (!dialogo || !titulo) return null;
  let disparador: HTMLElement | null = null;

  const cerrar = (): void => {
    if (dialogo.open) dialogo.close();
  };

  const abrir = (origen?: HTMLElement | null): void => {
    if (dialogo.open) return;
    disparador = origen ?? (document.activeElement as HTMLElement | null);
    document.documentElement.classList.add("con-drawer");
    dialogo.showModal();
    titulo.focus();
  };

  dialogo.querySelector("[data-cerrar-reserva]")?.addEventListener("click", cerrar);
  dialogo.addEventListener("click", (e) => {
    if (e.target === dialogo) cerrar();
  });
  dialogo.addEventListener("close", () => {
    document.documentElement.classList.remove("con-drawer");
    const volverA = disparador;
    disparador = null;
    if (volverA?.isConnected) volverA.focus();
  });

  document.addEventListener("click", (e) => {
    const link = (e.target as Element).closest<HTMLElement>("[data-abrir-reserva]");
    if (!link) return;
    if (e instanceof MouseEvent && (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0)) return;
    e.preventDefault();
    abrir(link);
  });

  // Enlace directo (…/#reservar): abre el panel al llegar.
  if (window.location.hash === "#reservar") abrir(document.querySelector<HTMLElement>(".header__reservar"));

  return { abrir };
};
