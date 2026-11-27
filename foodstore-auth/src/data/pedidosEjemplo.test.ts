import { describe, expect, it } from "vitest";
import { detallarItem } from "../domain/carrito";
import { esFinal, estadoVisible } from "../domain/pedido";
import { esPedido } from "../store/pedidosStore";
import { CATALOGO } from "./catalogo";
import { esPedidoEjemplo, generarPedidosEjemplo } from "./pedidosEjemplo";

const AHORA = new Date("2026-11-27T23:00:00.000Z");
const IDS = ["FS-1001", "FS-1002", "FS-1003", "FS-1004", "FS-1005", "FS-1006"];

describe("generarPedidosEjemplo", () => {
  const pedidos = generarPedidosEjemplo(IDS, AHORA);

  it("genera 6 pedidos válidos con los ids recibidos", () => {
    expect(pedidos).toHaveLength(6);
    expect(pedidos.map((p) => p.id)).toEqual(IDS);
    expect(pedidos.every(esPedido)).toBe(true);
  });

  it("cubre los tres modos y estados distintos, incluidos los dos finales", () => {
    expect(new Set(pedidos.map((p) => p.entrega.modo))).toEqual(new Set(["delivery", "retiro", "local"]));
    const estados = new Set(pedidos.map((p) => estadoVisible(p, AHORA)));
    expect(estados).toEqual(new Set(["recibido", "en_plancha", "en_camino", "entregado", "cancelado"]));
  });

  it("los estados quedan fijos: sin simulación, el estado visible no cambia con el tiempo", () => {
    const despues = new Date(AHORA.getTime() + 3_600_000);
    expect(pedidos.every((p) => p.simulacion === null)).toBe(true);
    expect(pedidos.map((p) => estadoVisible(p, despues))).toEqual(pedidos.map((p) => p.estado));
  });

  it("usa productos, tamaños y extras reales del catálogo, con precios del catálogo", () => {
    for (const p of pedidos) {
      for (const l of p.lineas) {
        const detalle = detallarItem(
          { lineaId: "x", productoId: l.productoId, tamanioId: l.tamanioId, extrasIds: l.extrasIds, cantidad: l.cantidad },
          CATALOGO
        );
        expect(detalle, `${p.id} ${l.productoId}`).not.toBeNull();
        expect(l.precioUnitario).toBe(detalle?.precioUnitario);
      }
      expect(p.total).toBe(p.subtotal + p.envio);
    }
  });

  it("son de clientes ficticios, creados antes de ahora y con historial coherente", () => {
    for (const p of pedidos) {
      expect(esPedidoEjemplo(p)).toBe(true);
      expect(Date.parse(p.creadoEn)).toBeLessThanOrEqual(AHORA.getTime());
      expect(p.historial[0]?.estado).toBe("recibido");
      expect(p.historial[p.historial.length - 1]?.estado).toBe(p.estado);
    }
  });

  it("deja dos pedidos cerrados (entregado y cancelado) y cuatro en curso", () => {
    expect(pedidos.filter((p) => esFinal(p.estado)).map((p) => p.estado).sort()).toEqual(["cancelado", "entregado"]);
    expect(pedidos.filter((p) => !esFinal(p.estado))).toHaveLength(4);
  });

  it("no comparte clientes con las cuentas demo", () => {
    expect(pedidos.some((p) => p.clienteEmail === "cliente@foodstore.demo")).toBe(false);
  });

  it("con menos ids que pedidos genera solo los que alcanzan", () => {
    expect(generarPedidosEjemplo(["FS-2001", "FS-2002"], AHORA).map((p) => p.id)).toEqual(["FS-2001", "FS-2002"]);
  });
});

describe("esPedidoEjemplo", () => {
  it("distingue un pedido real de uno de ejemplo", () => {
    const [ejemplo] = generarPedidosEjemplo(["FS-1001"], AHORA);
    expect(ejemplo && esPedidoEjemplo(ejemplo)).toBe(true);
    expect(ejemplo && esPedidoEjemplo({ ...ejemplo, clienteEmail: "cliente@foodstore.demo" })).toBe(false);
  });
});
