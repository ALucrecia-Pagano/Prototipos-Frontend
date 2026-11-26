import { decidirAcceso, obtenerZona, resolverVolver } from "./domain/rutas";
import { getSession, seedUsuariosDemo } from "./utils/localStorage";
import { navigate, rutaDeDestino } from "./utils/navigate";

// Guard centralizado: valida sesión y rol en cada carga de página.
// La decisión (mostrar o redirigir) la toma decidirAcceso, que está testeada.
export const protegerRuta = (): void => {
  // Asegura que existan las cuentas demo (admin y cliente).
  seedUsuariosDemo();

  const decision = decidirAcceso(
    obtenerZona(window.location.pathname),
    getSession(),
    resolverVolver(window.location.search)
  );

  if (decision.tipo === "redirigir") {
    navigate(rutaDeDestino(decision.destino));
    return;
  }

  // Tiene permiso: se muestra la página (las protegidas arrancan ocultas).
  document.body.style.visibility = "visible";
};

protegerRuta();

// Al volver con el botón "Atrás" desde bfcache, se vuelve a validar.
window.addEventListener("pageshow", (e: PageTransitionEvent) => {
  if (e.persisted) protegerRuta();
});
