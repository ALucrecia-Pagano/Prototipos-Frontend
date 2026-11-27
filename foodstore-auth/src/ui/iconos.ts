export type NombreIcono =
  | "carrito"
  | "mas"
  | "menos"
  | "cerrar"
  | "flecha-derecha"
  | "flecha-izquierda"
  | "check"
  | "menu"
  | "usuario"
  | "reloj"
  | "ubicacion"
  | "moto"
  | "plancha"
  | "recibido"
  | "entregado"
  | "cancelado"
  | "gluten"
  | "lacteos"
  | "huevo"
  | "picante"
  | "veggie"
  | "vegana"
  | "campana"
  | "cuenta";

const envolverSvg = (contenido: string, clase?: string): string => {
  const attrClase = clase ? ` class="${clase.replace(/"/g, "&quot;")}"` : "";
  return `<svg xmlns="http://www.w3.org/2000/svg"${attrClase} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${contenido}</svg>`;
};

const TRAZOS: Record<NombreIcono, string> = {
  carrito:
    '<path d="M3.5 4.5h2.4l1.9 9.2a1.5 1.5 0 0 0 1.47 1.2h7.9a1.5 1.5 0 0 0 1.45-1.12L20.5 7.5H6.3"/><circle cx="9.5" cy="19" r="1.4"/><circle cx="17" cy="19" r="1.4"/>',
  mas: '<path d="M12 5v14M5 12h14"/>',
  menos: '<path d="M5 12h14"/>',
  cerrar: '<path d="M6 6l12 12M18 6L6 18"/>',
  "flecha-derecha": '<path d="M4.5 12h15M13.5 6l6 6-6 6"/>',
  "flecha-izquierda": '<path d="M19.5 12h-15M10.5 6l-6 6 6 6"/>',
  check: '<path d="M4.5 12.5l5 5 10-11"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  usuario:
    '<circle cx="12" cy="8.2" r="3.6"/><path d="M5 19.5c1.5-3.2 4.1-4.8 7-4.8s5.5 1.6 7 4.8"/>',
  reloj: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3.2 2"/>',
  ubicacion:
    '<path d="M12 21s6.5-5.7 6.5-11a6.5 6.5 0 1 0-13 0c0 5.3 6.5 11 6.5 11z"/><circle cx="12" cy="10" r="2.3"/>',
  moto:
    '<circle cx="6.2" cy="17.2" r="2.8"/><circle cx="18" cy="17.2" r="2.8"/><path d="M9 17.2h4.2l2.1-5.2h-4.5L9.2 9.5H6.5"/><path d="M14.2 8.5h2.6l2.2 5.7"/><path d="M3.5 12.5h3.8"/>',
  plancha:
    '<path d="M12.3 3.5c.6 2.7-1.5 4.4-1.2 6.6.2 1.4 1.5 2.2 2.4 1.1.5-.6.7-1.6.6-2.5 2.4 1.5 3.9 4.1 3.9 6.7a6 6 0 0 1-12 0c0-3.1 2-5.4 3.8-7.4 1-.9 1.9-2.5 2.5-4.5z"/>',
  recibido:
    '<rect x="5" y="4" width="14" height="16.5" rx="2"/><path d="M9 4v2h6V4"/><path d="M8.5 11.5h7M8.5 15.2h4.5"/>',
  entregado:
    '<circle cx="12" cy="12" r="8.5"/><path d="M8.3 12.3l2.5 2.6 5.1-5.4"/>',
  cancelado:
    '<circle cx="12" cy="12" r="8.5"/><path d="M9 9l6 6M15 9l-6 6"/>',
  gluten:
    '<path d="M12 20.5V5.5"/><path d="M12 7c-2.2-.2-3.5-1.7-3.5-3.5 2 .1 3.3 1.5 3.5 3.5z"/><path d="M12 11c-2.6-.2-4-1.8-4-3.8 2.2.1 3.7 1.6 4 3.8z"/><path d="M12 11c2.6-.2 4-1.8 4-3.8-2.2.1-3.7 1.6-4 3.8z"/><path d="M12 15.2c-2.6-.2-4-1.8-4-3.8 2.2.1 3.7 1.6 4 3.8z"/><path d="M12 15.2c2.6-.2 4-1.8 4-3.8-2.2.1-3.7 1.6-4 3.8z"/>',
  lacteos:
    '<path d="M9 3.5h6l.8 2.8 1.7 2.8v9.9a1.8 1.8 0 0 1-1.8 1.8H8.3a1.8 1.8 0 0 1-1.8-1.8V9.1l1.7-2.8L9 3.5z"/><path d="M8.2 6.3h7.6"/><path d="M6.5 12.5h11"/>',
  huevo:
    '<path d="M12 3.5c-3.6 0-6.5 5-6.5 9.6a6.5 6.5 0 0 0 13 0c0-4.6-2.9-9.6-6.5-9.6z"/>',
  picante:
    '<path d="M15.2 6.8c1.6-1.2 2-2.6 1.7-3.8"/><path d="M9.8 7.5c2.2-1.2 5-.7 6.5 1.1 1.6 1.9 1.3 5.2-1.1 8-2.4 2.8-6.2 4.1-9.4 3.6-.8-.1-1.2-.9-.7-1.6 1.6-2.1 2.2-4.3 2.5-6.8.2-1.8.9-3.4 2.2-4.3z"/>',
  veggie:
    '<path d="M19.5 4.5c-6.8.3-12.2 3.8-13.6 9.8-.4 1.7.3 3.5 1.8 4.4 1.5.9 3.4.9 4.9 0 5-3 6.8-8.1 6.9-14.2z"/><path d="M5 19.5c2.8-3.2 6.4-6.1 10.8-8.3"/>',
  vegana:
    '<path d="M12 20.5v-8.5"/><path d="M12 14c-4.4 0-7.5-2.7-7.5-6.8 4.1 0 7.5 2.7 7.5 6.8z"/><path d="M12 12c0-4.1 3.4-6.8 7.5-6.8 0 4.1-3.1 6.8-7.5 6.8z"/>',
  campana:
    '<path d="M6.5 16.5V11a5.5 5.5 0 0 1 11 0v5.5l1.5 2h-14l1.5-2z"/><path d="M10 20.5a2 2 0 0 0 4 0"/><path d="M12 3.5v2"/>',
  cuenta:
    '<path d="M6.5 3.5h11v17l-2.2-1.5-2.1 1.5-2.2-1.5-2.2 1.5-2.3-1.5z"/><path d="M9.5 8h5M9.5 11.5h5M9.5 15h3"/>',
};

