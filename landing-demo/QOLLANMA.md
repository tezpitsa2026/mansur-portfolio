# Landing sahifa + lidlar (demo) — qo'llanma

Turar-joy majmuasi uchun namunaviy sayt: rejalar, bo'lib to'lash kalkulyatori, kviz (test) va ariza formalari.
Har bir ariza (lid) **egasining Telegram'iga** holat tugmalari bilan keladi va xohlasa **Google Sheets** (yoki boshqa CRM) ga yoziladi.

## Nima qayerda

| Fayl | Nima |
|---|---|
| `public/config.js` | Kompaniya nomi, telefon, manzil, 1 m² narxi, bo'lib to'lash shartlari, xonadon rejalari |
| `public/texts.js` | Saytdagi barcha matnlar (o'zbekcha va ruscha) |
| `public/app.js` | Sayt: kalkulyator, kviz, formalar, telefon maskasi |
| `public/crm.html`, `crm.js` | Demo CRM (`/crm`): arizalar, holatlar, manbalar statistikasi, Excel (CSV) |
| `api/lead.js` | Formalardan arizani qabul qiladi → Telegram + Google Sheets |
| `api/bot.js` | Bot: holat tugmalari, mijoz raqamini yuborsa lid, savollarni egasiga yetkazish |
| `api/setup.js` | `/api/setup` — botni bir bosishda sozlaydi va namunaviy lid yuboradi |

## Ishga tushirish

1. Vercel → Settings → Environment Variables:
   - `TELEGRAM_BOT_TOKEN` — @BotFather bergan token (maxfiy, o'zingiz kiritasiz)
   - `ADMIN_CHAT_ID` — arizalar keladigan Telegram ID (bir nechta bo'lsa vergul bilan). Botga `/id` yozsangiz ko'rsatadi.
   - `SHEETS_WEBHOOK_URL` — ixtiyoriy, Google Sheets uchun (pastga qarang)
2. Redeploy qiling.
3. Brauzerda `https://<sayt>/api/setup` ni oching — hammasi ✅ bo'lsa, Telegram'ingizga namunaviy lid keladi.
4. `public/config.js` dagi `botUsername` ga bot nomini yozsangiz, saytda «Telegram orqali» tugmalari paydo bo'ladi.

Tokensiz ham sayt ishlaydi (demo rejim): arizalar faqat brauzerdagi demo CRM'da ko'rinadi.

## Reklama manbasini kuzatish (UTM)

Reklama havolasiga belgi qo'shing — CRM va Telegram xabarida lid qayerdan kelgani ko'rinadi:

```
https://<sayt>/?utm_source=instagram&utm_campaign=reels_dekabr
https://<sayt>/?utm_source=olx
```

## Google Sheets'ga ulash (5 daqiqa)

1. Yangi Google Sheets jadval oching.
2. **Kengaytmalar → Apps Script** ni bosing, bor kodni o'chirib, quyidagini qo'ying:

```js
const SHEET = "Lidlar";
function doPost(e) {
  const d = JSON.parse(e.postData.contents);
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sh = ss.getSheetByName(SHEET) || ss.insertSheet(SHEET);
  if (sh.getLastRow() === 0) sh.appendRow(["ID", "Sana", "Ism", "Telefon", "Forma", "Manba", "Kampaniya", "Ma'lumot", "Holat", "Kim o'zgartirdi"]);
  // "=" , "+", "-", "@" bilan boshlangan matn formula bo'lib qolmasligi uchun
  const safe = (v) => { v = String(v == null ? "" : v); return /^[=+\-@]/.test(v) ? "'" + v : v; };
  if (d.event === "status") {
    const n = Math.max(sh.getLastRow() - 1, 1);
    const ids = sh.getRange(2, 1, n, 1).getValues().map(r => String(r[0]));
    const i = ids.indexOf(String(d.id));
    if (i >= 0) { sh.getRange(i + 2, 9).setValue(safe(d.status)); sh.getRange(i + 2, 10).setValue(safe(d.by)); }
  } else {
    sh.appendRow([safe(d.id), new Date(d.created_at), safe(d.name), safe(d.phone), safe(d.form), safe(d.source), safe(d.campaign), safe(d.details), safe(d.status), ""]);
  }
  return ContentService.createTextOutput("ok");
}
```

3. **Deploy → New deployment → Web app**: «Execute as: Me», «Who has access: Anyone» → **Deploy**, ruxsat bering.
4. Chiqqan `https://script.google.com/macros/s/.../exec` havolani Vercel'ga `SHEETS_WEBHOOK_URL` nomi bilan qo'shing va Redeploy qiling.
5. `/api/setup` ni oching — jadvalda «Sinov» qatori paydo bo'ladi. Telegram'da holat tugmasi bosilsa, jadvaldagi «Holat» ham yangilanadi.

**amoCRM / Bitrix24:** `SHEETS_WEBHOOK_URL` o'rniga Make.com yoki n8n webhook havolasini qo'ying — u yerdan lid CRM'ga «Yangi bitim» sifatida o'tkaziladi.

## Lokal sinash

```bash
cd landing-demo
npm run dev   # http://localhost:3000
# Telegram'siz: TELEGRAM_API_BASE=http://localhost:3999 TELEGRAM_BOT_TOKEN=123:TEST ADMIN_CHAT_ID=111 npm run dev
```
