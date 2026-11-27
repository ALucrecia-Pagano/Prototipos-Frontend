import { CATALOGO } from "../../../data/catalogo";
import { CANTIDAD_EJEMPLOS, esPedidoEjemplo, generarPedidosEjemplo } from "../../../data/pedidosEjemplo";
import { formatearARS } from "../../../domain/dinero";
import { cantidadDeProductos, detalleLinea, fechaHoraPedido, textoCantidad } from "../../../domain/misPedidos";
import {
  FILTROS_ESTADO,
  FILTROS_MODO,
  TEXTO_FILTRO_ESTADO,
  TEXTO_FILTRO_MODO,
  accionesPosibles,
  calcularKpis,
  contarPorEstado,
  contarPorModo,
  esDeHoy,
  filtrarPedidos,
  horaPedido,
  pedidosNuevos,
  textoAccion,
  textoModoPanel,
  textoNuevoPedido,
  textoPago,
  type FiltroEstado,
  type FiltroModo,
  type FiltroPanel,
  type KpisPanel,
} from "../../../domain/panel";
import { estadoVisible, etiquetaEstado } from "../../../domain/pedido";
import { pedidos } from "../../../store/instancias";
import type { EstadoPedido, LineaPedido, Pedido } from "../../../types/Pedido";
import { badgeEstado } from "../../../ui/badgeEstado";
import { escapar } from "../../../ui/tarjetaProducto";
import { anunciar, avisar } from "../../../ui/toast";
import { logout } from "../../../utils/auth";
import { getSession } from "../../../utils/localStorage";
import { RUTAS } from "../../../utils/navigate";
import { montarLlamados } from "./llamados";

// Panel admin de pedidos (E10). Todo cálculo sale del dominio (panel.ts y
// pedido.ts); acá solo se pinta y se conectan los eventos. El store avisa los
// cambios propios y los de otras pestañas (evento storage).

const $ = <T extends Element>(sel: string): T | null => document.querySelector<T>(sel);

const RESALTADO_MS = 6000;
const ESCRITORIO = window.matchMedia("(min-width: 1024px)");

const lista = $<HTMLDivElement>("#adm-lista");
const resultado = $<HTMLParagraphElement>("#adm-resultado");
const vacio = $<HTMLDivElement>("#adm-vacio");
const vacioTitulo = $<HTMLElement>("#adm-vacio-titulo");
const vacioTexto = $<HTMLElement>("#adm-vacio-texto");
const vacioAccion = $<HTMLButtonElement>("#adm-vacio-accion");
const chipsEstado = $<HTMLDivElement>("[data-filtros='estado']");
const chipsModo = $<HTMLDivElement>("[data-filtros='modo']");
const botonCargar = $<HTMLButtonElement>("#adm-cargar");
const botonVaciar = $<HTMLButtonElement>("#adm-vaciar");
const dialogo = $<HTMLDialogElement>("#adm-confirmar");
const dialogoTitulo = $<HTMLElement>("#adm-confirmar-titulo");
const dialogoTexto = $<HTMLElement>("#adm-confirmar-texto");
const dialogoSi = $<HTMLButtonElement>("#adm-confirmar-si");

// — Header —
const usuario = $<HTMLSpanElement>("#adm-usuario");
const sesion = getSession();
if (usuario && sesion) usuario.textContent = sesion.email;
$<HTMLButtonElement>("#adm-salir")?.addEventListener("click", () => logout());
document.querySelectorAll<HTMLAnchorElement>("a[data-ruta]").forEach((a) => {
  a.href = a.dataset.ruta === "carta" ? RUTAS.carta : RUTAS.landing;
});

// — Estado de la vista —
let filtro: FiltroPanel = { estado: "todos", modo: "todos" };
const abiertos = new Set<string>();
const resaltados = new Map<string, number>(); // id → hasta cuándo (ms)
const conocidos = new Set(pedidos.todos().map((p) => p.id));
let accionPropia = false; // cargar/vaciar desde esta pestaña: no se anuncia como "nuevo"
let focoPendiente: string | null = null; // id del pedido al que devolver el foco
let firma = "";

