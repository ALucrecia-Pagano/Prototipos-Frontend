import type {
  Categoria,
  CategoriaId,
  Extra,
  OpcionTamanio,
  Producto,
} from "../types/Producto";

// Carta ficticia: precios en pesos enteros (fines de 2026). Fuente única:
// el carrito guarda solo ids y los precios se calculan siempre desde acá.

type Tamanios = readonly [OpcionTamanio, ...OpcionTamanio[]];

export const CATEGORIAS: readonly Categoria[] = [
  { id: "combos", nombre: "Combos", acento: "bos", frase: "Todo en un pedido y a mejor precio." },
  { id: "hamburguesas", nombre: "Hamburguesas", acento: "guesas", frase: "Smash en plancha de hierro y pan de papa del día." },
  { id: "pizzas", nombre: "Pizzas", acento: "zzas", frase: "Masa de 48 horas y horno bien caliente." },
  { id: "para-compartir", nombre: "Para compartir", acento: "compartir", frase: "Al centro de la mesa, para picar entre todos." },
  { id: "dips", nombre: "Dips", acento: "Dips", frase: "Para mojar, untar y compartir." },
  { id: "hot-dogs", nombre: "Hot dogs", acento: "dogs", frase: "Salchichas grilladas y toppings crocantes." },
  { id: "papas", nombre: "Papas", acento: "pas", frase: "Cortadas a mano, con doble cocción." },
  { id: "postres", nombre: "Postres", acento: "tres", frase: "Para cerrar con algo dulce." },
  { id: "bebidas", nombre: "Bebidas", acento: "bidas", frase: "Jugos de autor — jugos naturales, sin alcohol —, limonadas caseras y refrescos fríos." },
];

const TAMANIOS_BURGER: Tamanios = [
  { id: "simple", nombre: "Simple", detalle: "1 medallón de 90 g", precioExtra: 0 },
  { id: "doble", nombre: "Doble", detalle: "2 medallones de 90 g", precioExtra: 3200 },
  { id: "triple", nombre: "Triple", detalle: "3 medallones de 90 g", precioExtra: 6000 },
];

const EXTRAS_BURGER: readonly Extra[] = [
  { id: "bacon", nombre: "Bacon crocante", precio: 1800 },
  { id: "cheddar-extra", nombre: "Cheddar extra", precio: 1200 },
  { id: "huevo", nombre: "Huevo frito", precio: 1000 },
  { id: "cebolla-crispy", nombre: "Cebolla crispy", precio: 900 },
  { id: "pan-sin-tacc", nombre: "Pan sin TACC", precio: 1500 },
];

const EXTRAS_BURGER_VEGANA: readonly Extra[] = [
  { id: "cebolla-crispy", nombre: "Cebolla crispy", precio: 900 },
  { id: "pan-sin-tacc", nombre: "Pan sin TACC", precio: 1500 },
];

const LINEA_JUGOS_AUTOR = "Jugos de autor · jugos naturales, sin alcohol";

const TAMANIOS_PIZZA: Tamanios = [
  { id: "chica", nombre: "Chica", detalle: "4 porciones", precioExtra: 0 },
  { id: "grande", nombre: "Grande", detalle: "8 porciones", precioExtra: 6000 },
];

const TAMANIOS_COMPARTIR: Tamanios = [
  { id: "individual", nombre: "Individual", precioExtra: 0 },
  { id: "compartir", nombre: "Para compartir", precioExtra: 4500 },
];

const TAMANIO_UNICO: Tamanios = [{ id: "unico", nombre: "Único", precioExtra: 0 }];

const EXTRAS_HOTDOG: readonly Extra[] = [
  { id: "papas-pay", nombre: "Papas pay", precio: 600 },
  { id: "cheddar", nombre: "Cheddar", precio: 1000 },
  { id: "bacon", nombre: "Bacon", precio: 1500 },
];

const TAMANIOS_PAPAS: Tamanios = [
  { id: "porcion", nombre: "Porción", precioExtra: 0 },
  { id: "grande", nombre: "Grande", precioExtra: 2500 },
];

