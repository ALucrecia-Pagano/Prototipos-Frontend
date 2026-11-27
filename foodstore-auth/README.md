# Food Store · Plancha & Horno

Demo de portfolio de una hamburguesería ficticia de Mendoza: landing animada, carta, carrito, checkout, seguimiento del pedido en vivo, panel de administración y servicio en mesa con QR simulado. Hecha con Vite y TypeScript, sin frameworks de UI.

**Ver online:** https://alucrecia-pagano.github.io/Prototipos-Frontend/foodstore-demo/

> **Demo ficticia:** el local, los precios y los pedidos son inventados. No se procesan pedidos ni pagos reales.

## El flujo

1. **Carta.** La landing muestra la carta con filtros por categoría. Cada producto abre una ficha con tamaño, extras, cantidad y nota, con el precio actualizado en vivo.
2. **Carrito.** Un panel lateral con las líneas editables, el subtotal y el envío (gratis desde cierto monto).
3. **Checkout.** Tres modos de entrega: delivery (con zona), retiro o comer en el local (con número de mesa). El pago es solo un radio (efectivo, tarjeta o transferencia), sin datos de tarjeta. Si no hay sesión, guarda el formulario, pasa por el login y lo recupera al volver.
4. **Seguimiento.** Stepper de 4 pasos con la hora estimada; en delivery, una moto recorre el camino. El botón **"Adelantar (demo)"** avanza el estado.
5. **Admin.** KPIs del día, filtros por estado, acciones para avanzar o cancelar, y pedidos de ejemplo para cargar. Se actualiza solo cuando entra un pedido desde otra pestaña.
6. **Servicio en mesa.** Con un QR de mesa el checkout arranca en modo local, y desde la carta se puede llamar al mozo o pedir la cuenta. Los llamados aparecen en el panel admin. También hay un formulario de reservas (de demo, no envía nada).

## Cuentas demo

| Rol | Email | Contraseña |
| --- | --- | --- |
| Cliente | `cliente@foodstore.demo` | `cliente123` |
| Admin | `admin@foodstore.com` | `admin123` |

Las dos se crean solas al cargar la app. También podés registrar clientes nuevos desde la pantalla de registro.

## Probar la mesa

Abrí la landing con `?mesa=12` (cualquier número del 1 al 40):

```
https://alucrecia-pagano.github.io/Prototipos-Frontend/foodstore-demo/?mesa=12
```

Es lo que haría el QR de la mesa: el checkout arranca en "comer en el local" con la mesa 12 cargada, y aparece el panel para llamar al mozo. Para ver los llamados, abrí el panel admin en otra pestaña.

## El backend está simulado

No hay servidor. Usuarios, sesión, carrito, pedidos, llamados y reservas se guardan en el `localStorage` del navegador, y las pestañas se sincronizan entre sí con el evento `storage` (por ejemplo, un pedido del cliente aparece en el panel admin abierto en otra pestaña). Por eso los datos son de cada navegador: si borrás el almacenamiento del sitio, la demo vuelve a cero.

Como todo corre en el frontend, la sesión se puede modificar desde las DevTools. En un sistema real, la autenticación, los precios y los estados del pedido los tiene que validar un backend.

## Stack

- **Vite 7** como bundler, con varias páginas HTML de entrada.
- **TypeScript estricto** (`strict`, `noUnusedLocals`, `noUnusedParameters`), sin `any`.
- **GSAP** para las animaciones de la landing (rueda, cinta, armado de la burger, plancha, tarjetas apiladas). Todas tienen versión para `prefers-reduced-motion`.
- **Vitest** para los tests de dominio, stores y cálculos de animación.
- CSS propio con tokens (`src/styles/tokens.css`), sin librerías de estilos.

## Estructura de carpetas

```
index.html              Landing: carta, armado, plancha, el local y footer
src/
  main.ts               Guard de rutas por rol (protegerRuta)
  data/                 Catálogo, datos del local y pedidos de ejemplo
  domain/               Lógica pura: carrito, checkout, pedidos, seguimiento, reservas, rutas, sesión
  store/                Estado persistido en localStorage y sincronización entre pestañas
  ui/                   Componentes de interfaz (ficha, carrito, toast, panel de mesa…)
  motion/               Animaciones con GSAP y sus cálculos
  pages/
    landing/            Script de la landing
    auth/               Login y registro
    checkout/           Checkout
    client/             Mis pedidos (home) y seguimiento (pedido)
    admin/              Panel de pedidos y llamados
  styles/               Tokens y estilos por página
  assets/               Fotos de productos, ingredientes y texturas (WebP)
  types/                Tipos de producto, carrito, pedido, usuario y rol
  test/                 Ayudas para los tests (navegador falso, catálogo de prueba)
```

## Cómo correrlo

```bash
npm install
npm run dev
```

Abrí la URL que muestra Vite (por defecto `http://localhost:5173`).

### Tests

```bash
npm test
```

### Build

```bash
npm run build -- --outDir dist
npx vite preview --outDir dist
```

El build usa la base de GitHub Pages (`/Prototipos-Frontend/foodstore-demo/`), así que la preview se abre en `http://localhost:4173/Prototipos-Frontend/foodstore-demo/`. Sin `--outDir`, el build escribe en `../foodstore-demo`, que es la carpeta publicada.

## Créditos de fotos

Las fotos de productos son de Unsplash y Pexels; el detalle por archivo, con autor y link a la foto original, está en [CREDITOS-FOTOS.md](CREDITOS-FOTOS.md). La textura de pizarra y los ingredientes flotantes (albahaca, ají, ajo) son **imágenes generadas con IA** para esta demo, así que no tienen autor que acreditar.

Portadas del login y el registro: fotos de sk y de Amirhossein Shirdelan en Unsplash.

---

Demo de portfolio de Amanda Pagano · [GitHub](https://github.com/ALucrecia-Pagano) · [LinkedIn](https://www.linkedin.com/in/amanda-pagano-dev)
