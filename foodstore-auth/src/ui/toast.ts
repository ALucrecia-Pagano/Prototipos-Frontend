// Anuncios para lectores de pantalla: UNA región aria-live="polite" por página
// (sección 5.2). El toast visual repite el texto para quien ve, pero va con
// aria-hidden para que el lector no lo lea dos veces.

const ID_REGION = "anuncios";
const DURACION_TOAST_MS = 3200;

const regionAnuncios = (): HTMLElement => {
  const existente = document.getElementById(ID_REGION);
  if (existente) return existente;
  const region = document.createElement("div");
  region.id = ID_REGION;
  region.className = "visually-hidden";
  region.setAttribute("aria-live", "polite");
  region.setAttribute("aria-atomic", "true");
  document.body.append(region);
  return region;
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

const regionToasts = (): HTMLElement => {
  const existente = document.querySelector<HTMLElement>(".toast-region");
  if (existente) return existente;
  const region = document.createElement("div");
  region.className = "toast-region";
  region.setAttribute("aria-hidden", "true");
  document.body.append(region);
  return region;
};

// Aviso visual breve (sin acciones en E4).
export const mostrarToast = (texto: string): void => {
  const toast = document.createElement("div");
  toast.className = "toast";
  const cuerpo = document.createElement("p");
  cuerpo.className = "toast__cuerpo";
  cuerpo.textContent = texto;
  toast.append(cuerpo);
  regionToasts().append(toast);
  window.setTimeout(() => toast.remove(), DURACION_TOAST_MS);
};

// Lo habitual: anunciar y mostrar el mismo texto.
export const avisar = (texto: string): void => {
  anunciar(texto);
  mostrarToast(texto);
};