const TAMANIOS_PAPAS_CLASICAS: Tamanios = [
  { id: "chica", nombre: "Chica", detalle: "Porción individual", precioExtra: 0 },
  { id: "mediana", nombre: "Mediana", detalle: "Para picar", precioExtra: 1600 },
  { id: "grande", nombre: "Grande", detalle: "Para compartir", precioExtra: 3000 },
];

const EXTRAS_PAPAS_CLASICAS: readonly Extra[] = [
  { id: "cheddar", nombre: "Cheddar fundido", precio: 1200 },
  { id: "bacon", nombre: "Bacon crocante", precio: 1500 },
  { id: "alioli", nombre: "Alioli casero", precio: 900 },
];

const OPCIONES_COMBO_FAMILIAR: Tamanios = [
  { id: "gaseosas", nombre: "Con gaseosas", detalle: "3 gaseosas de 500 ml, cola o lima-limón", precioExtra: 0 },
  { id: "malteadas", nombre: "Con malteadas", detalle: "3 malteadas de vainilla, chocolate o frutilla", precioExtra: 4800 },
];

const TAMANIOS_BOMBAS: Tamanios = [
  { id: "6u", nombre: "6 unidades", precioExtra: 0 },
  { id: "12u", nombre: "12 unidades", precioExtra: 7900 },
];

const TAMANIO_POSTRE: Tamanios = [{ id: "porcion", nombre: "Porción", precioExtra: 0 }];

const TAMANIOS_BEBIDA: Tamanios = [
  { id: "500ml", nombre: "500 ml", precioExtra: 0 },
  { id: "1l", nombre: "1 L", precioExtra: 2000 },
];

