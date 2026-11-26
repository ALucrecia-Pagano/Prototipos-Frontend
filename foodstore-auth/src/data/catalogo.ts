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
  { id: "hamburguesas", nombre: "Hamburguesas", acento: "guesas", frase: "Smash en plancha de hierro y pan de papa del día." },
  { id: "pizzas", nombre: "Pizzas", acento: "zzas", frase: "Masa de 48 horas y horno bien caliente." },
  { id: "nachos", nombre: "Nachos", acento: "chos", frase: "Para el centro de la mesa." },
  { id: "hot-dogs", nombre: "Hot dogs", acento: "dogs", frase: "Salchichas grilladas y toppings crocantes." },
  { id: "papas", nombre: "Papas", acento: "pas", frase: "Cortadas a mano, con doble cocción." },
  { id: "postres", nombre: "Postres", acento: "tres", frase: "Para cerrar con algo dulce." },
  { id: "bebidas", nombre: "Bebidas", acento: "bidas", frase: "Limonadas caseras y algo bien frío." },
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

const TAMANIOS_PIZZA: Tamanios = [
  { id: "chica", nombre: "Chica", detalle: "4 porciones", precioExtra: 0 },
  { id: "grande", nombre: "Grande", detalle: "8 porciones", precioExtra: 6000 },
];

