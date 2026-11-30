import { describe, expect, it } from "vitest";
import { nombreGuardado, nombreVisible, textoBienvenida } from "./sesion";

describe("nombreVisible", () => {
  it("toma la parte local del email y la capitaliza", () => {
    expect(nombreVisible("cliente@foodstore.demo")).toBe("Cliente");
    expect(nombreVisible("admin@foodstore.com")).toBe("Admin");
  });

  it("usa solo el primer tramo si hay puntos, guiones o +", () => {
    expect(nombreVisible("amanda.pagano@mail.com")).toBe("Amanda");
    expect(nombreVisible("juan_perez@mail.com")).toBe("Juan");
    expect(nombreVisible("LUCIA-99@mail.com")).toBe("Lucia");
    expect(nombreVisible("ana+pedidos@mail.com")).toBe("Ana");
  });

  it("sin una parte local legible devuelve un genérico", () => {
    expect(nombreVisible("@mail.com")).toBe("cliente");
    expect(nombreVisible("")).toBe("cliente");
    expect(nombreVisible("123@mail.com")).toBe("123");
  });
});

describe("textoBienvenida", () => {
  it("saluda por nombre e invita a pedir", () => {
    expect(textoBienvenida("Cliente")).toBe("¡Hola, Cliente! Ya podés hacer tu pedido");
    expect(textoBienvenida("Ana")).toBe("¡Hola, Ana! Ya podés hacer tu pedido");
  });
});

describe("nombreGuardado (para precargar el checkout)", () => {
  it("devuelve el nombre real de la cuenta, recortado", () => {
    expect(nombreGuardado({ email: "luz123@x.com", nombre: "  Luz Gómez " })).toBe("Luz Gómez");
  });

  it("sin nombre guardado no inventa uno desde el email", () => {
    expect(nombreGuardado({ email: "luz123@x.com" })).toBeNull();
    expect(nombreGuardado({ email: "cliente@foodstore.demo", nombre: "   " })).toBeNull();
    expect(nombreGuardado({ email: "x@x.com", nombre: 42 })).toBeNull();
  });
});
