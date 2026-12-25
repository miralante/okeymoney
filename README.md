# <img src="assets/img/logo.svg" alt="" height="40"> Okeymoney

> 🌐 **Other languages:** [Español](README.es.md)
>
> 🚀 **Try it live:** [okeymoney.apptonomia.uk](https://okeymoney.apptonomia.uk/)

[![GNU AGPL v3.0 License](https://img.shields.io/badge/license-AGPL--3.0-blue.svg)](LICENSE)
[![No dependencies](https://img.shields.io/badge/dependencies-none-success.svg)](#-features)
[![Static site](https://img.shields.io/badge/build-none-informational.svg)](#-features)
[![PWA](https://img.shields.io/badge/PWA-installable-5A0FC8.svg)](manifest.json)
[![i18n](https://img.shields.io/badge/i18n-es%20%7C%20en-yellow.svg)](#-project-documentation-bilingual)
[![CI](https://img.shields.io/badge/CI-node%20scripts%2Fcheck.js-blue.svg)](.github/workflows/validate.yml)
[![Contributor Covenant](https://img.shields.io/badge/Contributor%20Covenant-2.1-4baaaa.svg)](CODE_OF_CONDUCT.md)

Okeymoney is a free, static, dependency-free app that teaches **personal finance and
everyday autonomy** to users and personas of the typical profile: knowing how much money
you have, spending it consciously, and saving towards something you want. It has no
accounts, no cookies and no analytics. Data is saved only in `localStorage`, on the
user's own device.

- 🌐 **App**: [okeymoney.apptonomia.uk](https://okeymoney.apptonomia.uk/)
- 📦 **Repository**: [github.com/miralante/okeymoney](https://github.com/miralante/okeymoney)
- 💻 **Run locally**: open `index.html` in a browser, or serve the folder with any
  static server (`npx serve .` / `python -m http.server 8080`).

---

## 📖 About

Okeymoney is a **personal finance and everyday-autonomy trainer**. The home screen shows
one shared balance (savings, goals, expenses). The user registers an expense through a
step-by-step wizard and works through practice activities, all without ever touching a
real bank account. The product definition is in [`doc/en/product.md`](doc/en/product.md).

Okeymoney is part of the **Miralante** suite; see [🌐 The Miralante suite](#-the-miralante-suite--projects-in-the-suite) below.

---

## 🎯 Goals

- 💶 **Show a working balance** to a new user in under five minutes, with no tutorial.
- 📒 **Keep one shared ledger**: the balance, the goals and the practice wallet read and write the same data.
- 🧭 **Practise without touching the real balance**.
- 🌐 **Stay bilingual**: Spanish is the source of truth, English keeps parity.
- 🔒 **Keep data on the device**: everything lives in `localStorage`, under the `okeymoney:` prefix.
- 📦 **Work offline** as a PWA, and stay dependency-free.

Each goal is backed by a section of [`doc/en/spec.md`](doc/en/spec.md).

---

## 👥 Audience & roles

Okeymoney is designed for the **typical user profile** (usuario/persona tipo): anyone who wants to rehearse personal finance on their own device, with no account and no real money at risk. The three roles are defined once, in [`doc/en/roles.md`](doc/en/roles.md). For this repository:

| Role | What they do here |
|---|---|
| 👤 **End user** | Opens the app in a browser. Nothing else to read. |
| ❤️ **Support** | Helps set up the balance and goals, and the first expense. See [`CONTRIBUTING.md`](CONTRIBUTING.md). |
| 💻 **Build** | Maintains the shared ledger, the activities and the catalogue. Starts with [`CLAUDE.md`](CLAUDE.md). |

---

## ✨ Features

- 💼 **Home screen** with three blocks: learning, tests that earn Tokens, and euro simulations.
- 🧾 **Expense wizard**, goals and a shared-state balance.
- 🛒 **Practice activities** grouped by theme (basics, everyday life, safety). The full catalogue is in [`doc/en/activities.md`](doc/en/activities.md).
- 🪶 **No runtime dependencies**: plain HTML, CSS and JavaScript, no build step.

How the app is built: [`doc/en/technical.md`](doc/en/technical.md).

---

## 📚 Project documentation (bilingual)

Start from this index and open the document that answers your question.

| I want to… | Read |
|---|---|
| Learn the general principles of the suite | [`doc/en/spec.md`](doc/en/spec.md) |
| Understand what Okeymoney is and who it is for | [`doc/en/product.md`](doc/en/product.md) |
| See the design and the interface | [`doc/en/design.md`](doc/en/design.md) |
| Learn the accessibility rules and who the user is | [`doc/en/accessibility.md`](doc/en/accessibility.md) |
| Know who does what | [`doc/en/roles.md`](doc/en/roles.md) |
| See the architecture and the data schema | [`doc/en/technical.md`](doc/en/technical.md) |
| See every practice activity | [`doc/en/activities.md`](doc/en/activities.md) |
| Add or change a language | [`doc/en/i18n.md`](doc/en/i18n.md) |
| Know how it is deployed | [`CI-CD.md`](CI-CD.md) |
| Browse every document | [`doc/en/index.md`](doc/en/index.md) |

The Spanish version of every document is in `doc/es/` (index: [`doc/es/indice.md`](doc/es/indice.md)).

### 📄 Other repo documents

| Document | Audience |
|---|---|
| [`CONTRIBUTING.md`](CONTRIBUTING.md) | Anyone who wants to contribute |
| [`CODE_OF_CONDUCT.md`](CODE_OF_CONDUCT.md) | Contributor Covenant 2.1 |
| [`SECURITY.md`](SECURITY.md) | How to report a security issue privately |
| [`CLAUDE.md`](CLAUDE.md) | AI agents: operational workflow and approvals |

---

## 🛠️ Adding or expanding content

Okeymoney grows by adding practice activities under `tools/<slug>/` and by extending the
shared ledger. Any change must keep the **single-ledger rule**: the balance, the goals
and the expense wizard read and write the same `okeymoney:data` data. Follow
[`doc/en/technical.md`](doc/en/technical.md) §2 and [`doc/en/creating-elements-guide.md`](doc/en/creating-elements-guide.md).

---

## ✅ Validating changes

```bash
node scripts/checks/check.js
```

No `npm install` is needed: the script uses only Node's standard library. It checks, among other things, language parity and the service-worker file list. Bump
`VERSION` in `sw.js` when a cached file changes.

---

## ☁️ Deploying

This project is a fully static site (HTML/CSS/JS, no build step needed to run it), so it ships directly to **[Cloudflare Workers (static assets)](https://developers.cloudflare.com/workers/static-assets/)** through its built-in GitHub integration. The HTTP security headers live in [`_headers`](_headers), and the project metadata in [`wrangler.toml`](wrangler.toml). See [`CI-CD.md`](CI-CD.md) for the full runbook (rebuild, rollback, custom domain, credential rotation).

---


## 🛡️ Security

This project is a fully client-side static site: no backend, no database, no telemetry, no third-party runtime. The threat model is essentially "what a hostile offline page could do to the same origin", which the browser already sandboxes. See [`SECURITY.md`](SECURITY.md) (or [`SECURITY.es.md`](SECURITY.es.md)) for how to report a suspected issue privately.

---


## 📄 License

GNU AGPL v3.0 — see [`LICENSE`](LICENSE).

---

## 🤝 Contributing

Issues and pull requests are welcome. See [`CONTRIBUTING.md`](CONTRIBUTING.md) for the workflow (and [`CONTRIBUTING.es.md`](CONTRIBUTING.es.md) for the Spanish version). All participants are expected to follow [`CODE_OF_CONDUCT.md`](CODE_OF_CONDUCT.md).

---


## 🧹 Housekeeping

`node_modules` and build artifacts are git-ignored and never committed. To clear the local PWA cache during development, unregister the service worker from DevTools (`Application → Service workers → Unregister`) and clear site data.

---


## 🌐 The Miralante suite — projects in the suite

This app is one of **seven apps** in the **Miralante** suite. Apptonomia is the portal that introduces the suite; the apps are peers, each with its own repository.

| Project | What it is | Repository |
|---|---|---|
| **Apptonomia** *(portal — landing only, no app)* | Landing page that introduces the Miralante suite | [github.com/miralante/apptonomia](https://github.com/miralante/apptonomia) |
| [Calculia](https://calculia.apptonomia.uk/) | Math and logical reasoning | [github.com/miralante/calculia](https://github.com/miralante/calculia) |
| [Ludia](https://ludia.apptonomia.uk/) | Adapted games with rules, exercises and matches | [github.com/miralante/ludia](https://github.com/miralante/ludia) |
| [Memofun](https://memofun.apptonomia.uk/) | Flashcards built around meaningful learning | [github.com/miralante/memofun](https://github.com/miralante/memofun) |
| **Okeymoney** *(this repo)* | Personal finance and everyday autonomy | [github.com/miralante/okeymoney](https://github.com/miralante/okeymoney) |
| [Routime](https://routime.apptonomia.uk/) | Activities for routines and daily-life skills | [github.com/miralante/routime](https://github.com/miralante/routime) |
| [Sinonimia](https://sinonimia.apptonomia.uk/) | Easy-read dictionary | [github.com/miralante/sinonimia](https://github.com/miralante/sinonimia) |
| [Teclatlon](https://teclatlon.apptonomia.uk/) | Touch-typing with a physical keyboard | [github.com/miralante/teclatlon](https://github.com/miralante/teclatlon) |
