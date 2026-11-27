// Anuncios para lectores de pantalla: UNA región aria-live="polite" por página
// (sección 5.2). El toast visual repite el texto para quien ve, pero va con
// aria-hidden para que el lector no lo lea dos veces.

const ID_REGION = "anuncios";
const DURACION_TOAST_MS = 3200;

// Con un <dialog> modal abierto (drawer, ficha) el resto de la página queda
// inerte y por debajo del top layer: ahí un toast no se vería ni se leería.
// Las regiones se mudan al diálogo abierto y vuelven a <body> cuando se cierra.
const ubicar = (region: HTMLElement): HTMLElement => {
  const dialogo = document.querySelector<HTMLDialogElement>("dialog[open]");
  const destino = dialogo ?? document.body;
  if (region.parentElement !== destino) {
    destino.append(region);
    dialogo?.addEventListener("close", () => document.body.append(region), { once: true });
  }
  return region;
};

const regionAnuncios = (): HTMLElement => {
  const existente = document.getElementById(ID_REGION);
  if (existente) return ubicar(existente);
  const region = document.createElement("div");
  region.id = ID_REGION;
  region.className = "visually-hidden";
  region.setAttribute("aria-live", "polite");
  region.setAttribute("aria-atomic", "true");
  return ubicar(region);
};

let pendiente: number | undefined;

// Vacía y vuelve a escribir en el siguiente ciclo: así un texto repetido
// ("Agregaste… 2 productos" dos veces seguidas) también se anuncia.
export const anunciar = (texto: string): void => {
  const region = regionAnuncios();
  window.clearTimeout(pendiente);
  region.textContent = "";
  pendiente = window.setTimeout(() => {
    region.textContent = texto;
  }, 60);
};

// La región visual no es aria-hidden: el texto de cada toast sí lo es (ya lo
// anuncia la región aria-live), pero su botón de acción ("Deshacer") tiene que
// poder alcanzarse con teclado y lector.
const regionToasts = (): HTMLElement => {
  const existente = document.querySelector<HTMLElement>(".toast-region");
  if (existente) return ubicar(existente);
  const region = document.createElement("div");
  region.className = "toast-region";
  return ubicar(region);
};

export interface AccionToast {
  readonly texto: string; // "Deshacer"
  readonly etiqueta?: string; // nombre accesible completo: "Deshacer: volver a agregar Agua"
  readonly alHacer: () => void;
}

const DURACION_CON_ACCION_MS = 6000;

// Aviso visual breve; con acción opcional (p. ej. "Deshacer" al quitar).
export const mostrarToast = (texto: string, accion?: AccionToast): void => {
  const toast = document.createElement("div");
  toast.className = "toast";
  const cuerpo = document.createElement("p");
  cuerpo.className = "toast__cuerpo";
  cuerpo.setAttribute("aria-hidden", "true");
  cuerpo.textContent = texto;
  toast.append(cuerpo);
  if (accion) {
    const boton = document.createElement("button");
    boton.type = "button";
    boton.className = "toast__accion";
    boton.textContent = accion.texto;
    if (accion.etiqueta) boton.setAttribute("aria-label", accion.etiqueta);
    boton.addEventListener("click", () => {
      toast.remove();
      accion.alHacer();
    });
    toast.append(boton);
  }
  regionToasts().append(toast);
  window.setTimeout(() => toast.remove(), accion ? DURACION_CON_ACCION_MS : DURACION_TOAST_MS);
};

// Lo habitual: anunciar y mostrar el mismo texto.
export const avisar = (texto: string, accion?: AccionToast): void => {
  anunciar(texto);
  mostrarToast(texto, accion);
};
