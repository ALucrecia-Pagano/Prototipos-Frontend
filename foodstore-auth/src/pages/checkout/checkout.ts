import { CATALOGO } from "../../data/catalogo";
import { LOCAL } from "../../data/local";
import {
  FORMULARIO_VACIO,
  MODOS,
  PAGOS,
  armarEntrega,
  decidirConfirmacion,
  formularioInicial,
  horaRetiroEstimada,
  type FormularioCheckout,
} from "../../domain/checkout";
import { formatearARS } from "../../domain/dinero";
import { erroresEntrega, mesasDisponibles, type CampoEntrega, type ErroresEntrega } from "../../domain/entrega";
import { crearPedido } from "../../domain/pedido";
import { conVolver } from "../../domain/rutas";
import { nombreGuardado, nombreVisible, textoBienvenida } from "../../domain/sesion";
import { guardarBorrador, leerBorrador, olvidarBorrador } from "../../store/borrador";
import { carrito, pedidos, sesion } from "../../store/instancias";
import { mesaActiva, olvidarMesa } from "../../store/mesa";
import type { MetodoPago, ModoEntrega } from "../../types/Pedido";
import { conectarLineas, detallesDe, lineasHtml, totalesHtml } from "../../ui/lineasCarrito";
import { avisar } from "../../ui/toast";
import { getSession, tomarBienvenida } from "../../utils/localStorage";
import { navigate, RUTAS } from "../../utils/navigate";

// Checkout real (E5). La lógica vive en el dominio y los stores: acá se lee el
// formulario, se pinta y se conectan los eventos.

const $ = <T extends HTMLElement>(sel: string): T | null => document.querySelector<T>(sel);

const form = $<HTMLFormElement>("#form-checkout");
const vacio = $<HTMLElement>("#co-vacio");
const lineas = $<HTMLElement>("#lineas");
const totales = $<HTMLElement>("#totales");
const anuncioTotal = $<HTMLElement>("#anuncio-total");
const confirmarTotal = $<HTMLElement>("#confirmar-total");
const aviso = $<HTMLElement>("#aviso");
const titulo = $<HTMLElement>("#co-titulo");
const resumenTitulo = $<HTMLElement>("#resumen-titulo");
const dialogoCancelar = $<HTMLDialogElement>("#dialogo-cancelar");
const mesaFija = $<HTMLElement>("#mesa-fija");
const campoMesa = $<HTMLElement>("#campo-mesa");
const infoRetiro = $<HTMLElement>("#info-retiro");
const notaRestante = $<HTMLElement>("#nota-restante");

// — Enlaces y sesión —
const sesionActual = getSession();
$<HTMLAnchorElement>("#link-marca")?.setAttribute("href", RUTAS.landing);
for (const sel of ["#link-volver", "#seguir", "#ver-carta"]) $<HTMLAnchorElement>(sel)?.setAttribute("href", RUTAS.carta);

const estadoSesion = $<HTMLElement>("#estado-sesion");
if (estadoSesion) {
  estadoSesion.innerHTML = "";
  if (sesionActual) {
    estadoSesion.textContent = `Hola, ${nombreVisible(sesionActual.email)}`;
  } else {
    const a = document.createElement("a");
    a.href = conVolver(RUTAS.login, "checkout");
    a.textContent = "Ingresar";
    estadoSesion.append("¿Ya tenés cuenta? ", a);
  }
}

const bienvenida = tomarBienvenida();
if (bienvenida && sesionActual) avisar(textoBienvenida(bienvenida));

const mostrarAviso = (texto: string): void => {
  if (!aviso) return;
  aviso.textContent = texto;
  aviso.hidden = texto === "";
};

// — Formulario ↔ datos —

const zona = $<HTMLSelectElement>("#zona");
if (zona) {
  zona.innerHTML =
    `<option value="">Elegí tu zona</option>` +
    LOCAL.zonas.map((z) => `<option value="${z.id}">${z.nombre}</option>`).join("");
}

// Sin QR la mesa se elige de la lista (1 a 12); con QR queda fija como "Mesa N".
const selectMesa = $<HTMLSelectElement>("#mesa");
if (selectMesa) {
  selectMesa.innerHTML =
    `<option value="">Elegí tu mesa</option>` +
    mesasDisponibles().map((n) => `<option value="${n}">Mesa ${n}</option>`).join("");
}

const campo = (nombre: string): HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement | null =>
  form?.elements.namedItem(nombre) as HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement | null;

