# Class rename map (Spanish → English)

Suite standard: technical identifiers are English, including HTML and CSS
class names. This table is the reviewable mapping applied to this repo's
class names (`class` attributes, `className`, `classList`, CSS selectors,
JS selectors, tests and documentation code). Ids, `data-*` keys, i18n keys,
data-model fields, URLs and file names are not renamed.

Glossary terms come from the suite-wide shared glossary (pila→stack,
tarjeta→card, nombre→name, …). Where the plain glossary term would clash
with a class already in use for a different element, a clear suffix is
added and the reason is written in the Note column.

Rows whose English target already exists are **merges**: the element is
the same concept (same id or same state), so both spellings now share one
class. Those rows are marked "merge".

Words that are identical in Spanish and English (`area`, `legal`,
`sibling`, `areas-grid`, `siblings-grid`, `basket`, `card`, `stage`, …) are
English words already and are kept unchanged.

| Spanish | English | Note |
|---|---|---|
| `actividad` | `activity` | |
| `actividad-cambio` | `activity-change` | |
| `actividad-cambio__amount` | `activity-change__amount` | |
| `actividad-cambio__label` | `activity-change__label` | |
| `actividad-cta` | `activity-cta` | |
| `actividad-didactica` | `activity-didactic` | `didactic` already used in the suite |
| `actividad-didactica__example` | `activity-didactic__example` | |
| `actividad-didactica__start` | `activity-didactic__start` | |
| `actividad-dinero` | `activity-money` | |
| `actividad-equivalente` | `activity-equivalent` | |
| `actividad-equivalente__label` | `activity-equivalent__label` | |
| `actividad-objetivo` | `activity-objective` | `objetivo` → objective (not target: `activity-target` is a separate class) |
| `actividad-presentacion` | `activity-presentation` | |
| `actividad-presentacion__item` | `activity-presentation__item` | |
| `actividad-presentacion__list` | `activity-presentation__list` | |
| `actividad-presentacion__title` | `activity-presentation__title` | |
| `actividad-progress` | `activity-progress` | |
| `actividad-header` | `activity-header` | CSS comment reference |
| `actividad-target` | `activity-target` | already English in part |
| `catalogo` | `catalog` | catálogo → catalog (home card catalogue) |
| `cabecera-legal` | `legal-header` | cabecera → header (docs example) |
| `idioma-btn` | `language-btn` | idioma → language (test selector) |
| `btn-actividad` | `btn-activity` | test selectors only |
| `activo` | `active` | glossary: activa/activo → active |
| `ancla-modulo` | `anchor-module` | ancla → anchor |
| `anclas-modulo` | `anchor-modules` | |
| `animo` | `encouraged` | glossary: animo → encouraged (state class) |
| `area-cifra` | `area-figure` | cifra → figure |
| `aviso-ruta` | `notice-route` | aviso → notice, ruta → route |
| `bloqueada` | `blocked` | |
| `btn--fantasma` | `btn--ghost` | |
| `btn--grande` | `btn--large` | |
| `btn--peligro` | `btn--danger` | |
| `btn--secundario` | `btn--secondary-surface` | suffix: `btn-secondary` already exists and is a different style (accent colour); `btn--secondary` would be a near-duplicate name |
| `btn-secundario` | `btn--secondary-surface` | docs / test selectors: same component as `btn--secundario` |
| `btn-entendido` | `btn-got-it` | «Entendido» button |
| `btn-idioma` | `btn-language` | |
| `btn-opcion` | `btn-option` | merge: same option button concept |
| `burbuja` | `bubble` | |
| `caja` | `box` | glossary: caja → box |
| `card--elevada` | `card--elevated` | |
| `cabecera` | `header` | glossary: cabecera → header (docs only) |
| `chip--logro` | `chip--achievement` | |
| `correcta` | `correct` | merge: the correct-answer state class |
| `detalle` | `detail` | glossary: detalle → detail |
| `ellos` | `them` | test-only chat bubble modifier |
| `entradilla` | `lead` | merge: the lead paragraph |
| `escena` | `scene` | merge: same `#scene` element (glossary: escena → scene) |
| `flecha-externa` | `external-arrow` | flecha → arrow |
| `grid-tarjetas` | `grid-cards-large` | suffix: `grid-cards` already exists on other grids |
| `indice` | `index` | glossary: indice → index |
| `instruction-interna` | `instruction-internal` | interna → internal |
| `keypad__tecla` | `keypad__key` | tecla → key |
| `keypad__tecla--borrar` | `keypad__key--delete` | borrar → delete |
| `keypad__tecla--limpiar` | `keypad__key--clear` | limpiar → clear |
| `lema` | `tagline` | merge: the tagline line (`data-i18n="tagline"`) |
| `lista` | `list` | glossary: lista → list |
| `locale-picker-nombre` | `locale-picker-name` | glossary: nombre → name |
| `locale-picker-sigla` | `locale-picker-abbr` | sigla → abbreviation |
| `modulo` | `module` | |
| `modulos` | `modules` | |
| `money-c1` | `money-coin-1` | coins: `c` → coin, number kept |
| `money-c1cent` | `money-coin-1-cent` | |
| `money-c1us` | `money-coin-1-us` | `us` kept as the US-currency marker |
| `money-c2` | `money-coin-2` | |
| `money-c2cent` | `money-coin-2-cent` | |
| `money-c5` | `money-coin-5` | |
| `money-c5us` | `money-coin-5-us` | |
| `money-c10` | `money-coin-10` | |
| `money-c10us` | `money-coin-10-us` | |
| `money-c20` | `money-coin-20` | |
| `money-c25us` | `money-coin-25-us` | |
| `money-c50` | `money-coin-50` | |
| `money-c50us` | `money-coin-50-us` | |
| `money-d1us` | `money-dollar-1-us` | `d` → dollar (bill) |
| `money-n5` | `money-note-5` | notes: `n` → note (billete) |
| `money-n5us` | `money-note-5-us` | |
| `money-n10` | `money-note-10` | |
| `money-n10us` | `money-note-10-us` | |
| `money-n20` | `money-note-20` | |
| `money-n20us` | `money-note-20-us` | |
| `money-n50` | `money-note-50` | |
| `money-n50us` | `money-note-50-us` | |
| `money-n100us` | `money-note-100-us` | |
| `nombre` | `name` | glossary: nombre → name |
| `nota-cifras` | `note-figures` | nota → note, cifras → figures |
| `objeto` | `object` | glossary: objeto → object |
| `opcion-btn` | `option-btn` | merge: the runtime already emits `option-btn`; CSS now matches it |
| `opciones` | `options` | merge: same `#options` element |
| `pasos` | `steps` | glossary: pasos → steps |
| `pila` | `stack` | glossary: pila → stack (merge with the existing layout `stack`) |
| `picto` | `pictogram` | glossary: picto → pictogram |
| `pie-about` | `footer-about` | pie → footer |
| `pista` | `hint` | merge: same `#hint` element |
| `principio` | `principle` | |
| `principios-grid` | `principles-grid` | |
| `saludo` | `greeting` | |
| `sibling-texto` | `sibling-text` | texto → text |
| `tarjeta` | `card-tile` | suffix: `card` already exists as a generic card; this is the Routime picto + name + detail tile |
| `tarjeta__detalle` | `card-tile__detail` | |
| `tarjeta__estado` | `card-tile__status` | estado → status |
| `tarjeta__etiqueta` | `card-tile__tag` | glossary: etiqueta → tag |
| `tarjeta__nombre` | `card-tile__name` | |
| `tarjeta--goals` | `card-tile--goals` | |
| `tarjeta--money` | `card-tile--money` | |
| `tarjeta-chat` | `chat-card` | test-only |
| `toast-feedback--aliento` | `toast-feedback--encouragement` | aliento → encouragement |
| `token-grande` | `token-large` | |
| `volver-portada` | `back-to-cover` | volver → back, portada → cover |

## Kept as they are

| Word | Reason |
|---|---|
| `area`, `areas-grid` | same word in English |
| `legal`, `legal-link` | same word in English |
| `sibling`, `siblings-grid` | English word |
| `i`, `editHint` | not Spanish |
