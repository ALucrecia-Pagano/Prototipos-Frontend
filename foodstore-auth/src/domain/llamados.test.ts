import { describe, expect, it } from "vitest";
import {
  COOLDOWN_MS,
  atender,
  contarPendientes,
  crearLlamado,
  esLlamado,
  MENSAJE_MAX,
  haceCuanto,
  limpiarMensaje,
  llamadosActivos,
  podar,
  registrar,
  segundosDeEspera,
  textoAnuncio,
  textoDetalle,
  textoEstadoCliente,
  textoTipo,
  ultimoDeMesa,
  type Llamado,
} from "./llamados";

const T0 = new Date("2026-11-27T21:00:00.000Z");
const mas = (ms: number): Date => new Date(T0.getTime() + ms);

const llamado = (parcial: Partial<Parameters<typeof crearLlamado>[0]> = {}): Llamado => {
  const r = crearLlamado({ mesa: 12, tipo: "mozo", ahora: T0, ...parcial });
  if (!r.ok) throw new Error(r.error);
  return r.llamado;
};

describe("crearLlamado", () => {
  it("crea un llamado pendiente con id, mesa, tipo y hora", () => {
    const l = llamado();
    expect(l).toMatchObject({ version: 1, mesa: 12, tipo: "mozo", estado: "pendiente", creadoEn: T0.toISOString() });
    expect(l.id).toMatch(/^L-12-mozo-/);
    expect(l.pago).toBeUndefined();
  });

  it("la cuenta lleva la forma de pago", () => {
    expect(llamado({ tipo: "cuenta", pago: "tarjeta" }).pago).toBe("tarjeta");
  });

  it.each([
    ["mesa 0", { mesa: 0 }, "mesa"],
    ["mesa 13", { mesa: 13 }, "mesa"],
    ["mesa decimal", { mesa: 1.5 }, "mesa"],
    ["tipo desconocido", { tipo: "postre" as never }, "tipo"],
    ["cuenta sin forma de pago", { tipo: "cuenta" as const }, "pago"],
    ["pago desconocido", { tipo: "cuenta" as const, pago: "bitcoin" as never }, "pago"],
    ["pago en un pedido rápido", { tipo: "agua" as const, pago: "qr" as const }, "pago"],
  ])("rechaza: %s", (_, parcial, error) => {
    const r = crearLlamado({ mesa: 12, tipo: "mozo", ahora: T0, ...parcial });
    expect(r).toEqual({ ok: false, error });
  });
});

describe("limpiarMensaje (¿Qué necesitás? del mozo)", () => {
  it("recorta espacios y junta los repetidos", () => {
    expect(limpiarMensaje("  ¿me traen   otra\n\t salsa?  ")).toBe("¿me traen otra salsa?");
  });

  it("quita etiquetas HTML y los < > sueltos", () => {
    expect(limpiarMensaje("<b>sal</b> por favor <script>x</script>")).toBe("sal por favor x");
    expect(limpiarMensaje("a < b > c")).toBe("a b c");
  });

  it("vacío o solo espacios/HTML queda vacío", () => {
    expect(limpiarMensaje("   ")).toBe("");
    expect(limpiarMensaje("<br>")).toBe("");
  });

  it("corta en 120 caracteres", () => {
    expect(MENSAJE_MAX).toBe(120);
    expect(limpiarMensaje("a".repeat(200))).toHaveLength(120);
  });
});

describe("crearLlamado con mensaje", () => {
  it("el mozo lleva el mensaje limpio", () => {
    expect(llamado({ mensaje: "  ¿me traen <i>otra</i> salsa? " }).mensaje).toBe("¿me traen otra salsa?");
  });

  it("un mensaje vacío no se guarda", () => {
    expect(llamado({ mensaje: "   " })).not.toHaveProperty("mensaje");
  });

  it("solo el mozo acepta mensaje", () => {
    expect(crearLlamado({ mesa: 12, tipo: "agua", mensaje: "fría", ahora: T0 })).toEqual({ ok: false, error: "mensaje" });
    expect(crearLlamado({ mesa: 12, tipo: "cuenta", pago: "qr", mensaje: "x", ahora: T0 })).toEqual({ ok: false, error: "mensaje" });
  });

  it("rechaza un mensaje de más de 120 caracteres en vez de cortarlo en silencio", () => {
    expect(crearLlamado({ mesa: 12, tipo: "mozo", mensaje: "a".repeat(121), ahora: T0 })).toEqual({ ok: false, error: "mensaje" });
    expect(crearLlamado({ mesa: 12, tipo: "mozo", mensaje: "a".repeat(120), ahora: T0 }).ok).toBe(true);
  });
});