export const CATALOGO: readonly Producto[] = [
  // — Combos (precio cerrado, menor que la suma de las partes) —
  {
    id: "combo-pareja",
    nombre: "Combo para dos",
    acento: "para dos",
    descripcion:
      "Dos Clásicas Smash recién salidas de la plancha, papas fritas clásicas medianas, seis bombas de papa con su mayonesa de pimentón ahumado y dos gaseosas de 500 ml.",
    categoria: "combos",
    precioBase: 46900,
    ingredientes: [
      "2 hamburguesas Clásica Smash",
      "papas fritas clásicas medianas",
      "6 bombas de papa",
      "2 gaseosas de 500 ml",
    ],
    alergenos: ["gluten", "lacteos", "huevo", "mostaza"],
    etiquetas: ["para-compartir"],
    tamanios: TAMANIO_UNICO,
    extras: [],
    imagen: { id: "combo-pareja", alt: "Dos hamburguesas con queso servidas en platos sobre una mesa de madera" },
  },
  {
    id: "combo-familiar",
    nombre: "Combo familiar",
    acento: "familiar",
    descripcion:
      "Para tres: tres Clásicas Smash, dos papas fritas clásicas grandes para el centro y tres bebidas, gaseosas o malteadas.",
    categoria: "combos",
    precioBase: 63900,
    ingredientes: ["3 hamburguesas Clásica Smash", "2 papas fritas clásicas grandes", "3 gaseosas de 500 ml o 3 malteadas"],
    alergenos: ["gluten", "lacteos", "huevo", "mostaza"],
    etiquetas: ["para-compartir"],
    tamanios: OPCIONES_COMBO_FAMILIAR,
    extras: [],
    imagen: { id: "combo-familiar", alt: "Mesa con tres hamburguesas, papas fritas y bebidas para compartir" },
  },

  // — Hamburguesas —
  {
    id: "smash-clasica",
    nombre: "La Clásica Smash",
    acento: "Smash",
    descripcion: "Medallón aplastado en la plancha hasta dorar los bordes, cheddar fundido y la salsa de la casa.",
    categoria: "hamburguesas",
    precioBase: 13900,
    ingredientes: ["medallón smash", "cheddar", "cebolla brunoise", "pepinos", "salsa de la casa", "pan de papa"],
    alergenos: ["gluten", "lacteos", "huevo", "mostaza"],
    etiquetas: [],
    tamanios: TAMANIOS_BURGER,
    extras: EXTRAS_BURGER,
    imagen: { id: "smash-clasica", alt: "Hamburguesa smash con cheddar derretido en pan de papa" },
    destacado: {
      orden: 1,
      tono: "#c8813a",
      flotantes: [
        { imagen: "pepinos", x: -0.78, y: -0.42, escala: 0.5, profundidad: 0.7 },
        { imagen: "cheddar", x: 0.74, y: 0.36, escala: 0.6, profundidad: 0.4 },
      ],
    },
  },
  {
    id: "ahumada",
    nombre: "La Ahumada",
    acento: "Ahumada",
    descripcion: "Bacon crocante, cebolla caramelizada y huevo frito, con barbacoa casera ahumada.",
    categoria: "hamburguesas",
    precioBase: 16900,
    ingredientes: ["bacon crocante", "cheddar", "cebolla caramelizada", "huevo frito", "barbacoa casera", "pan de papa"],
    alergenos: ["gluten", "lacteos", "huevo", "mostaza"],
    etiquetas: [],
    tamanios: TAMANIOS_BURGER,
    extras: EXTRAS_BURGER,
    imagen: { id: "ahumada", alt: "Hamburguesa con bacon, cebolla caramelizada y huevo frito" },
    destacado: {
      orden: 5,
      tono: "#6b3a24",
      flotantes: [
        { imagen: "bacon", x: -0.8, y: 0.3, escala: 0.6, profundidad: 0.6 },
        { imagen: "cebolla-morada", x: 0.76, y: -0.4, escala: 0.5, profundidad: 0.35 },
      ],
    },
  },
  {
    id: "brasa-picante",
    nombre: "Brasa Picante",
    acento: "Picante",
    descripcion: "Medallón smash con queso danbo fundido, rodajas de jalapeño, cebolla crispy y emulsión de chipotle ahumado.",
    categoria: "hamburguesas",
    precioBase: 16500,
    ingredientes: ["medallón smash", "danbo", "jalapeños", "mayo chipotle", "cebolla crispy", "pan de papa"],
    alergenos: ["gluten", "lacteos", "huevo"],
    etiquetas: ["picante"],
    tamanios: TAMANIOS_BURGER,
    extras: EXTRAS_BURGER,
    imagen: { id: "brasa-picante", alt: "Hamburguesa smash con queso danbo fundido y rodajas de jalapeño" },
  },
  {
    id: "huerta",
    nombre: "La Huerta",
    acento: "Huerta",
    descripcion: "Medallón de garbanzos y remolacha a la plancha con palta, tomate fresco, hojas verdes y mayonesa de ajo asado.",
    categoria: "hamburguesas",
    precioBase: 15900,
    ingredientes: ["medallón de garbanzos y remolacha", "palta", "tomate", "lechuga", "mayo de ajo asado", "pan de papa"],
    alergenos: ["gluten", "huevo"],
    etiquetas: ["veggie"],
    tamanios: TAMANIOS_BURGER,
    extras: EXTRAS_BURGER,
    imagen: { id: "huerta", alt: "Hamburguesa vegetariana con medallón de garbanzos, hojas verdes y palta" },
  },
  {
    id: "vegana",
    nombre: "La Vegana",
    acento: "Vegana",
    descripcion: "Medallón de tempeh grillado en pan integral con semillas, tomate, pepinillos, mix de hojas y mayonesa vegetal; sale con papas fritas, chucrut y salsa de tomate ahumada.",
    categoria: "hamburguesas",
    precioBase: 16900,
    ingredientes: [
      "medallón de tempeh grillado",
      "pan integral con semillas",
      "tomate",
      "pepinillos",
      "mix de hojas",
      "mayonesa vegetal",
      "papas fritas",
      "chucrut",
      "salsa de tomate ahumada",
    ],
    alergenos: ["gluten", "soja", "sesamo"],
    etiquetas: ["vegana", "nuevo"],
    tamanios: [
      { id: "simple", nombre: "Simple", detalle: "1 medallón de tempeh", precioExtra: 0 },
      { id: "doble", nombre: "Doble", detalle: "2 medallones de tempeh", precioExtra: 3200 },
    ],
    extras: EXTRAS_BURGER_VEGANA,
    imagen: {
      id: "vegana",
      alt: "Hamburguesa vegana de tempeh en pan integral con semillas, acompañada de papas fritas, chucrut y salsa de tomate ahumada",
    },
  },
  {
    id: "doble-malbec",
    nombre: "Doble Malbec",
    acento: "Malbec",
    descripcion: "Doble medallón en pan brioche con champiñones dorados, reducción de cebolla al malbec, queso azul y hojas verdes.",
    categoria: "hamburguesas",
    precioBase: 18900,
    ingredientes: ["medallón smash", "cebolla al malbec", "champiñones salteados", "queso azul", "rúcula", "pan brioche"],
    alergenos: ["gluten", "lacteos", "huevo", "sesamo", "sulfitos"],
    etiquetas: [],
    tamanios: TAMANIOS_BURGER,
    extras: EXTRAS_BURGER,
    imagen: { id: "doble-malbec", alt: "Hamburguesa alta en pan brioche con sésamo, champiñones salteados y hojas verdes" },
  },

  // — Pizzas —
  {
    id: "muzza-casa",
    nombre: "Muzza de la casa",
    acento: "casa",
    descripcion: "La de siempre: salsa de tomate, mucha muzzarella, orégano y aceitunas.",
    categoria: "pizzas",
    precioBase: 15500,
    ingredientes: ["salsa de tomate", "muzzarella", "orégano", "aceitunas verdes"],
    alergenos: ["gluten", "lacteos"],
    etiquetas: ["veggie"],
    tamanios: TAMANIOS_PIZZA,
    extras: [],
    imagen: { id: "muzza-casa", alt: "Pizza de muzzarella entera vista desde arriba" },
  },
  {
    id: "especial-casa",
    nombre: "Especial de la casa",
    acento: "de la casa",
    descripcion: "Pepperoni, champiñones y cebolla morada sobre muzzarella. La pizza que más sale del horno.",
    categoria: "pizzas",
    precioBase: 19500,
    ingredientes: ["salsa de tomate", "muzzarella", "pepperoni", "champiñones", "cebolla morada"],
    alergenos: ["gluten", "lacteos"],
    etiquetas: [],
    tamanios: TAMANIOS_PIZZA,
    extras: [],
    imagen: { id: "especial-casa", alt: "Pizza con pepperoni, champiñones y cebolla morada" },
    destacado: {
      orden: 2,
      tono: "#b5462f",
      flotantes: [
        { imagen: "pepperoni", x: -0.76, y: -0.36, escala: 0.45, profundidad: 0.65 },
        { imagen: "champinon", x: 0.8, y: 0.28, escala: 0.45, profundidad: 0.4 },
        { imagen: "cebolla-morada", x: 0.42, y: -0.82, escala: 0.4, profundidad: 0.25 },
      ],
    },
  },
  {
    id: "fugazzeta",
    nombre: "Fugazzeta con champiñones",
    acento: "champiñones",
    descripcion: "Masa de fermentación lenta gratinada con muzzarella, cebolla dorada y champiñones salteados a la plancha.",
    categoria: "pizzas",
    precioBase: 18500,
    ingredientes: ["muzzarella", "cebolla", "champiñones salteados", "aceite de oliva"],
    alergenos: ["gluten", "lacteos"],
    etiquetas: ["veggie"],
    tamanios: TAMANIOS_PIZZA,
    extras: [],
    imagen: { id: "fugazzeta", alt: "Pizza fugazzeta gratinada con muzzarella, cebolla y champiñones salteados" },
  },
  {
    id: "napo-albahaca",
    nombre: "Napo con albahaca",
    acento: "albahaca",
    descripcion: "Tomate en rodajas, ajo y albahaca fresca sobre muzzarella.",
    categoria: "pizzas",
    precioBase: 17000,
    ingredientes: ["salsa de tomate", "muzzarella", "tomate en rodajas", "ajo", "albahaca fresca"],
    alergenos: ["gluten", "lacteos"],
    etiquetas: ["veggie"],
    tamanios: TAMANIOS_PIZZA,
    extras: [],
    imagen: { id: "napo-albahaca", alt: "Pizza napolitana con rodajas de tomate y albahaca" },
  },

  // — Para compartir —
  {
    id: "nachos-cheddar",
    nombre: "Nachos cheddar y jalapeño",
    acento: "cheddar",
    descripcion: "Totopos de maíz con salsa cheddar caliente y jalapeños.",
    categoria: "para-compartir",
    precioBase: 11900,
    ingredientes: ["totopos de maíz", "salsa cheddar", "jalapeños"],
    alergenos: ["lacteos"],
    etiquetas: ["veggie", "picante"],
    tamanios: TAMANIOS_COMPARTIR,
    extras: [],
    imagen: { id: "nachos-cheddar", alt: "Plato de nachos con queso cheddar fundido y jalapeños" },
  },
  {
    id: "nachos-cargados",
    nombre: "Nachos cargados",
    acento: "cargados",
    descripcion: "Carne, guacamole, pico de gallo y crema sobre totopos con cheddar. Para compartir.",
    categoria: "para-compartir",
    precioBase: 14500,
    ingredientes: ["totopos de maíz", "carne picada", "guacamole", "pico de gallo", "crema ácida", "salsa cheddar"],
    alergenos: ["lacteos"],
    etiquetas: ["para-compartir"],
    tamanios: TAMANIOS_COMPARTIR,
    extras: [],
    imagen: { id: "nachos-cargados", alt: "Nachos con carne, guacamole, pico de gallo y crema" },
    destacado: {
      orden: 3,
      tono: "#d9a441",
      flotantes: [
        { imagen: "tomate-rodaja", x: -0.8, y: 0.34, escala: 0.45, profundidad: 0.6 },
        { imagen: "jalapeno", x: 0.78, y: -0.38, escala: 0.4, profundidad: 0.4 },
        { imagen: "palta", x: 0.5, y: 0.8, escala: 0.5, profundidad: 0.25 },
      ],
    },
  },
  {
    id: "pollo-frito",
    nombre: "Pollo frito crocante",
    acento: "crocante",
    descripcion: "Presas de pollo rebozado en doble fritura con salsa barbacoa ahumada para mojar.",
    categoria: "para-compartir",
    precioBase: 13900,
    ingredientes: ["presas de pollo", "rebozado crocante", "salsa barbacoa"],
    alergenos: ["gluten", "huevo"],
    etiquetas: [],
    tamanios: TAMANIOS_COMPARTIR,
    extras: [],
    imagen: { id: "pollo-frito", alt: "Presas de pollo frito rebozado con un pote de salsa barbacoa" },
  },
  {
    id: "bombas-papa",
    nombre: "Bombas de papa",
    acento: "papa",
    descripcion:
      "Bombas de puré con corazón de muzzarella, rebozadas en panko y fritas hasta dorar, con mayonesa de pimentón ahumado para mojar.",
    categoria: "para-compartir",
    precioBase: 9500,
    ingredientes: ["puré de papa", "muzzarella", "panko", "mayonesa de pimentón ahumado"],
    alergenos: ["gluten", "lacteos", "huevo"],
    etiquetas: ["veggie", "nuevo"],
    tamanios: TAMANIOS_BOMBAS,
    extras: [],
    imagen: { id: "bombas-papa", alt: "Bombas de papa doradas y crocantes con un pote de mayonesa de pimentón ahumado" },
  },

  // — Dips —
  {
    id: "provoleta",
    nombre: "Provoleta grillada",
    acento: "grillada",
    descripcion: "Provoleta dorada a la plancha de hierro con tomates confitados, romero fresco y pan tostado.",
    categoria: "dips",
    precioBase: 12900,
    ingredientes: ["provoleta", "tomates confitados", "romero fresco", "pan tostado"],
    alergenos: ["lacteos", "gluten"],
    etiquetas: ["veggie"],
    tamanios: TAMANIOS_COMPARTIR,
    extras: [],
    imagen: { id: "provoleta", alt: "Provoleta dorada en plancha de hierro con tomates confitados, romero y pan tostado" },
  },
  {
    id: "hummus",
    nombre: "Hummus de garbanzos",
    acento: "garbanzos",
    descripcion: "Puré cremoso de garbanzos cocidos lento, terminado con pimentón ahumado, aceite de oliva y garbanzos enteros.",
    categoria: "dips",
    precioBase: 10900,
    ingredientes: ["garbanzos", "pimentón ahumado", "aceite de oliva", "garbanzos enteros"],
    alergenos: [],
    etiquetas: ["vegana"],
    tamanios: TAMANIOS_COMPARTIR,
    extras: [],
    imagen: { id: "hummus", alt: "Plato de hummus cremoso con aceite de oliva, pimentón ahumado y garbanzos enteros" },
  },
  {
    id: "tabla-quesos",
    nombre: "Tabla de quesos",
    acento: "quesos",
    descripcion: "Cuñas de danbo, queso azul y pategrás estacionado acompañadas con pan de campo tostado.",
    categoria: "dips",
    precioBase: 15500,
    ingredientes: ["danbo", "queso azul", "pategrás", "pan de campo tostado"],
    alergenos: ["lacteos", "gluten"],
    etiquetas: ["veggie", "para-compartir"],
    tamanios: TAMANIOS_COMPARTIR,
    extras: [],
    imagen: { id: "tabla-quesos", alt: "Tabla de quesos danbo, azul y pategrás cortados en cuñas con pan de campo tostado" },
  },

  // — Hot dogs —
  {
    id: "hotdog-aleman",
    nombre: "Hot dog cheddar y bacon",
    acento: "cheddar y bacon",
    descripcion: "Salchicha grillada en pan de Viena tibio con cheddar fundido, bacon crocante y salsa de la casa.",
    categoria: "hot-dogs",
    precioBase: 10500,
    ingredientes: ["salchicha grillada", "cheddar fundido", "bacon crocante", "salsa de la casa", "pan de Viena"],
    alergenos: ["gluten", "lacteos", "huevo", "mostaza"],
    etiquetas: [],
    tamanios: TAMANIO_UNICO,
    extras: EXTRAS_HOTDOG,
    imagen: { id: "hotdog-aleman", alt: "Hot dogs en pan de Viena con cheddar fundido, bacon crocante y salsa de la casa" },
  },
  {
    id: "hotdog-clasico",
    nombre: "Hot dog clásico",
    acento: "clásico",
    descripcion: "Salchicha grillada con mostaza, lechuga fresca y rodajas de jalapeño en pan de Viena.",
    categoria: "hot-dogs",
    precioBase: 10900,
    ingredientes: ["salchicha grillada", "mostaza", "lechuga", "jalapeño", "pan de Viena"],
    alergenos: ["gluten", "mostaza"],
    etiquetas: ["picante"],
    tamanios: TAMANIO_UNICO,
    extras: EXTRAS_HOTDOG,
    imagen: { id: "hotdog-clasico", alt: "Hot dog con salchicha grillada, mostaza, lechuga y jalapeño" },
    destacado: {
      orden: 4,
      tono: "#a8552b",
      flotantes: [
        { imagen: "jalapeno", x: -0.78, y: -0.34, escala: 0.45, profundidad: 0.6 },
        { imagen: "lechuga", x: 0.8, y: 0.3, escala: 0.45, profundidad: 0.35 },
      ],
    },
  },

  // — Papas —
  {
    id: "papas-clasicas",
    nombre: "Papas fritas clásicas",
    acento: "clásicas",
    descripcion: "Bastones cortados en casa, doble fritura y sal marina.",
    categoria: "papas",
    precioBase: 6900,
    ingredientes: ["papas bastón cortadas en casa", "sal marina"],
    alergenos: [],
    etiquetas: ["vegana"],
    tamanios: TAMANIOS_PAPAS_CLASICAS,
    extras: EXTRAS_PAPAS_CLASICAS,
    imagen: {
      id: "papas-clasicas",
      alt: "Porción de papas fritas clásicas en bastones dorados con sal marina",
    },
  },
  {
    id: "papas-rusticas",
    nombre: "Papas cargadas",
    acento: "cargadas",
    descripcion: "Papas fritas bañadas en cheddar fundido con carne picada y perejil.",
    categoria: "papas",
    precioBase: 11500,
    ingredientes: ["papas fritas", "cheddar fundido", "carne picada", "perejil"],
    alergenos: ["lacteos"],
    etiquetas: ["para-compartir"],
    tamanios: TAMANIOS_PAPAS,
    extras: [],
    imagen: { id: "papas-rusticas", alt: "Bowl de papas fritas con cheddar fundido y carne picada" },
  },
  {
    id: "papas-cheddar-bacon",
    nombre: "Papas cheddar y bacon",
    acento: "bacon",
    descripcion: "Papas bastón bañadas en cheddar con bacon crocante y verdeo.",
    categoria: "papas",
    precioBase: 10500,
    ingredientes: ["papas bastón", "salsa cheddar", "bacon crocante", "verdeo"],
    alergenos: ["lacteos"],
    etiquetas: ["para-compartir"],
    tamanios: TAMANIOS_PAPAS,
    extras: [],
    imagen: { id: "papas-cheddar-bacon", alt: "Papas fritas con cheddar fundido y bacon" },
    destacado: {
      orden: 6,
      tono: "#e0b54a",
      flotantes: [
        { imagen: "bacon", x: -0.76, y: 0.36, escala: 0.5, profundidad: 0.55 },
        { imagen: "cheddar", x: 0.78, y: -0.34, escala: 0.5, profundidad: 0.4 },
        { imagen: "romero", x: -0.4, y: -0.82, escala: 0.4, profundidad: 0.25 },
      ],
    },
  },
  {
    id: "batatas-alioli",
    nombre: "Batatas fritas con alioli",
    acento: "alioli",
    descripcion: "Batatas fritas con pimentón ahumado y alioli para mojar.",
    categoria: "papas",
    precioBase: 8900,
    ingredientes: ["batatas fritas", "alioli", "pimentón ahumado"],
    alergenos: ["huevo"],
    etiquetas: ["veggie"],
    tamanios: TAMANIOS_PAPAS,
    extras: [],
    imagen: { id: "batatas-alioli", alt: "Batatas fritas con salsa alioli" },
  },

  // — Postres —
  {
    id: "volcan-chocolate",
    nombre: "Volcán de chocolate con helado",
    acento: "chocolate",
    descripcion: "Bizcocho de chocolate tibio con el centro fundido, acompañado de una bocha de helado de crema.",
    categoria: "postres",
    precioBase: 8500,
    ingredientes: ["bizcocho de chocolate", "chocolate fundido", "helado de crema", "azúcar impalpable"],
    alergenos: ["gluten", "lacteos", "huevo"],
    etiquetas: [],
    tamanios: TAMANIO_POSTRE,
    extras: [],
    imagen: { id: "volcan-chocolate", alt: "Volcán de chocolate con azúcar impalpable y una bocha de helado" },
  },
  {
    id: "brownie-helado",
    nombre: "Brownie con helado",
    acento: "helado",
    descripcion: "Brownie húmedo con nueces y una bocha de helado de crema americana.",
    categoria: "postres",
    precioBase: 7500,
    ingredientes: ["brownie de chocolate", "nueces", "helado de crema americana"],
    alergenos: ["gluten", "lacteos", "huevo", "frutos-secos"],
    etiquetas: [],
    tamanios: TAMANIO_POSTRE,
    extras: [],
    imagen: { id: "brownie-helado", alt: "Brownie con una bocha de helado" },
  },

  // — Bebidas (sin alcohol, D16) —
  {
    id: "limonada",
    nombre: "Limonada de menta y jengibre",
    acento: "menta y jengibre",
    descripcion: "Limón exprimido en el momento, menta fresca y un toque de jengibre.",
    categoria: "bebidas",
    precioBase: 4900,
    ingredientes: ["limón", "menta", "jengibre", "almíbar"],
    alergenos: [],
    etiquetas: [],
    tamanios: TAMANIOS_BEBIDA,
    extras: [],
    imagen: { id: "limonada", alt: "Vaso alto de limonada con hojas de menta" },
  },
  {
    id: "gaseosa",
    nombre: "Gaseosa cola",
    acento: "cola",
    descripcion: "Gaseosa sabor cola bien fría, con hielo.",
    categoria: "bebidas",
    precioBase: 3900,
    ingredientes: ["gaseosa sabor cola", "hielo"],
    alergenos: [],
    etiquetas: [],
    tamanios: TAMANIOS_BEBIDA,
    extras: [],
    imagen: { id: "gaseosa", alt: "Gaseosa cola servida en un vaso de vidrio, con espuma" },
  },
  {
    id: "gaseosa-lima",
    nombre: "Gaseosa lima-limón",
    acento: "lima-limón",
    descripcion: "Gaseosa sabor lima-limón bien fría, con hielo y una rodaja de lima.",
    categoria: "bebidas",
    precioBase: 3900,
    ingredientes: ["gaseosa sabor lima-limón", "hielo", "lima"],
    alergenos: [],
    etiquetas: [],
    tamanios: TAMANIOS_BEBIDA,
    extras: [],
    imagen: { id: "gaseosa-lima", alt: "Vaso de gaseosa lima-limón con burbujas y una rodaja de lima" },
  },
  {
    id: "agua",
    nombre: "Agua con o sin gas",
    descripcion: "Agua mineral bien fría, con o sin gas.",
    categoria: "bebidas",
    precioBase: 2900,
    ingredientes: ["agua mineral"],
    alergenos: [],
    etiquetas: [],
    tamanios: TAMANIOS_BEBIDA,
    extras: [],
    imagen: { id: "agua", alt: "Botella de vidrio con agua" },
  },
  {
    id: "drink-pina",
    nombre: "Ananá y coco",
    acento: "coco",
    linea: LINEA_JUGOS_AUTOR,
    descripcion: "Licuado natural de ananá fresco y leche de coco, terminado con cereza, gajo de lima y menta.",
    categoria: "bebidas",
    precioBase: 6200,
    ingredientes: ["ananá fresco", "leche de coco", "cereza", "lima", "menta fresca"],
    alergenos: [],
    etiquetas: ["vegana", "nuevo"],
    tamanios: TAMANIO_UNICO,
    extras: [],
    imagen: { id: "drink-pina", alt: "Vaso de licuado de ananá y leche de coco decorado con cereza, lima y menta" },
  },
  {
    id: "drink-mojito",
    nombre: "Lima, pepino y menta",
    acento: "menta",
    linea: LINEA_JUGOS_AUTOR,
    descripcion: "Jugo de lima recién exprimido con pepino fresco, hojas de menta machacadas y hielo picado.",
    categoria: "bebidas",
    precioBase: 5800,
    ingredientes: ["jugo de lima", "pepino", "menta fresca", "hielo picado"],
    alergenos: [],
    etiquetas: ["vegana"],
    tamanios: TAMANIO_UNICO,
    extras: [],
    imagen: { id: "drink-mojito", alt: "Vaso corto con jugo de lima, pepino, menta fresca y hielo picado" },
  },
  {
    id: "drink-frutos-rojos",
    nombre: "Frutos rojos y pitaya",
    acento: "pitaya",
    linea: LINEA_JUGOS_AUTOR,
    descripcion: "Jugo prensado de frutos rojos y pulpa de pitaya rosada con hielo picado y menta fresca.",
    categoria: "bebidas",
    precioBase: 6500,
    ingredientes: ["frutos rojos", "pitaya rosada", "menta fresca", "hielo picado"],
    alergenos: [],
    etiquetas: ["vegana", "nuevo"],
    tamanios: TAMANIO_UNICO,
    extras: [],
    imagen: { id: "drink-frutos-rojos", alt: "Vaso con jugo de frutos rojos y gajo de pitaya rosada con hojas de menta" },
  },
];

const POR_ID = new Map(CATALOGO.map((p) => [p.id, p]));

export const buscarProducto = (id: string): Producto | undefined => POR_ID.get(id);

export const productosDeCategoria = (categoria: CategoriaId): readonly Producto[] =>
  CATALOGO.filter((p) => p.categoria === categoria);

// Los 6 de la rueda, en orden.
export const destacados = (): readonly Producto[] =>
  CATALOGO.filter((p) => p.destacado !== undefined).sort(
    (a, b) => (a.destacado?.orden ?? 0) - (b.destacado?.orden ?? 0)
  );