// — Pintado: piezas —

const textoHora = (p: Pedido, ahora: Date): string =>
  esDeHoy(p.creadoEn, ahora) ? horaPedido(p.creadoEn) : fechaHoraPedido(p.creadoEn);

const etiquetaNuevo = (id: string): string =>
  resaltados.has(id) ? `<span class="adm-nuevo">Nuevo</span>` : "";

const botonDesplegar = (p: Pedido, clase: string, contenido: string): string => {
  const id = escapar(p.id);
  const abierto = abiertos.has(p.id);
  return `<button type="button" class="${clase}" data-desplegar="${id}" data-foco="desplegar:${id}" aria-expanded="${abierto}" aria-controls="adm-detalle-${id}">${contenido}<svg class="adm-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M6 9l6 6 6-6"/></svg></button>`;
};

const accionesHtml = (p: Pedido, ahora: Date): string => {
  const acciones = accionesPosibles(p, ahora);
  if (acciones.length === 0) return `<span class="adm-sin-acciones">Pedido cerrado</span>`;
  const id = escapar(p.id);
  return acciones
    .map((hacia) => {
      const principal = hacia !== "cancelado";
      return `<button type="button" class="btn ${principal ? "btn--primario" : "btn--texto adm-cancelar"} adm-accion" data-accion="${hacia}" data-id="${id}" data-foco="accion:${id}:${hacia}">${escapar(
        textoAccion(hacia, p.entrega.modo)
      )}<span class="visually-hidden"> el pedido ${id}</span></button>`;
    })
    .join("");
};

const lineaHtml = (l: LineaPedido): string => {
  const detalle = detalleLinea(l, CATALOGO);
  return `<li class="adm-linea">
      <span class="adm-linea__cantidad num">${l.cantidad} ×</span>
      <span class="adm-linea__info">
        <span class="adm-linea__nombre">${escapar(l.nombre)}</span>
        ${detalle ? `<span class="adm-linea__detalle">${escapar(detalle)}</span>` : ""}
        ${l.nota ? `<span class="adm-linea__detalle adm-linea__nota">Nota: “${escapar(l.nota)}”</span>` : ""}
      </span>
      <span class="adm-linea__precio num">${formatearARS(l.precioUnitario * l.cantidad)}</span>
    </li>`;
};

const dato = (nombre: string, valor: string): string =>
  `<div class="adm-dato"><dt>${nombre}</dt><dd>${valor}</dd></div>`;

const detalleHtml = (p: Pedido, nivel: 3 | 4): string => {
  const { entrega } = p;
  const datos: string[] = [dato("Cliente", `${escapar(entrega.nombre)} <span class="adm-dato__extra">${escapar(p.clienteEmail)}</span>`)];
  if (entrega.modo === "delivery") {
    datos.push(
      dato(
        "Dirección",
        `${escapar(entrega.direccion)}${entrega.referencia ? `<span class="adm-dato__extra">Referencia: ${escapar(entrega.referencia)}</span>` : ""}`
      )
    );
  }
  if (entrega.modo === "local") datos.push(dato("Mesa", `<span class="num">${entrega.mesa}</span>`));
  if (entrega.modo !== "local") {
    datos.push(dato("Teléfono", `<a class="adm-tel" href="tel:${escapar(entrega.telefono.replace(/[^\d+]/g, ""))}">${escapar(entrega.telefono)}</a>`));
  }
  datos.push(dato("Pago", `${textoPago(p.pago)} <span class="adm-dato__extra">simulado</span>`));
  datos.push(dato("Nota para la cocina", p.nota ? `“${escapar(p.nota)}”` : `<span class="adm-dato__extra">Sin nota</span>`));

  return `<div class="adm-detalle__contenido">
      <div class="adm-detalle__lineas">
        <h${nivel} class="adm-detalle__titulo">Productos</h${nivel}>
        <ul class="adm-lineas" role="list">${p.lineas.map(lineaHtml).join("")}</ul>
        <dl class="adm-totales">
          <div><dt>Subtotal</dt><dd class="num">${formatearARS(p.subtotal)}</dd></div>
          <div><dt>Envío</dt><dd class="num">${p.envio === 0 ? "Sin cargo" : formatearARS(p.envio)}</dd></div>
          <div class="adm-totales__total"><dt>Total</dt><dd class="num">${formatearARS(p.total)}</dd></div>
        </dl>
      </div>
      <div class="adm-detalle__datos">
        <h${nivel} class="adm-detalle__titulo">Entrega y pago</h${nivel}>
        <dl class="adm-datos">${datos.join("")}</dl>
      </div>
    </div>`;
};

