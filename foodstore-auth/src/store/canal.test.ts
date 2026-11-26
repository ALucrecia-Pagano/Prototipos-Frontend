import { describe, expect, it, vi } from "vitest";
import { canalVentana } from "./canal";

// Evento "storage" como lo dispara el navegador en las otras pestañas.
const eventoStorage = (key: string | null): Event =>
  Object.assign(new Event("storage"), { key });

describe("canalVentana", () => {
  it("emitir despacha un CustomEvent con el detalle", () => {
    const ventana = new EventTarget();
    const escuchar = vi.fn();
    ventana.addEventListener("fs:carrito", (e) => escuchar((e as CustomEvent).detail));

    canalVentana(ventana).emitir("fs:carrito", { items: 2 });

    expect(escuchar).toHaveBeenCalledWith({ items: 2 });
  });

  it("alCambiarStorage avisa la clave que cambió en otra pestaña", () => {
    const ventana = new EventTarget();
    const fn = vi.fn();
    canalVentana(ventana).alCambiarStorage(fn);

    ventana.dispatchEvent(eventoStorage("fs:carrito:v1"));
    ventana.dispatchEvent(eventoStorage(null)); // localStorage.clear()

    expect(fn.mock.calls).toEqual([["fs:carrito:v1"], [null]]);
  });

  it("la función devuelta deja de escuchar", () => {
    const ventana = new EventTarget();
    const fn = vi.fn();
    const dejar = canalVentana(ventana).alCambiarStorage(fn);

    dejar();
    ventana.dispatchEvent(eventoStorage("fs:carrito:v1"));

    expect(fn).not.toHaveBeenCalled();
  });
});
