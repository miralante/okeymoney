# <img src="assets/img/logo.svg" alt="" height="40"> Okeymoney

> 🌐 **Otros idiomas:** [English](README.md)
>
> 🚀 **Pruébalo en vivo:** [okeymoney.apptonomia.uk](https://okeymoney.apptonomia.uk/)

[![Licencia GNU AGPL v3.0](https://img.shields.io/badge/licencia-AGPL--3.0-blue.svg)](LICENSE)
[![Sin dependencias](https://img.shields.io/badge/dependencias-ninguna-success.svg)](#-caracter%C3%ADsticas)
[![Sitio estático](https://img.shields.io/badge/build-ninguno-informational.svg)](#-caracter%C3%ADsticas)
[![PWA](https://img.shields.io/badge/PWA-instalable-5A0FC8.svg)](manifest.json)
[![i18n](https://img.shields.io/badge/i18n-es%20%7C%20en-yellow.svg)](#-documentaci%C3%B3n-del-proyecto-biling%C3%BCe)
[![CI](https://img.shields.io/badge/CI-node%20scripts%2Fcheck.js-blue.svg)](.github/workflows/validate.yml)
[![Pacto del colaborador](https://img.shields.io/badge/Pacto%20del%20colaborador-2.1-4baaaa.svg)](CODE_OF_CONDUCT.es.md)

Okeymoney es una aplicación web gratuita, estática y sin dependencias que enseña **finanzas
personales y autonomía cotidiana** a los usuarios y personas tipo: saber cuánto dinero se
tiene, gastarlo de forma consciente y ahorrar para algo que se quiere conseguir. Sin cuentas,
sin cookies y sin analítica. Los datos solo se guardan en `localStorage`, en el dispositivo
de la persona usuaria.

- 🌐 **Aplicación**: [okeymoney.apptonomia.uk](https://okeymoney.apptonomia.uk/)
- 📦 **Repositorio**: [github.com/miralante/okeymoney](https://github.com/miralante/okeymoney)
- 💻 **Ejecutar en local**: abre `index.html` en un navegador, o sirve la carpeta con
  cualquier servidor estático (`npx serve .` / `python -m http.server 8080`).

---

## 📖 Acerca de

Okeymoney es un **entrenador de finanzas personales y autonomía cotidiana**. La pantalla de
inicio muestra un saldo compartido (ahorros, metas, gastos). La persona usuaria registra un
gasto con un asistente paso a paso y practica con actividades, sin tocar nunca una cuenta
bancaria real. La definición del producto está en [`doc/es/producto.md`](doc/es/producto.md).

Okeymoney es una de las siete apps de la suite **Miralante**; ver
[🌐 La suite Miralante](#-la-suite-miralante--proyectos-del-grupo) más abajo.

---

## 🎯 Objetivos

- 💶 **Mostrar un saldo funcional** a una persona nueva en menos de cinco minutos, sin tutorial.
- 📒 **Mantener un único libro contable compartido**: saldo, metas y monedero de práctica leen y escriben los mismos datos.
- 🧭 **Practicar sin tocar el saldo real**.
- 🌐 **Mantenerse bilingüe**: el español es la fuente de verdad; el inglés mantiene paridad.
- 🔒 **Guardar los datos en el dispositivo**: todo vive en `localStorage`, bajo el prefijo `okeymoney:`.
- 📦 **Funcionar sin conexión** como PWA, y mantenerse sin dependencias.

Cada objetivo está respaldado por una sección de [`doc/es/spec.md`](doc/es/spec.md).

---

## 👥 Audiencia y roles

Okeymoney está pensada para el usuario/persona tipo: quien quiera ensayar finanzas personales en su propio dispositivo, sin cuenta y sin riesgo con dinero real. Los tres roles están definidos una sola vez, en [`doc/es/roles.md`](doc/es/roles.md). Para este repositorio:

| Rol | Qué hace aquí |
|---|---|
| 👤 **Persona usuaria** | Abre la app en un navegador. No hace falta leer nada más. |
| ❤️ **Apoyo** | Ayuda a configurar el saldo y las metas, y el primer gasto. Ver [`CONTRIBUTING.es.md`](CONTRIBUTING.es.md). |
| 💻 **Construcción** | Mantiene el libro contable compartido, las actividades y el catálogo. Empieza por [`CLAUDE.md`](CLAUDE.md). |

---

## ✨ Características

- 💼 **Pantalla de inicio** con tres bloques: aprendizaje, pruebas que dan Tokens y simulaciones en euros.
- 🧾 **Asistente de gastos**, metas y un saldo de estado compartido.
- 🛒 **Actividades de práctica** agrupadas por tema (conceptos básicos, vida cotidiana, seguridad). El catálogo completo está en [`doc/es/actividades.md`](doc/es/actividades.md).
- 🪶 **Sin dependencias en tiempo de ejecución**: HTML, CSS y JavaScript puros, sin build.

Cómo están construidos la app y sus datos: [`doc/es/tecnico.md`](doc/es/tecnico.md).

---

## 📚 Documentación del proyecto (bilingüe)

Empieza por este índice y abre el documento que responde a tu pregunta.

| Quiero… | Leer |
|---|---|
| Conocer los principios generales de la suite | [`doc/es/spec.md`](doc/es/spec.md) |
| Entender qué es Okeymoney y para quién es | [`doc/es/producto.md`](doc/es/producto.md) |
| Ver el diseño y la interfaz | [`doc/es/diseno.md`](doc/es/diseno.md) |
| Conocer las reglas de accesibilidad y a la persona usuaria | [`doc/es/accesibilidad.md`](doc/es/accesibilidad.md) |
| Saber quién hace qué | [`doc/es/roles.md`](doc/es/roles.md) |
| Ver la arquitectura y el esquema de datos | [`doc/es/tecnico.md`](doc/es/tecnico.md) |
| Ver todas las actividades de práctica | [`doc/es/actividades.md`](doc/es/actividades.md) |
| Añadir o cambiar un idioma | [`doc/es/i18n.md`](doc/es/i18n.md) |
| Saber cómo se despliega | [`CI-CD.md`](CI-CD.md) |
| Ver todos los documentos | [`doc/es/indice.md`](doc/es/indice.md) |

La versión en inglés de cada documento está en `doc/en/` (índice: [`doc/en/index.md`](doc/en/index.md)).

### 📄 Otros documentos del repo

| Documento | Para quién |
|---|---|
| [`CONTRIBUTING.es.md`](CONTRIBUTING.es.md) | Cualquiera que quiera contribuir |
| [`CODE_OF_CONDUCT.es.md`](CODE_OF_CONDUCT.es.md) | Pacto del colaborador (Contributor Covenant 2.1) |
| [`CLAUDE.md`](CLAUDE.md) | Agentes de IA: flujo operativo y aprobaciones |

---

## 🛠️ Añadir o ampliar contenido

Okeymoney crece añadiendo actividades de práctica bajo `tools/<slug>/` y ampliando el libro
contable compartido. Cualquier cambio debe respetar la **regla del libro único**: saldo, metas
y asistente de gastos leen y escriben los mismos datos de `okeymoney:data`. Sigue
[`doc/es/tecnico.md`](doc/es/tecnico.md) §2 y [`doc/es/guia-crear-elementos.md`](doc/es/guia-crear-elementos.md).

---

## ✅ Validar cambios

```bash
node scripts/checks/check.js
```

No hace falta `npm install`: el script solo usa la biblioteca estándar de Node. Comprueba, entre otras cosas, la paridad de idiomas y la lista de archivos del service worker.
Sube `VERSION` en `sw.js` cuando cambie un archivo cacheado.

---

## ☁️ Despliegue

Este proyecto es un sitio totalmente estático (HTML/CSS/JS, sin necesidad de paso de build para ejecutarlo), por lo que se publica directamente en **[Cloudflare Workers (static assets)](https://developers.cloudflare.com/workers/static-assets/)** mediante su integración nativa con GitHub. Las cabeceras de seguridad HTTP están en [`_headers`](_headers) y los metadatos del proyecto en [`wrangler.toml`](wrangler.toml). Consulta [`CI-CD.md`](CI-CD.md) para el runbook completo (rebuild, rollback, dominio propio, rotación de credenciales).

---

## 🛡️ Seguridad

Este proyecto es un sitio estático puramente del lado del cliente: sin backend, sin base de datos, sin telemetría y sin runtime de terceros. El modelo de amenaza es, esencialmente, «lo que una página maliciosa sin conexión podría hacer sobre el mismo origen», algo que el navegador ya aísla. Consulta [`SECURITY.es.md`](SECURITY.es.md) (o [`SECURITY.md`](SECURITY.md)) para saber cómo reportar de forma privada un posible problema.

---

## 📄 Licencia

GNU AGPL v3.0 — ver [`LICENSE`](LICENSE).

---

## 🤝 Contribuir

Las issues y las pull requests son bienvenidas. Consulta [`CONTRIBUTING.es.md`](CONTRIBUTING.es.md) para el flujo de trabajo (y [`CONTRIBUTING.md`](CONTRIBUTING.md) para la versión en inglés). Se espera que todas las personas participantes sigan [`CODE_OF_CONDUCT.es.md`](CODE_OF_CONDUCT.es.md).

---

## 🧹 Mantenimiento

`node_modules` y los artefactos de compilación están ignorados por git y nunca se suben al repositorio. Para limpiar la caché PWA local durante el desarrollo, desregistra el service worker desde DevTools (`Application → Service workers → Unregister`) y borra los datos del sitio.

---

## 🌐 La suite Miralante — proyectos del grupo

Okeymoney es una de las **siete apps** de la suite **Miralante**. Apptonomia es el portal que
presenta la suite; las apps son iguales, cada una con su propio repositorio.

| Proyecto | Qué es | Repositorio |
|---|---|---|
| **Apptonomia** *(portal — landing, no es app)* | Landing que presenta la suite Miralante | [github.com/miralante/apptonomia](https://github.com/miralante/apptonomia) |
| [Calculia](https://calculia.apptonomia.uk/) | Cálculo y razonamiento lógico | [github.com/miralante/calculia](https://github.com/miralante/calculia) |
| [Ludia](https://ludia.apptonomia.uk/) | Juegos adaptados con reglas, ejercicios y partidas | [github.com/miralante/ludia](https://github.com/miralante/ludia) |
| [Memofun](https://memofun.apptonomia.uk/) | Tarjetas de memoria con aprendizaje significativo | [github.com/miralante/memofun](https://github.com/miralante/memofun) |
| **Okeymoney** *(este repo)* | Finanzas personales y autonomía cotidiana | [github.com/miralante/okeymoney](https://github.com/miralante/okeymoney) |
| [Routime](https://routime.apptonomia.uk/) | Actividades para rutinas y vida cotidiana | [github.com/miralante/routime](https://github.com/miralante/routime) |
| [Sinonimia](https://sinonimia.apptonomia.uk/) | Diccionario en lectura fácil | [github.com/miralante/sinonimia](https://github.com/miralante/sinonimia) |
| [Teclatlon](https://teclatlon.apptonomia.uk/) | Mecanografía con el teclado físico | [github.com/miralante/teclatlon](https://github.com/miralante/teclatlon) |