const claseFila = (p: Pedido): string => (resaltados.has(p.id) ? " adm-pedido--nuevo" : "");

// — Tabla (desde 1024 px) —

const filaHtml = (p: Pedido, ahora: Date): string => {
  const id = escapar(p.id);
  const estado = estadoVisible(p, ahora);
  const abierto = abiertos.has(p.id);
  return `<tbody class="adm-grupo${claseFila(p)}" data-pedido-id="${id}">
      <tr class="adm-fila">
        <th scope="row" class="adm-fila__numero">${botonDesplegar(
          p,
          "adm-desplegar",
          `<span class="num">${id}</span><span class="visually-hidden">: ${abierto ? "ocultar" : "ver"} detalle</span>`
        )}${etiquetaNuevo(p.id)}</th>
        <td class="num"><time datetime="${escapar(p.creadoEn)}">${escapar(textoHora(p, ahora))}</time></td>
        <td>${escapar(p.entrega.nombre)}</td>
        <td>${escapar(textoModoPanel(p.entrega))}</td>
        <td class="num">${cantidadDeProductos(p)}</td>
        <td class="num adm-fila__total">${formatearARS(p.total)}</td>
        <td>${badgeEstado(estado, p.entrega.modo)}</td>
        <td><div class="adm-acciones" data-acciones="${id}">${accionesHtml(p, ahora)}</div></td>
      </tr>
      <tr class="adm-detalle" id="adm-detalle-${id}" ${abierto ? "" : "hidden"}>
        <td colspan="8">${detalleHtml(p, 3)}</td>
      </tr>
    </tbody>`;
};

const descripcionFiltro = (): string => {
  const partes: string[] = [];
  if (filtro.estado !== "todos") partes.push(TEXTO_FILTRO_ESTADO[filtro.estado]);
  if (filtro.modo !== "todos") partes.push(TEXTO_FILTRO_MODO[filtro.modo]);
  return partes.length ? partes.join(" · ") : "todos";
};

const tablaHtml = (visibles: readonly Pedido[], total: number, ahora: Date): string => `
  <table class="adm-tabla">
    <caption class="adm-tabla__caption">Pedidos (${escapar(descripcionFiltro())}): ${visibles.length} de ${total}, del más nuevo al más viejo</caption>
    <thead>
      <tr>
        <th scope="col">Pedido</th>
        <th scope="col">Hora</th>
        <th scope="col">Cliente</th>
        <th scope="col">Modo</th>
        <th scope="col">Productos</th>
        <th scope="col" class="adm-tabla__derecha">Total</th>
        <th scope="col">Estado</th>
        <th scope="col">Acciones</th>
      </tr>
    </thead>
    ${visibles.map((p) => filaHtml(p, ahora)).join("")}
  </table>`;

// — Tarjetas (mobile) —

