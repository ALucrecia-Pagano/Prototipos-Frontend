import {
  contarPendientes,
  haceCuanto,
  textoAnuncio,
  textoDetalle,
  textoTipo,
  type Llamado,
} from "../../../domain/llamados";
import { llamados } from "../../../store/instancias";
import { icono } from "../../../ui/iconos";
import { escapar } from "../../../ui/tarjetaProducto";
import { anunciar, avisar } from "../../../ui/toast";

// "Llamados de mesa" del panel admin (E11). Lista en vivo de lo que piden las
// mesas: "Atender" → el cliente ve "En camino"; "Listo" → sale de la lista.
// Un llamado nuevo se resalta y se anuncia por la región aria-live.

const RESALTADO_MS = 8000;

const $ = <T extends Element>(sel: string): T | null => document.querySelector<T>(sel);

const iconoTipo = (l: Llamado): string => icono(l.tipo === "cuenta" ? "cuenta" : "campana", "adm-llamado__icono");

export const montarLlamados = (): void => {
  const lista = $<HTMLUListElement>("#adm-llamados-lista");
  const vacio = $<HTMLElement>("#adm-llamados-vacio");
  const contadores = document.querySelectorAll<HTMLElement>("[data-llamados-pendientes]");
  const resumen = $<HTMLElement>("[data-llamados-resumen]");
  if (!lista || !vacio) return;

  const conocidos = new Set(llamados.todos().map((l) => l.id));
  const resaltados = new Map<string, number>(); // id → hasta cuándo (ms)
  let focoPendiente: string | null = null; // "accion:id" al que mover el foco tras pintar

  const item = (l: Llamado, ahora: Date): string => {
    const nuevo = resaltados.has(l.id);
    const pendiente = l.estado === "pendiente";
    const nombre = `Mesa ${l.mesa}, ${textoTipo(l)}`;
    return `
      <li class="adm-llamado adm-llamado--${pendiente ? "pendiente" : "en-camino"}${nuevo ? " adm-llamado--nuevo" : ""}" data-id="${l.id}">
        <div class="adm-llamado__cabeza">
          <p class="adm-llamado__mesa">Mesa <span class="num">${l.mesa}</span></p>
          ${nuevo ? `<span class="adm-nuevo">Nuevo</span>` : ""}
          <span class="adm-llamado__estado">${pendiente ? "Pendiente" : "En camino"}</span>
        </div>
        <p class="adm-llamado__tipo">${iconoTipo(l)}<span>${escapar(textoDetalle(l))}</span></p>
        <p class="adm-llamado__hace"><time datetime="${l.creadoEn}" data-hace="${l.creadoEn}">${haceCuanto(l.creadoEn, ahora)}</time></p>
        <div class="adm-llamado__acciones">
          ${
            pendiente
              ? `<button type="button" class="btn btn--primario adm-llamado__boton" data-llamado="atender" data-id="${l.id}" aria-label="Atender: ${nombre}">Atender</button>`
              : ""
          }
          <button type="button" class="btn btn--borde adm-llamado__boton" data-llamado="listo" data-id="${l.id}" aria-label="Listo: ${nombre}">${icono("check")}Listo</button>
        </div>
      </li>`;
  };

  const pintar = (): void => {
    const ahora = new Date();
    const activos = llamados.activos();
    lista.innerHTML = activos.map((l) => item(l, ahora)).join("");
    lista.hidden = activos.length === 0;
    vacio.hidden = activos.length > 0;
    const pendientes = contarPendientes(activos);
    contadores.forEach((el) => {
      el.textContent = String(pendientes);
    });
    if (resumen) {
      resumen.textContent = pendientes === 0 ? "Sin pendientes" : pendientes === 1 ? "1 pendiente" : `${pendientes} pendientes`;
      resumen.classList.toggle("adm-llamados__contador--alerta", pendientes > 0);
    }

    if (focoPendiente) {
      const [accion, id] = focoPendiente.split(":");
      focoPendiente = null;
      const destino =
        lista.querySelector<HTMLButtonElement>(`[data-llamado="${accion}"][data-id="${id}"]`) ??
        lista.querySelector<HTMLButtonElement>("[data-llamado]") ??
        $<HTMLElement>("#adm-llamados-titulo");
      destino?.focus();
    }
  };

  // "Hace cuánto" y fin del resaltado, sin repintar todo (no roba el foco).
  const cadaTanto = (): void => {
    const ahora = new Date();
    lista.querySelectorAll<HTMLTimeElement>("[data-hace]").forEach((t) => {
      t.textContent = haceCuanto(t.dataset.hace ?? "", ahora);
    });
    for (const [id, hasta] of resaltados) {
      if (hasta > ahora.getTime()) continue;
      resaltados.delete(id);
      const li = lista.querySelector<HTMLElement>(`[data-id="${id}"]`);
      li?.classList.remove("adm-llamado--nuevo");
      li?.querySelector(".adm-nuevo")?.remove();
    }
  };

  llamados.suscribir((todos) => {
    const nuevos = todos.filter((l) => l.estado === "pendiente" && !conocidos.has(l.id));
    for (const l of todos) conocidos.add(l.id);
    if (nuevos.length > 0) {
      const hasta = Date.now() + RESALTADO_MS;
      for (const l of nuevos) resaltados.set(l.id, hasta);
      avisar(nuevos.map(textoAnuncio).join(". "));
    }
    pintar();
  });

  lista.addEventListener("click", (e) => {
    const boton = (e.target as Element).closest<HTMLButtonElement>("[data-llamado]");
    if (!boton) return;
    const id = boton.dataset.id ?? "";
    const l = llamados.todos().find((x) => x.id === id);
    if (!l) return;
    if (boton.dataset.llamado === "atender") {
      focoPendiente = `listo:${id}`;
      if (llamados.atender(id)) anunciar(`Mesa ${l.mesa}: el cliente ve que vas en camino.`);
      else pintar();
    } else {
      focoPendiente = "siguiente:";
      if (llamados.resolver(id)) anunciar(`Mesa ${l.mesa}: ${textoTipo(l)} resuelto.`);
      else pintar();
    }
  });

  pintar();
  window.setInterval(cadaTanto, 5000);
};