describe("esLlamado", () => {
  it("acepta un llamado al mozo con mensaje", () => {
    expect(esLlamado(llamado({ mensaje: "¿me traen otra salsa?" }))).toBe(true);
  });

  it("acepta lo que crea el dominio, también atendido", () => {
    expect(esLlamado(llamado())).toBe(true);
    expect(esLlamado(atender(llamado({ tipo: "cuenta", pago: "qr" }), mas(1000)))).toBe(true);
  });

  it.each<[string, (l: Llamado) => unknown]>([
    ["no es objeto", () => "L-1"],
    ["versión desconocida", (l) => ({ ...l, version: 2 })],
    ["mesa fuera de rango", (l) => ({ ...l, mesa: 13 })],
    ["tipo desconocido", (l) => ({ ...l, tipo: "postre" })],
    ["estado desconocido", (l) => ({ ...l, estado: "perdido" })],
    ["fecha no texto", (l) => ({ ...l, creadoEn: 5 })],
    ["cuenta sin pago", (l) => ({ ...l, tipo: "cuenta" })],
    ["atendidoEn no texto", (l) => ({ ...l, atendidoEn: 3 })],
    ["mensaje no texto", (l) => ({ ...l, mensaje: 7 })],
    ["mensaje con HTML", (l) => ({ ...l, mensaje: "<img src=x onerror=alert(1)>" })],
    ["mensaje largo", (l) => ({ ...l, mensaje: "a".repeat(121) })],
    ["mensaje en otro tipo", (l) => ({ ...l, tipo: "agua", mensaje: "fría" })],
  ])("rechaza: %s", (_, romper) => {
    expect(esLlamado(romper(llamado()))).toBe(false);
  });
});

describe("segundosDeEspera (cooldown de 30 s por mesa y tipo)", () => {
  it("sin llamados previos no hay espera", () => {
    expect(segundosDeEspera([], 12, "mozo", T0)).toBe(0);
  });

  it("cuenta hacia atrás redondeando para arriba y llega a 0 a los 30 s", () => {
    const previos = [llamado()];
    expect(segundosDeEspera(previos, 12, "mozo", T0)).toBe(30);
    expect(segundosDeEspera(previos, 12, "mozo", mas(100))).toBe(30);
    expect(segundosDeEspera(previos, 12, "mozo", mas(29_001))).toBe(1);
    expect(segundosDeEspera(previos, 12, "mozo", mas(COOLDOWN_MS))).toBe(0);
  });

  it("es independiente por tipo y por mesa", () => {
    const previos = [llamado()];
    expect(segundosDeEspera(previos, 12, "cuenta", T0)).toBe(0);
    expect(segundosDeEspera(previos, 7, "mozo", T0)).toBe(0);
  });

  it("también cuenta un llamado ya resuelto (no se saltea el cooldown con Listo)", () => {
    const resuelto: Llamado = { ...llamado(), estado: "listo" };
    expect(segundosDeEspera([resuelto], 12, "mozo", mas(10_000))).toBe(20);
  });
});

describe("registrar", () => {
  it("agrega un llamado nuevo", () => {
    const l = llamado();
    expect(registrar([], l)).toEqual([l]);
  });

  it("reemplaza el activo del mismo tipo en la misma mesa (insistir no duplica)", () => {
    const viejo = atender(llamado({ tipo: "cuenta", pago: "efectivo" }), mas(1000));
    const nuevo = llamado({ tipo: "cuenta", pago: "qr", ahora: mas(40_000) });
    const otro = llamado({ mesa: 7 });
    expect(registrar([viejo, otro], nuevo)).toEqual([otro, nuevo]);
  });

  it("conserva los resueltos (cuentan para el cooldown)", () => {
    const resuelto: Llamado = { ...llamado(), estado: "listo" };
    const nuevo = llamado({ ahora: mas(40_000) });
    expect(registrar([resuelto], nuevo)).toEqual([resuelto, nuevo]);
  });
});

describe("atender", () => {
  it("pasa de pendiente a en camino con la hora", () => {
    const a = atender(llamado(), mas(5000));
    expect(a).toMatchObject({ estado: "en_camino", atendidoEn: mas(5000).toISOString() });
  });

  it("si ya estaba en camino o listo, no cambia", () => {
    const enCamino = atender(llamado(), mas(5000));
    expect(atender(enCamino, mas(9000))).toBe(enCamino);
    const listo: Llamado = { ...llamado(), estado: "listo" };
    expect(atender(listo, mas(9000))).toBe(listo);
  });
});