const tarjetaHtml = (p: Pedido, ahora: Date): string => {
  const id = escapar(p.id);
  const estado = estadoVisible(p, ahora);
  const abierto = abiertos.has(p.id);
  return `<li class="adm-tarjeta${claseFila(p)}" data-pedido-id="${id}">
      <article aria-labelledby="adm-tarjeta-${id}">
        <div class="adm-tarjeta__cabecera">
          <h3 class="adm-tarjeta__numero num" id="adm-tarjeta-${id}"><span class="visually-hidden">Pedido </span>${id}</h3>
          ${etiquetaNuevo(p.id)}
          ${badgeEstado(estado, p.entrega.modo, "adm-tarjeta__estado")}
        </div>
        <p class="adm-tarjeta__meta"><time datetime="${escapar(p.creadoEn)}">${escapar(textoHora(p, ahora))}</time><span aria-hidden="true"> · </span><span class="visually-hidden">, </span>${escapar(textoModoPanel(p.entrega))}</p>
        <p class="adm-tarjeta__cliente">${escapar(p.entrega.nombre)}</p>
        <p class="adm-tarjeta__resumen">${escapar(textoCantidad(cantidadDeProductos(p)))}<span aria-hidden="true"> · </span><span class="visually-hidden">, total </span><strong class="num">${formatearARS(p.total)}</strong></p>
        ${botonDesplegar(p, "adm-desplegar adm-desplegar--tarjeta", `<span>${abierto ? "Ocultar detalle" : "Ver detalle"}</span><span class="visually-hidden"> del pedido ${id}</span>`)}
        <div class="adm-detalle" id="adm-detalle-${id}" ${abierto ? "" : "hidden"}>${detalleHtml(p, 4)}</div>
        <div class="adm-acciones" data-acciones="${id}">${accionesHtml(p, ahora)}</div>
      </article>
    </li>`;
};

// — Pintado: página —

const pintarKpis = (kpis: KpisPanel): void => {
  document.querySelectorAll<HTMLElement>("[data-kpi]").forEach((el) => {
    const clave = el.dataset.kpi as keyof KpisPanel;
    el.textContent = clave === "facturacion" ? formatearARS(kpis.facturacion) : String(kpis[clave]);
  });
};

const chipHtml = (grupo: "estado" | "modo", valor: string, texto: string, n: number, activo: boolean): string =>
  `<button type="button" class="chip chip--filtro adm-chip" data-filtro="${grupo}" data-valor="${valor}" data-foco="filtro:${grupo}:${valor}" aria-pressed="${activo}">${escapar(
    texto
  )}<span class="adm-chip__n num"><span class="visually-hidden">: </span>${n}<span class="visually-hidden"> ${n === 1 ? "pedido" : "pedidos"}</span></span></button>`;

const pintarFiltros = (todos: readonly Pedido[], ahora: Date): void => {
  const porEstado = contarPorEstado(todos, filtro.modo, ahora);
  const porModo = contarPorModo(todos, filtro.estado, ahora);
  if (chipsEstado) {
    chipsEstado.innerHTML = FILTROS_ESTADO.map((e) =>
      chipHtml("estado", e, TEXTO_FILTRO_ESTADO[e], porEstado[e], filtro.estado === e)
    ).join("");
  }
  if (chipsModo) {
    chipsModo.innerHTML = FILTROS_MODO.map((m) =>
      chipHtml("modo", m, TEXTO_FILTRO_MODO[m], porModo[m], filtro.modo === m)
    ).join("");
  }
};

const pintarVacio = (hayPedidos: boolean): void => {
  if (!vacioTitulo || !vacioTexto || !vacioAccion) return;
  if (hayPedidos) {
    vacioTitulo.textContent = "No hay pedidos con estos filtros";
    vacioTexto.textContent = "Probá con otro estado o modo, o mirá todos los pedidos.";
    vacioAccion.textContent = "Ver todos los pedidos";
    vacioAccion.dataset.hacer = "ver-todos";
  } else {
    vacioTitulo.textContent = "Todavía no hay pedidos";
    vacioTexto.textContent =
      "Cuando un cliente confirme un pedido aparece acá al instante. Para probar el panel, cargá los pedidos de ejemplo.";
    vacioAccion.textContent = "Cargar pedidos de ejemplo";
    vacioAccion.dataset.hacer = "cargar";
  }
};

// El foco vive en elementos que se vuelven a pintar: se recuerda por data-foco.
const claveDeFoco = (): string | null => {
  const activo = document.activeElement as HTMLElement | null;
  return activo?.dataset.foco ?? null;
};

const enfocar = (clave: string | null): void => {
  if (!clave) return;
  Array.from(document.querySelectorAll<HTMLElement>("[data-foco]"))
    .find((el) => el.dataset.foco === clave)
    ?.focus();
};

