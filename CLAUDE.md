# CLAUDE.md

Repo egasi dasturchi emas — javoblarni o'zbek tilida, oddiy so'zlar bilan va qadamma-qadam yozing.

## Loyihalar

| Papka | Nima | Vercel loyiha nomi | Production manzil |
|---|---|---|---|
| `solar-mini-app/` | Quyosh paneli Telegram Mini App (sotuv + o'rnatish) | `solar-mini-app` | https://solar-mini-app.vercel.app |
| `telefon-dokon/` | Telefon do'kon DEMO: oldi-sotdi, IMEI (kamera bilan skaner), mijozlar, oylik hisobot | `telefon-dokon-demo` | https://telefon-dokon-demo.vercel.app |
| `texnika-dokon/` | Maishiy texnika do'koni DEMO (TexnoMarket): katalog, savat, muddatli to'lov, buyurtma botga, **Boshqaruv** bo'limi | `texnika-dokon-demo` | https://texnika-dokon-demo.vercel.app |
| `landing-demo/` | Landing sahifa DEMO (Bog'zor Residence, turar-joy): rejalar, bo'lib to'lash kalkulyatori, kviz, lidlar → Telegram (holat tugmalari) + Google Sheets, demo CRM `/crm` | `bogzor-landing-demo` | https://bogzor-landing-demo.vercel.app |
| `index.html` (ildiz) | Restoran mini app portfolio sahifasi | — | — |
| `README.md` + `docs/screenshots/` | GitHub portfolio sahifasi (inglizcha): barcha demolar, havolalar, skrinshotlar | — | — |

## solar-mini-app tuzilishi

- `public/` — sayt (build kerak emas): `index.html`, `styles.css`, `app.js` (butun interfeys), `data.js` (matnlar uz/ru, mahsulotlar, loyihalar, FAQ), `config.js` (kompaniya nomi, telefon, bot username, kalkulyator koeffitsiyentlari).
- `api/order.js` — buyurtma/arizani botga (ADMIN_CHAT_ID ga) yuboradi; Telegram `initData` imzosini tekshiradi; mijozga tasdiq yuboradi.
- `api/bot.js` — bot webhook'i (`/start` → "Ilovani ochish" tugmasi, `/id` → chat ID).
- `api/setup.js` — brauzerda `/api/setup` ochilsa: webhook, menyu tugmasi, buyruqlar, tavsifni o'rnatadi va adminga sinov xabari yuboradi.
- `api/_lib/telegram.js` — umumiy yordamchi funksiyalar.
- Mahsulot/narx/kompaniya ma'lumotlari hozircha NAMUNAVIY — `public/config.js` va `public/data.js` da almashtiriladi.

## Muhit o'zgaruvchilari (Vercel → Settings → Environment Variables, Production)

- `TELEGRAM_BOT_TOKEN` — @BotFather bergan token (maxfiy, uni egasi o'zi kiritadi; chatda so'ramang).
- `ADMIN_CHAT_ID` — buyurtmalar keladigan Telegram ID (bir nechta bo'lsa vergul bilan).
- O'zgaruvchilar o'zgargandan keyin qayta deploy qilish shart.

## Lokal ishga tushirish (deploy qilmasdan)

```bash
cd solar-mini-app
npm run dev            # http://localhost:3000
# Telegram API'siz sinash uchun: TELEGRAM_API_BASE=http://localhost:3999 TELEGRAM_BOT_TOKEN=123:TEST ADMIN_CHAT_ID=111 npm run dev
```

## Deploy tartibi

1. O'zgarishlarni lokal tekshiring (`npm run dev`, Playwright bilan ekran rasmlari).
2. **Repo ildizidan** (`mansur-portfolio/`) production'ga deploy:
   ```bash
   npx vercel deploy --prod --yes --token "$VERCEL_TOKEN"
   ```
   - Vercel loyiha nomi: **`solar-mini-app`**. Loyihada **Root Directory = `solar-mini-app`** o'rnatilgan, shuning uchun buyruq `solar-mini-app/` ichidan emas, repo ildizidan ishga tushiriladi.
   - Ildizdagi `.vercel/project.json` loyihani `solar-mini-app` ga bog'laydi (gitga kirmaydi). Yo'q bo'lsa: `npx vercel link --yes --project solar-mini-app --token "$VERCEL_TOKEN"`.
   - Cloud sessiyada token tarmoq proksisi orqali `api.vercel.com` ga avtomatik qo'shiladi; `--token` ga `-` belgisiz istalgan placeholder bering (masalan `proxyinjectedplaceholder`).
   - Vercel loyihasi GitHub'ga ham ulangan (production branch: `main`): `main` ga push qilinsa, Vercel `solar-mini-app/` ni o'zi deploy qiladi; boshqa branch'lar preview bo'ladi.
3. Natijada chiqqan `Production URL` ni egasiga yozing.
4. Bot sozlamalari o'zgargan bo'lsa yoki yangi domen bo'lsa — `https://solar-mini-app.vercel.app/api/setup` ni ochish kifoya.
5. Vercel loyihasida **Deployment Protection → Vercel Authentication** o'chiq bo'lishi kerak, aks holda Telegram foydalanuvchilari saytni ocholmaydi.
6. O'zgarishlarni git'ga commit qilib, ishchi branch'ga push qiling.

## telefon-dokon (demo) tuzilishi va deploy

- `public/` — faqat statik sayt, server va bot yo'q (demo). Ma'lumotlar foydalanuvchi telefonida (`localStorage`, kalit `mh_db_v1`) saqlanadi.
  - `app.js` — butun interfeys: kirish (ega PIN / sotuvchi), asosiy sahifa, ombor, kirim/sotuv formalari, mijozlar, oylik hisobot, sozlamalar (zaxira nusxa, demo/tozalash).
  - `data.js` — brendlar/modellar, IMEI Luhn tekshiruvi, demo ma'lumot generatori.
  - `scanner.js` — kamera orqali IMEI shtrix-kodini o'qish (BarcodeDetector, bo'lmasa `vendor/zxing.min.js` — @zxing/library 0.21.3, Apache-2.0).
- Demo ega PIN-kodi: `1234`.
- Lokal: `cd telefon-dokon && npm run dev` → http://localhost:3000
- Vercel loyihasi `telefon-dokon-demo` (prj_pZ0Cifeji1hqBE7BbuL7gKuEcyhN): GitHub'ga ulangan, **Root Directory = `telefon-dokon`**, `main` ga push → avtomatik production deploy.
- Qo'lda deploy (**repo ildizidan**, chunki Root Directory o'rnatilgan):
  ```bash
  VERCEL_ORG_ID=team_OGT8t80GjzAPVVWeb2m8Kghw VERCEL_PROJECT_ID=prj_pZ0Cifeji1hqBE7BbuL7gKuEcyhN npx vercel deploy --prod --yes --token "$VERCEL_TOKEN"
  ```

## texnika-dokon (demo) tuzilishi va deploy

- Pitsa mini app (`tezpitsa2026/mansurbek-pizza-miniapp`) asosida qurilgan: bot + buyurtma + telefondan boshqaruv.
- `public/config.js` — do'kon nomi (TexnoMarket), telefon, yetkazib berish narxi/bepul chegarasi, olib ketish manzili, muddatli to'lov foizlari (`installment`).
- `public/catalog.js` — bo'limlar, 22 ta namunaviy mahsulot (narx, eski narx, kafolat, xususiyatlar, Unsplash rasmlari), aksiya bannerlari.
- `public/art.js` — chizilgan (SVG) rasmlar; haqiqiy rasm yuklanmasa avtomatik shu ko'rinadi.
- `public/app.js` — butun interfeys: katalog, qidiruv, sevimlilar, mahsulot sahifasi (muddatli to'lov hisob-kitobi), savat, rasmiylashtirish, buyurtmalar tarixi, **Boshqaruv** (faqat ADMIN_CHAT_ID dagi foydalanuvchilarga ko'rinadi).
- `api/` — `order.js` (buyurtma → admin), `admin.js` (rasm yuklash, katalogni saqlash), `menu.js` (saqlangan katalog), `bot.js`, `setup.js`; saqlash joyi — Vercel Blob `texnika-menu`.
- **AI-sotuvchi** (bot chatida): `api/_lib/ai.js` — Claude (`@anthropic-ai/sdk`, Messages API, qo'lda tool loop). Toollar: `search_products`, `get_product`, `installment_plans`, `submit_order` (buyurtma → ADMIN_CHAT_ID), `request_callback`. Katalogni `api/_lib/catalog.js` o'qiydi (Blob'dagi admin katalogi yoki `public/catalog.js`; `vercel.json` → `includeFiles`). Suhbat xotirasi server xotirasida (2 soat / 40 xabar), mijozga soatiga 30 savol limiti. `ANTHROPIC_API_KEY` bo'lmasa bot oddiy rejimda ishlaydi. `/api/setup` Claude'ga haqiqiy sinov savoli yuborib natijani ko'rsatadi.
- Muhit o'zgaruvchilari: `ADMIN_CHAT_ID` (2072698300), `BLOB_READ_WRITE_TOKEN` (avtomatik) — o'rnatilgan; `TELEGRAM_BOT_TOKEN` va `ANTHROPIC_API_KEY` — egasi o'zi kiritadi (chatda so'ramang); ixtiyoriy `AI_MODEL` (standart `claude-opus-5-5`).
- Cloud sessiyada Anthropic kaliti network secret sifatida saqlanmaydi — AI'ni haqiqiy sinash production'da (Telegram'da) qilinadi.
- Lokal: `cd texnika-dokon && npm install && npm run dev`; Blob'siz sinash uchun `LOCAL_STORE_DIR=.localstore`.
- Vercel loyihasi `texnika-dokon-demo` (prj_ihCvA4sG01BmlEPppRu9EQbuoFzg): GitHub'ga ulangan, **Root Directory = `texnika-dokon`**, `main` ga push → avtomatik production deploy.
- Qo'lda deploy (**repo ildizidan**, chunki Root Directory o'rnatilgan):
  ```bash
  VERCEL_ORG_ID=team_OGT8t80GjzAPVVWeb2m8Kghw VERCEL_PROJECT_ID=prj_ihCvA4sG01BmlEPppRu9EQbuoFzg npx vercel deploy --prod --yes --token "$VERCEL_TOKEN"
  ```
- Bot ulangach: `https://texnika-dokon-demo.vercel.app/api/setup` ni ochish.

## landing-demo (demo) tuzilishi

- Ko'chmas mulk (turar-joy majmuasi) landing sahifasi, uz/ru. Batafsil: `landing-demo/QOLLANMA.md` (Google Sheets Apps Script kodi ham shu yerda).
- `public/config.js` (kompaniya, narx/m², bo'lib to'lash, rejalar, `botUsername`), `public/texts.js` (matnlar uz/ru), `public/app.js` (sayt), `public/leads.js` (umumiy: holatlar, UTM manba, brauzerdagi demo CRM ombori `ld_leads_v1`), `public/art.js` (SVG bino va rejalar), `public/crm.html|js|css` (demo CRM, `/crm`).
- `api/lead.js` — forma → tekshirish (ism, +998 telefon, honeypot `website`, IP limit, 2 daqiqalik dublikat) → `ADMIN_CHAT_ID` ga xabar + holat tugmalari → `SHEETS_WEBHOOK_URL` (ixtiyoriy). Bot sozlangan-u, hech qayerga yetmasa 502.
- `api/bot.js` — holat tugmalari (`st:<status>:<id>`, faqat adminlar), `/start` → «Raqamni yuborish» → lid + mijozga avtomatik narxlar; boshqa savollar egasiga yetkaziladi. `api/setup.js` — webhook (`message`, `callback_query`), namunaviy lid, Sheets sinovi.
- Muhit o'zgaruvchilari: `TELEGRAM_BOT_TOKEN`, `ADMIN_CHAT_ID`, ixtiyoriy `SHEETS_WEBHOOK_URL` (yoki `LEAD_WEBHOOK_URL`). Tokensiz sayt demo rejimda ishlaydi.
- Lokal: `cd landing-demo && npm run dev` (Telegram'siz sinash — solar bilan bir xil `TELEGRAM_API_BASE=...`).
- Vercel loyihasi `bogzor-landing-demo` (prj_NS84ZOvEBFEq88GazqTdT4inoQjR): GitHub'ga ulangan, **Root Directory = `landing-demo`**, `main` ga push → avtomatik production deploy. Bot hali ulanmagan (demo rejim).
- Qo'lda deploy (**repo ildizidan**):
  ```bash
  VERCEL_ORG_ID=team_OGT8t80GjzAPVVWeb2m8Kghw VERCEL_PROJECT_ID=prj_NS84ZOvEBFEq88GazqTdT4inoQjR npx vercel deploy --prod --yes --token "$VERCEL_TOKEN"
  ```
