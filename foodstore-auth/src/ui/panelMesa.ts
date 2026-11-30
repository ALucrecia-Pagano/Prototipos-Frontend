import {
  MENSAJE_MAX,
  NOMBRE_PAGO,
  NOMBRE_TIPO,
  PAGOS_CUENTA,
  PEDIDOS_RAPIDOS,
  textoEstadoCliente,
  type EstadoLlamado,
  type Llamado,
  type PagoCuenta,
  type TipoLlamado,
} from "../domain/llamados";
import { llamados } from "../store/instancias";
import { icono } from "./iconos";
import { anunciar, avisar } from "./toast";

// Servicio en mesa (E11). En la landing aparece si la persona entró con
// `?mesa=N` válido (QR simulado, D19): un botón flotante abajo a la izquierda
// abre un <dialog> modal. En el seguimiento de un pedido de mesa lo abre la
// barra "Mesa N" (sin botón flotante). Llamar al mozo (con un "¿Qué
// necesitás?" opcional), pedir la cuenta y pedidos rápidos; el aviso le llega
// al panel del admin (otra pestaña) por localStorage + `storage`.

export type SeccionPanelMesa = "mozo" | "cuenta";

export interface PanelMesa {
  abrir(seccion?: SeccionPanelMesa, origen?: HTMLElement | null): void;
}

export interface OpcionesPanelMesa {
  readonly conBotonFlotante?: boolean; // true por defecto (landing)
}

const TIPOS_DEL_PANEL: readonly TipoLlamado[] = ["mozo", "cuenta", ...PEDIDOS_RAPIDOS];

const ETIQUETA_PAGO: Readonly<Record<PagoCuenta, string>> = {
  efectivo: "Efectivo",
  tarjeta: "Tarjeta",
  qr: "QR",
};

const textoEstado = (l: Llamado): string =>
  l.tipo === "cuenta" && l.pago
    ? `Cuenta con ${NOMBRE_PAGO[l.pago]}: ${textoEstadoCliente(l.estado).toLowerCase()}`
    : textoEstadoCliente(l.estado);

const textoLlegada = (l: Llamado): string =>
  l.tipo === "mozo" || l.tipo === "cuenta"
    ? `Mesa ${l.mesa}: el mozo va en camino.`
    : `Mesa ${l.mesa}: ${NOMBRE_TIPO[l.tipo].toLowerCase()} en camino.`;

const botonRapido = (tipo: TipoLlamado): string => `
  <li class="mesa-rapido">
    <button type="button" class="mesa-boton mesa-boton--rapido" data-tipo="${tipo}" aria-describedby="mesa-estado-${tipo}">
      <span class="mesa-boton__texto">${NOMBRE_TIPO[tipo]}</span>
      <span class="mesa-boton__espera" data-espera></span>
    </button>
    <p class="mesa-estado" id="mesa-estado-${tipo}" data-estado="${tipo}"></p>
  </li>`;

