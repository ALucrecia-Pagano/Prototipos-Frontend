// Anuncios para lectores de pantalla: UNA región aria-live="polite" por página
// (sección 5.2). El toast visual repite el texto para quien ve, pero va con
// aria-hidden para que el lector no lo lea dos veces.

const ID_REGION = "anuncios";
const DURACION_TOAST_MS = 3200;

// Con un <dialog> modal abierto (drawer, ficha, mesa) el resto de la página
// queda inerte y por debajo del top layer: ahí un toast no se vería ni se
// leería. Las regiones viven en el último diálogo abierto (el de más arriba) o
// en <body>, y se mudan también cuando un diálogo se abre o se cierra con un
// toast ya visible: si no, el toast quedaba detrás del drawer, asomando cortado
// por su borde izquierdo y con "Deshacer" inalcanzable.
const destinoActual = (): HTMLElement => {
  const abiertos = document.querySelectorAll<HTMLDialogElement>("dialog[open]");
  return abiertos[abiertos.length - 1] ?? document.body;
};

const regionesExistentes = (): HTMLElement[] =>
  [document.getElementById(ID_REGION), document.querySelector<HTMLElement>(".toast-region")].filter(
    (r): r is HTMLElement => r !== null
  );

const ubicar = (region: HTMLElement): HTMLElement => {
  const destino = destinoActual();
  if (region.parentElement !== destino) destino.append(region);
  return region;
};

let observando = false;

// Un solo observador por página, a partir del primer aviso.
const seguirDialogos = (): void => {
  if (observando) return;
  observando = true;
  new MutationObserver(() => {
    for (const region of regionesExistentes()) ubicar(region);
  }).observe(document.body, { subtree: true, attributes: true, attributeFilter: ["open"] });
};

const regionAnuncios = (): HTMLElement => {
  seguirDialogos();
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
  seguirDialogos();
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
