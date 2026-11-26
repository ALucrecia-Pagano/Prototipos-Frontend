import { describe, expect, it } from "vitest";
import { mesaActiva, olvidarMesa } from "./mesa";
import { CLAVES, crearStorageMemoria } from "./persistencia";

describe("mesaActiva", () => {
  it("una mesa válida en la URL se guarda en fs:mesa:v1 y se devuelve", () => {
    const sesion = crearStorageMemoria();
    expect(mesaActiva("?mesa=12", sesion)).toBe(12);
    expect(sesion.getItem(CLAVES.mesa)).toBe("12");
  });

  it("sin mesa en la URL devuelve la guardada (vuelta del login)", () => {
    const sesion = crearStorageMemoria();
    mesaActiva("?mesa=12", sesion);
    expect(mesaActiva("?volver=checkout", sesion)).toBe(12);
  });

  it("una mesa nueva en la URL reemplaza a la guardada", () => {
    const sesion = crearStorageMemoria();
    mesaActiva("?mesa=12", sesion);
    expect(mesaActiva("?mesa=3", sesion)).toBe(3);
    expect(mesaActiva("", sesion)).toBe(3);
  });

  it("una mesa inválida en la URL se ignora y se conserva la guardada", () => {
    const sesion = crearStorageMemoria();
    mesaActiva("?mesa=12", sesion);
    expect(mesaActiva("?mesa=41", sesion)).toBe(12);
    expect(mesaActiva("?mesa=12abc", sesion)).toBe(12);
  });

  it("sin nada guardado ni en la URL → null", () => {
    expect(mesaActiva("", crearStorageMemoria())).toBeNull();
  });

  it("un valor guardado fuera de rango o corrupto se descarta y se limpia", () => {
    const sesion = crearStorageMemoria();
    sesion.setItem(CLAVES.mesa, "99");
    expect(mesaActiva("", sesion)).toBeNull();
    expect(sesion.getItem(CLAVES.mesa)).toBeNull();
    sesion.setItem(CLAVES.mesa, "{roto");
    expect(mesaActiva("", sesion)).toBeNull();
  });
});

describe("olvidarMesa", () => {
  it("borra la mesa guardada", () => {
    const sesion = crearStorageMemoria();
    mesaActiva("?mesa=5", sesion);
    olvidarMesa(sesion);
    expect(mesaActiva("", sesion)).toBeNull();
  });
});
