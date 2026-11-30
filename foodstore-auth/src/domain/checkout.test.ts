import { describe, expect, it } from "vitest";
import { Rol } from "../types/Rol";
import {
  FORMULARIO_VACIO,
  armarEntrega,
  decidirConfirmacion,
  etiquetasLinea,
  formularioInicial,
  horaRetiroEstimada,
  leerFormulario,
  progresoEnvioGratis,
  textoEnvio,
  textoFaltaEnvio,
  type FormularioCheckout,
} from "./checkout";

const completo: FormularioCheckout = {
  modo: "delivery",
  nombre: "Ana",
  telefono: "261 555-1234",
  direccion: "San Martín 1200",
  referencia: "Portón verde",
  zona: "ciudad",
  mesa: "",
  pago: "efectivo",
  nota: "Sin cebolla",
};

describe("armarEntrega", () => {
  it("delivery lleva teléfono, dirección, zona y referencia", () => {
    expect(armarEntrega(completo)).toEqual({
      modo: "delivery",
      nombre: "Ana",
      telefono: "261 555-1234",
      direccion: "San Martín 1200",
      zona: "ciudad",
      referencia: "Portón verde",
    });
  });

  it("delivery sin referencia no la incluye", () => {
    expect(armarEntrega({ ...completo, referencia: "  " })).not.toHaveProperty("referencia");
  });

  it("retiro solo nombre y teléfono", () => {
    expect(armarEntrega({ ...completo, modo: "retiro" })).toEqual({
      modo: "retiro",
      nombre: "Ana",
      telefono: "261 555-1234",
    });
  });

  it("local convierte la mesa escrita tal cual; si no es un entero limpio queda NaN (inválida)", () => {
    expect(armarEntrega({ ...completo, modo: "local", mesa: "12" })).toEqual({ modo: "local", nombre: "Ana", mesa: 12 });
    const mala = armarEntrega({ ...completo, modo: "local", mesa: "12abc" });
    expect(mala.modo === "local" && Number.isNaN(mala.mesa)).toBe(true);
    const vacia = armarEntrega({ ...completo, modo: "local", mesa: "" });
    expect(vacia.modo === "local" && Number.isNaN(vacia.mesa)).toBe(true);
  });
});

describe("decidirConfirmacion", () => {
  it("sin sesión pide login; admin no compra; cliente confirma", () => {
    expect(decidirConfirmacion(null)).toBe("login");
    expect(decidirConfirmacion({ email: "admin@foodstore.com", role: Rol.ADMIN })).toBe("admin");
    expect(decidirConfirmacion({ email: "c@x.com", role: Rol.CLIENT })).toBe("confirmar");
  });
});

describe("leerFormulario (borrador guardado)", () => {
  it("acepta un formulario bien formado", () => {
    expect(leerFormulario(completo)).toEqual(completo);
  });

  it("rechaza lo mal formado: modo o pago desconocidos, campos que no son texto", () => {
    expect(leerFormulario(null)).toBeNull();
    expect(leerFormulario("hola")).toBeNull();
    expect(leerFormulario({ ...completo, modo: "dron" })).toBeNull();
    expect(leerFormulario({ ...completo, pago: "bitcoin" })).toBeNull();
    expect(leerFormulario({ ...completo, telefono: 123 })).toBeNull();
  });

  it("completa campos que falten con vacío (borradores viejos)", () => {
    const { referencia: _r, nota: _n, ...sinOpcionales } = completo;
    expect(leerFormulario(sinOpcionales)).toEqual({ ...completo, referencia: "", nota: "" });
  });
});

describe("formularioInicial", () => {
  it("sin nada: formulario vacío, también el nombre (no se deriva del email)", () => {
    expect(formularioInicial({ borrador: null, mesa: null, nombreCuenta: null })).toEqual(FORMULARIO_VACIO);
    expect(FORMULARIO_VACIO.nombre).toBe("");
  });

  it("si la cuenta tiene un nombre real guardado, se precarga", () => {
    expect(formularioInicial({ borrador: null, mesa: null, nombreCuenta: "Luz Gómez" }).nombre).toBe("Luz Gómez");
  });

  it("el borrador manda sobre el nombre de la cuenta", () => {
    expect(formularioInicial({ borrador: completo, mesa: null, nombreCuenta: "Otra" })).toEqual(completo);
  });

  it("borrador sin nombre toma el de la cuenta, si hay", () => {
    expect(formularioInicial({ borrador: { ...completo, nombre: "" }, mesa: null, nombreCuenta: "Ana" }).nombre).toBe("Ana");
    expect(formularioInicial({ borrador: { ...completo, nombre: "" }, mesa: null, nombreCuenta: null }).nombre).toBe("");
  });

  it("con mesa activa (QR) arranca en modo local con esa mesa, aunque el borrador diga otra cosa", () => {
    const f = formularioInicial({ borrador: completo, mesa: 12, nombreCuenta: null });
    expect(f.modo).toBe("local");
    expect(f.mesa).toBe("12");
    expect(f.nota).toBe("Sin cebolla");
  });
});

describe("textos de envío", () => {
  it("textoEnvio: delivery con costo, gratis, o sin envío en retiro/local", () => {
    expect(textoEnvio(2900, "delivery")).toBe("$ 2.900");
    expect(textoEnvio(0, "delivery")).toBe("Gratis");
    expect(textoEnvio(0, "retiro")).toBe("Sin envío");
    expect(textoEnvio(0, "local")).toBe("Sin envío");
  });

  it("textoFaltaEnvio: cuánto falta, envío gratis alcanzado, o nada fuera de delivery / carrito vacío", () => {
    expect(textoFaltaEnvio(6200, 38800, "delivery")).toBe("Te faltan $ 6.200 para el envío gratis");
    expect(textoFaltaEnvio(0, 45000, "delivery")).toBe("¡Tenés envío gratis!");
    expect(textoFaltaEnvio(0, 20000, "retiro")).toBeNull();
    expect(textoFaltaEnvio(45000, 0, "delivery")).toBeNull();
  });

  it("progresoEnvioGratis va de 0 a 1 y no se pasa", () => {
    expect(progresoEnvioGratis(0)).toBe(0);
    expect(progresoEnvioGratis(22500)).toBeCloseTo(0.5);
    expect(progresoEnvioGratis(90000)).toBe(1);
  });
});

describe("horaRetiroEstimada", () => {
  it("suma 30 minutos y redondea hacia arriba a múltiplos de 5", () => {
    expect(horaRetiroEstimada(new Date(2026, 10, 27, 21, 2))).toBe("21:35");
    expect(horaRetiroEstimada(new Date(2026, 10, 27, 21, 0))).toBe("21:30");
  });

  it("cruza la medianoche con dos dígitos", () => {
    expect(horaRetiroEstimada(new Date(2026, 10, 27, 23, 48))).toBe("00:20");
  });
});

describe("etiquetasLinea (nombres accesibles de los botones)", () => {
  it("nombra el producto en cada acción", () => {
    expect(etiquetasLinea("Fugazzeta rellena", 2)).toEqual({
      sumar: "Sumar una Fugazzeta rellena",
      restar: "Restar una Fugazzeta rellena",
      quitar: "Quitar Fugazzeta rellena del pedido",
      cantidad: "2 unidades de Fugazzeta rellena",
    });
    expect(etiquetasLinea("Agua", 1).cantidad).toBe("1 unidad de Agua");
  });
});
