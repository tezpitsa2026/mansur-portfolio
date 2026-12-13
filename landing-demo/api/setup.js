import { tgCall, botToken, adminChatIds, webhookSecret, appUrl, escHtml } from "./_lib/telegram.js";
import { leadMessage, statusKeyboard, newLeadId, pushWebhook, getSite } from "./_lib/leads.js";

// Brauzerda bir marta oching: https://<sayt>/api/setup
// Botni ulaydi va egasiga namunaviy lid yuboradi (holat tugmalarini sinash uchun).
export default async function handler(req, res) {
  const url = appUrl(req);
  const site = getSite();
  const steps = [];
  const step = async (title, fn) => {
    try { const r = await fn(); steps.push({ ok: true, title, note: r || "" }); return true; }
    catch (e) { steps.push({ ok: false, title, note: e.message }); return false; }
  };

  if (!botToken()) {
    steps.push({ ok: false, title: "Bot tokeni (TELEGRAM_BOT_TOKEN)", note: "Vercel → Settings → Environment Variables bo'limiga qo'shilmagan yoki qo'shilgandan keyin Redeploy qilinmagan. Tokensiz ham sayt ishlaydi, lekin arizalar Telegram'ga kelmaydi." });
  } else {
    const tokenOk = await step("Bot tokeni to'g'ri", async () => "@" + (await tgCall("getMe")).username);
    if (tokenOk) {
      await step("Webhook (bot xabarlar va tugmalarga javob beradi)", () => tgCall("setWebhook", { url: url + "/api/bot", secret_token: webhookSecret(), allowed_updates: ["message", "callback_query"], drop_pending_updates: true }).then(() => url + "/api/bot"));
      await step("Menyu tugmasi «Sayt»", () => tgCall("setChatMenuButton", { menu_button: { type: "web_app", text: "Sayt", web_app: { url: url + "/" } } }).then(() => url));
      await step("Bot buyruqlari", async () => {
        await tgCall("setMyCommands", { commands: [{ command: "start", description: "Boshlash" }, { command: "id", description: "Telegram ID raqamim" }] });
        await tgCall("setMyCommands", { language_code: "ru", commands: [{ command: "start", description: "Начать" }, { command: "id", description: "Мой Telegram ID" }] });
        return "/start, /id";
      });
      await step("Bot tavsifi", async () => {
        await tgCall("setMyDescription", { description: `🏢 ${site.name}: narxlar, rejalar va bo'lib to'lash. «Start» ni bosing va raqamingizni yuboring — menejer bog'lanadi.` });
        await tgCall("setMyShortDescription", { short_description: `${site.name} — xonadonlar, narxlar, bo'lib to'lash` });
        return "";
      });
      const admins = adminChatIds();
      if (!admins.length) {
        steps.push({ ok: false, title: "Admin ID (ADMIN_CHAT_ID)", note: "Qo'shilmagan — arizalar sizga kelmaydi. Botga /id yozing, chiqqan raqamni Vercel'ga ADMIN_CHAT_ID nomi bilan qo'shing va Redeploy qiling." });
      } else {
        const sample = {
          id: "TEST" + newLeadId().slice(0, 2), name: "Namuna Mijoz", phone: "+998901234567", form: "quiz",
          answers: { rooms: "2 xonali", budget: "600–900 mln", payment: "Bo'lib to'lash", when: "1–3 oy ichida" },
          source: "instagram", campaign: "sinov", lang: "uz", createdAt: new Date().toISOString()
        };
        for (const chat_id of admins) {
          await step("Sizga namunaviy lid (ID " + chat_id + ")", async () => {
            await tgCall("sendMessage", { chat_id, text: "✅ Bot ulandi! Saytdan tushgan arizalar shu ko'rinishda keladi. Quyidagi tugmalarni bosib sinab ko'ring 👇" });
            await tgCall("sendMessage", { chat_id, text: leadMessage(sample), parse_mode: "HTML", reply_markup: statusKeyboard(sample.id), link_preview_options: { is_disabled: true } });
            return "Telegram'ni tekshiring";
          });
        }
      }
    }
  }

  if (process.env.SHEETS_WEBHOOK_URL || process.env.LEAD_WEBHOOK_URL) {
    await step("Google Sheets / CRM webhook", async () => {
      const r = await pushWebhook({ event: "test", id: "TEST", created_at: new Date().toISOString(), name: "Sinov", phone: "+998900000000", form: "Sozlash sinovi", source: "setup", campaign: "", details: "", status: "Sinov", lang: "uz" });
      if (!r.ok) throw new Error("Javob bermadi: " + (r.error || "status " + r.status));
      return "Jadvalda «Sinov» qatori paydo bo'lishi kerak";
    });
  } else {
    steps.push({ ok: true, title: "Google Sheets / CRM (ixtiyoriy)", note: "Ulanmagan. Ulash uchun SHEETS_WEBHOOK_URL qo'shing (qo'llanmaga qarang)." });
  }

  const allOk = steps.every(s => s.ok);
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.status(200).send(`<!DOCTYPE html><html lang="uz"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Bot sozlamasi</title>
<style>body{font-family:-apple-system,Segoe UI,Roboto,sans-serif;background:#f2f3f7;margin:0;padding:24px 16px;color:#0f1419}main{max-width:520px;margin:0 auto}h1{font-size:22px;margin:0 0 6px}p{color:#5b6270}.card{background:#fff;border-radius:16px;padding:6px 16px;box-shadow:0 4px 16px rgba(0,0,0,.06)}.row{display:flex;gap:12px;padding:12px 0}.row+.row{border-top:1px solid #eee}.ic{font-size:20px}.t{font-weight:600}.n{font-size:13px;color:#5b6270;word-break:break-all}.banner{margin:16px 0;padding:14px 16px;border-radius:14px;font-weight:600}.ok{background:#dcfce7;color:#166534}.bad{background:#fee2e2;color:#991b1b}</style></head>
<body><main><h1>🏢 Sayt va bot ulanishi</h1><p>Sayt: ${escHtml(url)}</p>
<div class="banner ${allOk ? "ok" : "bad"}">${allOk ? "✅ Hammasi tayyor! Saytdan ariza qoldirib ko'ring — u Telegram'ingizga keladi." : "⚠️ Ba'zi qadamlar bajarilmadi — quyidagi izohlarni o'qing, tuzatib, bu sahifani qayta oching."}</div>
<div class="card">${steps.map(s => `<div class="row"><div class="ic">${s.ok ? "✅" : "❌"}</div><div><div class="t">${escHtml(s.title)}</div>${s.note ? `<div class="n">${escHtml(s.note)}</div>` : ""}</div></div>`).join("")}</div>
</main></body></html>`);
}