// Tras cambiar un estado el botón usado desaparece: el foco va a la siguiente
// acción del mismo pedido o, si quedó cerrado, a su número.
const enfocarPedido = (id: string): void => {
  const contenedor = Array.from(document.querySelectorAll<HTMLElement>("[data-acciones]")).find(
    (el) => el.dataset.acciones === id
  );
  const destino =
    contenedor?.querySelector<HTMLElement>("button") ??
    Array.from(document.querySelectorAll<HTMLElement>("[data-desplegar]")).find((el) => el.dataset.desplegar === id);
  destino?.focus();
};

const pintar = (): void => {
  if (!lista) return;
  const ahora = new Date();
  const todos = pedidos.todos();
  const visibles = filtrarPedidos(todos, filtro, ahora);
  const foco = claveDeFoco();

  pintarKpis(calcularKpis(todos, ahora));
  pintarFiltros(todos, ahora);

  if (resultado) {
    // En la tabla lo dice el <caption>; en tarjetas, este párrafo.
    resultado.textContent = todos.length && !ESCRITORIO.matches
      ? `Mostrando ${visibles.length} de ${todos.length} ${todos.length === 1 ? "pedido" : "pedidos"}.`
      : "";
  }
  if (vacio) vacio.hidden = visibles.length > 0;
  pintarVacio(todos.length > 0);
  if (botonVaciar) botonVaciar.disabled = todos.length === 0;

  lista.innerHTML =
    visibles.length === 0
      ? ""
      : ESCRITORIO.matches
        ? tablaHtml(visibles, todos.length, ahora)
        : `<ol class="adm-tarjetas" role="list">${visibles.map((p) => tarjetaHtml(p, ahora)).join("")}</ol>`;

  if (focoPendiente) {
    enfocarPedido(focoPendiente);
    focoPendiente = null;
  } else {
    enfocar(foco);
  }
  firma = firmaActual(ahora);
};

// Qué se ve: estados visibles (la simulación avanza sola) y resaltados vigentes.
const firmaActual = (ahora: Date): string =>
  pedidos
    .todos()
    .map((p) => `${p.id}:${estadoVisible(p, ahora)}`)
    .join("|") + `#${[...resaltados.keys()].join(",")}`;

// — En vivo —

const alCambiarPedidos = (todos: readonly Pedido[]): void => {
  const nuevos = pedidosNuevos(conocidos, todos);
  for (const p of todos) conocidos.add(p.id);
  if (!accionPropia && nuevos.length > 0) {
    const hasta = Date.now() + RESALTADO_MS;
    for (const p of nuevos) resaltados.set(p.id, hasta);
    avisar(nuevos.map(textoNuevoPedido).join(". "));
  }
  pintar();
};

const cadaSegundo = (): void => {
  const ahora = Date.now();
  for (const [id, hasta] of resaltados) if (hasta <= ahora) resaltados.delete(id);
  if (firmaActual(new Date(ahora)) !== firma) pintar();
};

// — Confirmación (<dialog>) —

interface Confirmacion {
  readonly titulo: string;
  readonly texto: string;
  readonly si: string;
  readonly alConfirmar: () => void;
  readonly origen?: string | null; // data-foco del botón que abrió el diálogo
}

let pendiente: Confirmacion | null = null;

const confirmar = (c: Confirmacion): void => {
  if (!dialogo || !dialogoTitulo || !dialogoTexto || !dialogoSi) return;
  pendiente = { ...c, origen: claveDeFoco() };
  dialogoTitulo.textContent = c.titulo;
  dialogoTexto.textContent = c.texto;
  dialogoSi.textContent = c.si;
  dialogo.returnValue = "";
  dialogo.showModal();
};

dialogo?.addEventListener("close", () => {
  const c = pendiente;
  pendiente = null;
  if (!c) return;
  if (dialogo.returnValue === "confirmar") c.alConfirmar();
  // Si el botón que lo abrió se volvió a pintar mientras estaba abierto, el
  // navegador no puede devolverle el foco: se busca su reemplazo.
  else if (document.activeElement === document.body || document.activeElement === null) enfocar(c.origen ?? null);
});

// — Acciones —

