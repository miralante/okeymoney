# Producto — Okeymoney

> Qué es Okeymoney, qué ofrece y qué no hace. Los principios de la suite están en [`spec.md`](spec.md), y para
> quién es, en [`accesibilidad.md`](accesibilidad.md): aquí solo está lo propio de Okeymoney.
>
> 🌐 **Other language:** [English](../en/product.md)

## 1. Qué es Okeymoney

Okeymoney ayuda a la persona a manejar su dinero con autonomía: saber cuánto tiene, distinguir lo que necesita de lo
que puede esperar, organizar pagos y gastos, ahorrar para una meta, comprar con calma y protegerse de estafas o
peticiones extrañas.

No es un banco, una asesoría financiera, una evaluación clínica ni un juego competitivo.

### 1.1 Objetivos

Okeymoney debe:

1. favorecer la autonomía en decisiones pequeñas con dinero;
2. facilitar la comprensión funcional de cantidades, compras, pagos, ahorro
   y peticiones de dinero;
3. transferir lo aprendido a situaciones de la vida diaria;
4. ofrecer lenguaje claro, una idea cada vez y apoyos comprensibles;
5. permitir equivocarse, pedir ayuda y volver a intentarlo sin miedo;
6. mostrar qué ocurrirá antes de confirmar una decisión;
7. convertir cada ejercicio en una práctica reconocible y útil.

## 2. Aprender con escenas de la vida diaria

Okeymoney tiene **flujos reales** (recibir dinero,
registrar un gasto, crear una meta, añadir dinero a una meta, planificar
un pago y recontar el saldo). También ofrece simulaciones seguras para
derechos, comunicación, seguridad e imprevistos. Cada flujo se construye como una **mini-simulación de la vida cotidiana**, una
escena reconocible (una compra, un ahorrito para algo que se quiere)
en la que la persona toma una **decisión real** y ve su **consecuencia
inmediata** en el espacio seguro de la app (su saldo, su meta, su
historial).

Esto se aplica a todos los flujos que ya tiene la app:

En las actividades de `tools/`, la persona ve primero una explicación breve
con un ejemplo cotidiano. Después pulsa **Probar situaciones** y responde a
casos para comprobar si lo ha entendido. La explicación prepara la decisión;
la actividad comprueba si puede usarla, sin convertir la pantalla en un tema
de curso.

