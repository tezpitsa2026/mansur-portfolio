# CLAUDE.md

Repo egasi dasturchi emas — javoblarni o'zbek tilida, oddiy so'zlar bilan va qadamma-qadam yozing.

## Loyihalar

| Papka | Nima | Vercel loyiha nomi | Production manzil |
|---|---|---|---|
| `solar-mini-app/` | Quyosh paneli Telegram Mini App (sotuv + o'rnatish) | `solar-mini-app` | https://solar-mini-app.vercel.app |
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
2. `solar-mini-app/` papkasidan production'ga deploy:
   ```bash
   cd solar-mini-app
   npx vercel deploy --prod --yes --token "$VERCEL_TOKEN"
   ```
   - Vercel loyiha nomi: **`solar-mini-app`** (papka nomidan olinadi; `.vercel/` papkasi gitga kirmaydi).
   - Cloud sessiyada token tarmoq proksisi orqali `api.vercel.com` ga avtomatik qo'shiladi; `--token` ga `-` belgisiz istalgan placeholder bering (masalan `proxyinjectedplaceholder`).
3. Natijada chiqqan `Production URL` ni egasiga yozing.
4. Bot sozlamalari o'zgargan bo'lsa yoki yangi domen bo'lsa — `https://solar-mini-app.vercel.app/api/setup` ni ochish kifoya.
5. Vercel loyihasida **Deployment Protection → Vercel Authentication** o'chiq bo'lishi kerak, aks holda Telegram foydalanuvchilari saytni ocholmaydi.
6. O'zgarishlarni git'ga commit qilib, ishchi branch'ga push qiling.
