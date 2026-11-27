import { describe, expect, it } from "vitest";
import { nombreVisible, textoBienvenida } from "./sesion";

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