- **Escena + decisión** (p. ej. `Registrar un gasto`: "¿en qué
  gastaste?" → 6 categorías grandes).
- **Paso a paso guiado** (p. ej. `Crear meta`: dibujo + nombre + precio).
- **Refuerzo inmediato** (p. ej. `Añadir dinero a una meta`: la barra de
  progreso avanza en directo y la cantidad se resta del saldo de Mi
  dinero al confirmar).
- **Ensayo reversible** (p. ej. una decisión de seguridad o una
  reclamación): se practica la respuesta, pero no se modifica el ledger.
- **Vida útil de los bienes**: se estima la depreciación con una fórmula
  transparente y se decide cómo responder a la obsolescencia (reparar,
  reutilizar o sustituir), sin registrar un gasto automáticamente.
- **Rentabilidad y riesgo**: se calcula una ganancia hipotética y se revisa
  si encaja con el plazo, la disponibilidad del dinero y la diversificación;
  nunca se presenta una rentabilidad como promesa.
- **Operaciones de inversión**: se distinguen compra o aportación,
  venta o reembolso, cobro de rendimientos y traspaso, sin conectar con un
  bróker ni ejecutar ninguna orden.
- **Tarjetas y cuentas bancarias**: se diferencian débito, crédito, prepago,
  cuenta corriente y cuenta de ahorro según de dónde sale el dinero y cuándo
  se cobra, sin recomendar entidades ni abrir productos.
- **Vivienda**: se comparan alquiler y propiedad revisando gastos iniciales,
  cuotas, mantenimiento, flexibilidad y plazo, sin presentar una opción como
  universalmente mejor.

La anatomía obligatoria de un flujo de Okeymoney es:

1. **Contexto cotidiano**: cada paso abre con una frase corta y concreta
   ("¿En qué gastaste?", "¿Cuánto gastaste?", "¿Cuánto quieres
   ahorrar?") que ancla lo que se va a hacer en la vida real de la
   persona.
2. **Decisión real**: 1–6 opciones grandes y visibles; una decisión clara
   debe costar un toque, no dos.
3. **Vista previa inmediata**: en el paso numérico, la cantidad se
   descompone en monedas y billetes en directo ([`diseno.md`](diseno.md) §2) — la persona ve la consecuencia visual antes de confirmar.
4. **Confirmación explícita**: siempre hay un último paso con resumen
   + un único botón grande de "Guardar"; nada se guarda en silencio.
5. **Consecuencia visible**: al guardar, la persona vuelve a Mi dinero
   y ve el saldo, la meta y el historial ya actualizados — causa y
   efecto directo de lo que acaba de hacer.

### 2.1 Método socrático y aprendizaje significativo

Okeymoney no entrena "habilidades en abstracto": entrena **la vida
cotidiana con dinero**. Esto se sostiene sobre dos bases que el
producto declara formalmente como innegociables:

- **Aprendizaje significativo** (en el sentido de Ausubel y Novak): la
  práctica se ancla en lo que la persona ya sabe de su casa, su
  barrio y sus rutinas; nunca en ejemplos abstractos ni vocabulario
  técnico. Lo nuevo se conecta con lo conocido (criterio de
  *relación sustantiva*), y lo practicado se cierra con una frase
  explícita que lo devuelve al momento del día en el que será útil
  — la *transferencia*.
- **Método socrático**: ante una decisión, la persona **elige primero**,
  y cada vez que falla se le ofrece **una pista**, sin desvelar la
  respuesta; **la explicación** que justifica la respuesta correcta
  llega al acertar. Nunca se le dice "incorrecto" ni se le
  resta nada: cada error es un paso más hacia la comprensión, no un
  castigo. Esta es la base del patrón `pista → explicación →
  transferencia` que ya usan las actividades de `tools/` — y que cualquier flujo futuro de práctica debe respetar.

La anatomía socrática completa, paso a paso, es:

1. **Pregunta anclada**: la pantalla abre con una escena cotidiana y
   una pregunta clara y concreta (no retórica, no decorativa).
2. **Decisión de la persona**: 3–6 opciones grandes. La persona elige
   primero.
3. **Cada fallo**: mensaje de ánimo (`App.feedback.encourage`) +
   **una pista** (`App.feedback.lockUntilAck` o equivalente: pausa
   de lectura y botón de continuar). La persona vuelve a elegir, sin
   límite de intentos. La respuesta nunca se da por fallar.
4. **Acierto**: refuerzo positivo (`App.feedback.success`) y la
   **explicación** que justifica por qué esa es la buena.
5. **Transferencia**: al cerrar la ronda, una frase conecta lo
   aprendido con un momento del día real en el que será útil (por
   ejemplo, "esto lo vas a usar la próxima vez que vayas a la
   panadería").
6. **Estrella**: la ronda terminada gana una estrella, también al
   repetirla. Una respuesta suelta no gana estrellas.

En los flujos numéricos de la v1 (registrar gasto, recontar saldo,
crear meta, aportar a meta) este patrón **no se aplica literalmente**
porque son entradas de datos, no ejercicios: la persona no "falla" al
elegir una categoría, está describiendo lo que pasó. Lo que sí se
aplica siempre es la **transferencia**: cada confirmación cierra con
una frase que devuelve la acción al momento del día ("ahora tu hucha
tiene 3,00 € para los auriculares").

## 3. Dos planos de dinero: euros y Tokens

Okeymoney maneja internamente **dos planos de dinero** claramente
separados:

- **Plano real** — `okeymoney:data` (€): el saldo en euros de la
  persona, sus gastos y sus metas. Es la verdad contable que la app
  expone y que nunca se mezcla con la moneda ficticia. Lo rigen los
  principios de [`spec.md`](spec.md) §2.
- **Plano de práctica** — `okeymoney:practiceWallet` (Tokens 🔑): una
  moneda **ficticia**, sin valor monetario real, que la persona
  **gana** al completar actividades de práctica (cada
  `tools/<slug>/` acredita una cantidad fija, una sola vez por
  actividad, registrada en `App.wallet.markActivityDone`). Hoy los Tokens
  solo se ganan. Gastarlos o retirarlos está decidido, pero sin implementar (§7.1 y §7.2). Ninguno de los dos planos modifica al otro: un gasto en €
  nunca acredita Tokens, y gastar Tokens nunca toca el saldo en €.

Este doble plano es una **decisión de diseño priorizada**, no una
excepción a justificar caso por caso: permite que la persona practique
situaciones de dinero con consecuencias reales (su saldo cambia) y,
a la vez, acumule un saldo ficticio que refuerza la práctica sin
confundirla con dinero real — preservando el [`spec.md`](spec.md) §2.4 (privacidad y
ausencia de datos personales) y el [`spec.md`](spec.md) §2.2 (sin presión: los Tokens
solo se suman, no se restan como castigo).

La persona ve los Tokens como **puntos**. La app le dice que no son dinero real.

### 3.1 Ingresos y saldo

Okeymoney ofrece un flujo separado de **recibir dinero** para registrar
un ingreso real (dinero de bolsillo, trabajo, regalo o devolución). Tocar
el saldo sigue abriendo el asistente de recuento: recalcula el punto de
partida sin reescribir el historial. Ambos caminos escriben movimientos
en el mismo ledger y mantienen el saldo coherente.

## 4. Módulos

### 4.1 Mi dinero (panel principal)

Muestra, en el centro de la pantalla, cuánto dinero tiene la persona
ahora mismo, como un número grande **y** como monedas y billetes. Tocar
el número abre un asistente de un solo paso para recontar el dinero y
actualizarlo. Debajo, los cinco últimos movimientos (gastos
y aportaciones a metas), cada uno con su icono, nombre e importe con
signo.

### 4.2 Mis metas (Mi hucha)

Una lista de metas (icono + nombre + precio objetivo, elegidos por la
persona), cada una con una barra de progreso y los importes exactos
("3,00 € de 8,00 €"). Crear una meta son dos pasos (elegir un dibujo y un
nombre; escribir el precio). Añadir dinero a una meta reutiliza el mismo
asistente de un paso que todo lo demás, y la aportación se resta del
dinero mostrado en Mi dinero — ahorrar significa apartar ese dinero, no
gastarlo libremente. Alcanzar el objetivo marca la meta como conseguida
con una pequeña celebración; las metas conseguidas no se borran nunca
automáticamente.

### 4.3 Registrar un gasto

El flujo insignia de tres pasos (especificado al detalle en `tecnico.md`
§6, y ya implementado en `app.js`): elegir una categoría, escribir el
precio, confirmar y guardar. Ver el §5 de abajo para la razón exacta de
cada paso.

### 4.4 Actividades de práctica

La portada muestra las **11 actividades** como tarjetas directas, agrupadas por tema. Debajo están los **15 temas
explicativos**, con sus ejemplos y sus enlaces de práctica. Se puede empezar por una actividad o leer antes una
explicación.

| Tema del progreso | Actividad | Slug | Tokens |
|---|---|---|---|
| Cuenta tu dinero | Cuenta tu dinero | `concepts-money` | 12 |
| Cuenta tu dinero | Ahorra para una meta | `save-step-by-step` | 12 |
| Elige antes de comprar | Necesito o quiero | `needs-vs-wants` | 8 |
| Elige antes de comprar | Cuatro preguntas antes de comprar | `before-buying` | 10 |
| Elige antes de comprar | Compara antes de pagar | `compare-prices` | 12 |
| Organiza tu compra | ¿Qué compro primero? | `budget-first` | 12 |
| Organiza tu compra | Ir a la tienda | `go-shopping` | 20 |
| Organiza tu compra | Organiza tus pagos | `monthly-payments` | 12 |
| Paga y comprueba | Calcular la vuelta | `change-back` | 30 |
| Paga y comprueba | Mi compra del día | `my-shopping-day` | 60 |
| Protege tu dinero | Mi dinero está seguro | `safe-money` | 15 |

- El orden es una recomendación. Las actividades son independientes y se pueden repetir.
- Cada actividad da sus Tokens **una sola vez**. Repetirla no da más, pero siempre se puede.
- La cantidad sale de `rewardCents`, en el código de cada actividad.
- Las pistas y las explicaciones se quedan en pantalla hasta pulsar "Entendido".
- No se guardan intentos y no cambia el saldo en euros.
- **Conservar el contenido.** Simplificar la navegación no quita ni esconde actividades ni temas.

### 4.5 Simulaciones en euros

Las simulaciones se agrupan por su finalidad: anotar, comprar, comparar, invertir y protegerse. La de compra deja
elegir entre **ensayar** con 100 € ficticios o **anotar un gasto**. El ensayo enseña la cantidad inicial, el coste y lo
que queda, y ofrece otra compra. Nunca escribe en el historial real ni da Tokens.

## 5. Registrar un gasto, paso a paso

Este es el componente que reutiliza cualquier otro flujo de la app que
pida una cantidad, para su paso numérico (`renderAmountStep` en `app.js`).

1. **"¿En qué gastaste?"** — una cuadrícula de 6 botones grandes con
   icono (comida, ocio, transporte, ropa, salud, otros). Tocar uno *es*
   la respuesta: avanza inmediatamente al paso 2. No hay un toque
   separado para "confirmar tu categoría" — una elección única sin
   ambigüedad debe costar un toque, no dos.
2. **"¿Cuánto gastaste?"** — una pantalla grande con el importe formateado
   ("0,00 €") sobre un teclado numérico de botones grandes (0–9, borrar
   el último dígito, borrar todo) y, en vivo debajo, ese mismo importe
   descompuesto en monedas y billetes (`App.money.breakdown` +
   `paintTokens`) — la metáfora visual de [`diseno.md`](diseno.md) §2, actualizada en
   cada pulsación. "Siguiente" permanece deshabilitado mientras el
   importe es 0: no hay nada que explicar, el botón sencillamente aún no
   está listo (constructivo, no un mensaje de error).
3. **Confirmar** — una tarjeta resumen (icono, nombre de la categoría,
   importe formateado) y un botón grande "✅ Guardar gasto". Volver atrás
   conserva el importe ya escrito; cerrar descarta toda la entrada en
   silencio.

Al guardar: el gasto se añade al libro de movimientos compartido
(`tecnico.md` §3), suena un mensaje y sonido positivos
(`App.feedback.celebrate`), y la app vuelve a Mi dinero con el saldo y la
vista previa de monedas ya actualizados — la persona ve la causa y el
efecto directo de lo que acaba de hacer.

## 6. Cómo se presenta: maneja mejor tu dinero

Aunque la base interna sea de aprendizaje y práctica, la interfaz no se
presenta como un curso. Debe sentirse como una herramienta de dinero para
la vida real: cercana, útil y fácil de empezar.

- La entrada principal se llama **Ver**, no "Aprender".
- La home se organiza en tres partes grandes dentro de **Tu dinero**:
  **Tu dinero, en el día a día**, **Lo que puedes hacer con tu dinero** y
  **Más ideas para cuidar tu dinero**. La primera muestra situaciones
  cotidianas; la segunda reúne acciones para anotar, preparar y revisar el
  dinero; la tercera ofrece consejos prácticos para tomar mejores decisiones.
- Los botones usan verbos cotidianos y de baja fricción: **Ver**, **Probar**,
  **Anotar**, **Organizar**, **Comprobar** y **Proteger**. El botón de cada
  tema abre con **Ver**; la situación concreta se inicia con **Probar**.
- La interfaz no muestra "unidad", "lección", "test" ni "actividad" como
  marco de navegación. Esos nombres pueden seguir existiendo en los ids,
  catálogos y código interno para no romper el contrato técnico.
- El copy empieza por la decisión o el resultado que importa en la vida
  diaria, y después explica la idea necesaria. Cada tarjeta debe dejar claro
  qué puede hacer la persona con su dinero.
- Las tarjetas no llevan numeración visible (no "Tema 1", "Tema 2" ni una
  secuencia equivalente). Empiezan por una propuesta de valor o una
  situación reconocible; el orden visual no debe parecer un temario.
- Los títulos deben decir qué problema cotidiano ayuda a resolver la tarjeta.
  Se prefieren frases directas como "Cuenta cuánto dinero tienes", "No te
  quedes sin dinero" o "Que no te cobren de más". Se evitan metáforas y
  fórmulas abstractas como "Tu punto de partida" o "Ver y decidir".
- No se añaden rótulos que describen la propia pantalla sin ayudar a usarla,
  como "Qué hacer en esta situación". El título debe llevar directamente a
  una sola frase de contexto y a la acción siguiente.
- Cada vista debe tener una sola idea principal. Si el título y el contexto
  ya explican la situación, se quitan listas, resúmenes o mensajes que repiten
  lo mismo.

El enfoque financiero es práctico, no comercial: se habla de saldo,
presupuesto, ahorro, pagos, compras y seguridad. El tono puede ser atractivo
y orientado a beneficios, pero nunca usa presión, promesas de ganancias,
urgencia falsa ni lenguaje de venta agresivo. Se mantienen la lectura fácil,
la autonomía y las reglas de comunicación de [`spec.md`](spec.md) §2.8.

## 7. Simplificaciones deliberadas

Son decisiones, no carencias:

- **Los pagos previstos no descuentan saldo.** La persona anota un pago y, si quiere, una fecha. La app marca las
  fechas pasadas, pero solo un gasto confirmado cambia el historial. Así no hay cargos automáticos.
- **No se puede sacar dinero de una meta.** Lo aportado queda en esa meta.

### 7.1 Tienda simbólica (decidida, sin implementar)

Okeymoney contempla una **tienda simbólica** donde la persona puede
"gastar" Tokens en logros cosméticos: cambiar el icono o el color de
una meta conseguida, fondos de pantalla, pegatinas, etc. El catálogo
sería un array fijo en `data.js` (`tokenShop`), con cada logro
declarado por `{id, nameKey, icon, costCents}`. La compra sería un
asistente de un paso (similar al de "Añadir dinero a una meta"):
elegir logro → confirmar.

Decisiones de diseño ya tomadas para cuando se implemente:

- **Sin presión**: ningún logro es "exclusivo por tiempo"; todos son
  opcionales y desbloqueables solo por preferencia.
- **Cosmético, nunca monetario**: nada de la tienda modifica el saldo
  en €. El gasto de Tokens sale del libro de práctica
  (`App.wallet.credit(-costCents, 'shop:<id>')`) y nunca del real.
- **Sin moneda real**: ningún logro se compra con €. Solo Tokens.
- **Sin leaderboards ni scarcity**: ningún mensaje del estilo "último
  disponible" o "solo quedan 3" ([`spec.md`](spec.md) §2.8).

### 7.2 Representante de entidad (decidido, sin implementar)

Una persona, un familiar, un banco, una empresa o una organización
pueden actuar como **representante de entidad** que **ingresa** Tokens
a la persona (recompensa externa, transferencia) o **retira** Tokens
de la persona (devolución, cobro simbólico). El flujo previsto tiene
dos pasos: elegir tipo de representante (persona 👤 / banco 🏦 /
empresa 🏢 / organización 🏛) → escribir un nombre libre ("mi prima
Laura", "el banco de mi mamá"). Máximo 4 opciones por pantalla
(regla de accesibilidad [`accesibilidad.md`](accesibilidad.md) §4).

Decisiones de diseño ya tomadas para cuando se implemente:

- **Lista cerrada de tipos** en `data.js` (`representativeTypes`), con
  icono y nombre por tipo. El nombre del representante es texto libre
  escrito por la persona.
- **Solo opera sobre Tokens**, nunca sobre €. Es el equivalente
  simbólico de un ingreso o retirada para el plano de práctica, y
  respeta [`spec.md`](spec.md) §2.4 (privacidad: el nombre del representante no sale del
  dispositivo, solo se guarda en el historial de Tokens).
- **Historial completo**: cada movimiento de Tokens queda registrado
  en `okeymoney:practiceWallet.history` con su razón
  (`representative:<type>:<name>` o `shop:<id>` o `activity:<slug>`),
  igual que las herramientas (`activity:<slug>`). El historial está
  capado a los últimos 50 movimientos por UX (ver `wallet.js`).
- **Sin presión**: nunca se penaliza por retirar Tokens. Un
  representante puede retirarlos como parte de un intercambio o un
  cobro acordado, no como castigo.

## 8. Qué hace y qué no hace Okeymoney

| Okeymoney hace | Okeymoney no hace |
|---|---|
| Explica conceptos de dinero con lenguaje sencillo. | No enseña finanzas como una asignatura abstracta. |
| Presenta una situación y una decisión cada vez. | No llena la pantalla con varias decisiones o instrucciones. |
| Da una pista y una explicación cuando la persona lo necesita. | No castiga los fallos ni revela la respuesta sin dejar intentar. |
| Permite practicar compras, pagos, ahorro y seguridad. | No ejecuta pagos, transferencias ni inversiones. |
| Muestra la consecuencia de una acción confirmada. | No cambia el dinero sin una confirmación clara. |
| Ayuda a preparar decisiones reales del día a día. | No sustituye a un banco, un asesor ni una persona de apoyo. |
| Mantiene el aprendizaje individual y sin presión. | No usa rankings, competición, urgencia falsa, rachas ni miedo a perder. |
| Protege la confianza y la privacidad de la persona. | No pide datos personales para poder aprender ni convierte el uso en publicidad. |

## 9. Cuándo funciona

Okeymoney funciona cuando la persona puede:

1. explicar con sus palabras una idea básica sobre el dinero;
2. reconocer esa idea en un test sencillo;
3. aplicarla en una situación cotidiana;
4. comprobar qué consecuencia tiene su decisión;
5. repetir el proceso sin miedo a equivocarse.

El éxito no consiste en completar muchas pantallas. Consiste en que una idea
aprendida ayude a tomar una decisión un poco más segura fuera de la
aplicación.
