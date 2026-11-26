# Food Store — Plan de experiencia interactiva

> Plan de trabajo para convertir el TP de autenticación en una demo completa de hamburguesería/parrilla
> (carta animada, ficha de producto, carrito, checkout simulado con login, seguimiento del pedido y panel admin).
> **Mobile first** (la mayoría de las visitas llegan desde LinkedIn en el celular).
> Este documento reemplaza al roadmap: un commit por etapa, los hace Amanda.

Índice

1. [Lectura del código actual](#1-lectura-del-código-actual)
2. [Sistema de diseño](#2-sistema-de-diseño)
3. [Mapa de la landing](#3-mapa-de-la-landing)
4. [Modelo de datos](#4-modelo-de-datos)
5. [Arquitectura del carrito y los pedidos](#5-arquitectura-del-carrito-y-los-pedidos)
6. [Imágenes necesarias](#6-imágenes-necesarias)
7. [Etapas](#7-etapas)
8. [Decisiones (cerradas)](#8-decisiones-cerradas)

---

## 1. Lectura del código actual

### 1.1 Qué hay hoy

| Archivo | Qué hace | Destino |
|---|---|---|
| `index.html` | Página vacía que solo carga `main.ts`; el guard la redirige siempre. | **Se reescribe**: pasa a ser la landing pública. |
| `src/main.ts` | Guard `protegerRuta()`: corre en cada página, siembra el admin, decide según zona y sesión. Revalida en `pageshow` (bfcache). | **Se adapta**: nuevas zonas, soporte de `volver`. La revalidación con `pageshow` se mantiene tal cual. |
| `src/utils/auth.ts` | `obtenerZona(path)` → `admin` / `client` / `raiz` / `publica`; `logout()`. | **Se cambia** `obtenerZona` (ver 1.2). `logout` se mantiene. |
| `src/utils/navigate.ts` | `BASE`, `LOGIN_ROUTE`, `HOME_POR_ROL`, `navigate()`. | **Se amplía** con un registro `RUTAS` (landing, checkout, seguimiento, mis pedidos). Los exports actuales se conservan para no romper imports. |
| `src/utils/localStorage.ts` | Acceso tipado a `users` y `userData` con type guards, `seedAdmin()`. | **Se reutiliza** sin cambios de contrato. Se extrae un helper genérico `leerJSON/escribirJSON` con validador, que van a usar carrito y pedidos. |
| `src/types/Rol.ts`, `IUser.ts` | Enum de roles y usuario/sesión. | **Se reutilizan** tal cual. |
| `src/pages/auth/login/*` | Validación, sesión y redirección por rol. | **Se adapta**: respeta `?volver=checkout`, prefill de email y botones de acceso demo (si se aprueba D6). |
| `src/pages/auth/registro/*` | Alta de cliente, redirige al login. | **Se adapta**: propaga `volver` al login. Las validaciones no cambian. |
| `src/pages/admin/home/*` | Tarjeta con email + logout. | **Se reemplaza el contenido** por el panel de pedidos (misma entrada `adminHome`, misma ruta). |
| `src/pages/client/home/*` | Tarjeta con email + logout. | **Se reemplaza el contenido** por "Mis pedidos" (misma entrada `clientHome`). |
| `src/style.css` (577 líneas) | Tema oscuro marrón, auth con portada, panel, reduced-motion básico. | **Se divide** en `styles/` (tokens, base, componentes, por página). Las pantallas de auth se migran a los tokens nuevos. |
| `public/img/hero-*.jpg` | Portadas de login/registro. | **Se reutilizan** (verificar que tengan crédito en el README). |
| `vite.config.ts` | `base` condicional, `outDir: ../foodstore-demo`, 5 entradas. | **Se agregan entradas** (ver 1.3). |
| `package.json` | Solo Vite + TS; `build` = `tsc && vite build`. Sin test runner. | Se suma `vitest` en E1; `gsap` y `lenis` en E6, cuando se usan. |

### 1.2 El cambio delicado: `obtenerZona` y el guard

Hoy:

```ts
if (path.includes("/admin/")) return Rol.ADMIN;
if (path.includes("/client/")) return Rol.CLIENT;
if (path === BASE || path.endsWith("/index.html")) return "raiz";   // ← siempre redirige
return "publica";                                                    // ← login/registro: con sesión, te saca
```

Problemas para lo nuevo:

- `raiz` redirige siempre → la landing nunca se vería.
- `publica` es "todo lo que no es admin/client", y saca al usuario logueado: el checkout (que tiene que ser visible con y sin sesión) caería ahí y un cliente logueado sería expulsado a su home.

Propuesta (zonas explícitas, sin cambiar la protección de admin/client):

```ts
export type Zona = Rol | "auth" | "abierta";

export const obtenerZona = (path: string): Zona => {
  if (path.includes("/admin/")) return Rol.ADMIN;
  if (path.includes("/client/")) return Rol.CLIENT;
  if (path.includes("/auth/")) return "auth";     // login y registro
  return "abierta";                               // landing (/, /index.html) y checkout
};
```

Guard:

| Zona | Sin sesión | Con sesión |
|---|---|---|
| `abierta` | pasa | pasa |
| `auth` | pasa | si `volver` es válido y el rol es `client` → esa ruta; si no → `HOME_POR_ROL[rol]` (como hoy) |
| `admin` / `client` | → login (como hoy) | rol distinto → su home (como hoy); mismo rol → `body` visible |

`volver` **no es una URL libre** (evita open redirect): es una clave de una lista blanca, `volver=checkout`, que se traduce con `RUTAS`. Cualquier otro valor se ignora. Función pura `resolverVolver(search: string): RutaVolver | null`, con tests.

### 1.3 Rutas y entradas de Vite

| Entrada (`rollupOptions.input`) | Archivo | Zona | Estado |
|---|---|---|---|
| `index` | `index.html` | abierta | reescrita (landing) |
| `login` | `src/pages/auth/login/login.html` | auth | se adapta |
| `registro` | `src/pages/auth/registro/registro.html` | auth | se adapta |
| `checkout` | `src/pages/checkout/checkout.html` | abierta | **nueva** |
| `clientHome` | `src/pages/client/home/home.html` | client | pasa a "Mis pedidos" |
| `clientPedido` | `src/pages/client/pedido/pedido.html` (`?id=FS-1001`) | client | **nueva** (seguimiento) |
| `adminHome` | `src/pages/admin/home/home.html` | admin | pasa a "Pedidos" |

La ficha de producto y el carrito **no son páginas**: son `<dialog>` dentro de la landing (y el carrito también dentro del checkout como resumen editable).

### 1.4 Riesgos de romper el login o el build de Pages

| # | Riesgo | Mitigación |
|---|---|---|
| R1 | La landing pública rompe la protección por error (p. ej. una ruta nueva que caiga en la zona equivocada). | `obtenerZona` y `resolverVolver` con tests unitarios; checklist de humo de auth (abajo) en **todas** las etapas. |
| R2 | Rutas absolutas en TS (`"/img/x.webp"`) no se reescriben con `base` → 404 en Pages (en dev funcionan). Vite sí reescribe las del HTML y CSS, pero no strings en TS. | Imágenes de producto en `src/assets/` y cargadas con `import.meta.glob(..., { query: "?url", import: "default", eager: true })`: Vite las hashea y les pone la base. Para lo que quede en `public/`, helper `asset(path) = BASE + path`. Prohibido `"/..."` literal en TS. |
| R3 | Páginas protegidas nuevas sin `<style>body{visibility:hidden}</style>` o sin `main.ts` → parpadeo de contenido protegido. | Plantilla de página protegida en el plan de E1; ítem en el checklist. |
| R4 | Página nueva sin entrada en `vite.config.ts` → funciona en dev, falta en el build. | Criterio de aceptación: `npm run build` + `vite preview` navegando a cada ruta. |
| R5 | El build sale a `../foodstore-demo` (versionado) con `emptyOutDir: true` y GitHub Pages publica desde `main`: cualquier `foodstore-demo/` que llegue a `main` cambia la demo en vivo. | Se trabaja en `feat/foodstore-experiencia`. Verificar con `npm run build -- --outDir dist` (`dist/` ignorado) y `npx vite preview --outDir dist`. `foodstore-demo/` se regenera **solo en E12** (D2). |
| R6 | `localStorage` compartido: todo `*.github.io/` del usuario es el mismo origen (Editorial Codex usa `codex-*`). Claves genéricas (`cart`, `orders`) pueden chocar. | Todas las claves nuevas con prefijo `fs:` y versión (`fs:carrito:v1`). `users`/`userData` se dejan como están (ver D10). |
| R7 | `tsc` estricto con `noUnusedLocals`/`noUnusedParameters`: etapas a medias no compilan. | Cada etapa termina con `tsc` limpio; nada de código comentado "para después". |
| R8 | Jekyll de GitHub Pages ignora archivos que empiezan con `_`. Hoy no pasa, pero con más chunks compartidos podría aparecer uno. | Agregar `.nojekyll` en `public/` (se copia a `foodstore-demo/`). Costo cero. |
| R9 | Mayúsculas/minúsculas: Windows no distingue, Pages sí. | Nombres de archivo en minúsculas-con-guiones; revisión en `vite preview`. |

**Checklist de humo de auth (se corre en cada etapa, en `vite preview` del build):**

- H1. Sin sesión, abrir `admin/home` y `client/home` → login.
- H2. Login admin (`admin@foodstore.com` / `admin123`) → panel admin.
- H3. Logueado como cliente, abrir `admin/home` → home del cliente.
- H4. Logout → login; botón "Atrás" no muestra la página protegida (bfcache).
- H5. Registro válido → login; registro con email repetido → error.
- H6. Con sesión, abrir el login → home según rol.
- H7. Sin sesión, abrir la raíz → **landing** (no redirige).
- H8. En el build bajo `/Prototipos-Frontend/foodstore-demo/`: sin 404 en la consola de red.

---

## 2. Sistema de diseño

Dirección: **identidad original de Food Store, negro y caramelo**. Fondos negro profundo con veta marrón cálida, crema en vez de blanco y un acento caramelo para CTA, palabras en cursiva y enlaces; el panel admin se distingue con dorado. El fondo lleva dos resplandores cálidos en esquinas opuestas, una viñeta oscura hacia los bordes y el grano encima, sutil. Una sección clara (crema) en la carta completa corta la oscuridad y le da aire "editorial".

### 2.1 Paleta (tokens CSS)

```css
:root {
  /* Superficies */
  --c-carbon:      #0b0806;  /* fondo */
  --c-carbon-2:    #18110d;  /* superficies (tarjetas, drawer) */
  --c-carbon-3:    #221812;  /* superficies elevadas, inputs */
  --c-linea:       rgb(201 162 122 / 0.14);
  --c-linea-fuerte:rgb(201 162 122 / 0.53); /* alfa mínimo para >= 3:1 sobre carbon, carbon-2 y carbon-3 */

  /* Texto */
  --c-crema:       #f3ebe1;  /* texto principal */
  --c-crema-2:     #9c8d7e;  /* texto secundario (5.4:1 sobre carbon-3) */
  --c-tinta:       #1a120d;  /* texto sobre crema y sobre caramelo */
  --c-tinta-2:     #5c4a3c;  /* texto secundario sobre crema */

  /* Acentos */
  --c-caramelo:       #a87c56;  /* CTA, palabras en cursiva, enlaces */
  --c-caramelo-hover: #bf946b;
  --c-dorado:         #b8973f;  /* acento del panel admin */
  --c-dorado-hover:   #cdae5c;
  --c-exito:          #8fbf8a;
  --c-error:          #e07a6b;

  /* Resplandores del fondo */
  --glow:       rgb(120 78 45 / 0.16);
  --glow-admin: rgb(28 64 42 / 0.22);

  /* Semánticos */
  --bg: var(--c-carbon);
  --surface: var(--c-carbon-2);
  --text: var(--c-crema);
  --text-muted: var(--c-crema-2);
  --accent: var(--c-caramelo);
  --on-accent: var(--c-tinta);
  --focus: var(--c-caramelo-hover);
}

.tema-claro { /* sección carta completa */
  --bg: var(--c-crema);
  --surface: #fffaf2;
  --text: var(--c-tinta);
  --text-muted: var(--c-tinta-2);
  --accent: #7a5535;
  --on-accent: #fff8f0;
  --focus: #8a5a2e;
  --c-linea: rgb(26 18 13 / 0.14);
  --c-linea-fuerte: rgb(26 18 13 / 0.47);
  --c-caramelo-hover: #62432a;
  --c-dorado: #7a5c0f;
  --c-exito: #2f6b22;
  --c-error: #b03a26;
}
.tema-admin { --accent: var(--c-dorado); --glow: var(--glow-admin); } /* el panel se distingue por acento y resplandor */
```

Todos los pares texto/fondo y bordes de controles se verificaron con la fórmula WCAG y pasan **AA** (4.5:1 texto normal, 3:1 texto grande y bordes de controles) en oscuro, admin y `.tema-claro`. Regla dura: **nunca texto blanco sobre `--c-caramelo`** (3.7:1, no pasa); el texto de los botones es `--c-tinta` (5:1).

**Color brasa (D24)**: un único acento de acción, `--c-brasa: #e0662f` (hover `--c-brasa-hover: #ea7a45`), expuesto como `--cta` / `--cta-hover` / `--on-cta` (texto tinta). En `.tema-claro`: `--cta: #a8461c`, `--cta-hover: #8f3a16`, `--on-cta: #fff8f0`. **Regla de uso**: la brasa va **solo** en (a) la palabra en cursiva del **nombre de cada producto** ("La Clásica *Smash*"), (b) los botones de acción de compra (`.btn--primario`: "Agregar al pedido", "Ver y pedir", "Ir a pagar"), (c) el contador del carrito en el header y (d) el chip/etiqueta "Nuevo". Los títulos de sección siguen con la cursiva en caramelo (`--accent`) y los precios en caramelo claro. Nada más usa brasa.

```css
:root       { --c-brasa: #e0662f; --c-brasa-hover: #ea7a45; --cta: var(--c-brasa); --cta-hover: var(--c-brasa-hover); --on-cta: var(--c-tinta); }
.tema-claro { --cta: #a8461c; --cta-hover: #8f3a16; --on-cta: #fff8f0; }
```

Cada producto destacado de la rueda tiene un `tono` (un color de fondo suave) que tiñe el degradé del hero cuando está activo.

### 2.2 Tipografías (Google Fonts)

| Rol | Familia | Uso |
|---|---|---|
| Display | **Playfair Display** (600 y 700, normal e italic) | Titulares, precios grandes, números. La palabra acento de cada título va en *Playfair Display Italic* y en `--accent`: "Hecho en la *plancha*", "Armá tu *burger*". |
| Texto / UI | **Poppins** (400, 500, 600) | Cuerpo, botones, chips, formularios, panel admin. |
| Decorativa | **Dancing Script** (500) | Solo frases decorativas cortas ("Hecho con amor" del login). Nunca en párrafos ni en UI. |

Son las tipografías originales de Food Store. Carga con `display=swap`, `preconnect` y solo los pesos usados. Números con `font-variant-numeric: tabular-nums` en precios, contadores y totales.

Escala fluida (mobile → desktop):

```css
--fs-xs:   clamp(0.75rem, 0.72rem + 0.15vw, 0.8125rem);
--fs-sm:   clamp(0.875rem, 0.85rem + 0.15vw, 0.9375rem);
--fs-base: clamp(1rem, 0.97rem + 0.15vw, 1.0625rem);
--fs-lg:   clamp(1.25rem, 1.15rem + 0.5vw, 1.5rem);
--fs-xl:   clamp(1.75rem, 1.5rem + 1.2vw, 2.5rem);
--fs-2xl:  clamp(2.5rem, 1.9rem + 3vw, 4.5rem);
--fs-hero: clamp(3.25rem, 2rem + 6.5vw, 8.5rem);
```

### 2.3 Espaciado, radios, sombras, movimiento

```css
--sp-1: 4px;  --sp-2: 8px;  --sp-3: 12px; --sp-4: 16px; --sp-5: 24px;
--sp-6: 32px; --sp-7: 48px; --sp-8: 64px; --sp-9: 96px; --sp-10: 144px;
--gutter: clamp(16px, 4vw, 48px);
--max: 1280px;

--r-sm: 10px; --r-md: 18px; --r-lg: 28px; --r-xl: 40px; --r-pill: 999px;

--sombra-1: 0 1px 0 rgb(255 255 255 / 0.04) inset, 0 8px 24px rgb(0 0 0 / 0.35);
--sombra-2: 0 24px 64px rgb(0 0 0 / 0.5);
--grano: url("…/grano.svg");  /* textura de ruido sutil (SVG inline, 2–3 % de opacidad) */

--ease-out: cubic-bezier(0.22, 1, 0.36, 1);
--ease-in-out: cubic-bezier(0.65, 0, 0.35, 1);
--dur-1: 150ms; --dur-2: 280ms; --dur-3: 520ms;

--header-h: 64px;   /* 72px desde 1024 */
```

Breakpoints (mobile first, `min-width`): **768** (tablet), **1024** (desktop chico), **1440** (desktop grande). Se diseña a 390 px.

### 2.4 Botones y chips

- **Primario** (`.btn--primario`): pastilla, fondo caramelo, texto tinta, `min-height: 48px`, padding `0 var(--sp-5)`, Poppins 600. Hover: fondo `--c-caramelo-hover` + flecha que se desplaza 4 px. Active: `scale(0.98)`. Variante con precio: `Agregar al pedido · $ 14.900` (el precio separado por un punto medio y en tabular-nums).
- **Secundario** (`.btn--borde`): borde `--c-linea-fuerte`, texto crema; hover: borde crema.
- **Fantasma** (`.btn--texto`): solo texto subrayado al hover.
- **Ícono** (`.btn--icono`): 44 × 44 mínimo, `aria-label` obligatorio.
- **Disabled**: opacidad 0.5 + `cursor: not-allowed` + `aria-disabled`; nunca solo por color.
- **Chip de ingrediente**: pastilla, borde `--c-linea`, `--fs-sm`, sin interacción.
- **Chip de alérgeno**: ícono SVG + texto ("Gluten", "Lácteos"), borde dorado (`--c-dorado`). El ícono es decorativo; el texto siempre está.
- **Chip de filtro** (carta, panel admin): `button` con `aria-pressed`; seleccionado = fondo crema + texto tinta **+ tilde ✓**, no solo cambio de color.
- **Badge de estado de pedido**: ícono + texto + color (los tres), p. ej. ícono de llama + "En la plancha".
- **Foco**: `:focus-visible { outline: 3px solid var(--focus); outline-offset: 3px; }` en todo lo interactivo, también dentro de diálogos.

Íconos: set propio de SVG inline (stroke 1.75, `currentColor`) en `src/ui/iconos.ts`. Sin librerías.

---

## 3. Mapa de la landing

Orden vertical. Cada sección indica: contenido · interacción · animación · mobile · reduced-motion.

Convención técnica para todas las animaciones:

- Las animaciones solo se montan dentro de `gsap.matchMedia()` con la condición `(prefers-reduced-motion: no-preference)`. Los estados iniciales "ocultos" se ponen desde JS (o bajo la clase `html.con-movimiento` que agrega JS), así sin JS o con reduced-motion el contenido se ve completo.
- Solo se animan `transform` y `opacity` (y `filter` en las stacking cards, con cuidado).
- Lenis solo suaviza rueda/trackpad (`syncTouch: false`): en el celular el scroll es nativo. Se detiene (`lenis.stop()`) mientras hay un `<dialog>` abierto.
- Nada se anima solo en loop más de 5 s sin forma de pausarlo (WCAG 2.2.2): lo que se mueve está atado al scroll, salvo la cinta (que tiene pausa).

### 3.0 Header (fijo)

- **Contenido**: logo "Food *Store*", nav (Carta · Armá tu burger · El local), botón **"Tu pedido (2)"** con contador, acceso ("Ingresar" / "Mis pedidos" / "Panel" según sesión).
- **Interacción**: el botón de pedido abre el drawer del carrito. El contador tiene un `aria-live="polite"` aparte que anuncia "Agregaste La Clásica Smash. Tu pedido tiene 2 productos".
- **Animación**: al agregar, el contador hace un pequeño "pop" (escala 1 → 1.25 → 1) y una miniatura del producto vuela hacia el botón (Flip-like con GSAP). El header se compacta (fondo blur) después de scrollear 40 px.
- **Mobile**: logo + botón de pedido + menú hamburguesa (`<dialog>` a pantalla completa con la nav). Botón de pedido también flotante abajo a la derecha cuando el header no está visible.
- **Reduced-motion**: sin vuelo ni pop; el contador cambia y se anuncia igual.

### 3.1 Hero — "La rueda" (pieza estrella A)

- **Contenido**: 6 productos destacados de categorías mezcladas. Por producto: nombre (con una palabra en cursiva), descripción breve, chips de ingredientes, precio grande, botón **"Ver y pedir"**. Contador **"01 — 06"**, puntos de navegación verticales.
- **Identidad (no clon de Ruota)**: en vez de una tabla de madera, **una plancha de hierro circular** vista desde arriba (SVG: disco negro con marcas de grill y brillo metálico), rodeada por un **anillo de texto** que gira ("FOOD STORE · PLANCHA & HORNO · MENDOZA ·"). El producto recortado se apoya en el centro; sus ingredientes recortados orbitan alrededor a distintas profundidades. El fondo es un degradé radial teñido con el `tono` del producto, más el grano.
- **Interacción**: scroll avanza la rueda; los puntos son `button` (`aria-label="Ver producto 3 de 6: Fugazzeta rellena"`, `aria-current` en el activo) que llevan al paso con `lenis.scrollTo`. Flechas ↑/↓ del teclado funcionan como scroll normal. Un link "Saltar a la carta" visible al foco antes de la rueda.
- **Animación**: sección fijada (`pin`) durante `5 × 100svh`. Por paso: la plancha y el anillo giran 60°; el producto actual sale rotando y achicándose hacia el borde opuesto; el siguiente (que asomaba en el borde derecho, al 30 % de opacidad) entra al centro; los ingredientes hacen parallax con retardo distinto cada uno; textos salen/entran con stagger (líneas con máscara). `snap` a cada paso. El contador cambia con un rodillo vertical de dígitos.
- **Mobile (390)**: plancha más chica centrada arriba (≈ 70 vw), el siguiente producto asoma por **abajo a la derecha**; textos debajo en bloque compacto (nombre, precio, 3 chips máx., botón ancho completo). Pin de `5 × 80svh` (menos recorrido). Puntos horizontales debajo del contador.
- **Reduced-motion**: sin pin ni giro. Carrusel horizontal con `scroll-snap` y botones "Anterior / Siguiente" (con `aria-controls`), un producto por vista, sin rotación ni parallax. Mismo contenido.
- **Accesibilidad**: los 6 productos están en el DOM como `<article>` de una lista; los no activos llevan `inert` (no se pueden enfocar mientras están ocultos). El activo se marca con `aria-current`. No se usa `aria-live` acá (anunciar en cada scroll sería ruido).

### 3.2 Cinta de texto (marquee)

- **Contenido**: "smash · papas rústicas · fugazzeta · nachos · hot dogs · hecho en Mendoza ·" en Playfair Display grande, alternando recto y cursiva, con pequeños íconos SVG entre palabras.
- **Interacción**: botón pausa/reproducir (ícono + `aria-label`) en el borde. Pausa también al hover y al foco.
- **Animación**: loop por CSS (`translateX`) con el contenido duplicado `aria-hidden`; GSAP le suma la velocidad/dirección del scroll (se acelera al scrollear y cambia de sentido al subir).
- **Mobile**: tamaño menor, misma lógica.
- **Reduced-motion**: texto estático, sin duplicado, sin botón de pausa.

### 3.3 "Armá tu burger" (pieza estrella B)

- **Contenido**: título "Armá tu *burger*", lista numerada de capas **01 Pan de papa (base) · 02 Medallón smash · 03 Cheddar · 04 Lechuga · 05 Tomate · 06 Salsa de la casa · 07 Pan (tapa)**, cada una con chips (p. ej. "90 g", "Vacuna", "Sin TACC opcional"). Al final, tarjeta: "La Clásica Smash · $ 14.900", botones **"Personalizarla"** (abre la ficha con ese producto) y **"Agregar al pedido"**.
- **Capas: ilustraciones SVG, no fotos** (recomendación, ver D3). Motivos: las capas tienen que encastrar exactas en la misma perspectiva, cosa casi imposible con fotos de stock distintas; el SVG pesa pocos KB, se escala nítido, permite "aplastar" el queso o hacer rebotar el pan con transforms, y usa los tokens de color. Estilo: ilustración plana con degradés suaves, sombras internas y grano, perspectiva 3/4. La tarjeta final sí lleva la **foto real** del producto, para cerrar con apetito.
- **Animación**: sección fijada `7 × 70svh`. Cada paso: la capa cae desde arriba con un leve squash al apoyarse (y el queso "se derrite" con un `scaleY` + borde ondulado); en la columna de texto la capa activa sube de opacidad y su número se pinta en `--c-caramelo`; las previas quedan atenuadas. Una línea vertical de progreso acompaña. Al terminar, la burger se inclina 8° y aparece la tarjeta final desde abajo.
- **Mobile**: burger arriba (≈ 50svh, sticky dentro del pin), la capa activa abajo como una sola tarjeta que cambia (no la lista entera). Tarjeta final a ancho completo.
- **Reduced-motion**: burger armada estática + lista numerada completa + tarjeta final. Sin pin.

### 3.4 "La plancha" (números + orbe)

- **Contenido**: titular grande "Hecho en la *plancha*, no en la góndola", texto corto y 4 cifras ficticias: **280 °C** de plancha · **48 h** de fermentación del pan · **100 %** carne picada en el día · **25 min** promedio de entrega.
- **Animación**: contadores de 0 al valor final al entrar en pantalla (una vez). Un **orbe de fuego** detrás del titular (CSS: degradés radiales `--c-caramelo` → `--c-dorado` → transparente, desenfoque) que crece y rota levemente atado al scroll (scrub), no en loop.
- **Accesibilidad**: cada cifra tiene el valor final en el DOM (`aria-label` / texto oculto); el número animado es `aria-hidden`.
- **Mobile**: cifras en grilla 2 × 2, orbe más chico.
- **Reduced-motion**: cifras finales directas, orbe estático.

### 3.5 Categorías en tarjetas apiladas (pieza estrella C)

- **Uso propuesto**: **una tarjeta por categoría** (Hamburguesas, Pizzas, Nachos, Hot dogs, Papas), ver D4. Es la sección más visual y funciona como puente hacia la carta. (Alternativa: "Cómo funciona tu pedido"; en ese caso esa información va en el checkout.)
- **Contenido por tarjeta**: número "01/05", nombre con cursiva ("Hambur*guesas*"), frase, cantidad de opciones ("6 opciones desde $ 13.900"), foto recortada grande del producto insignia, botón **"Ver en la carta"** que baja a la carta con ese filtro aplicado. Cada tarjeta tiene su color de fondo (variaciones de `--c-carbon`, `--c-caramelo` y `--c-dorado` oscurecidos).
- **Animación**: las tarjetas son `position: sticky` con `top` escalonado (`calc(var(--header-h) + i * 14px)`), así se apilan aunque no haya JS. GSAP agrega con scrub: la tarjeta tapada se achica a `scale(0.92)` y se oscurece (`brightness(0.6)`) a medida que sube la siguiente; la foto hace un leve parallax.
- **Mobile**: tarjetas de `80svh`, foto arriba y texto abajo; offset de apilado 10 px.
- **Reduced-motion**: lista de tarjetas normales una debajo de otra, sin sticky ni escala.

### 3.6 Carta completa (sección clara)

- **Contenido**: titular "La *carta*", filtros por categoría (chips con `aria-pressed`, "Todo" por defecto), grilla de productos: miniatura recortada sobre un círculo de color, nombre, descripción en 2 líneas, etiquetas (Veggie / Picante / Nuevo, con ícono + texto), precio "desde $ X", botón **"+"** (agregar rápido con tamaño por defecto, `aria-label="Agregar Papas rústicas"`) y la tarjeta entera abre la ficha.
- **Animación**: entrada con stagger leve al entrar en pantalla; al filtrar, Flip de GSAP reacomoda las tarjetas.
- **Mobile**: 1 columna con tarjeta horizontal (miniatura a la izquierda, 96 px), filtros en una fila con scroll horizontal. **768**: 2 columnas. **1024+**: 3 columnas con miniatura arriba.
- **Reduced-motion**: sin stagger ni Flip; el filtrado cambia el contenido directo.
- **Accesibilidad**: al filtrar se anuncia "Mostrando 6 hamburguesas" en una región `aria-live`.

### 3.7 Ficha de producto (`<dialog>`)

- **Contenido**: foto recortada grande, nombre, descripción, chips de ingredientes, alérgenos (ícono + texto), **tamaño** (radio group con precio extra: "Doble +$ 3.200"), **extras** (checkboxes con precio: "Bacon +$ 1.800"), cantidad (stepper − / +), aclaración opcional (textarea corta, 120 caracteres), botón fijo abajo **"Agregar al pedido · $ 18.100"** que recalcula en vivo.
- **Interacción**: `showModal()` (foco atrapado nativo), Esc cierra, el foco vuelve al botón que la abrió. URL con `#producto=smash-clasica` para que se pueda compartir un link directo (y el botón "Atrás" del celular la cierre).
- **Animación**: desktop = panel lateral derecho (≈ 480 px) que entra deslizando; la foto entra con un leve giro. Mobile = bottom sheet a casi pantalla completa con tirador visual, se cierra con botón (deslizar para cerrar es opcional, ver D12).
- **Reduced-motion**: aparece con un fundido corto (opacidad), sin desplazamiento.

### 3.8 Drawer del carrito (`<dialog>`)

- **Contenido**: líneas (miniatura, nombre, tamaño y extras resumidos, stepper de cantidad, quitar), subtotal, envío ("Gratis desde $ 45.000" con barra de progreso + texto "Te faltan $ 6.200 para el envío gratis"), total, **"Ir a pagar"** (→ checkout). Estado vacío con ilustración y "Ver la carta".
- **Interacción**: cambiar cantidad a 0 pide confirmar quitar; "Deshacer" en un toast tras quitar.
- **Mobile**: pantalla completa. **Desktop**: panel derecho 420 px.
- **Reduced-motion**: fundido.

### 3.9 El local (info + CTA)

- **Contenido**: dirección ficticia en Ciudad de Mendoza, horarios, zonas de delivery (Ciudad, Godoy Cruz, Guaymallén, Las Heras — barrios reales, datos de envío ficticios), teléfono claramente falso, foto ambiente, CTA "Pedí ahora". Mini bloque "Cómo funciona" en 4 pasos (D4).
- **Animación**: revelado simple al entrar.
- **Reduced-motion**: sin revelado.

### 3.10 Footer

- Logo, links, aviso **"Demo de portfolio: local, precios y pedidos son ficticios. No se procesan pagos."**, créditos de fotos (link a la sección del README), link al repo, accesos demo (D6).

### 3.11 Páginas fuera de la landing

- **Checkout** (`checkout.html`, abierta): resumen editable del carrito, modo de entrega con **tres opciones (D19)**: **delivery** (nombre, teléfono, dirección, barrio — select con las zonas), **retiro** (nombre, teléfono) y **comer en el local** (solo nombre y **número de mesa**, entero 1 a 40; envío 0). Método de pago **simulado** (efectivo / tarjeta / transferencia: solo un radio, **sin campos de tarjeta**), nota. Botón **"Confirmar pedido · $ X"**. **QR de mesa simulado**: si la landing o el checkout se abren con `?mesa=N` válido (`resolverMesa`), el checkout arranca en modo local con esa mesa cargada; la mesa se guarda en `sessionStorage` (`fs:mesa:v1`, `mesaActiva`) para que sobreviva la ida y vuelta al login. Sin sesión → guarda el borrador del formulario y va a `login?volver=checkout`; al volver, el formulario se rellena y el carrito sigue intacto; la persona confirma de nuevo (no se confirma solo, ver D7). Con sesión admin → aviso "Para pedir, ingresá con una cuenta de cliente".
- **Seguimiento** (`client/pedido/pedido.html?id=…`, cliente): número de pedido, hora estimada, **stepper de 4 pasos** (Recibido → En la plancha → *tercer paso según el modo* → Entregado) con ícono + texto + color por paso, barra de progreso, frase del estado actual en `aria-live`, resumen del pedido. El texto de cada paso sale de `etiquetaEstado(estado, modo)` (D19): `en_camino` = **"En camino"** (delivery), **"Listo para retirar"** (retiro) o **"Te lo llevamos a la mesa"** (local). Animación: el paso actual late suave (scale), la barra se llena con transición; **solo en delivery** y en "En camino" una moto SVG recorre un camino ilustrado. Botón **"Adelantar (demo)"** que pasa al estado siguiente (D8). Reduced-motion: sin latido ni moto en movimiento. Si el pedido no es del usuario → "No encontramos ese pedido".
- **Mis pedidos** (`client/home`): lista de pedidos del usuario (más nuevo primero) con mini estado (`etiquetaEstado`), link al seguimiento y botón **"Repetir pedido"** (D20: `repetirPedido` arma el carrito con los precios actuales y avisa qué líneas ya no existen); vacío → "Todavía no pediste nada" + link a la carta.
- **Panel admin** (`admin/home`): KPIs (pedidos de hoy, facturación, ticket promedio, en curso), filtros por estado (chips), lista de pedidos (tarjetas en mobile, tabla desde 1024) con número, hora, cliente, modo (y mesa si es local), ítems, total, badge de estado con el mismo texto que ve el cliente (`etiquetaEstado`) y acciones "Avanzar a: En camino" + menú "Cancelar". Se actualiza en vivo si entra un pedido desde otra pestaña (evento `storage`) con resaltado + toast. Botones "Cargar pedidos de ejemplo" y "Vaciar pedidos" (con confirmación).

---

## 4. Modelo de datos

Archivos: `src/types/Producto.ts`, `src/types/Carrito.ts`, `src/types/Pedido.ts`. Precios en **pesos enteros** (sin centavos). Formato con `Intl.NumberFormat("es-AR", { style: "currency", currency: "ARS", maximumFractionDigits: 0 })` → `$ 14.900`.

### 4.1 Tipos

```ts
// src/types/Producto.ts
export type CategoriaId =
  | "hamburguesas" | "pizzas" | "nachos" | "hot-dogs" | "papas" | "postres" | "bebidas";

export type Alergeno =
  | "gluten" | "lacteos" | "huevo" | "soja" | "mostaza" | "sesamo" | "frutos-secos" | "sulfitos";

export type Etiqueta = "veggie" | "picante" | "nuevo" | "para-compartir";

export interface Categoria {
  readonly id: CategoriaId;
  readonly nombre: string;          // "Hamburguesas"
  readonly acento: string;          // parte en cursiva: "guesas"
  readonly frase: string;
}

export interface OpcionTamanio {
  readonly id: string;              // "simple" | "doble" | "grande"…
  readonly nombre: string;          // "Doble"
  readonly detalle?: string;        // "2 medallones de 90 g"
  readonly precioExtra: number;     // 0 para el tamaño base
}

export interface Extra {
  readonly id: string;              // "bacon"
  readonly nombre: string;          // "Bacon crocante"
  readonly precio: number;
}

export interface IngredienteFlotante {
  readonly imagen: ImagenId;        // ingrediente recortado
  readonly x: number;               // posición relativa al centro (-1…1)
  readonly y: number;
  readonly escala: number;
  readonly profundidad: number;     // 0.2…1 para el parallax
}

export interface Producto {
  readonly id: string;              // slug, también nombre de la imagen
  readonly nombre: string;
  readonly acento?: string;         // palabra a poner en cursiva dentro del nombre
  readonly descripcion: string;     // 1–2 oraciones
  readonly categoria: CategoriaId;
  readonly precioBase: number;      // precio del primer tamaño
  readonly ingredientes: readonly string[];
  readonly alergenos: readonly Alergeno[];
  readonly etiquetas: readonly Etiqueta[];
  readonly tamanios: readonly [OpcionTamanio, ...OpcionTamanio[]]; // al menos uno; el primero es el default
  readonly extras: readonly Extra[];
  readonly imagen: { readonly id: ImagenId; readonly alt: string };
  readonly destacado?: {            // solo los 6 de la rueda
    readonly orden: number;
    readonly tono: string;          // color CSS para teñir el hero
    readonly flotantes: readonly IngredienteFlotante[];
  };
}

export type ImagenId = string;       // nombre de archivo sin extensión, resuelto por import.meta.glob
```

```ts
// src/types/Carrito.ts
export interface ItemCarrito {
  readonly lineaId: string;          // `${productoId}|${tamanioId}|${extrasIds.join(",")}`
  readonly productoId: string;
  readonly tamanioId: string;
  readonly extrasIds: readonly string[];   // ordenados, sin repetidos
  readonly cantidad: number;               // 1…20
  readonly nota?: string;                  // ≤ 120 caracteres
}

export interface EstadoCarrito {
  readonly version: 1;
  readonly items: readonly ItemCarrito[];
  readonly actualizado: string;            // ISO
}

export interface ResumenCarrito {
  readonly cantidadTotal: number;
  readonly subtotal: number;
  readonly envio: number;
  readonly faltaParaEnvioGratis: number;
  readonly total: number;
}
```

```ts
// src/types/Pedido.ts
export type EstadoPedido = "recibido" | "en_plancha" | "en_camino" | "entregado" | "cancelado";
export type ModoEntrega = "delivery" | "retiro" | "local";   // D19
export type MetodoPago = "efectivo" | "tarjeta" | "transferencia"; // simulado

export interface LineaPedido {                 // copia congelada al confirmar
  readonly productoId: string;                 // ids: para "Repetir pedido" (D20)
  readonly tamanioId: string;
  readonly extrasIds: readonly string[];
  readonly nombre: string;                     // nombres congelados: para mostrar
  readonly tamanio: string;
  readonly extras: readonly string[];
  readonly precioUnitario: number;
  readonly cantidad: number;
  readonly nota?: string;
}

export interface CambioEstado {
  readonly estado: EstadoPedido;
  readonly en: string;                         // ISO
  readonly por: "sistema" | "admin" | "demo";
}

export interface Pedido {
  readonly version: 1;
  readonly id: string;                         // "FS-1001"
  readonly clienteEmail: string;               // de la sesión, en minúsculas
  readonly creadoEn: string;
  readonly lineas: readonly LineaPedido[];
  readonly subtotal: number;
  readonly envio: number;
  readonly total: number;
  readonly entrega:
    | { readonly modo: "delivery"; readonly nombre: string; readonly telefono: string;
        readonly direccion: string; readonly zona: string }
    | { readonly modo: "retiro"; readonly nombre: string; readonly telefono: string }
    | { readonly modo: "local"; readonly nombre: string; readonly mesa: number };  // mesa 1…40
  readonly pago: MetodoPago;
  readonly estado: EstadoPedido;               // último estado guardado
  readonly historial: readonly CambioEstado[];
  readonly simulacion: {                       // null cuando el admin lo tocó: se apaga la simulación
    readonly desde: string;                    // ISO: momento desde el que corre el reloj
    readonly estadoInicial: EstadoPedido;      // estado en ese momento (cambia con "Adelantar")
  } | null;
}
```

Máquina de estados (`src/domain/pedido.ts`, pura y testeada):

```
recibido ──► en_plancha ──► en_camino ──► entregado
    └───────────┴──────────────┴──► cancelado   (solo admin; entregado y cancelado son finales)
```

El texto de cada estado depende del modo y sale de una sola función pura, `etiquetaEstado(estado, modo)` (D19), que usan seguimiento, "Mis pedidos" y panel: `en_camino` = "En camino" (delivery), "Listo para retirar" (retiro), "Te lo llevamos a la mesa" (local).

### 4.2 Carta de ejemplo (ficticia)

Precios ficticios en pesos de fines de 2026; se ajustan en un solo archivo (`src/data/catalogo.ts`).

**Hamburguesas** (tamaños: Simple $0 · Doble +$ 3.200 · Triple +$ 6.000; extras: bacon +$ 1.800, cheddar extra +$ 1.200, huevo +$ 1.000, cebolla crispy +$ 900, pan sin TACC +$ 1.500)

| id | Nombre | Base | Ingredientes clave | Etiquetas | Rueda |
|---|---|---|---|---|---|
| `smash-clasica` | La Clásica *Smash* | 13.900 | medallón smash, cheddar, cebolla brunoise, pepinos, salsa de la casa, pan de papa | — | ✅ 01 |
| `ahumada` | La *Ahumada* | 16.900 | bacon crocante, cheddar, cebolla caramelizada, **huevo frito**, barbacoa casera (alérgeno **huevo**, D23: la foto lo muestra) | — | ✅ 05 |
| `cuyana` | La *Cuyana* | 17.500 | provoleta grillada, chimichurri, tomate asado, rúcula | nuevo | — |
| `brasa-picante` | Brasa *Picante* | 16.500 | danbo, jalapeños, mayo chipotle, cebolla crispy | picante | — |
| `huerta` | La *Huerta* | 15.900 | medallón de garbanzos y remolacha, palta, tomate, lechuga, mayo de ajo asado | veggie | — |
| `doble-malbec` | Doble *Malbec* | 18.900 | cebolla al malbec, queso azul, rúcula, pan brioche | — | — |

**Pizzas** (tamaños: Chica 4 porciones $0 · Grande 8 porciones +$ 6.000)

| id | Nombre | Base | Rueda |
|---|---|---|---|
| `muzza-casa` | Muzza de la *casa* | 15.500 | — |
| `especial-casa` | Especial *de la casa* (pepperoni, champiñones, cebolla morada, muzzarella) | 19.500 | ✅ 02 (D23; foto `especial-casa.webp`) |
| `fugazzeta` | Fugazzeta *rellena* | 18.500 | — (sin foto por ahora: placeholder) |
| `napo-albahaca` | Napo con *albahaca* | 17.000 | — |

**Nachos** (tamaños: Individual $0 · Para compartir +$ 4.500)

| id | Nombre | Base | Rueda |
|---|---|---|---|
| `nachos-cheddar` | Nachos *cheddar* y jalapeño | 11.900 | — |
| `nachos-cargados` | Nachos *cargados* (carne, guacamole, pico de gallo, crema) | 14.500 | ✅ 03 |

**Hot dogs** (extras: papas pay +$ 600, cheddar +$ 1.000, bacon +$ 1.500)

| id | Nombre | Base | Rueda |
|---|---|---|---|
| `hotdog-aleman` | Hot dog *alemán* (salchicha alemana, chucrut, mostaza) | 9.900 | — |
| `hotdog-crispy` | Hot dog *crispy* (papas pay, cheddar, bacon) | 10.900 | ✅ 04 |

**Papas** (tamaños: Porción $0 · Grande +$ 2.500)

| id | Nombre | Base | Rueda |
|---|---|---|---|
| `papas-rusticas` | Papas *rústicas* con romero | 7.500 | — |
| `papas-cheddar-bacon` | Papas cheddar y *bacon* | 10.500 | ✅ 06 |
| `batatas-alioli` | Batatas fritas con *alioli* | 8.900 | — |

**Postres**: `volcan-ddl` Volcán de *dulce de leche* 7.900 · `brownie-helado` Brownie con *helado* 7.500
**Bebidas** (tamaños 500 ml / 1 L +$ 2.000): `limonada` Limonada de *menta y jengibre* 4.900 · `gaseosa` Gaseosa 3.900 · `agua` Agua con o sin gas 2.900

Total: **22 productos** (los 21 originales + Especial de la casa, D23), 6 en la rueda (dos hamburguesas, pizza, nachos, hot dog, papas).

### 4.3 Datos del local (`src/data/local.ts`)

- Nombre: **Food Store · Plancha & Horno**.
- Dirección: "Pasaje Los Olivos 1450, Ciudad de Mendoza" (ficticia).
- Teléfono: "+54 261 000-0000". Email: `hola@foodstore.demo` (dominio `.demo`, no existe).
- Horario: martes a domingo, 19:30 a 00:30.
- Envío: $ 2.900; gratis desde $ 45.000; retiro y comer en el local sin costo.
- Mesas del salón: 1 a 40 (D19).

---

## 5. Arquitectura del carrito y los pedidos

### 5.1 Estructura de carpetas propuesta

```
src/
  main.ts                    guard (adaptado)
  types/                     Rol, IUser, Producto, Carrito, Pedido
  data/
    catalogo.ts              22 productos + categorías (fuente única)
    local.ts                 datos del local, envío, zonas, mesas
  domain/                    lógica pura, sin DOM ni storage → 100 % testeable
    dinero.ts                formatearARS, precioUnitario
    carrito.ts               agregar, cambiarCantidad, quitar, resumir, lineaId, sanear
    entrega.ts               resolverMesa, esMesaValida, validarEntrega (D19)
    pedido.ts                crearPedido, transiciones, estadoVisible, adelantar, etiquetaEstado, repetirPedido, siguienteId
    rutas.ts                 obtenerZona, resolverVolver
  store/
    persistencia.ts          leerJSON/escribirJSON con validador y StorageLike inyectable
    canal.ts                 CanalCambios: emitir eventos fs:* y escuchar `storage` (inyectable)
    carritoStore.ts          estado + suscripción + eventos + sync entre pestañas
    pedidosStore.ts          lista de pedidos + suscripción + sync entre pestañas
    mesa.ts                  mesa activa en sessionStorage (fs:mesa:v1)
    instancias.ts            singletons `carrito` y `pedidos` sobre localStorage/window
  ui/
    iconos.ts, toast.ts, header.ts, fichaProducto.ts, drawerCarrito.ts, tarjetaProducto.ts
  motion/
    setup.ts                 registro de plugins, Lenis ↔ ScrollTrigger, matchMedia, stop/start
    rueda.ts, armado.ts, apiladas.ts, contadores.ts, cinta.ts
  assets/
    productos/*.webp, ingredientes/*.webp, ambiente/*.webp
    imagenes.ts              mapa ImagenId → URL vía import.meta.glob
  pages/
    landing/landing.ts       arma la landing (importado por index.html)
    checkout/                checkout.html, checkout.ts
    auth/…                   (existentes)
    client/home/…, client/pedido/…, admin/home/…
  styles/
    tokens.css, base.css, componentes.css, landing.css, auth.css, panel.css
```

`src/utils/auth.ts`, `navigate.ts` y `localStorage.ts` se mantienen como fachada (reexportan desde `domain/rutas.ts` donde corresponda) para no tocar imports de las páginas de auth más de lo necesario.

GSAP y Lenis se importan solo desde `motion/` y solo los usa `landing.ts` (y la moto del seguimiento): checkout, auth y panel no cargan GSAP.

### 5.2 Store del carrito

```ts
export interface StorageLike {
  getItem(k: string): string | null;
  setItem(k: string, v: string): void;
  removeItem(k: string): void;
}

export interface CarritoStore {
  estado(): EstadoCarrito;
  resumen(modo: ModoEntrega): ResumenCarrito;
  agregar(item: Omit<ItemCarrito, "lineaId">): void;   // si la línea existe, suma cantidad
  cambiarCantidad(lineaId: string, cantidad: number): void;  // 0 → quita
  quitar(lineaId: string): ItemCarrito | null;          // devuelve lo quitado para "Deshacer"
  vaciar(): void;
  suscribir(fn: (e: EstadoCarrito) => void): () => void;
}

export const crearCarritoStore = (deps: {
  storage: StorageLike;
  catalogo: readonly Producto[];
  ahora?: () => Date;
}): CarritoStore => { … };

// store/instancias.ts (separado para que los tests no toquen window/localStorage al importar)
export const carrito = crearCarritoStore({ storage: localStorage, catalogo: CATALOGO, canal: canalVentana(window) });
```

- **Persistencia**: clave `fs:carrito:v1`. Al leer se valida con type guards (como ya hace `localStorage.ts`); se descartan líneas cuyo producto, tamaño o extra ya no existen en el catálogo y se limitan cantidades a 1…20. JSON corrupto → carrito vacío (sin romper).
- **Precios**: el carrito guarda **solo ids y cantidades**; los precios se calculan siempre desde el catálogo (no se pueden "editar" desde DevTools y no quedan viejos). El pedido, en cambio, congela los precios al confirmar.
- **Eventos**: cada cambio (1) notifica a los suscriptores, (2) despacha `window.dispatchEvent(new CustomEvent("fs:carrito", { detail }))` para componentes sueltos, y (3) escucha el evento `storage` de otras pestañas para recargar y re-notificar. Header, drawer, botón flotante y checkout se suscriben; nadie lee `localStorage` directo.
- **Anuncios**: `ui/toast.ts` expone `anunciar(texto)` sobre una región `aria-live="polite"` única por página.
- **Totales** (`domain/carrito.ts`, puros): `precioUnitario = precioBase + tamanio.precioExtra + Σ extras`; `subtotal = Σ precioUnitario × cantidad`; `envio = modo !== "delivery" || subtotal >= 45000 || subtotal === 0 ? 0 : 2900` (retiro y local no pagan envío, D19); `total = subtotal + envio`.

### 5.3 Pedidos y su asociación con el usuario

- **Store**: `fs:pedidos:v1` (array de `Pedido`) y `fs:pedidos:secuencia:v1` (último número, arranca en 1000 → primer pedido `FS-1001`). Mismo patrón: validación al leer, suscripción, sync con `storage`.
- **Confirmar pedido** (checkout):
  1. `getSession()`. Sin sesión → guardar borrador del formulario en `sessionStorage` (`fs:checkout:borrador:v1`) y `navigate(login + "?volver=checkout")`. El carrito ya está en `localStorage`, queda intacto. Para crear el pedido: `id = pedidos.reservarId()` → `crearPedido({ id, items: carrito.estado().items, … })`; si `ok`, `pedidos.agregar(pedido)`.
  2. Sesión con rol `admin` → aviso, no se crea el pedido.
  3. Rol `client` → `crearPedido({ carrito, catalogo, entrega, pago, clienteEmail: sesion.email.toLowerCase(), ahora })` (pura) → `pedidosStore.agregar(pedido)` → `carrito.vaciar()` → borrar borrador → `navigate(RUTAS.seguimiento(pedido.id))`.
- **Lectura**: "Mis pedidos" y el seguimiento filtran por `clienteEmail === sesion.email`; el admin ve todos. (Es una simulación de backend en el navegador: cualquiera puede leer `localStorage`; se aclara en el README.)
- **Simulación del estado** (sin timers que escriban): función pura
  `estadoVisible(pedido, ahora): EstadoPedido` → si `simulacion` es `null` o el estado es final, devuelve `pedido.estado`; si no, avanza desde `simulacion.estadoInicial` según el tiempo transcurrido desde `simulacion.desde`, con duraciones por paso **recibido 6 s · en la plancha 9 s · en camino 15 s** (acumulado desde un pedido nuevo: **6 s / 15 s / 30 s**, D8). El seguimiento re-renderiza cada segundo y con cada evento de pedidos. Ventajas: funciona en cualquier pestaña, sobrevive a recargas, y no hay dos "relojes" peleando.
- **"Adelantar (demo)"**: `adelantar(pedido, ahora)` (pura) toma el `estadoVisible`, pasa al siguiente, lo agrega al `historial` con `por: "demo"` y reinicia `simulacion = { desde: ahora, estadoInicial: siguiente }`, así el reloj sigue desde ahí con los mismos tiempos por paso. En estados finales no hace nada.
- **Admin cambia el estado**: `pedidosStore.cambiarEstado(id, nuevo)` valida la transición, agrega al `historial` con `por: "admin"` y pone `simulacion: null`. La pestaña del cliente se entera por el evento `storage` y el stepper se actualiza en vivo (lindo para mostrar en un video: dos pestañas lado a lado).
- **Mesa (D19)**: `resolverMesa(search)` (pura, `domain/entrega.ts`) acepta solo enteros 1…40 escritos tal cual (rechaza `0`, `41`, `12abc`, `-3`, `+5`, `07`, decimales, vacío, espacios). `mesaActiva(search, sessionStorage)` (`store/mesa.ts`): si la URL trae una mesa válida la guarda en `fs:mesa:v1` y la devuelve; si no, devuelve la guardada. Así el "QR" sobrevive la ida y vuelta al login.
- **Repetir pedido (D20)**: `repetirPedido(pedido, catalogo)` (pura) devuelve `{ items, descartadas }`: `items` son entradas para `carrito.agregar` (solo ids, cantidad y nota: el precio sale del catálogo **actual**), `descartadas` son las líneas cuyo producto, tamaño o algún extra ya no existe, para avisarle al usuario.

---

## 6. Imágenes necesarias

Todas de **Unsplash** (licencia permite modificar; el crédito no es obligatorio pero va en el README igual). Recorte de fondo con la herramienta que prefieras (remove.bg, Adobe Express, Canva, Photoshop). Exportar a **WebP** con [squoosh.app](https://squoosh.app) (calidad ~78). Anotá autor y link de cada foto mientras las bajás (plantilla al final).

**Consistencia (lo más importante para que se vea premium)**: productos fotografiados en ángulo similar (3/4 frontal, ~30° desde arriba), luz cálida lateral, sin cubiertos ni manos, el producto ocupando ~85 % del lienzo cuadrado y centrado, sombra de contacto **eliminada** (la sombra la pone el CSS). Si una foto queda más fría, corregí temperatura antes de exportar.

### 6.1 Productos — `src/assets/productos/` (22)

Recortadas, fondo transparente, **800 × 800 px**, WebP ≤ 90 KB (las 6 de la rueda pueden llegar a 120 KB).

**Estado (D23, 2026-11-26)**: ✅ **ya están las 6 de la rueda** (WebP 800 × 800 recortadas, créditos en `CREDITOS-FOTOS.md`; no se modifican): `smash-clasica`, `ahumada`, `especial-casa` (renombrada en E4; antes `fugazzeta.webp`), `nachos-cargados`, `hotdog-crispy`, `papas-cheddar-bacon`. ⏳ **Faltan 16** (usan placeholder SVG mientras tanto, D15): las 4 hamburguesas de carta, `muzza-casa`, `fugazzeta` (foto nueva de la Fugazzeta rellena), `napo-albahaca`, `nachos-cheddar`, `hotdog-aleman`, `papas-rusticas`, `batatas-alioli`, los 2 postres y las 3 bebidas.

**Mapeo de imágenes (`src/assets/imagenes.ts`)**: cada producto usa el archivo con su mismo id, sin alias. En E4 la foto de la pizza de pepperoni, champiñones y cebolla morada se renombró de `fugazzeta.webp` a `especial-casa.webp` (con `git mv`), así que el producto `fugazzeta` (Fugazzeta rellena) queda con placeholder hasta que llegue su foto, que se guarda como `fugazzeta.webp`.

| Archivo | Qué muestra | Prioridad | Estado |
|---|---|---|---|
| `smash-clasica.webp` | Hamburguesa doble smash con cheddar derretido, pan de papa brilloso | Rueda | ✅ |
| `ahumada.webp` | Hamburguesa con bacon visible, cebolla caramelizada y huevo frito | Rueda | ✅ |
| `cuyana.webp` | Hamburguesa con queso grillado/provoleta y verdes | Carta | ⏳ placeholder |
| `brasa-picante.webp` | Hamburguesa con jalapeños a la vista | Carta | ⏳ placeholder |
| `huerta.webp` | Hamburguesa veggie (medallón rojizo/verde, palta) | Carta | ⏳ placeholder |
| `doble-malbec.webp` | Hamburguesa doble alta en pan brioche | Carta | ⏳ placeholder |
| `muzza-casa.webp` | Pizza de muzzarella entera vista desde arriba | Carta | ⏳ placeholder |
| `especial-casa.webp` | Pizza de pepperoni, champiñones y cebolla morada → producto `especial-casa` (renombrada desde `fugazzeta.webp` en E4) | Rueda | ✅ |
| `fugazzeta.webp` | Fugazzeta rellena: mucha cebolla, entera, desde arriba → producto `fugazzeta` | Carta | ⏳ placeholder |
| `napo-albahaca.webp` | Pizza con tomate en rodajas y albahaca | Carta | ⏳ placeholder |
| `nachos-cheddar.webp` | Bowl/plato de nachos con queso fundido | Carta | ⏳ placeholder |
| `nachos-cargados.webp` | Nachos con carne, guacamole y pico de gallo | Rueda | ✅ |
| `hotdog-aleman.webp` | Hot dog con chucrut y mostaza | Carta | ⏳ placeholder |
| `hotdog-crispy.webp` | Hot dog con toppings crocantes | Rueda | ✅ |
| `papas-rusticas.webp` | Papas en bastones gruesos con romero (en cono o canasta) | Carta | ⏳ placeholder |
| `papas-cheddar-bacon.webp` | Papas con cheddar fundido y bacon | Rueda | ✅ |
| `batatas-alioli.webp` | Batatas fritas con salsa | Carta | ⏳ placeholder |
| `volcan-ddl.webp` | Volcán/coulant abierto | Carta | ⏳ placeholder |
| `brownie-helado.webp` | Brownie con bocha de helado | Carta | ⏳ placeholder |
| `limonada.webp` | Vaso alto de limonada con menta | Carta | ⏳ placeholder |
| `gaseosa.webp` | Vaso con hielo y gaseosa oscura, **sin marca** | Carta | ⏳ placeholder |
| `agua.webp` | Botella de vidrio **sin etiqueta** | Carta | ⏳ placeholder |

Si hace falta recortar alcance: las 6 de la rueda + las 6 hamburguesas son imprescindibles; el resto puede salir en una segunda tanda (mientras tanto se usa un placeholder SVG de plato).

### 6.2 Ingredientes flotantes — `src/assets/ingredientes/` (12)

Recortados, transparentes, **400 × 400 px**, WebP ≤ 30 KB. Se reutilizan entre productos.

| Archivo | Qué muestra | Lo usan |
|---|---|---|
| `tomate-rodaja.webp` | Una rodaja de tomate | nachos-cargados |
| `cebolla-morada.webp` | Aros de cebolla morada | especial-casa, ahumada |
| `pepinos.webp` | 2–3 rodajas de pepino encurtido | smash-clasica |
| `jalapeno.webp` | Jalapeño entero o rodajas | nachos-cargados |
| `palta.webp` | Media palta con carozo | nachos-cargados |
| `champinon.webp` | 2 champiñones laminados (reemplaza a `albahaca.webp`, D23) | especial-casa |
| `pepperoni.webp` | 2–3 rodajas de pepperoni (reemplaza a `aceituna.webp`, D23) | especial-casa |
| `bacon.webp` | Tira de bacon crocante | ahumada, hotdog-crispy, papas-cheddar-bacon |
| `cheddar.webp` | Lámina de cheddar | smash-clasica, papas-cheddar-bacon |
| `lima.webp` | Rodaja de lima | nachos-cargados (alternativo) |
| `aji-rojo.webp` | Ají/chile rojo | hotdog-crispy |
| `romero.webp` | Ramita de romero | papas-cheddar-bacon |

### 6.3 Ambiente y otros

| Archivo | Ubicación | Qué muestra | Recorte | Tamaño |
|---|---|---|---|---|
| `local.webp` | `src/assets/ambiente/` | Interior cálido de hamburguesería o cocina con plancha (sin logos visibles ni caras identificables en primer plano) | No | 1600 × 1067, ≤ 180 KB |
| `plancha.webp` (opcional) | `src/assets/ambiente/` | Primer plano de plancha con humo / fuego, para la sección "La plancha" detrás del orbe | No | 1600 × 1000, ≤ 160 KB |
| `og-foodstore.jpg` | `public/` | Imagen para compartir en LinkedIn: composición con la rueda + título. **La armo yo** como HTML/captura en E12, no hace falta conseguirla. | — | 1200 × 630 |
| `hero-burger.jpg`, `hero-parrilla.jpg` | `public/img/` (ya están) | Portadas de login/registro | — | se mantienen; confirmar créditos |

Burger armable: **sin imágenes** (SVG ilustrado, lo hago en E7). Plancha de la rueda: SVG.

### 6.4 Plantilla de créditos (para el README)

```md
| Archivo | Autor | Foto original |
|---|---|---|
| smash-clasica.webp | Nombre Apellido | https://unsplash.com/photos/… |
```

---

## 7. Etapas

Convenciones para **todas** las etapas:

- **Rama**: todo se trabaja en `feat/foodstore-experiencia`. GitHub Pages publica desde `main`, así que los commits de la rama no cambian lo publicado.
- **Build de verificación**: siempre `npm run build -- --outDir dist` (sale a `foodstore-auth/dist/`, ignorado por git) y `npx vite preview --outDir dist`, navegando bajo `/Prototipos-Frontend/foodstore-demo/`. **`foodstore-demo/` no se toca hasta E12** (D2).
- **Verificación base** (se repite en cada "Cómo probar"): `npm test` en verde · `npm run build -- --outDir dist` sin errores (`tsc` estricto) · **en el preview, para cada página: el `<title>` es el de esa página y sus CSS/JS responden con `Content-Type` `text/css` / `text/javascript`** (D21: un 200 solo no prueba nada, el preview devuelve la landing cuando falta un archivo; p. ej. `curl -sI <url-del-asset>` y `curl -s <url-de-la-página> | grep -o "<title>.*</title>"`) · checklist de humo **H1–H8** en el preview · revisión visual en **390, 768 y 1440 px** (DevTools, modo dispositivo) · emulación de `prefers-reduced-motion: reduce` (DevTools → Rendering) · recorrido solo con teclado (Tab/Shift+Tab/Enter/Esc) con foco siempre visible.
- **Lógica pura** (`domain/`, `store/`): TDD, test primero. La UI y las animaciones se verifican a mano con los pasos de cada etapa.
- **No tocar fuera de la lista de archivos de la etapa** salvo que un criterio lo exija; si pasa, se anota como desvío en el resumen de la etapa.
- Cada etapa trae **Archivos**, **Criterios de aceptación** y **Cómo probar**: los prompts para Antigravity salen de ahí (D17).

### Resumen

| Etapa | Nombre | Complejidad | Agente |
|---|---|---|---|
| E1 | Base: rutas públicas, retorno al checkout, build y tests | ALTA | Claude Code |
| E2 | Sistema de diseño y migración de auth | MEDIA | Antigravity |
| E3 | Dominio: catálogo, carrito y pedidos (lógica + stores) | ALTA | Claude Code |
| E4 | Landing estática: header, carta completa y ficha de producto | MEDIA | Antigravity |
| E5 | Drawer del carrito y checkout con login | MEDIA | Antigravity |
| E6 | Motor de movimiento + Rueda del hero | ALTA | Claude Code |
| E7 | Armá tu burger (SVG por capas) | ALTA | Claude Code |
| E8 | Tarjetas apiladas, "La plancha" y cinta | MEDIA | Antigravity |
| E9 | Seguimiento animado y Mis pedidos | MEDIA | Antigravity |
| E10 | Panel admin de pedidos | MEDIA | Antigravity |
| E11 | El local, footer, README y créditos | BAJA | Antigravity |
| E12 | QA final, rendimiento, imagen para compartir y publicación | MEDIA | Claude Code (D18) |

Dependencias: E1 → E2 → E3 → E4. Desde ahí, dos ramas en paralelo:

- **Claude Code**: E6 → E7 (necesitan el HTML de E4).
- **Antigravity**: E5 → E9 → E10, y **E8 después de E6** (usa `motion/setup.ts` de E6).

Luego E11 → E12. El único archivo compartido es `index.html`: cada sección tiene su `<section id>` propio creado en E4 y cada etapa edita solo la suya. CSS por bloque comentado en `landing.css` (`/* === hero === */`, `/* === armado === */`, etc.) para minimizar conflictos.

---

### E1 — Base: rutas públicas, retorno al checkout, build y tests

- **Complejidad**: ALTA · **Agente**: Claude Code
- **Qué incluye**:
  - `vitest` (dev) y script `npm test`. (`gsap` y `lenis` se instalan en E6, cuando se usan: así no quedan dependencias sin usar en el medio.)
  - `src/domain/rutas.ts`: `obtenerZona` (zonas `admin` / `client` / `auth` / `abierta`), lista blanca `DESTINOS_VOLVER`, `resolverVolver(search)` y `conVolver(ruta, volver)` para propagar el parámetro.
  - Guard de `main.ts` adaptado a las zonas nuevas.
  - `RUTAS` en `navigate.ts` (landing, login, registro, checkout, mis pedidos, seguimiento). Se mantienen `LOGIN_ROUTE` y `HOME_POR_ROL`.
  - Login: si hay `volver` válido y el usuario es cliente → va a ese destino; admin → panel. Link "Registrate" conserva `volver`.
  - Registro: link "Ingresá" y redirección final al login conservan `volver`; el email queda prellenado en el login (vía `sessionStorage`, nunca en la URL).
  - Cuentas demo (D6): seed de `cliente@foodstore.demo` / `cliente123` y botones "Entrar como cliente demo" / "Entrar como admin demo" en el login (también respetan `volver`).
  - Páginas nuevas mínimas: `src/pages/checkout/checkout.html` (abierta, placeholder con link "Confirmar" que ya hace la ida y vuelta al login) y `src/pages/client/pedido/pedido.html` (protegida, con `visibility:hidden`).
  - `index.html`: landing pública placeholder (sin redirección).
  - Entradas `checkout` y `clientPedido` en `vite.config.ts`. `public/.nojekyll`.
- **Archivos**: `package.json`, `package-lock.json`, `vite.config.ts`, `index.html`, `src/main.ts`, `src/utils/auth.ts`, `src/utils/navigate.ts`, `src/utils/localStorage.ts` (seed demo), `src/domain/rutas.ts` + `rutas.test.ts`, `src/pages/landing/landing.ts`, `src/pages/auth/login/*`, `src/pages/auth/registro/*`, `src/pages/checkout/*` (nuevo), `src/pages/client/pedido/*` (nuevo), `public/.nojekyll`, `.gitignore`.
- **Criterios de aceptación**:
  - [ ] Sin sesión, la raíz y `/index.html` muestran la landing (H7).
  - [ ] H1–H6 y H8 siguen pasando sin cambios de comportamiento.
  - [ ] `login.html?volver=checkout` con cliente → `checkout.html`; con admin → panel admin.
  - [ ] `?volver=https://evil.com`, `?volver=//evil.com`, `?volver=admin`, `?volver=` → se ignoran (home por rol).
  - [ ] Recorrido completo: checkout sin sesión → login (`volver=checkout`) → "Registrate" (`volver` sigue) → registro → login (`volver` sigue, email prellenado) → ingresar → checkout.
  - [ ] Con sesión de cliente, abrir `login.html?volver=checkout` → checkout directo.
  - [ ] Sin sesión, `client/pedido/pedido.html` → login; el checkout se ve con y sin sesión.
  - [ ] Tests de `obtenerZona` (rutas de dev y de build), `resolverVolver` y `conVolver` en verde.
  - [ ] `npm run build -- --outDir dist` genera las 7 páginas.
- **Cómo probar**: verificación base + recorrer a mano cada criterio en `vite preview` (en una ventana privada para arrancar sin sesión); en DevTools → Application → Local Storage, borrar `userData` entre pruebas.

### E2 — Sistema de diseño y migración de auth

- **Complejidad**: MEDIA · **Agente**: Antigravity
- **Qué incluye**: `styles/tokens.css` (sección 2 completa), `base.css` (reset, tipografía, foco, `.visually-hidden`, grano), `componentes.css` (botones, chips, badges, inputs, diálogo base, toast), fuentes Playfair Display + Poppins (+ Dancing Script decorativa) en todos los HTML, `ui/iconos.ts` (≈ 20 íconos SVG: carrito, más, menos, cerrar, flecha, check, alérgenos, estados del pedido, moto, plancha…). Migrar login, registro, paneles y placeholders de E1 a los tokens nuevos (misma estructura, nuevo look; los botones de cuentas demo con estilo secundario). Página `estilos.html` **solo para dev** (no se agrega a Vite) con todos los componentes.
- **Archivos**: `src/styles/{tokens,base,componentes,auth,panel}.css` (nuevos), `src/style.css` (se reparte y se elimina), `index.html`, `src/pages/**/*.html` (link de fuentes y CSS), `src/ui/iconos.ts`, `estilos.html` (nuevo, raíz de `foodstore-auth/`).
- **Criterios de aceptación**:
  - [ ] Contraste AA verificado con herramienta para cada par texto/fondo de la sección 2 (tabla de resultados en el mensaje de cierre).
  - [ ] Login, registro, paneles, checkout y seguimiento placeholder con la identidad nueva en 390/768/1440.
  - [ ] Foco visible en todos los controles; ningún estado indicado solo por color.
  - [ ] Ya no se cargan Dancing Script, Playfair Display ni Poppins.
  - [ ] Ningún `.ts` de lógica modificado (solo `ui/iconos.ts` nuevo).
- **Cómo probar**: verificación base · abrir `estilos.html` en `npm run dev` y revisar cada componente en los 3 anchos · DevTools → Network → Font: solo Playfair Display, Poppins y Dancing Script · contraste con la extensión axe DevTools o el selector de color de DevTools.

### E3 — Dominio: catálogo, carrito y pedidos

- **Complejidad**: ALTA · **Agente**: Claude Code (TDD)
- **Qué incluye**: tipos de la sección 4 (con `ModoEntrega` de 3 modos y `LineaPedido` con ids, D19/D20), `data/catalogo.ts` (22 productos, D23), `data/local.ts`, `domain/dinero.ts`, `domain/carrito.ts`, `domain/entrega.ts` (`resolverMesa`, `esMesaValida`, `validarEntrega`), `domain/pedido.ts` (transiciones, `estadoVisible`, `adelantar`, `cambiarEstado`, `crearPedido`, `etiquetaEstado`, `repetirPedido`, numeración), `store/persistencia.ts` (`StorageLike`, lectura validada), `store/canal.ts`, `store/carritoStore.ts`, `store/pedidosStore.ts`, `store/mesa.ts` (`mesaActiva`), `store/instancias.ts` (singletons), `assets/imagenes.ts` con `import.meta.glob`, mapeo `especial-casa → fugazzeta.webp` y fallback a placeholder SVG. `@vitest/coverage-v8` como devDependency para medir cobertura.
- **Archivos**: `package.json`, `package-lock.json` (coverage), `src/types/{Producto,Carrito,Pedido}.ts`, `src/data/*`, `src/domain/{dinero,carrito,entrega,pedido}.ts` + tests, `src/store/*` + tests, `src/assets/imagenes.ts` + test, `src/assets/placeholder.svg`.
- **Criterios de aceptación**:
  - [ ] `formatearARS(14900)` → `"$ 14.900"` (con el espacio que use `Intl` en es-AR, fijado en el test).
  - [ ] Misma configuración dos veces suma cantidad; distinta configuración crea otra línea; extras en distinto orden = misma línea.
  - [ ] Cantidad limitada a 1…20; 0 quita la línea.
  - [ ] Envío: 2.900 bajo 45.000, 0 desde 45.000, 0 en retiro, 0 en el local, 0 con carrito vacío.
  - [ ] Producto inexistente o JSON corrupto en storage → se limpia sin romper.
  - [ ] Transiciones inválidas (p. ej. `entregado → en_plancha`) se rechazan.
  - [ ] `estadoVisible`: 0 s recibido, 6 s en la plancha, 15 s en camino, 30 s entregado; sin simulación (admin) devuelve el estado guardado.
  - [ ] `adelantar` pasa al estado siguiente y la simulación sigue desde ahí con los mismos tiempos por paso; en estados finales no hace nada.
  - [ ] `etiquetaEstado("en_camino", modo)`: "En camino" / "Listo para retirar" / "Te lo llevamos a la mesa" (D19).
  - [ ] `resolverMesa`: acepta `?mesa=1` y `?mesa=40`; rechaza `0`, `41`, `12abc`, `-3`, `1.5`, vacío y espacios; `mesaActiva` conserva la mesa en `fs:mesa:v1` (D19).
  - [ ] `repetirPedido` devuelve las líneas vigentes (precio actual del catálogo) y lista aparte las descartadas por producto, tamaño o extra inexistente (D20).
  - [ ] Catálogo: 22 productos, categoría "Hot dogs", 6 destacados; La Ahumada con huevo frito y alérgeno huevo; `especial-casa` en la rueda y `fugazzeta` fuera de ella (D23).
  - [ ] `imagenes.ts`: los 6 de la rueda resuelven a su foto (Especial de la casa → `fugazzeta.webp`); el resto, incluida la Fugazzeta rellena, al placeholder.
  - [ ] Dos stores sobre el mismo storage falso se sincronizan al recibir el evento `storage`.
  - [ ] Cobertura de `domain/` ≥ 90 %.
- **Cómo probar**: `npm test` (y `npx vitest run --coverage` para la cobertura) · verificación base, incluida la de `<title>` y `Content-Type` (D21; la UI no cambia en esta etapa).

### E4 — Landing estática: header, carta completa y ficha de producto

- **Complejidad**: MEDIA · **Agente**: Antigravity
- **Qué incluye**: `index.html` con todas las `<section>` en orden (3.0–3.10); las de las etapas de animación (rueda, cinta, armado, plancha, apiladas) con su **versión estática/reduced-motion** ya visible, así la página está completa sin animación. Header completo (contador conectado a `carritoStore`, menú mobile en `<dialog>`). Carta completa renderizada desde `CATALOGO` con filtros. Ficha de producto en `<dialog>` con tamaño/extras/cantidad/nota y precio en vivo, deep link `#producto=…`. `ui/toast.ts` con `anunciar()`.
- **Archivos**: `index.html`, `src/pages/landing/landing.ts`, `src/ui/{header,tarjetaProducto,fichaProducto,toast}.ts`, `src/styles/landing.css` (bloques por sección).
- **Criterios de aceptación**:
  - [ ] Agregar desde la ficha y desde el "+" actualiza el contador del header y lo anuncia.
  - [ ] El precio del botón de la ficha coincide con `domain/carrito` para cualquier combinación.
  - [ ] Ficha: el foco entra al abrir, Esc cierra, el foco vuelve al disparador; `#producto=fugazzeta` la abre al cargar; "Atrás" en mobile la cierra.
  - [ ] Filtros con `aria-pressed` y anuncio de cantidad; carta en 1/2/3 columnas en 390/768/1440; categoría "Hot dogs" presente.
  - [ ] Toda la landing se lee completa sin JS de animación.
  - [ ] Imágenes de la carta con `loading="lazy"` y `width`/`height`.
- **Cómo probar**: verificación base · agregar 3 productos distintos y recargar (el contador persiste) · abrir `…/#producto=fugazzeta` directo · Lighthouse → CLS < 0.1 · NVDA o Narrador: abrir la ficha y escuchar el anuncio al agregar.

### E5 — Drawer del carrito y checkout con login

- **Complejidad**: MEDIA · **Agente**: Antigravity
- **Qué incluye**: drawer (3.8) con stepper, quitar + deshacer, barra de envío gratis. Checkout completo (3.11) reemplazando el placeholder de E1: resumen editable, entrega con **tres modos** (delivery / retiro / comer en el local, D19; el resumen usa `carrito.resumen(modo)` y la validación `validarEntrega`), **mesa por QR simulado** (`mesaActiva(location.search, sessionStorage)` en landing y checkout: con mesa activa el checkout arranca en modo local con la mesa cargada), datos, pago simulado, validación accesible (`aria-describedby`, foco al primer error), borrador en `sessionStorage` (`fs:checkout:borrador:v1`), ida y vuelta al login con `conVolver(RUTAS.login, "checkout")`, creación del pedido con `crearPedido` y redirección a `RUTAS.seguimiento(id)`.
- **Archivos**: `src/ui/drawerCarrito.ts`, `src/pages/checkout/{checkout.html,checkout.ts}`, `src/pages/landing/landing.ts` (montar el drawer), `src/styles/{componentes,checkout}.css`.
- **Criterios de aceptación**:
  - [ ] Sin sesión: agregar 2 productos → checkout → completar → Confirmar → login → vuelve al checkout con carrito y formulario intactos → Confirmar → seguimiento de `FS-1001`.
  - [ ] Igual pero pasando por "Registrate".
  - [ ] Igual pero con el botón "Entrar como cliente demo".
  - [ ] Admin logueado en el checkout → aviso, no se crea pedido.
  - [ ] Carrito vacío en checkout → estado vacío con link a la carta.
  - [ ] Delivery exige dirección y zona; retiro no. Teléfono con validación simple.
  - [ ] Comer en el local pide solo nombre y mesa (entero 1–40), envío $ 0. Abrir `index.html?mesa=12` (o `checkout.html?mesa=12`) → el checkout arranca en modo local con la mesa 12; sigue cargada después de pasar por el login. `?mesa=41` o `?mesa=12abc` → se ignora.
  - [ ] No existe ningún campo de número de tarjeta, vencimiento ni CVV.
  - [ ] Drawer usable con teclado y lector (nombres de botones como "Sumar una Fugazzeta rellena").
- **Cómo probar**: verificación base · los tres recorridos en ventana privada · el recorrido con `?mesa=12` (revisar `fs:mesa:v1` en Session Storage) · revisar en Local Storage que `fs:pedidos:v1` tenga el pedido con `clienteEmail` correcto, `entrega.modo` correcto y líneas con `productoId`/`tamanioId`/`extrasIds`, y que `fs:carrito:v1` quede vacío.

### E6 — Motor de movimiento + Rueda del hero

- **Complejidad**: ALTA · **Agente**: Claude Code
- **Qué incluye**: instalar `gsap` y `lenis`. `motion/setup.ts` (GSAP + ScrollTrigger + Lenis sincronizados, `matchMedia` con reduced-motion y breakpoints, `ignoreMobileResize`, `lenis.stop()/start()` con diálogos, `irA(selector)` para anclas, export para que E8 lo reutilice). `motion/rueda.ts`, SVG de la plancha y anillo de texto. Versión reduced-motion (carrusel con scroll-snap y botones). Precarga de la primera imagen (`fetchpriority="high"`).
- **Archivos**: `package.json`, `package-lock.json`, `src/motion/{setup,rueda}.ts`, `src/ui/plancha.ts`, `index.html` (solo `#rueda`), `src/pages/landing/landing.ts` (montaje), `src/styles/landing.css` (bloque hero).
- **Criterios de aceptación**:
  - [ ] El scroll avanza los 6 productos con snap; contador y puntos sincronizados; "Ver y pedir" abre la ficha del producto activo.
  - [ ] Puntos operables con teclado; productos no activos con `inert`.
  - [ ] 390 px: el siguiente asoma abajo a la derecha, nada se corta, botón a ancho completo; sin saltos al ocultarse la barra del navegador.
  - [ ] Reduced-motion: carrusel sin pin ni rotación.
  - [ ] Sin tareas largas > 50 ms durante el scroll (DevTools Performance, CPU ×4).
  - [ ] GSAP/Lenis no aparecen en los bundles de checkout, auth ni panel.
- **Cómo probar**: verificación base · celular real (iOS y Android si es posible) con `npx vite preview --outDir dist --host` en la misma red · revisar `dist/assets/` para confirmar en qué chunks está GSAP.

### E7 — Armá tu burger

- **Complejidad**: ALTA · **Agente**: Claude Code
- **Qué incluye**: 7 capas SVG ilustradas (`ui/burger/capas.ts`), `motion/armado.ts` con pin, caída con squash, lista numerada sincronizada, tarjeta final con foto real conectada a la ficha y al carrito. Versión mobile y reduced-motion.
- **Archivos**: `src/ui/burger/*`, `src/motion/armado.ts`, `index.html` (solo `#armado`), `src/pages/landing/landing.ts` (montaje), `src/styles/landing.css` (bloque armado).
- **Criterios de aceptación**:
  - [ ] Las 7 capas encastran sin huecos en 390/768/1440.
  - [ ] Scroll hacia atrás desarma en orden inverso sin estados rotos.
  - [ ] "Personalizarla" abre la ficha de `smash-clasica`; "Agregar al pedido" suma al carrito y lo anuncia.
  - [ ] Reduced-motion: burger armada + lista completa, sin pin.
  - [ ] SVG total de la burger ≤ 25 KB.
- **Cómo probar**: verificación base · scrollear rápido ida y vuelta 5 veces sin que queden capas fuera de lugar · celular real.

### E8 — Tarjetas apiladas, "La plancha" y cinta

- **Complejidad**: MEDIA · **Agente**: Antigravity
- **Requisito**: E6 terminada (usa `motion/setup.ts`; no modificarlo — si hace falta algo, se anota como desvío).
- **Qué incluye**: `motion/apiladas.ts` (tarjetas `position: sticky` con `top` escalonado + escala 0.92 y `brightness(0.6)` de la tarjeta tapada con `scrub`); "Ver en la carta" aplica el filtro de la categoría y hace scroll con `irA`; `motion/contadores.ts` (0 → valor final, una vez); orbe de fuego en CSS con escala/rotación atada al scroll; `motion/cinta.ts` (loop CSS + velocidad/dirección según el scroll, botón pausa/reproducir). Todo dentro del `matchMedia` de `setup.ts` con alternativa reduced-motion (sección 3.2, 3.4 y 3.5).
- **Archivos**: `src/motion/{apiladas,contadores,cinta}.ts`, `index.html` (solo `#cinta`, `#plancha`, `#categorias`), `src/pages/landing/landing.ts` (montaje), `src/styles/landing.css` (bloques cinta, plancha, categorías).
- **Criterios de aceptación**:
  - [ ] Cada tarjeta nueva tapa a la anterior, que se achica y oscurece; sin parpadeos en 390 px.
  - [ ] "Ver en la carta" en la tarjeta de Pizzas deja la carta filtrada en Pizzas con el foco en el título de la carta.
  - [ ] Los contadores suben una sola vez; el lector de pantalla lee el valor final (número animado con `aria-hidden`).
  - [ ] La cinta se pausa con teclado (botón con `aria-label` y `aria-pressed`), al hover y al foco; reduced-motion = estática y sin botón.
  - [ ] Reduced-motion: tarjetas como lista normal, cifras finales directas, orbe estático.
  - [ ] Lighthouse mobile de la landing: Accesibilidad ≥ 95, CLS < 0.1.
- **Cómo probar**: verificación base · scrollear las tarjetas en 390 px con CPU ×4 · Tab hasta el botón de la cinta y pausar con Enter/Espacio · NVDA o Narrador sobre las cifras.

### E9 — Seguimiento animado y Mis pedidos

- **Complejidad**: MEDIA · **Agente**: Antigravity
- **Qué incluye**: página de seguimiento (3.11) reemplazando el placeholder de E1, usando `estadoVisible`, `adelantar`, `etiquetaEstado` y `pedidosStore`; stepper con íconos + texto + color (textos según el modo, D19), barra de progreso, frase en `aria-live`, resumen del pedido (en local, "Mesa N"), moto SVG en "En camino" **solo en delivery** (animación CSS, no scroll). Botón **"Adelantar (demo)"** que pasa al estado siguiente (oculto en estados finales). Nota visible "Seguimiento simulado". "Mis pedidos" en `client/home` con botón **"Repetir pedido"** (D20): `repetirPedido(pedido, CATALOGO)` → `carrito.agregar` por cada ítem → toast con lo descartado (si hay) → abre el checkout.
- **Archivos**: `src/pages/client/pedido/{pedido.html,pedido.ts}`, `src/pages/client/home/{home.html,home.ts}`, `src/styles/pedido.css`.
- **Criterios de aceptación**:
  - [ ] Recién creado: "Recibido"; a los 6 s "En la plancha"; a los 15 s "En camino"; a los 30 s "Entregado", sin recargar.
  - [ ] "Adelantar (demo)" pasa al siguiente estado al instante y la simulación sigue desde ahí; en "Entregado" o "Cancelado" el botón no se muestra.
  - [ ] Recargar la página mantiene el estado correcto.
  - [ ] Un cambio de estado desde el admin en otra pestaña se refleja en ≤ 1 s y apaga la simulación.
  - [ ] Pedido de otro cliente o id inexistente → "No encontramos ese pedido".
  - [ ] Cancelado se muestra con ícono y texto, no solo en rojo. Reduced-motion: sin latido ni moto en movimiento.
  - [ ] "Mis pedidos" lista solo los del usuario, más nuevo primero, con link al seguimiento.
  - [ ] El tercer paso dice "En camino" (delivery, con moto), "Listo para retirar" (retiro) o "Te lo llevamos a la mesa" (local, sin moto).
  - [ ] "Repetir pedido" carga el carrito con los precios actuales; si una línea ya no existe en la carta se avisa cuál y el resto se agrega igual.
- **Cómo probar**: verificación base · crear un pedido de cada modo (o cargarlo a mano en Local Storage) y cronometrar · repetir un pedido después de editar a mano en Local Storage el `productoId` de una línea a uno inexistente · dos pestañas lado a lado (cliente y admin) · NVDA o Narrador: confirmar que se anuncia cada cambio de estado.

### E10 — Panel admin de pedidos

- **Complejidad**: MEDIA · **Agente**: Antigravity
- **Qué incluye**: panel (3.11) con KPIs, filtros por estado, lista/tabla responsive con columna de modo (delivery / retiro / mesa N), badges con `etiquetaEstado(estado, modo)` (D19, mismo texto que ve el cliente), acciones de estado validadas por `domain/pedido.ts` (`transicionesPosibles`, `pedidos.cambiarEstado`; apagan la simulación), actualización en vivo con `storage`, "Cargar pedidos de ejemplo" (6 pedidos de clientes ficticios en distintos estados y en los tres modos) y "Vaciar pedidos" con confirmación.
- **Archivos**: `src/pages/admin/home/{home.html,home.ts}`, `src/styles/panel.css`. Si hace falta un generador de pedidos de ejemplo, va en `src/data/pedidosEjemplo.ts` (nuevo), no en `domain/`.
- **Criterios de aceptación**:
  - [ ] Un pedido creado en otra pestaña aparece sin recargar, resaltado y anunciado.
  - [ ] Solo se ofrecen transiciones válidas; los estados finales no tienen acciones.
  - [ ] El estado mostrado es siempre `estadoVisible` (coincide con lo que ve el cliente) y su texto sale de `etiquetaEstado` según el modo.
  - [ ] Tabla con `<caption>` y `<th scope>` desde 1024 px; tarjetas en 390 px.
  - [ ] KPIs coinciden con los pedidos cargados (verificar con los de ejemplo).
- **Cómo probar**: verificación base · entrar con "Entrar como admin demo" · cargar ejemplos y recalcular los KPIs a mano · dos pestañas (cliente creando un pedido, admin mirando).

### E11 — El local, footer, README y créditos

- **Complejidad**: BAJA · **Agente**: Antigravity
- **Qué incluye**: secciones 3.9 y 3.10 con datos de `data/local.ts`; README de `foodstore-auth/` actualizado (qué es la demo, flujo, cuentas demo, stack, estructura, cómo correr tests, créditos de fotos); bloque de Food Store en el README raíz.
- **Archivos**: `index.html` (solo `#local` y `<footer>`), `src/styles/landing.css` (bloques local y footer), `README.md`, `../README.md` (solo el bloque de Food Store).
- **Criterios de aceptación**:
  - [ ] Todas las fotos usadas tienen crédito con link.
  - [ ] Aviso de demo ficticia visible en footer y checkout.
  - [ ] Links del footer funcionan en el build bajo la base de Pages.
  - [ ] El README explica cuentas demo, `npm test` y `npm run build -- --outDir dist`.
- **Cómo probar**: verificación base · clic en cada link del footer en el preview · revisar el README renderizado en GitHub (vista de la rama).

### E12 — QA final, rendimiento, imagen para compartir y publicación

- **Complejidad**: MEDIA · **Agente**: Claude Code (D18: revisa e integra el código de animación y la build de Pages, y es la última barrera antes de LinkedIn).
- **Qué incluye**: pasada completa de accesibilidad (teclado, NVDA en el recorrido principal, contraste, reduced-motion), rendimiento (imágenes, fuentes, bundle por página), metadatos Open Graph/Twitter con URL absoluta e imagen `og-foodstore.jpg` 1200 × 630, `<title>`/`description` por página, favicon propio, prueba en celular real y **recién acá** `npm run build` normal para regenerar `foodstore-demo/`.
- **Archivos**: los que surjan de la revisión (se listan en el cierre), `public/og-foodstore.jpg`, `public/favicon.svg`, todos los `*.html` (metadatos), `foodstore-demo/` (build final).
- **Criterios de aceptación**:
  - [ ] Lighthouse mobile (landing): Rendimiento ≥ 80, Accesibilidad ≥ 95, Buenas prácticas ≥ 95, SEO ≥ 90.
  - [ ] Peso inicial de la landing ≤ 1,2 MB en mobile (sin contar imágenes lazy).
  - [ ] Vista previa correcta en el [Post Inspector de LinkedIn](https://www.linkedin.com/post-inspector/) (después del merge a `main`).
  - [ ] Flujo completo de E5 + E9 + E10 en un celular real.
  - [ ] H1–H8 en el sitio publicado.
- **Cómo probar**: verificación base · Lighthouse en modo mobile sobre el preview · después del merge a `main`, repetir H1–H8 y el flujo completo en la URL pública.

---

## 8. Decisiones (cerradas)

Respondidas por Amanda el 2026-11-25.

| # | Decisión | Resolución |
|---|---|---|
| D1 | Tests | **Vitest solo para la lógica** (`domain/`, `store/`), con TDD. UI y animaciones se verifican a mano. |
| D2 | Demo en vivo | Se trabaja en `feat/foodstore-experiencia`; Pages publica desde `main`. Verificación siempre con `npm run build -- --outDir dist` (`dist/` ignorado). **`foodstore-demo/` se regenera solo en E12.** |
| D3 | Capas de la burger | **SVG ilustrado**; foto real solo en la tarjeta final. |
| D4 | Tarjetas apiladas | **Una por categoría** (5 tarjetas). "Cómo funciona" queda como bloque chico en "El local". |
| D5 | Identidad de la rueda | **Plancha de hierro + anillo de texto que gira + fondo teñido por producto.** |
| D6 | Acceso demo | **Sí**: `cliente@foodstore.demo` / `cliente123` (además de `admin@foodstore.com` / `admin123`) y botones de acceso rápido en el login. Solo datos ficticios. |
| D7 | Confirmación después del login | Vuelve al checkout con todo cargado y se toca **"Confirmar" de nuevo**. |
| D8 | Tiempos del seguimiento | **6 s / 15 s / 30 s** (en la plancha / en camino / entregado) + botón **"Adelantar (demo)"** que pasa al estado siguiente. |
| D9 | Registro en el flujo de checkout | Se mantiene registro → login → checkout, y **`volver` sobrevive todo el recorrido** (links login ↔ registro y redirección final). |
| D10 | Claves `users` / `userData` | No se tocan; las nuevas llevan prefijo `fs:`. |
| D11 | Nombre de la categoría | **"Hot dogs"**, id `hot-dogs` (productos `hotdog-aleman`, `hotdog-crispy`). |
| D12 | Cerrar la ficha deslizando | No por ahora. |
| D13 | Tipografías y paleta | **Playfair Display + Poppins (+ Dancing Script decorativa), paleta original de Food Store.** |
| D14 | Sección crema en la carta | **Sí.** |
| D15 | Productos sin foto | **Placeholder SVG**; no se bloquea ninguna etapa. |
| D16 | Bebidas con alcohol | **No.** |
| D17 | Prompts para Antigravity | Los arma Amanda con otra herramienta **a partir de este plan**; por eso cada etapa tiene Archivos, Criterios y Cómo probar. |
| D18 | E12 | **Claude Code.** |
| Extra | E8 | Pasa a **MEDIA** y la hace **Antigravity** (después de E6). |
| D19 | Modos de entrega (2026-11-26) | **Tres modos: `delivery`, `retiro` y `local`** (comer en el local). Local pide solo nombre y **mesa** (entero 1–40), envío 0. El texto de `en_camino` depende del modo y sale de la función pura `etiquetaEstado` (seguimiento, Mis pedidos y panel usan la misma): "En camino" (con moto) / "Listo para retirar" / "Te lo llevamos a la mesa". **QR simulado**: `?mesa=N` en la landing o el checkout arranca el checkout en modo local con esa mesa; `resolverMesa(search)` acepta solo enteros 1–40 y la mesa se conserva en `sessionStorage` (`fs:mesa:v1`) para sobrevivir el login. |
| D20 | Repetir pedido (2026-11-26) | Botón en "Mis pedidos" (E9). Función pura `repetirPedido(pedido, catalogo)` → ítems para el carrito con **precios actuales** (el carrito nunca guarda precios) + lista de líneas descartadas (producto, tamaño o extra que ya no existe) para avisar. Por eso `LineaPedido` guarda `productoId`, `tamanioId` y `extrasIds` además de los nombres congelados. |
| D21 | Verificación de builds (2026-11-26) | Un 200 del preview no prueba nada (devuelve la landing cuando falta un archivo). En **todas** las etapas se verifica el `<title>` de cada página y el `Content-Type` de sus CSS/JS (agregado a la verificación base, sección 7). |
| D22 | Identidad visual | Se vuelve a la identidad original (negro y caramelo) por decisión de Amanda; el naranja brasa queda descartado. |
| D23 | Fotos reales (2026-11-26) | Ya están las 6 fotos de la rueda en `src/assets/productos/` (WebP 800 × 800) con créditos en `CREDITOS-FOTOS.md`; no se modifican. Catálogo ajustado a las fotos: **La Ahumada** suma huevo frito (alérgeno huevo); la pizza de la rueda pasa a ser **"Especial de la casa"** (id `especial-casa`, acento "de la casa": pepperoni, champiñones, cebolla morada y muzzarella), que en `imagenes.ts` usa el archivo `fugazzeta.webp`; la **Fugazzeta rellena** sigue en la carta, fuera de la rueda y con placeholder. Carta: 22 productos. Estado de fotos en la sección 6. |
| D24 | Color brasa para la acción (2026-11-26) | Se suma **un solo** acento brasa (`--c-brasa: #e0662f`, hover `#ea7a45`; en `.tema-claro` `#a8461c` / `#8f3a16` con texto `#fff8f0`) vía `--cta` / `--cta-hover` / `--on-cta`. Va **solo** en: la cursiva del nombre de cada producto, los botones de compra (`.btn--primario`), el contador del carrito del header y el chip "Nuevo". Títulos de sección: cursiva caramelo (`--accent`); precios: caramelo claro. Matiza D22: la identidad sigue siendo negro y caramelo. En D23 la foto de la Especial se renombró a `especial-casa.webp` (E4). |

Riesgos técnicos que no requieren decisión pero hay que vigilar (ya contemplados en las etapas):

- **Pin en mobile** (iOS Safari cambia el alto de la ventana al mostrar/ocultar la barra): `svh`, `ignoreMobileResize`, probar en celular real en E6–E8.
- **Lenis + diálogos**: si Lenis no se detiene, el fondo scrollea detrás de la ficha/drawer. Contemplado en `motion/setup.ts`.
- **Peso**: 21 fotos + 12 ingredientes. Lazy loading en todo lo que no sea el primer producto de la rueda; límites de KB en la sección 6.
- **FOUC de animaciones**: estados iniciales desde JS bajo `html.con-movimiento`, nunca ocultar contenido desde el CSS base.
- **Parecido con las referencias**: textos, nombres, paleta y formas propios; las referencias solo aportan el tipo de interacción.
- **Seguridad de la demo**: contraseñas en texto plano en `localStorage` y pedidos legibles por cualquiera — aceptable en una demo sin backend, se aclara en el README (ya era así en el TP).
- **Dos lockfiles** (`package-lock.json` y `pnpm-lock.yaml`): las dependencias se instalan con npm; `pnpm-lock.yaml` queda desactualizado. Conviene borrarlo en algún commit (no lo hago sin tu OK).
