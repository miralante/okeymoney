# Diseño — Okeymoney

> Cómo son las pantallas de Okeymoney y por qué. Los principios están en [`spec.md`](spec.md); para quién se diseña
> y las 13 reglas de interfaz, en [`accesibilidad.md`](accesibilidad.md); qué hace la app, en
> [`producto.md`](producto.md).
>
> 🌐 **Other language:** [English](../en/design.md)

<!-- suite:design:begin -->
## C. Diseño común de la suite

Este bloque es el mismo en todas las apps y está bloqueado: se cambia en
`apptonomia/doc/templates/doc/es/diseno.md` y se replica.

### C.1 Cada pantalla

1. **Una acción principal por pantalla.** Un solo botón destaca; los demás son secundarios.
2. **El botón dice lo que hace.** "Ver en la vida real", no "Siguiente". La pantalla a la que lleva cumple
   lo que promete.
3. **Las mismas piezas, en el mismo orden**: cabecera, instrucción, cuerpo, barra de botones y pie. Cada
   pieza tiene una sola definición compartida; ninguna app la vuelve a escribir.
4. **Todo el contenido cabe.** Nada se corta ni hay desplazamiento lateral a 320, 375, 768 y 1280 px.
5. **La explicación va antes que la práctica**, arriba en el móvil. Una pantalla explica o pide hacer algo, y
   se nota cuál de las dos es.
6. **Nada aparece ni desaparece por sorpresa.** Sin carruseles que avancen solos ni ventanas que
   interrumpan.

### C.2 Cabecera, título y tarjeta

- La cabecera y el pie son componentes compartidos. La cabecera es compacta para dejar el sitio a la
  actividad: marca, título, estrellas y engranaje.
- El idioma, los ajustes de lectura y el borrado de datos están en el cajón del engranaje.
- El título de una página es el nombre de su tarjeta en el menú, y su icono es el de esa tarjeta. La
  persona ve lo mismo antes y después de pulsar.
- "Menú" y "Salir" llevan siempre un nivel hacia arriba.

### C.3 Color, letra y tamaño

- **Nunca un color literal si hay una variable.** Es lo que hace que funcionen los tres temas: claro (por
  defecto), oscuro y alto contraste. Si el fondo cambia con el tema, el texto de encima también sale de una
  variable.
- Cada app tiene su **color de acento**, declarado en su `brand.css`. El aspecto común sale de las variables
  `--suite-*`.
- Dos letras, servidas desde la propia app: **Atkinson Hyperlegible** para leer y **Nunito** para títulos.
  No se añade una tercera.
- La persona puede cambiar el tamaño del texto. Ninguna pantalla se rompe con el tamaño mayor.

### C.4 Movimiento, sonido y respuesta

- Una animación cada vez, lenta (300 ms o más), sin destellos. Se apaga con `prefers-reduced-motion`.
- Acierto, pista y error se distinguen por forma, icono y texto, además del color.
- El ánimo usa un color cálido, nunca un rojo agresivo.
- La celebración aparece dentro de la página, no la tapa, no tiene reloj y ofrece seguir o salir.

### C.5 Cómo se comprueba

Una pantalla que no se ha abierto en el navegador no está comprobada. Los controles del código no ven un
botón invisible.

1. Abrir la pantalla y recorrerla en los tres temas y a 320, 375, 768 y 1280 px.
2. `npm run lint` y `npm run test:ui`.
3. Desde `apptonomia/`, `npm run test:contrast`.

El detalle de las piezas compartidas está en `apptonomia/doc/es/bloques-compartidos.md`; el orden de cada
tipo de página, en `apptonomia/doc/es/estructura-de-pagina.md`; la navegación, en
`apptonomia/doc/es/flujo-navegacion.md`.
<!-- suite:design:end -->

## 1. Forma de la navegación

- **Nivel 0 — home con tres partes**: una sola pantalla con scroll y una
  barra de anclas lleva a **Tu dinero, en el día a día**, **Lo que puedes
  hacer con tu dinero** y **Más ideas para cuidar tu dinero**. Las tres partes
  pertenecen al mismo espacio de **Tu dinero** y separan situaciones,
  acciones y consejos sin crear pantallas nuevas.
- **Nivel 1 — un asistente paso a paso**: se abre desde el nivel 0
  (registrar un gasto, crear una meta, añadir dinero a una meta, cambiar
  cuánto dinero se tiene). Cada paso muestra puntos de progreso, un "←
  Volver" al paso anterior y una "✕" que cierra el asistente y descarta lo
  que aún no se había guardado, sin preguntar (poco importante — volver a
  escribirlo es fácil).
- No existe un nivel 2. Un paso de un asistente nunca abre otro asistente.

### Por qué la home es una sola pantalla con scroll

La home es la única pantalla de nivel 0, por razones de producto:

- **Ver qué hacer después.** La persona abre la app y ve de un vistazo cuánto
  dinero tiene, qué puede practicar y qué puede hacer con su dinero. Nada queda
  detrás de una pestaña que tenga que recordar abrir.
- **Mantener visible el dinero.** El saldo y las metas están al alcance de las
  actividades, así que la práctica y el libro real se ven juntos ([`producto.md`](producto.md) §3).
- **No esconder ninguna actividad.** Las actividades se listan en la propia
  home. Simplificar la navegación no debe quitar ni esconder ninguna ([`producto.md`](producto.md) §4.4).

## 2. El dinero se ve

- Cada cantidad se enseña siempre de dos maneras: como precio ("3,50 €") **y** como monedas y billetes dibujados. Nunca
  como un decimal suelto.
- Al escribir una cantidad, las monedas y los billetes cambian con cada pulsación: la persona ve la consecuencia antes de
  confirmar.
- Antes de guardar hay un resumen y un solo botón grande. Nada se guarda en silencio.

## 3. Explicación y práctica en la misma pantalla

En escritorio, la explicación va a la izquierda y la práctica a la derecha. En móvil se apilan, con la explicación
primero. La práctica nunca aparece antes que su explicación. Lo aplican las actividades del motor compartido con la
opción `pairedDidactic`.

## 4. Temas

Hay tema claro (por defecto), oscuro y de alto contraste, y se eligen en el cajón del engranaje. Los colores están en
[`assets/css/tokens.css`](../../assets/css/tokens.css).
