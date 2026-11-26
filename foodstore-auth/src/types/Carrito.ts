export interface ItemCarrito {
  readonly lineaId: string; // `${productoId}|${tamanioId}|${extrasIds.join(",")}`
  readonly productoId: string;
  readonly tamanioId: string;
  readonly extrasIds: readonly string[]; // ordenados, sin repetidos
  readonly cantidad: number; // 1…20
  readonly nota?: string; // ≤ 120 caracteres
}

// Lo que se pide para agregar: el lineaId lo calcula el dominio.
export type NuevoItem = Omit<ItemCarrito, "lineaId">;

export interface EstadoCarrito {
  readonly version: 1;
  readonly items: readonly ItemCarrito[];
  readonly actualizado: string; // ISO
}

export interface ResumenCarrito {
  readonly cantidadTotal: number;
  readonly subtotal: number;
  readonly envio: number;
  readonly faltaParaEnvioGratis: number;
  readonly total: number;
}
