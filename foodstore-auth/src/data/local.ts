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
  // Redes inventadas: se muestran como texto, nunca como link (podrían existir cuentas reales).
  redes: [
    { red: "Instagram", usuario: "@foodstore.plancha" },
    { red: "TikTok", usuario: "@foodstore.mza" },
  ],
  envio: { costo: 2900, gratisDesde: 45000 },
  mesas: { min: 1, max: 12 },
  // Reservas (demo): días que abre (0 = domingo … 6 = sábado; los lunes cierra),
  // franjas de la casa cada media hora y hasta cuántos días adelante se reserva.
  reservas: {
    diasAbierto: [0, 2, 3, 4, 5, 6],
    franjas: ["19:30", "20:00", "20:30", "21:00", "21:30", "22:00", "22:30", "23:00"],
    personas: { min: 1, max: 12 },
    diasAdelante: 14,
    anticipacionMinutos: 30, // para hoy, solo franjas que empiezan dentro de media hora o más
  },
  zonas: [
    { id: "ciudad", nombre: "Ciudad de Mendoza" },
    { id: "godoy-cruz", nombre: "Godoy Cruz" },
    { id: "guaymallen", nombre: "Guaymallén" },
    { id: "las-heras", nombre: "Las Heras" },
  ] satisfies readonly Zona[],
} as const;