const radioMarcado = (nombre: string): string =>
  form?.querySelector<HTMLInputElement>(`input[name="${nombre}"]:checked`)?.value ?? "";

const leerFormularioDom = (): FormularioCheckout => {
  const texto = (n: string): string => campo(n)?.value ?? "";
  const modo = radioMarcado("modo");
  const pago = radioMarcado("pago");
  return {
    modo: (MODOS as readonly string[]).includes(modo) ? (modo as ModoEntrega) : FORMULARIO_VACIO.modo,
    nombre: texto("nombre"),
    telefono: texto("telefono"),
    direccion: texto("direccion"),
    referencia: texto("referencia"),
    zona: texto("zona"),
    mesa: texto("mesa"),
    pago: (PAGOS as readonly string[]).includes(pago) ? (pago as MetodoPago) : FORMULARIO_VACIO.pago,
    nota: texto("nota"),
  };
};

const escribirFormularioDom = (f: FormularioCheckout): void => {
  for (const n of ["nombre", "telefono", "direccion", "referencia", "zona", "mesa", "nota"] as const) {
    const el = campo(n);
    if (el) el.value = f[n];
  }
  const marcar = (nombre: string, valor: string): void => {
    const r = form?.querySelector<HTMLInputElement>(`input[name="${nombre}"][value="${valor}"]`);
    if (r) r.checked = true;
  };
  marcar("modo", f.modo);
  marcar("pago", f.pago);
};

// — Mesa del QR simulado (D19) —
let mesaQr = mesaActiva(window.location.search, sesion);

// — Modo: muestra solo los campos que corresponden —
const modoActual = (): ModoEntrega => leerFormularioDom().modo;

// Con mesa del QR se muestra "Mesa N" fija; si no, el campo para escribirla.
const pintarMesa = (): void => {
  const local = modoActual() === "local";
  const fija = mesaQr !== null;
  if (mesaFija) {
    mesaFija.hidden = !local || !fija;
    mesaFija.textContent = fija ? `Mesa ${mesaQr}` : "";
  }
  if (campoMesa) campoMesa.hidden = !local || fija;
};

const pintarModo = (): void => {
  const modo = modoActual();
  form?.querySelectorAll<HTMLElement>("[data-solo]").forEach((el) => {
    const visible = (el.dataset.solo ?? "").split(" ").includes(modo);
    el.hidden = !visible;
  });
  if (infoRetiro) {
    infoRetiro.textContent = `Retirás en ${LOCAL.direccion}. Lo tenemos listo a las ${horaRetiroEstimada(new Date())} aprox.`;
  }
  pintarMesa();
};

// — Resumen y totales —
let ultimoTotal: number | null = null;
const { restaurarFoco } = conectarLineas(lineas ?? document.body, () => resumenTitulo);

const pintarResumen = (): void => {
  const detalles = detallesDe(carrito.estado().items);
  const hayItems = detalles.length > 0;
  if (form) form.hidden = !hayItems;
  if (vacio) vacio.hidden = hayItems;
  if (!hayItems) {
    // Si se vació desde el resumen, el foco estaba en un control que ya no se
    // ve: va al título de la página (no en la primera pintada).
    const activo = document.activeElement;
    if (ultimoTotal !== null && (activo === document.body || (activo && form?.contains(activo)))) titulo?.focus();
    ultimoTotal = null;
    return;
  }
  const modo = modoActual();
  const resumen = carrito.resumen(modo);
  if (lineas) lineas.innerHTML = lineasHtml(detalles);
  if (totales) totales.innerHTML = totalesHtml(resumen, modo);
  if (confirmarTotal) confirmarTotal.textContent = formatearARS(resumen.total);
  // aria-live: solo cuando el total cambia (no en la primera pintada)
  if (ultimoTotal !== null && ultimoTotal !== resumen.total && anuncioTotal) {
    anuncioTotal.textContent = `Total del pedido: ${formatearARS(resumen.total)}`;
  }
  ultimoTotal = resumen.total;
  restaurarFoco();
};

// — Validación inline —
const CAMPOS: readonly CampoEntrega[] = ["nombre", "telefono", "direccion", "zona", "mesa"];
let intentoConfirmar = false;