describe("podar", () => {
  it("descarta los resueltos cuyo cooldown ya venció y deja el resto", () => {
    const resueltoViejo: Llamado = { ...llamado({ tipo: "agua" }), estado: "listo" };
    const resueltoReciente: Llamado = { ...llamado({ tipo: "hielo", ahora: mas(20_000) }), estado: "listo" };
    const pendienteViejo = llamado();
    expect(podar([resueltoViejo, resueltoReciente, pendienteViejo], mas(35_000))).toEqual([
      resueltoReciente,
      pendienteViejo,
    ]);
  });
});

describe("vistas", () => {
  const a = llamado({ mesa: 3, ahora: mas(10_000) });
  const b = atender(llamado({ mesa: 12, tipo: "cuenta", pago: "tarjeta" }), mas(2000));
  const c = llamado({ mesa: 5, tipo: "agua", ahora: mas(5000) });
  const listo: Llamado = { ...llamado({ mesa: 9, tipo: "hielo" }), estado: "listo" };

  it("llamadosActivos: sin los resueltos, pendientes primero y los más viejos arriba", () => {
    expect(llamadosActivos([a, b, c, listo]).map((l) => l.mesa)).toEqual([5, 3, 12]);
  });

  it("contarPendientes cuenta solo los que nadie atendió", () => {
    expect(contarPendientes([a, b, c, listo])).toBe(2);
    expect(contarPendientes([])).toBe(0);
  });

  it("ultimoDeMesa devuelve el activo de esa mesa y tipo, o null", () => {
    expect(ultimoDeMesa([a, b, c], 12, "cuenta")).toBe(b);
    expect(ultimoDeMesa([a, b, c], 12, "mozo")).toBeNull();
    expect(ultimoDeMesa([listo], 9, "hielo")).toBeNull();
  });
});

describe("textos", () => {
  it("textoTipo nombra el llamado, con la forma de pago en la cuenta", () => {
    expect(textoTipo(llamado())).toBe("Mozo");
    expect(textoTipo(llamado({ tipo: "cuenta", pago: "tarjeta" }))).toBe("Cuenta · tarjeta");
    expect(textoTipo(llamado({ tipo: "cuenta", pago: "qr" }))).toBe("Cuenta · QR");
    expect(textoTipo(llamado({ tipo: "servilletas" }))).toBe("Servilletas");
  });

  it("textoAnuncio arma la frase para aria-live", () => {
    expect(textoAnuncio(llamado({ tipo: "cuenta", pago: "efectivo" }))).toBe("Mesa 12 pide la cuenta");
    expect(textoAnuncio(llamado())).toBe("Mesa 12 llama al mozo");
    expect(textoAnuncio(llamado({ mesa: 4, tipo: "cubiertos" }))).toBe("Mesa 4 pide cubiertos");
    expect(textoAnuncio(llamado({ tipo: "agua" }))).toBe("Mesa 12 pide agua");
  });

  it("textoEstadoCliente: Avisamos al mozo → En camino", () => {
    expect(textoEstadoCliente("pendiente")).toBe("Avisamos al mozo");
    expect(textoEstadoCliente("en_camino")).toBe("En camino");
    expect(textoEstadoCliente("listo")).toBe("Listo");
  });

  it("haceCuanto: recién, minutos y horas", () => {
    expect(haceCuanto(T0.toISOString(), mas(20_000))).toBe("recién");
    expect(haceCuanto(T0.toISOString(), mas(60_000))).toBe("hace 1 min");
    expect(haceCuanto(T0.toISOString(), mas(14 * 60_000 + 59_000))).toBe("hace 14 min");
    expect(haceCuanto(T0.toISOString(), mas(2 * 3_600_000 + 60_000))).toBe("hace 2 h");
    expect(haceCuanto(T0.toISOString(), mas(-5000))).toBe("recién");
  });
});

describe("textoDetalle (tarjeta del admin)", () => {
  it("el mozo con mensaje lo muestra entre comillas", () => {
    expect(textoDetalle(llamado({ mensaje: "¿me traen otra salsa?" }))).toBe("Mozo: “¿me traen otra salsa?”");
  });

  it("sin mensaje es igual que el tipo", () => {
    expect(textoDetalle(llamado())).toBe("Mozo");
    expect(textoDetalle(llamado({ tipo: "cuenta", pago: "qr" }))).toBe("Cuenta · QR");
  });

  it("el anuncio aria-live sigue corto aunque haya mensaje", () => {
    expect(textoAnuncio(llamado({ mesa: 7, mensaje: "¿me traen otra salsa?" }))).toBe("Mesa 7 llama al mozo");
  });
});