export const ICONOS: Record<NombreIcono, string> = {
  carrito: envolverSvg(TRAZOS.carrito),
  mas: envolverSvg(TRAZOS.mas),
  menos: envolverSvg(TRAZOS.menos),
  cerrar: envolverSvg(TRAZOS.cerrar),
  "flecha-derecha": envolverSvg(TRAZOS["flecha-derecha"]),
  "flecha-izquierda": envolverSvg(TRAZOS["flecha-izquierda"]),
  check: envolverSvg(TRAZOS.check),
  menu: envolverSvg(TRAZOS.menu),
  usuario: envolverSvg(TRAZOS.usuario),
  reloj: envolverSvg(TRAZOS.reloj),
  ubicacion: envolverSvg(TRAZOS.ubicacion),
  moto: envolverSvg(TRAZOS.moto),
  plancha: envolverSvg(TRAZOS.plancha),
  recibido: envolverSvg(TRAZOS.recibido),
  entregado: envolverSvg(TRAZOS.entregado),
  cancelado: envolverSvg(TRAZOS.cancelado),
  gluten: envolverSvg(TRAZOS.gluten),
  lacteos: envolverSvg(TRAZOS.lacteos),
  huevo: envolverSvg(TRAZOS.huevo),
  picante: envolverSvg(TRAZOS.picante),
  veggie: envolverSvg(TRAZOS.veggie),
  vegana: envolverSvg(TRAZOS.vegana),
  campana: envolverSvg(TRAZOS.campana),
  cuenta: envolverSvg(TRAZOS.cuenta),
};

export const icono = (nombre: NombreIcono, clase?: string): string =>
  clase ? envolverSvg(TRAZOS[nombre], clase) : ICONOS[nombre];
