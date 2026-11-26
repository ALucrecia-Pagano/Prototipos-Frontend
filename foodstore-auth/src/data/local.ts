// Datos del local (ficticios). Fuente única para la landing, el checkout y los totales.
export interface Zona {
  readonly id: string;
  readonly nombre: string;
}

export const LOCAL = {
  nombre: "Food Store · Plancha & Horno",
  direccion: "Pasaje Los Olivos 1450, Ciudad de Mendoza",
  telefono: "+54 261 000-0000",
  email: "hola@foodstore.demo",
  horario: "Martes a domingo, 19:30 a 00:30",
  envio: { costo: 2900, gratisDesde: 45000 },
  mesas: { min: 1, max: 40 },
  zonas: [
    { id: "ciudad", nombre: "Ciudad de Mendoza" },
    { id: "godoy-cruz", nombre: "Godoy Cruz" },
    { id: "guaymallen", nombre: "Guaymallén" },
    { id: "las-heras", nombre: "Las Heras" },
  ] satisfies readonly Zona[],
} as const;