const htmlPanel = (mesa: number): string => `
  <div class="mesa-panel">
    <div class="dialogo__cabecera">
      <div>
        <p class="mesa-panel__eyebrow">Servicio en mesa</p>
        <h2 class="dialogo__titulo" id="mesa-titulo" tabindex="-1">Mesa ${mesa}</h2>
      </div>
      <button type="button" class="btn btn--icono" data-cerrar-mesa aria-label="Cerrar el servicio de la mesa ${mesa}">${icono("cerrar")}</button>
    </div>
    <div class="dialogo__cuerpo mesa-panel__cuerpo">
      <section class="mesa-bloque" aria-labelledby="mesa-mozo-titulo">
        <h3 class="mesa-bloque__titulo" id="mesa-mozo-titulo">${icono("campana")}<span>¿Necesitás algo?</span></h3>
        <div class="campo mesa-mensaje">
          <label class="campo__label" for="mesa-mensaje">¿Qué necesitás? <span class="campo__opcional">(opcional)</span></label>
          <textarea class="campo__input mesa-mensaje__input" id="mesa-mensaje" name="mensaje" rows="2" maxlength="${MENSAJE_MAX}" placeholder="¿Me traen otra salsa?" aria-describedby="mesa-mensaje-contador"></textarea>
          <p class="mesa-mensaje__contador num" id="mesa-mensaje-contador" data-contador-mensaje>0 de ${MENSAJE_MAX} caracteres</p>
        </div>
        <button type="button" class="mesa-boton mesa-boton--principal" data-tipo="mozo" aria-describedby="mesa-estado-mozo">
          <span class="mesa-boton__texto">Llamar al mozo</span>
          <span class="mesa-boton__espera" data-espera></span>
        </button>
        <p class="mesa-estado" id="mesa-estado-mozo" data-estado="mozo"></p>
      </section>

      <section class="mesa-bloque" aria-labelledby="mesa-cuenta-titulo">
        <h3 class="mesa-bloque__titulo" id="mesa-cuenta-titulo">${icono("cuenta")}<span>Pedir la cuenta</span></h3>
        <p class="mesa-bloque__ayuda" id="mesa-cuenta-ayuda">¿Cómo vas a pagar? Te la traemos lista.</p>
        <div class="mesa-pagos" role="group" aria-labelledby="mesa-cuenta-titulo" aria-describedby="mesa-cuenta-ayuda">
          ${PAGOS_CUENTA.map(
            (pago) => `
          <button type="button" class="mesa-boton mesa-boton--pago" data-tipo="cuenta" data-pago="${pago}" aria-describedby="mesa-estado-cuenta">
            <span class="mesa-boton__texto">${ETIQUETA_PAGO[pago]}</span>
            <span class="mesa-boton__espera" data-espera></span>
          </button>`
          ).join("")}
        </div>
        <p class="mesa-estado" id="mesa-estado-cuenta" data-estado="cuenta"></p>
      </section>

      <section class="mesa-bloque" aria-labelledby="mesa-rapidos-titulo">
        <h3 class="mesa-bloque__titulo" id="mesa-rapidos-titulo"><span>Pedidos rápidos</span></h3>
        <ul class="mesa-rapidos">${PEDIDOS_RAPIDOS.map(botonRapido).join("")}</ul>
      </section>

      <p class="mesa-panel__nota">Demo: el aviso llega al panel del admin (abrilo en otra pestaña).</p>
    </div>
  </div>`;

