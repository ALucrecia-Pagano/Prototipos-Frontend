import { describe, expect, it } from "vitest";
import {
  MENSAJES_RESERVA,
  diasReservables,
  erroresReserva,
  franjasDisponibles,
  textoConfirmacion,
  textoDia,
  type DatosReserva,
} from "./reservas";

// Fechas locales (el formulario trabaja con la hora del navegador).
const viernes = new Date(2026, 10, 27, 15, 0); // viernes 27/11/2026, 15:00
const domingo = new Date(2026, 10, 29, 12, 0);

const valida = (cambios: Partial<DatosReserva> = {}): DatosReserva => ({
  dia: "2026-11-28",
  hora: "21:00",
  personas: "4",
  nombre: "Ana",
  celular: "",
  ...cambios,
});

describe("diasReservables", () => {
  it("arranca hoy y saltea los lunes (el local cierra)", () => {
    const dias = diasReservables(viernes);
    expect(dias.slice(0, 4).map((d) => d.valor)).toEqual(["2026-11-27", "2026-11-28", "2026-11-29", "2026-12-01"]);
    expect(dias[0].texto).toBe("Hoy, viernes 27 de noviembre");
    expect(dias[1].texto).toBe("Mañana, sábado 28 de noviembre");
    expect(dias[2].texto).toBe("domingo 29 de noviembre");
  });

  it("cubre 14 días corridos (12 abiertos en esas dos semanas)", () => {
    const dias = diasReservables(viernes);
    expect(dias).toHaveLength(12);
    expect(dias.at(-1)?.valor).toBe("2026-12-10");
  });

  it("si hoy ya no quedan franjas, hoy no aparece", () => {
    const tarde = new Date(2026, 10, 27, 22, 45);
    expect(diasReservables(tarde)[0].valor).toBe("2026-11-28");
  });

  it("un lunes no ofrece hoy; el martes es Mañana", () => {
    const lunes = new Date(2026, 10, 30, 10, 0);
    const dias = diasReservables(lunes);
    expect(dias[0]).toEqual({ valor: "2026-12-01", texto: "Mañana, martes 1 de diciembre" });
  });
});

describe("franjasDisponibles", () => {
  it("otro día: todas las franjas de la casa", () => {
    expect(franjasDisponibles("2026-11-28", viernes)).toEqual([
      "19:30", "20:00", "20:30", "21:00", "21:30", "22:00", "22:30", "23:00",
    ]);
  });

  it("hoy: solo las que empiezan dentro de 30 min o más", () => {
    const ahora = new Date(2026, 10, 27, 20, 31);
    expect(franjasDisponibles("2026-11-27", ahora)).toEqual(["21:30", "22:00", "22:30", "23:00"]);
    expect(franjasDisponibles("2026-11-27", new Date(2026, 10, 27, 21, 0))).toEqual(["21:30", "22:00", "22:30", "23:00"]);
  });

  it("día cerrado, pasado o mal escrito: ninguna", () => {
    expect(franjasDisponibles("2026-11-30", viernes)).toEqual([]); // lunes
    expect(franjasDisponibles("2026-11-26", viernes)).toEqual([]); // ayer
    expect(franjasDisponibles("2026-13-01", viernes)).toEqual([]);
    expect(franjasDisponibles("mañana", viernes)).toEqual([]);
  });
});

describe("erroresReserva", () => {
  it("una reserva completa no tiene errores (celular opcional)", () => {
    expect(erroresReserva(valida(), viernes)).toEqual({});
    expect(erroresReserva(valida({ celular: "261 555-1234" }), viernes)).toEqual({});
  });

  it("todo vacío: un mensaje por campo obligatorio", () => {
    expect(erroresReserva({ dia: "", hora: "", personas: "", nombre: "  ", celular: "" }, viernes)).toEqual({
      dia: MENSAJES_RESERVA.dia,
      hora: MENSAJES_RESERVA.hora,
      personas: MENSAJES_RESERVA.personas,
      nombre: MENSAJES_RESERVA.nombre,
    });
  });

  it.each([
    ["0 personas", { personas: "0" }, "personas"],
    ["13 personas", { personas: "13" }, "personas"],
    ["personas decimal", { personas: "2.5" }, "personas"],
    ["un lunes", { dia: "2026-11-30" }, "dia"],
    ["fuera del rango de días", { dia: "2026-12-25" }, "dia"],
    ["hora que no es franja", { hora: "21:15" }, "hora"],
    ["celular con letras", { celular: "261-abc" }, "celular"],
    ["celular corto", { celular: "1234" }, "celular"],
  ])("marca: %s", (_, cambios, campo) => {
    expect(Object.keys(erroresReserva(valida(cambios), viernes))).toEqual([campo]);
  });

  it("hoy con una franja que ya pasó → error en la hora", () => {
    const ahora = new Date(2026, 10, 27, 21, 10);
    expect(erroresReserva(valida({ dia: "2026-11-27", hora: "21:00" }), ahora)).toEqual({ hora: MENSAJES_RESERVA.hora });
  });

  it("el día inválido no duplica el error en la hora", () => {
    expect(erroresReserva(valida({ dia: "2026-11-30" }), domingo)).toEqual({ dia: MENSAJES_RESERVA.dia });
  });
});

describe("textos", () => {
  it("textoDia da día de la semana, número y mes", () => {
    expect(textoDia("2026-12-01")).toBe("martes 1 de diciembre");
  });

  it("textoConfirmacion arma el mensaje de cierre con el nombre limpio", () => {
    expect(textoConfirmacion(valida({ nombre: "  Ana  " }))).toBe(
      "¡Listo, Ana! Te esperamos el sábado 28 de noviembre a las 21:00"
    );
  });
});
