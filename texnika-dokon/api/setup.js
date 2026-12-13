import { tgCall, botToken, adminChatIds, webhookSecret, appUrl, escHtml } from "./_lib/telegram.js";
import { aiReady, aiSelfTest } from "./_lib/ai.js";

// Brauzerda bir marta oching: https://<sayt>/api/setup
// Botni mini app'ga avtomatik ulaydi va natijani ko'rsatadi.
export default async function handler(req, res) {
  const url = appUrl(req);
  const steps = [];
  const step = async (title, fn) => {
    try { const r = await fn(); steps.push({ ok: true, title, note: r || "" }); return true; }
    catch (e) { steps.push({ ok: false, title, note: e.message }); return false; }
  };

  if (!botToken()) {
    steps.push({ ok: false, title: "Bot tokeni (TELEGRAM_BOT_TOKEN)", note: "Vercel → Settings → Environment Variables bo'limiga qo'shilmagan yoki qo'shilgandan keyin Redeploy qilinmagan." });
  } else {
    let me = null;
    const tokenOk = await step("Bot tokeni to'g'ri", async () => { me = await tgCall("getMe"); return "@" + me.username; });
    if (tokenOk) {
      await step("Webhook (bot /start ga javob beradi)", () => tgCall("setWebhook", { url: url + "/api/bot", secret_token: webhookSecret(), allowed_updates: ["message"], drop_pending_updates: true }).then(() => url + "/api/bot"));
      await step("Menyu tugmasi «Do'kon» → mini app", () => tgCall("setChatMenuButton", { menu_button: { type: "web_app", text: "Do'kon", web_app: { url: url + "/" } } }).then(() => url));
      await step("Bot buyruqlari", async () => {
        await tgCall("setMyCommands", { commands: [{ command: "start", description: "Boshidan boshlash" }, { command: "id", description: "Telegram ID raqamim" }] });
        await tgCall("setMyCommands", { language_code: "ru", commands: [{ command: "start", description: "Начать сначала" }, { command: "id", description: "Мой Telegram ID" }] });
        return "/start, /id";
      });
      await step("Bot tavsifi", async () => {
        await tgCall("setMyDescription", { description: "📺 Maishiy texnika do'koni: televizor, muzlatkich, kir yuvish mashinasi, changyutgich va boshqalar. Naqd, karta yoki muddatli to'lov.\n\n🤖 Savolingizni yozing — AI-maslahatchi texnika tanlashga yordam beradi. Yoki «Do'kon» tugmasini bosing." });
        await tgCall("setMyShortDescription", { short_description: "Maishiy texnika — muddatli to'lov va yetkazib berish" });
        return "";
      });
      if (!aiReady()) {
        steps.push({ ok: true, title: "AI-sotuvchi o'chiq", note: "Yoqish uchun Vercel'ga ANTHROPIC_API_KEY qo'shing va Redeploy qiling. Usiz ham do'kon to'liq ishlaydi." });
      } else {
        await step("AI-sotuvchi (Claude) — sinov savoli", async () => {
          const t = await aiSelfTest();
          return `Ishlayapti · ${t.model} · javob: «${t.preview}»${t.minimal ? " (oddiy rejim)" : ""}`;
        });
      }
      const admins = adminChatIds();
      if (!admins.length) {
        steps.push({ ok: false, title: "Admin ID (ADMIN_CHAT_ID)", note: "Qo'shilmagan — buyurtmalar sizga kelmaydi. Botga /id yozing, chiqqan raqamni Vercel'ga ADMIN_CHAT_ID nomi bilan qo'shing va Redeploy qiling." });
      } else {
        for (const chat_id of admins) {
          await step("Sizga sinov xabari (ID " + chat_id + ")", () => tgCall("sendMessage", { chat_id, text: "✅ Bot mini app'ga muvaffaqiyatli ulandi! Buyurtma va arizalar shu yerga keladi." }).then(() => "Telegram'ni tekshiring"));
        }
      }
    }
  }

  const allOk = steps.every(s => s.ok);
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.status(200).send(`<!DOCTYPE html><html lang="uz"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Bot sozlamasi</title>
<style>body{font-family:-apple-system,Segoe UI,Roboto,sans-serif;background:#f2f3f7;margin:0;padding:24px 16px;color:#0f1419}main{max-width:520px;margin:0 auto}h1{font-size:22px;margin:0 0 6px}p{color:#5b6270}.card{background:#fff;border-radius:16px;padding:6px 16px;box-shadow:0 4px 16px rgba(0,0,0,.06)}.row{display:flex;gap:12px;padding:12px 0}.row+.row{border-top:1px solid #eee}.ic{font-size:20px}.t{font-weight:600}.n{font-size:13px;color:#5b6270;word-break:break-all}.banner{margin:16px 0;padding:14px 16px;border-radius:14px;font-weight:600}.ok{background:#dcfce7;color:#166534}.bad{background:#fee2e2;color:#991b1b}</style></head>
<body><main><h1>📺 Bot va mini app ulanishi</h1><p>Sayt: ${escHtml(url)}</p>
<div class="banner ${allOk ? "ok" : "bad"}">${allOk ? "✅ Hammasi tayyor! Botingizni Telegram'da oching va «Do'kon» tugmasini bosing." : "⚠️ Ba'zi qadamlar bajarilmadi — quyidagi izohlarni o'qing, tuzatib, bu sahifani qayta oching."}</div>
<div class="card">${steps.map(s => `<div class="row"><div class="ic">${s.ok ? "✅" : "❌"}</div><div><div class="t">${escHtml(s.title)}</div>${s.note ? `<div class="n">${escHtml(s.note)}</div>` : ""}</div></div>`).join("")}</div>
</main></body></html>`);
}