const cambiar = (id: string, hacia: EstadoPedido): void => {
  const actualizado = pedidos.cambiarEstado(id, hacia);
  if (!actualizado) {
    avisar(`No se pudo cambiar el pedido ${id}: su estado ya cambió. Revisá la lista.`);
    pintar();
    return;
  }
  anunciar(`Pedido ${id}: ${etiquetaEstado(actualizado.estado, actualizado.entrega.modo)}.`);
};

const pedirCambio = (id: string, hacia: EstadoPedido): void => {
  const pedido = pedidos.buscar(id);
  if (!pedido) return;
  if (hacia !== "cancelado") {
    focoPendiente = id;
    cambiar(id, hacia);
    return;
  }
  confirmar({
    titulo: `¿Cancelar el pedido ${id}?`,
    texto: `${pedido.entrega.nombre} · ${textoModoPanel(pedido.entrega)} · ${formatearARS(
      pedido.total
    )}. El cliente lo va a ver como cancelado en su seguimiento. No se puede deshacer.`,
    si: "Sí, cancelar pedido",
    alConfirmar: () => {
      focoPendiente = id;
      cambiar(id, "cancelado");
    },
  });
};

const cargarEjemplos = (): void => {
  const ids = Array.from({ length: CANTIDAD_EJEMPLOS }, () => pedidos.reservarId());
  const ejemplos = generarPedidosEjemplo(ids, new Date());
  // Los pedidos reales se conservan; los ejemplos anteriores se reemplazan.
  const reales = pedidos.todos().filter((p) => !esPedidoEjemplo(p));
  accionPropia = true;
  pedidos.reemplazar([...reales, ...ejemplos].sort((a, b) => a.creadoEn.localeCompare(b.creadoEn)));
  accionPropia = false;
  avisar(`Cargamos ${ejemplos.length} pedidos de ejemplo.`);
};

const vaciar = (): void => {
  const n = pedidos.todos().length;
  if (n === 0) return;
  confirmar({
    titulo: "¿Vaciar todos los pedidos?",
    texto: `Se borran ${n === 1 ? "el pedido guardado" : `los ${n} pedidos guardados`} en este navegador, también los de los clientes. Las cuentas y las sesiones no se tocan.`,
    si: "Sí, vaciar pedidos",
    alConfirmar: () => {
      accionPropia = true;
      pedidos.vaciar();
      accionPropia = false;
      abiertos.clear();
      resaltados.clear();
      avisar("Vaciamos los pedidos.");
      botonCargar?.focus();
    },
  });
};

const verTodos = (): void => {
  filtro = { estado: "todos", modo: "todos" };
  pintar();
  enfocar("filtro:estado:todos");
};

// — Eventos —

botonCargar?.addEventListener("click", cargarEjemplos);
botonVaciar?.addEventListener("click", vaciar);
vacioAccion?.addEventListener("click", () => {
  if (vacioAccion.dataset.hacer === "cargar") cargarEjemplos();
  else verTodos();
});

document.querySelector(".adm-filtros")?.addEventListener("click", (e) => {
  const chip = (e.target as Element).closest<HTMLButtonElement>("[data-filtro]");
  if (!chip) return;
  const valor = chip.dataset.valor ?? "todos";
  filtro =
    chip.dataset.filtro === "estado"
      ? { ...filtro, estado: valor as FiltroEstado }
      : { ...filtro, modo: valor as FiltroModo };
  pintar();
});

lista?.addEventListener("click", (e) => {
  const objetivo = e.target as Element;

  const desplegar = objetivo.closest<HTMLButtonElement>("[data-desplegar]");
  if (desplegar) {
    const id = desplegar.dataset.desplegar ?? "";
    if (abiertos.has(id)) abiertos.delete(id);
    else abiertos.add(id);
    pintar();
    return;
  }

  const accion = objetivo.closest<HTMLButtonElement>("[data-accion]");
  if (accion) pedirCambio(accion.dataset.id ?? "", accion.dataset.accion as EstadoPedido);
});

ESCRITORIO.addEventListener("change", () => pintar());

pintar();
pedidos.suscribir(alCambiarPedidos);
window.setInterval(cadaSegundo, 1000);
montarLlamados();
