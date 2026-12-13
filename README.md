# Mansur Kilichov — Telegram Mini Apps & Business Automation

I build Telegram Mini Apps and small business systems: online stores, order flows that land in the owner's Telegram, admin panels the owner runs from a phone, and internal tools for shops.

Everything here is a **working demo you can open right now**: no installs, no logins.

![Demos: appliance store, its admin panel, phone-shop accounting, solar company app](docs/screenshots/overview.png)

## Live demos

| Project | What it does | Live demo |
|---|---|---|
| **TexnoMarket** — home-appliance store ([`texnika-dokon/`](texnika-dokon)) | Catalog with search and categories, favorites, cart, installment calculator (3–24 months), checkout with address/geolocation. Orders go to the owner's Telegram. The **admin panel** inside the app lets the owner change prices, discounts and photos, add products, and hide sold-out items, all from a phone. | [texnika-dokon-demo.vercel.app](https://texnika-dokon-demo.vercel.app) |
| **MobiHisob** — phone shop accounting ([`telefon-dokon/`](telefon-dokon)) | Buy/sell records with **IMEI scanning by camera** (barcode), IMEI check-digit validation, stock, customer base, monthly profit report with month-over-month trend, owner/seller roles, CSV export and backup. | [telefon-dokon-demo.vercel.app](https://telefon-dokon-demo.vercel.app) (owner PIN: `1234`) |
| **Solar energy company app** ([`solar-mini-app/`](solar-mini-app)) | Product catalog, savings calculator, completed projects, FAQ, lead and order forms delivered to the sales team's Telegram. Uzbek/Russian. | [solar-mini-app.vercel.app](https://solar-mini-app.vercel.app) |
| **Pizza delivery Mini App** | Menu with sizes, cart, delivery/pickup, order history, admin panel for prices and photos. | [mansurbek-pizza-miniapp.vercel.app](https://mansurbek-pizza-miniapp.vercel.app) |

All company names, products and prices in the demos are sample data.

## How they are built

- **Frontend:** plain HTML/CSS/JavaScript, no build step, so pages load fast inside Telegram. Uses the Telegram WebApp SDK: theme colors, back button, haptics, contact sharing.
- **Backend:** Node.js serverless functions on **Vercel**:
  - order intake;
  - bot webhook;
  - one-click bot setup (`/api/setup`);
  - admin API.
- **Security:** every order and admin action checks the Telegram `initData` HMAC signature. Only whitelisted Telegram IDs can edit the catalog.
- **Storage:** Vercel Blob holds the catalog and uploaded photos. Images are resized on the phone before upload.
- **Phone shop demo:** keeps data offline-first in `localStorage`. Barcode scanning uses the native `BarcodeDetector`, with ZXing as a fallback.
- **Testing:** before each release, end-to-end Playwright tests drive the full flow (browse → cart → checkout → admin edit) against a mocked Telegram API.
- **Workflow:** I build with an **AI-assisted workflow** (Claude Code). I own the product decisions, the requirements and the testing, and AI speeds up the implementation.

## Screenshots

| Store | Product + installments | Admin panel | Phone shop | Solar |
|---|---|---|---|---|
| ![](docs/screenshots/appliance-store.png) | ![](docs/screenshots/appliance-product.png) | ![](docs/screenshots/appliance-admin.png) | ![](docs/screenshots/phone-shop.png) | ![](docs/screenshots/solar.png) |

## Run locally

```bash
cd texnika-dokon        # or solar-mini-app, telefon-dokon
npm install
npm run dev             # http://localhost:3000
```

## Work with me

I can set up a store or order bot like these for your business, with your own products, prices and Telegram bot, usually within a few days. My contact details are on my GitHub profile.
