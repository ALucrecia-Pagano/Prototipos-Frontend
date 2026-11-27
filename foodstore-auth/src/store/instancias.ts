import { CATALOGO } from "../data/catalogo";
import { canalVentana } from "./canal";
import { crearCarritoStore } from "./carritoStore";
import { crearLlamadosStore } from "./llamadosStore";
import { crearPedidosStore } from "./pedidosStore";
import { limpiarObsoletas, storageSeguro } from "./persistencia";

// Instancias únicas para las páginas. Viven separadas de las fábricas para que
// los tests importen los stores sin tocar window ni localStorage.

const canal = canalVentana(window);
const local = storageSeguro(() => window.localStorage);

limpiarObsoletas(local);

export const carrito = crearCarritoStore({
  storage: local,
  catalogo: CATALOGO,
  canal,
});

export const pedidos = crearPedidosStore({
  storage: local,
  canal,
});

// Servicio en mesa (E11): lo escribe el cliente desde la mesa y lo atiende el admin.
export const llamados = crearLlamadosStore({
  storage: local,
  canal,
});

// Para la mesa del QR simulado (store/mesa.ts) y el borrador del checkout.
export const sesion = storageSeguro(() => window.sessionStorage);