const TAMANIOS_NACHOS: Tamanios = [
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

const TAMANIO_POSTRE: Tamanios = [{ id: "porcion", nombre: "Porción", precioExtra: 0 }];

const TAMANIOS_BEBIDA: Tamanios = [
  { id: "500ml", nombre: "500 ml", precioExtra: 0 },
  { id: "1l", nombre: "1 L", precioExtra: 2000 },
];

export const CATALOGO: readonly Producto[] = [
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
    id: "cuyana",
    nombre: "La Cuyana",
    acento: "Cuyana",
    descripcion: "Provoleta grillada y chimichurri sobre el medallón, con tomate asado y rúcula fresca.",
    categoria: "hamburguesas",
    precioBase: 17500,
    ingredientes: ["medallón smash", "provoleta grillada", "chimichurri", "tomate asado", "rúcula", "pan de papa"],
    alergenos: ["gluten", "lacteos"],
    etiquetas: ["nuevo"],
    tamanios: TAMANIOS_BURGER,
    extras: EXTRAS_BURGER,
    imagen: { id: "cuyana", alt: "Hamburguesa con provoleta grillada, tomate asado y rúcula" },
  },
  {
    id: "brasa-picante",
    nombre: "Brasa Picante",
    acento: "Picante",
    descripcion: "Danbo, jalapeños y mayo chipotle para los que la quieren con fuego.",
    categoria: "hamburguesas",
    precioBase: 16500,
    ingredientes: ["medallón smash", "danbo", "jalapeños", "mayo chipotle", "cebolla crispy", "pan de papa"],
    alergenos: ["gluten", "lacteos", "huevo"],
    etiquetas: ["picante"],
    tamanios: TAMANIOS_BURGER,
    extras: EXTRAS_BURGER,
    imagen: { id: "brasa-picante", alt: "Hamburguesa con jalapeños y queso danbo" },
  },
  {
    id: "huerta",
    nombre: "La Huerta",
    acento: "Huerta",
    descripcion: "Medallón de garbanzos y remolacha con palta, tomate y mayo de ajo asado.",
    categoria: "hamburguesas",
    precioBase: 15900,
    ingredientes: ["medallón de garbanzos y remolacha", "palta", "tomate", "lechuga", "mayo de ajo asado", "pan de papa"],
    alergenos: ["gluten", "huevo"],
    etiquetas: ["veggie"],
    tamanios: TAMANIOS_BURGER,
    extras: EXTRAS_BURGER,
    imagen: { id: "huerta", alt: "Hamburguesa vegetariana con medallón de garbanzos y palta" },
  },
  {
    id: "doble-malbec",
    nombre: "Doble Malbec",
    acento: "Malbec",
    descripcion: "Cebolla reducida al malbec y queso azul en pan brioche. Intensa.",
    categoria: "hamburguesas",
    precioBase: 18900,
    ingredientes: ["medallón smash", "cebolla al malbec", "queso azul", "rúcula", "pan brioche"],
    alergenos: ["gluten", "lacteos", "huevo", "sulfitos"],
    etiquetas: [],
    tamanios: TAMANIOS_BURGER,
    extras: EXTRAS_BURGER,
    imagen: { id: "doble-malbec", alt: "Hamburguesa alta en pan brioche con cebolla al malbec" },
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
    nombre: "Fugazzeta rellena",
    acento: "rellena",
    descripcion: "Doble masa rellena de muzzarella y tapada de cebolla, bien dorada.",
    categoria: "pizzas",
    precioBase: 18500,
    ingredientes: ["doble masa", "muzzarella", "cebolla", "orégano", "aceite de oliva"],
    alergenos: ["gluten", "lacteos"],
    etiquetas: ["veggie"],
    tamanios: TAMANIOS_PIZZA,
    extras: [],
    imagen: { id: "fugazzeta", alt: "Fugazzeta rellena con mucha cebolla, entera" },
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

  // — Nachos —
  {
    id: "nachos-cheddar",
    nombre: "Nachos cheddar y jalapeño",
    acento: "cheddar",
    descripcion: "Totopos de maíz con salsa cheddar caliente y jalapeños.",
    categoria: "nachos",
    precioBase: 11900,
    ingredientes: ["totopos de maíz", "salsa cheddar", "jalapeños"],
    alergenos: ["lacteos"],
    etiquetas: ["veggie", "picante"],
    tamanios: TAMANIOS_NACHOS,
    extras: [],
    imagen: { id: "nachos-cheddar", alt: "Plato de nachos con queso cheddar fundido y jalapeños" },
  },
  {
    id: "nachos-cargados",
    nombre: "Nachos cargados",
    acento: "cargados",
    descripcion: "Carne, guacamole, pico de gallo y crema sobre totopos con cheddar. Para compartir.",
    categoria: "nachos",
    precioBase: 14500,
    ingredientes: ["totopos de maíz", "carne picada", "guacamole", "pico de gallo", "crema ácida", "salsa cheddar"],
    alergenos: ["lacteos"],
    etiquetas: ["para-compartir"],
    tamanios: TAMANIOS_NACHOS,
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

  // — Hot dogs —
  {
    id: "hotdog-aleman",
    nombre: "Hot dog alemán",
    acento: "alemán",
    descripcion: "Salchicha alemana grillada con chucrut y mostaza en pan de Viena.",
    categoria: "hot-dogs",
    precioBase: 9900,
    ingredientes: ["salchicha alemana", "chucrut", "mostaza", "pan de Viena"],
    alergenos: ["gluten", "mostaza", "sulfitos"],
    etiquetas: [],
    tamanios: TAMANIO_UNICO,
    extras: EXTRAS_HOTDOG,
    imagen: { id: "hotdog-aleman", alt: "Hot dog con chucrut y mostaza" },
  },
  {
    id: "hotdog-crispy",
    nombre: "Hot dog crispy",
    acento: "crispy",
    descripcion: "Salchicha grillada tapada de papas pay, cheddar y bacon crocante.",
    categoria: "hot-dogs",
    precioBase: 10900,
    ingredientes: ["salchicha", "papas pay", "cheddar", "bacon", "pan de Viena"],
    alergenos: ["gluten", "lacteos"],
    etiquetas: [],
    tamanios: TAMANIO_UNICO,
    extras: EXTRAS_HOTDOG,
    imagen: { id: "hotdog-crispy", alt: "Hot dog con papas pay, cheddar y bacon" },
    destacado: {
      orden: 4,
      tono: "#a8552b",
      flotantes: [
        { imagen: "bacon", x: -0.78, y: -0.34, escala: 0.55, profundidad: 0.6 },
        { imagen: "aji-rojo", x: 0.8, y: 0.3, escala: 0.4, profundidad: 0.35 },
      ],
    },
  },

  // — Papas —
  {
    id: "papas-rusticas",
    nombre: "Papas rústicas con romero",
    acento: "rústicas",
    descripcion: "Bastones gruesos con cáscara, romero y sal en escamas.",
    categoria: "papas",
    precioBase: 7500,
    ingredientes: ["papas rústicas", "romero", "sal en escamas"],
    alergenos: [],
    etiquetas: ["veggie"],
    tamanios: TAMANIOS_PAPAS,
    extras: [],
    imagen: { id: "papas-rusticas", alt: "Papas rústicas en bastones gruesos con romero" },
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
    id: "volcan-ddl",
    nombre: "Volcán de dulce de leche",
    acento: "dulce de leche",
    descripcion: "Bizcocho de chocolate tibio con el centro de dulce de leche que se derrama.",
    categoria: "postres",
    precioBase: 7900,
    ingredientes: ["bizcocho de chocolate", "dulce de leche", "crema"],
    alergenos: ["gluten", "lacteos", "huevo"],
    etiquetas: [],
    tamanios: TAMANIO_POSTRE,
    extras: [],
    imagen: { id: "volcan-ddl", alt: "Volcán de chocolate abierto con dulce de leche" },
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
    nombre: "Gaseosa",
    descripcion: "Cola, lima-limón o pomelo. Contanos cuál en la aclaración.",
    categoria: "bebidas",
    precioBase: 3900,
    ingredientes: ["cola, lima-limón o pomelo"],
    alergenos: [],
    etiquetas: [],
    tamanios: TAMANIOS_BEBIDA,
    extras: [],
    imagen: { id: "gaseosa", alt: "Vaso con hielo y gaseosa oscura" },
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
