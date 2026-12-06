# CLAUDE.md

Repo egasi dasturchi emas — javoblarni o'zbek tilida, oddiy so'zlar bilan va qadamma-qadam yozing.

## Loyihalar

| Papka | Nima | Vercel loyiha nomi | Production manzil |
|---|---|---|---|
| `solar-mini-app/` | Quyosh paneli Telegram Mini App (sotuv + o'rnatish) | `solar-mini-app` | https://solar-mini-app.vercel.app |
| `telefon-dokon/` | Telefon do'kon DEMO: oldi-sotdi, IMEI (kamera bilan skaner), mijozlar, oylik hisobot | `telefon-dokon-demo` | https://telefon-dokon-demo.vercel.app (deploy qilingach) |
| `index.html` (ildiz) | Restoran mini app portfolio sahifasi | — | — |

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
- Deploy (**`telefon-dokon/` papkasi ichidan**, Vercel loyihasi `telefon-dokon-demo` ga bog'langan; `.vercel/` gitga kirmaydi):
  ```bash
  cd telefon-dokon
  npx vercel deploy --prod --yes --token "$VERCEL_TOKEN"
  ```
  Yo'q bo'lsa avval: `npx vercel link --yes --project telefon-dokon-demo --token "$VERCEL_TOKEN"`.