const pintarErrores = (errores: ErroresEntrega): void => {
  for (const c of CAMPOS) {
    const el = campo(c);
    const msg = $<HTMLElement>(`#error-${c}`);
    const texto = errores[c] ?? "";
    if (msg) msg.textContent = texto;
    if (el) {
      if (texto) el.setAttribute("aria-invalid", "true");
      else el.removeAttribute("aria-invalid");
    }
  }
};

const validar = (): ErroresEntrega => erroresEntrega(armarEntrega(leerFormularioDom()));

// — Eventos del formulario —
const notaActualizada = (): void => {
  const nota = campo("nota");
  if (nota && notaRestante) notaRestante.textContent = String(200 - nota.value.length);
};

form?.addEventListener("input", () => {
  guardarBorrador(sesion, leerFormularioDom());
  notaActualizada();
  if (intentoConfirmar) pintarErrores(validar());
});

form?.addEventListener("change", (e) => {
  const objetivo = e.target as HTMLInputElement;
  if (objetivo.name === "modo") {
    // Cambiar de modo descarta la mesa del QR: la persona eligió otra cosa.
    if (objetivo.value !== "local" && mesaQr !== null) {
      const mesa = campo("mesa");
      if (mesa && !mesa.value) mesa.value = String(mesaQr);
      olvidarMesa(sesion);
      mesaQr = null;
    }
    pintarModo();
    pintarResumen();
  }
  guardarBorrador(sesion, leerFormularioDom());
  if (intentoConfirmar) pintarErrores(validar());
});

form?.addEventListener("submit", (e) => {
  e.preventDefault();
  mostrarAviso("");
  intentoConfirmar = true;
  const errores = validar();
  pintarErrores(errores);
  const primero = CAMPOS.find((c) => errores[c]);
  if (primero) {
    campo(primero)?.focus();
    return;
  }

  const datos = leerFormularioDom();
  guardarBorrador(sesion, datos);
  const actual = getSession();
  switch (decidirConfirmacion(actual)) {
    case "login":
      // El borrador y el carrito quedan intactos; al volver se confirma de nuevo (D7).
      navigate(conVolver(RUTAS.login, "checkout"));
      return;
    case "admin":
      mostrarAviso("Para pedir, ingresá con una cuenta de cliente.");
      return;
    case "confirmar": {
      if (!actual) return;
      const id = pedidos.reservarId();
      const r = crearPedido({
        id,
        items: carrito.estado().items,
        catalogo: CATALOGO,
        entrega: armarEntrega(datos),
        pago: datos.pago,
        clienteEmail: actual.email,
        ahora: new Date(),
        nota: datos.nota,
      });
      if (!r.ok) {
        mostrarAviso(
          r.error === "carrito-vacio" ? "Tu pedido está vacío." : "Revisá los datos de entrega."
        );
        return;
      }
      pedidos.agregar(r.pedido);
      carrito.vaciar();
      olvidarBorrador(sesion);
      olvidarMesa(sesion);
      navigate(RUTAS.seguimiento(r.pedido.id));
    }
  }
});

// — Cancelar pedido (diálogo propio) —
let disparadorCancelar: HTMLElement | null = null;
$<HTMLButtonElement>("#cancelar")?.addEventListener("click", (e) => {
  disparadorCancelar = e.currentTarget as HTMLElement;
  dialogoCancelar?.showModal();
});
dialogoCancelar?.querySelector("[data-cancelar-no]")?.addEventListener("click", () => dialogoCancelar.close());
dialogoCancelar?.addEventListener("click", (e) => {
  if (e.target === dialogoCancelar) dialogoCancelar.close();
});
dialogoCancelar?.addEventListener("close", () => {
  if (disparadorCancelar?.isConnected) disparadorCancelar.focus();
  disparadorCancelar = null;
});
dialogoCancelar?.querySelector("[data-cancelar-si]")?.addEventListener("click", () => {
  carrito.vaciar();
  olvidarBorrador(sesion);
  olvidarMesa(sesion);
  navigate(RUTAS.carta);
});

// — Arranque —
escribirFormularioDom(
  formularioInicial({
    borrador: leerBorrador(sesion),
    mesa: mesaQr,
    nombreCuenta: sesionActual ? nombreGuardado(sesionActual) : null,
  })
);
notaActualizada();
pintarModo();
pintarResumen();
if (sesionActual && decidirConfirmacion(sesionActual) === "admin") {
  mostrarAviso("Estás con la cuenta de admin: para pedir, ingresá con una cuenta de cliente.");
}
carrito.suscribir(() => pintarResumen());
