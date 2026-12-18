<div align="center">

# EKAMUTHU RICE

### Pure heritage in every grain.

A responsive storefront concept celebrating traditional Sri Lankan rice, built with React, TypeScript, and Vite.

<p>
  <img src="https://img.shields.io/badge/React-UI-149ECA?style=flat-square&logo=react&logoColor=white" alt="React" />
  <img src="https://img.shields.io/badge/TypeScript-typed-3178C6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Vite-build-646CFF?style=flat-square&logo=vite&logoColor=white" alt="Vite" />
</p>

[Explore the sections](#-whats-inside) · [Run locally](#-getting-started) · [See the demo routes](#-pages)

</div>

---

<div align="center">
  <img src="./figma-thumbnail.webp" alt="Ekamuthu rice storefront design preview" width="800" />
  <br />
  <sub>Storefront and dashboard design preview</sub>
</div>

## 🌾 About

Ekamuthu is a polished storefront and dashboard demo for a Sri Lankan rice shop. Browse a small curated collection, explore rice categories, and learn about the brand through a warm, editorial-style shopping experience.

## ✨ What's inside

- **Storefront** — rotating hero, featured rice, product cards, and brand story.
- **Product discovery** — shop and collection views, plus a page for rice categories.
- **Cart preview** — quick-add interactions and a slide-out cart drawer.
- **Sign-in preview** — sign-in and account creation forms with client-side validation.
- **Admin demo** — overview, sample orders, product inventory, and an add-product form.
- **Responsive layout** — styles adapt the storefront and admin views to smaller screens.

> **Demo notice:** This is a front-end project. Authentication, cart checkout, newsletter signup, order data, and admin changes are not connected to a backend or saved permanently. Google sign-in is also not connected.

## 🧭 Pages

| Page | URL | What you'll find |
| --- | --- | --- |
| Home | `/` | Hero, featured products, and brand highlights |
| Shop | `/#shop` | Rice product collection |
| Categories | `/#categories` | Browse rice by variety |
| About | `/#story` | The Ekamuthu story |
| Journal | `/#journal` | Sample editorial cards |
| Admin | `/admin` | Demo store overview, products, and orders |

## 🛠️ Built with

- React
- TypeScript
- Vite
- CSS

## 🚀 Getting started

### Requirements

- Node.js 20.19+ or 22.12+
- npm

### Install and run

```bash
git clone <your-repository-url>
cd <your-project-folder>
npm install
npm run dev
```

Open the local URL printed by Vite (usually `http://localhost:5173`).

### Optional environment file

The project includes an example Vite environment variable for a future Google OAuth integration. Google sign-in is currently a UI preview and does not use this value.

```bash
cp .env.example .env
```

On Windows Command Prompt, use `copy .env.example .env` instead. If you configure a Google OAuth client later, set `VITE_GOOGLE_CLIENT_ID` in `.env`.

### Production build

```bash
npm run build
npm run preview
```

## 📁 Project structure

```text
.
├── src/
│   ├── App.tsx       # Storefront and admin demo
│   ├── main.tsx      # React entry point
│   └── site.css      # Application styles
├── index.html
├── .env.example
└── package.json
```

## 📌 Notes

- Product images are loaded from remote image URLs, so an internet connection is needed to see them.
- Product prices and the admin dashboard figures are sample display data.
- The `.env` file is intended for local configuration; do not commit secrets.

---

<div align="center">
  <sub>Made with care for the heritage of Sri Lankan rice.</sub>
  <br />
  <a href="#ekamuthu-rice">Back to top ↑</a>
</div>