export const montarPanelMesa = (mesa: number, opciones: OpcionesPanelMesa = {}): PanelMesa => {
  const conFab = opciones.conBotonFlotante ?? true;
  const fab = document.createElement("button");
  fab.type = "button";
  fab.className = "mesa-fab";
  fab.setAttribute("aria-haspopup", "dialog");
  fab.setAttribute("aria-controls", "panel-mesa");
  fab.innerHTML = `${icono("campana", "mesa-fab__icono")}<span class="mesa-fab__texto">Mesa ${mesa}</span><span class="mesa-fab__punto" aria-hidden="true"></span>`;

  const dialogo = document.createElement("dialog");
  dialogo.id = "panel-mesa";
  dialogo.className = "dialogo mesa-dialogo";
  dialogo.setAttribute("aria-labelledby", "mesa-titulo");
  dialogo.innerHTML = htmlPanel(mesa);
  if (conFab) document.body.append(fab);
  document.body.append(dialogo);

  const titulo = dialogo.querySelector<HTMLElement>("#mesa-titulo")!;
  const mensaje = dialogo.querySelector<HTMLTextAreaElement>("#mesa-mensaje")!;
  const contador = dialogo.querySelector<HTMLElement>("[data-contador-mensaje]")!;
  let origen: HTMLElement | null = null; // a quién vuelve el foco al cerrar

  const pintarContador = (): void => {
    contador.textContent = `${mensaje.value.length} de ${MENSAJE_MAX} caracteres`;
  };
  mensaje.addEventListener("input", pintarContador);
  const botones = [...dialogo.querySelectorAll<HTMLButtonElement>("[data-tipo]")];
  let reloj: number | undefined;

  // Estado anterior por tipo, para anunciar "en camino" una sola vez.
  const previos = new Map<TipoLlamado, EstadoLlamado | null>(
    TIPOS_DEL_PANEL.map((t) => [t, llamados.deMesa(mesa, t)?.estado ?? null])
  );

  const pintar = (): void => {
    for (const boton of botones) {
      const tipo = boton.dataset.tipo as TipoLlamado;
      const espera = llamados.espera(mesa, tipo);
      const enEspera = espera > 0;
      // aria-disabled (no disabled): el botón sigue en el orden de foco y, si se
      // toca, se anuncia cuánto falta.
      if (enEspera) boton.setAttribute("aria-disabled", "true");
      else boton.removeAttribute("aria-disabled");
      boton.querySelector<HTMLElement>("[data-espera]")!.textContent = enEspera ? `Esperá ${espera} s` : "";
    }
    for (const tipo of TIPOS_DEL_PANEL) {
      const l = llamados.deMesa(mesa, tipo);
      const estado = dialogo.querySelector<HTMLElement>(`[data-estado="${tipo}"]`)!;
      estado.textContent = l ? textoEstado(l) : "";
      estado.dataset.fase = l?.estado ?? "";
      if (l?.tipo === "cuenta") {
        for (const b of dialogo.querySelectorAll<HTMLButtonElement>("[data-pago]"))
          b.classList.toggle("mesa-boton--elegido", b.dataset.pago === l.pago);
      } else if (tipo === "cuenta") {
        for (const b of dialogo.querySelectorAll<HTMLButtonElement>("[data-pago]")) b.classList.remove("mesa-boton--elegido");
      }
    }
    const activos = TIPOS_DEL_PANEL.filter((t) => llamados.deMesa(mesa, t) !== null).length;
    fab.classList.toggle("mesa-fab--activo", activos > 0);
    fab.setAttribute(
      "aria-label",
      activos === 0 ? `Mesa ${mesa}: llamar al mozo o pedir la cuenta` : `Mesa ${mesa}: ${activos === 1 ? "1 aviso activo" : `${activos} avisos activos`}`
    );
  };

  // Enterarse de lo que hizo el admin en otra pestaña.
  llamados.suscribir(() => {
    for (const tipo of TIPOS_DEL_PANEL) {
      const l = llamados.deMesa(mesa, tipo);
      const antes = previos.get(tipo);
      if (l && l.estado === "en_camino" && antes === "pendiente") {
        if (dialogo.open) anunciar(textoLlegada(l));
        else avisar(textoLlegada(l));
      }
      previos.set(tipo, l?.estado ?? null);
    }
    pintar();
  });

  const pedir = (tipo: TipoLlamado, pago?: PagoCuenta): void => {
    const texto = tipo === "mozo" ? mensaje.value : undefined;
    const r = llamados.llamar({ mesa, tipo, pago, mensaje: texto });
    if (!r.ok) {
      if (r.error === "espera") anunciar(`Ya avisamos. Podés repetir en ${r.segundos} segundos.`);
      if (r.error === "mensaje") anunciar(`El mensaje puede tener hasta ${MENSAJE_MAX} caracteres.`);
      return;
    }
    if (tipo === "mozo") {
      mensaje.value = "";
      pintarContador();
    }
    anunciar(`${textoEstado(r.llamado)}.`);
  };

  dialogo.addEventListener("click", (e) => {
    const objetivo = e.target as Element;
    if (objetivo === dialogo) {
      dialogo.close(); // click en el fondo
      return;
    }
    if (objetivo.closest("[data-cerrar-mesa]")) {
      dialogo.close();
      return;
    }
    const boton = objetivo.closest<HTMLButtonElement>("[data-tipo]");
    if (!boton) return;
    const tipo = boton.dataset.tipo as TipoLlamado;
    pedir(tipo, tipo === "cuenta" ? (boton.dataset.pago as PagoCuenta) : undefined);
  });

  const abrir = (seccion: SeccionPanelMesa = "mozo", desde: HTMLElement | null = null): void => {
    origen = desde;
    pintar();
    if (!dialogo.open) dialogo.showModal();
    // "Pedir la cuenta" lleva directo a las formas de pago; si no, al título.
    const destino = seccion === "cuenta" ? dialogo.querySelector<HTMLElement>("[data-pago]") : titulo;
    destino?.scrollIntoView({ block: "nearest" });
    destino?.focus();
    window.clearInterval(reloj);
    reloj = window.setInterval(pintar, 1000);
  };

  fab.addEventListener("click", () => abrir("mozo", fab));

  // Escape lo maneja <dialog>; el foco vuelve a quien lo abrió.
  dialogo.addEventListener("close", () => {
    window.clearInterval(reloj);
    const volver = origen?.isConnected ? origen : conFab ? fab : null;
    volver?.focus();
  });

  pintar();
  return { abrir };
};
