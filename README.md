<div align="center">

# EKAMUTHU RICE

### Pure heritage in every grain.

A responsive Sri Lankan rice storefront with Google Identity Services sign-in and a lightweight Express API.

<p>
  <img src="https://img.shields.io/badge/React-UI-149ECA?style=flat-square&logo=react&logoColor=white" alt="React" />
  <img src="https://img.shields.io/badge/TypeScript-typed-3178C6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Express-API-000000?style=flat-square&logo=express&logoColor=white" alt="Express" />
  <img src="https://img.shields.io/badge/Vite-build-646CFF?style=flat-square&logo=vite&logoColor=white" alt="Vite" />
</p>

[Explore the sections](#-whats-inside) · [Set up Google sign-in](#-google-identity-services-setup) · [Run locally](#-getting-started)

</div>

---

<div align="center">
  <img src="./figma-thumbnail.webp" alt="Ekamuthu rice storefront and dashboard preview" width="800" />
  <br />
  <sub>Storefront and dashboard design preview</sub>
</div>

## 🌾 About

Ekamuthu is a storefront concept celebrating traditional Sri Lankan rice. Browse a curated collection, explore rice categories, and learn about the brand through a warm, editorial-style shopping experience.

## ✨ What's inside

- **Storefront** — rotating hero, featured rice, product cards, and brand story.
- **Product discovery** — shop and collection views, plus a page for rice categories.
- **Contact form** — messages appear in the admin inbox and can be emailed to the store.
- **Google sign-in** — Google Identity Services credentials are verified by the Express API.
- **Secure session cookie** — the API issues an HTTP-only, signed cookie after verification.
- **Admin demo** — overview, orders, product cards, and add/edit controls for names, details, photos, prices, and stock. Selected photos are converted to WebP on upload.
- **Responsive layout** — styles adapt the storefront and admin views to smaller screens.

> **Commerce note:** Product IDs and server-side totals are managed with SQLite. Checkout accepts OnePay online payments only; configure `ONEPAY_APP_ID`, `ONEPAY_HASH_SALT`, `ONEPAY_API_TOKEN`, and `ONEPAY_REDIRECT_URL` to enable it. The `/admin` page is not protected as a real administrator area.

## 🧭 Pages

| Page | URL | What you'll find |
| --- | --- | --- |
| Home | `/` | Hero, featured products, and brand highlights |
| Shop | `/#shop` | Rice product collection |
| Categories | `/#categories` | Browse rice by variety |
| Contact | `/#contact` | Send a message to the store |
| About | `/#story` | The Ekamuthu story |
| Journal | `/#journal` | Sample editorial cards |
| Admin demo | `/admin` | Sample store overview, products, and orders |

## 🛠️ Built with

- React, TypeScript, and Vite
- Express
- Google Identity Services and `google-auth-library`
- `jose` for signed session tokens

## 🔐 Google Identity Services setup

1. In Google Cloud Console, configure the Google Auth Platform consent screen and create an **OAuth client ID** for a **Web application**.
2. Add `http://localhost:8080` under **Authorized JavaScript origins**.
3. Copy `.env.example` to `.env` and set `VITE_GOOGLE_CLIENT_ID` to your Web client ID.
4. Generate a random secret of at least 32 characters and set it as `SESSION_SECRET` in `.env`:

   ```bash
   node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))"
   ```

   Keep this value private and do not commit `.env`.

No client secret or redirect URI is used by this Google Identity Services popup flow. The Web client ID is public; the API verifies the returned ID token against that client ID before creating a session.

For production, serve the frontend and API on the same HTTPS origin, add that HTTPS origin to the Google OAuth client's authorized JavaScript origins, and provide a strong `SESSION_SECRET` through the hosting provider's secret configuration. Production cookies are marked `Secure`.

## 📬 Contact form email

The contact form always saves submitted messages to the admin inbox. To also email each message, configure `RESEND_API_KEY` and `CONTACT_FROM_EMAIL` in `.env` (or your hosting provider's secret settings). The sender address must be verified with Resend. Messages are sent to `CONTACT_EMAIL`, which defaults to `info@ekamuthustore.lk`. If email delivery is unavailable, the visitor is told that the message was saved but the email notification failed.

Product photos uploaded from the admin panel are converted to WebP in the browser and stored in `data/product-uploads`. Back up this directory together with the SQLite database.

## 🚀 Getting started

### Requirements

- Node.js 22.12+ (built-in `node:sqlite` support)
- npm

### Install and run

```bash
git clone <your-repository-url>
cd <your-project-folder>
npm install
```

Create `.env` from the example and configure both variables as described above, then start the client and API together:

```bash
npm run dev
```

Open the local URL printed by Vite (usually `http://localhost:8080`). The Vite development server forwards `/api` requests to the Express API on port `3001`.

### Tests

```bash
npm test
```

### Production build and start

```bash
npm run build
npm start
```

The Express server serves the built frontend and API from the same origin. Set `NODE_ENV=production`, `PORT` as needed, and both environment variables before starting.

## 📁 Project structure

```text
.
├── server/
│   ├── app.js         # API routes, token verification, and sessions
│   ├── app.test.js    # Authentication API tests
│   └── index.js       # Server startup
├── src/
│   ├── App.tsx        # Storefront, admin demo, and sign-in UI
│   ├── main.tsx       # React entry point
│   ├── site.css       # Application styles
│   └── google-identity.d.ts
├── public/
│   └── images/        # Local product, hero, logo, and journal images
├── vite.config.ts     # Development API proxy
├── index.html
├── .env.example
└── package.json
```

## 📌 Notes

- The session cookie expires after seven days. Signed-in customers can update their display name, phone number, and WebP profile photo; profile data is stored in the configured SQLite database, while the sign-in email remains read-only.
- Product prices and admin dashboard figures are sample data.
- Storefront images are stored locally under `public/images`; Google Identity Services and web fonts still load externally.
- Never commit `.env` or share a Google client secret. This project does not need a Google client secret.

---

<div align="center">
  <sub>Made with care for the heritage of Sri Lankan rice.</sub>
  <br />
  <a href="#ekamuthu-rice">Back to top ↑</a>
</div>
