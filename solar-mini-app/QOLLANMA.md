# Mini app'ni botga ulash — qadamma-qadam qo'llanma

Sayt manzili: **https://solar-mini-app.vercel.app**

Hammasi 5 qadam, taxminan 10 daqiqa. Kompyuter yoki telefon brauzeridan bajarsa bo'ladi.

---

## 1-qadam. Saytni hamma uchun ochiq qilish

Vercel yangi saytni standart holda faqat sizga ko'rinadigan qilib qo'yadi. Mijozlar ocha olishi uchun:

1. **vercel.com** ga kiring.
2. **solar-mini-app** loyihasini bosing.
3. Yuqoridagi menyudan **Settings** ni bosing.
4. Chap tomonda **Deployment Protection** ni tanlang.
5. **Vercel Authentication** yonidagi tugmani **o'chiring** (kulrang holatga keltiring).
6. **Save** tugmasini bosing.

## 2-qadam. Telegram ID raqamingizni bilish

1. Telegram'da **@userinfobot** ni qidirib oching va **Start** ni bosing.
2. U yozgan `Id: 123456789` dagi raqamni eslab qoling. Buyurtmalar shu raqamga keladi.
3. O'zingiz yaratgan botni oching va **Start** ni bosing. Bunday qilmasangiz, bot sizga xabar yubora olmaydi.

## 3-qadam. Bot tokeni va ID ni Vercel'ga qo'shish

1. Vercel'da **solar-mini-app** loyihasida **Settings → Environment Variables** ga kiring.
2. Birinchi o'zgaruvchini qo'shing:
   - **Key:** `TELEGRAM_BOT_TOKEN`
   - **Value:** @BotFather bergan token, masalan `7123456789:AAH...`
   - **Environments:** hammasiga belgi qo'yilgan bo'lsin (Production albatta)
   - **Save** ni bosing.
3. Ikkinchi o'zgaruvchini qo'shing:
   - **Key:** `ADMIN_CHAT_ID`
   - **Value:** 2-qadamdagi raqamingiz, masalan `123456789`
   - **Save** ni bosing.

> Tokenni hech kimga, jumladan chatga ham yubormang. U faqat shu yerda turadi.

## 4-qadam. Saytni qayta ishga tushirish (Redeploy)

Yangi sozlamalar faqat qayta ishga tushirilgandan keyin ishlaydi.

1. Loyihada yuqoridagi **Deployments** bo'limini bosing.
2. Eng yuqoridagi qatorning o'ng tomonidagi **⋯** (uch nuqta) ni bosing.
3. **Redeploy** ni tanlang, so'ng yana **Redeploy** ni bosing.
4. Holati **Ready** bo'lishini kuting (1 daqiqacha).

Yoki shunchaki Claude'ga "**tayyor, qayta deploy qil**" deb yozing.

## 5-qadam. Botni mini app'ga avtomatik ulash

Brauzerda shu manzilni oching:

**https://solar-mini-app.vercel.app/api/setup**

- Hamma qatorda ✅ chiqsa, bot ulandi. Telegram'ingizga "✅ Bot mini app'ga muvaffaqiyatli ulandi!" degan xabar keladi.
- ❌ chiqsa, uning tagidagi izohda nima tuzatish kerakligi yozilgan. Tuzatgach, 4-qadamni takrorlang va sahifani qayta oching.

Bu sahifa botga quyidagilarni avtomatik o'rnatadi:
- xabar yozish maydoni yonida **"Ochish"** tugmasi chiqadi;
- `/start` yozilsa, bot salomlashib, **"☀️ Ilovani ochish"** tugmasini yuboradi;
- `/id` buyrug'i qo'shiladi;
- bot tavsifi yoziladi.

---

## Tekshirish

1. Botingizni oching va `/start` deb yozing.
2. **☀️ Ilovani ochish** tugmasini bosing.
3. Mini app'da biror mahsulotni savatga qo'shing va buyurtma bering.
4. Bir necha soniyada buyurtma Telegram'ingizga xabar bo'lib keladi.

## Qo'shimcha (ixtiyoriy): bot profilida "Open" tugmasi

Bu bot profilida katta "Open App" tugmasini chiqaradi:

1. **@BotFather** ga `/mybots` deb yozing va botingizni tanlang.
2. **Bot Settings → Configure Mini App → Enable Mini App** ni bosing.
3. Manzilni yuboring: `https://solar-mini-app.vercel.app`

## Ma'lumotlarni almashtirish

Kompaniya nomi, telefon, manzil, mahsulotlar, narxlar va rasmlar hozircha **namunaviy**. Haqiqiy ma'lumotlarni Claude'ga oddiy matn qilib yozing, u almashtirib qayta deploy qiladi.
