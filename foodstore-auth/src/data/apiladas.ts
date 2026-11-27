import type { ConfigTarjetaCategoria } from "../domain/categoriasApiladas";

// Las 6 categorías principales de #categorias (3.5), en el orden de la carta.
// Frases en el tono de la casa; cantidades y precios se calculan del catálogo.
export const TARJETAS_CATEGORIAS: readonly ConfigTarjetaCategoria[] = [
  {
    categoria: "combos",
    frase: "La burger, las papas y la bebida pensadas para ir juntas, al precio de la casa.",
    insignia: "combo-familiar",
    tono: "carbon",
  },
  {
    categoria: "hamburguesas",
    frase: "Carne picada a la mañana, aplastada en hierro a 280 °C y servida en pan de papa propio.",
    insignia: "smash-clasica",
    tono: "caramelo",
  },
  {
    categoria: "pizzas",
    frase: "Masa de 48 horas de fermentación, muzzarella que estira y horno a toda temperatura.",
    insignia: "fugazzeta",
    tono: "pizarra",
  },
  {
    categoria: "para-compartir",
    frase: "Bombas de papa, pollo frito crocante y nachos para el centro de la mesa, de esos que se terminan rápido.",
    insignia: "pollo-frito",
    tono: "carbon",
  },
  {
    categoria: "hot-dogs",
    frase: "Salchicha grillada en la plancha, pan tierno y toppings con crocancia.",
    insignia: "hotdog-clasico",
    tono: "caramelo",
  },
  {
    categoria: "papas",
    frase: "Cortadas a mano, doble cocción y sal marina. Cargadas, si te animás.",
    insignia: "papas-rusticas",
    tono: "pizarra",
  },
];
