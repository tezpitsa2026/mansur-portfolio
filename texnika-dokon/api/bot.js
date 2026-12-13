import { tgCall, botToken, webhookSecret, appUrl } from "./_lib/telegram.js";

// Telegram webhook: /start, /id va boshqa xabarlarga javob
export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(200).send("ok");
  if (!botToken() || req.headers["x-telegram-bot-api-secret-token"] !== webhookSecret()) return res.status(401).send("unauthorized");
  let update = req.body || {};
  if (typeof update === "string") { try { update = JSON.parse(update); } catch (e) { update = {}; } }
  const msg = update.message;
  if (!msg || !msg.chat || msg.chat.type !== "private") return res.status(200).send("ok");

  const url = appUrl(req);
  const text = String(msg.text || "");
  const openBtn = { inline_keyboard: [[{ text: "🛒 Do'konni ochish", web_app: { url: url + "/" } }]] };
  try {
    if (text.startsWith("/id")) {
      await tgCall("sendMessage", { chat_id: msg.chat.id, text: `Sizning Telegram ID raqamingiz: <code>${msg.chat.id}</code>`, parse_mode: "HTML" });
    } else if (text.startsWith("/start")) {
      const name = (msg.from && msg.from.first_name) || "";
      await tgCall("sendMessage", {
        chat_id: msg.chat.id, parse_mode: "HTML", reply_markup: openBtn,
        text: `📺 Assalomu alaykum${name ? ", " + name : ""}!\n\nTelevizor, muzlatkich, kir yuvish mashinasi, changyutgich va boshqa maishiy texnika — <b>rasmiy kafolat</b> bilan.\n\n✅ Naqd, karta yoki <b>muddatli to'lov</b> (3–24 oy)\n🚚 Toshkent bo'ylab yetkazib berish\n\nQuyidagi tugmani bosing 👇`
      });
    } else {
      await tgCall("sendMessage", { chat_id: msg.chat.id, text: "Texnika tanlash va buyurtma berish uchun do'konni oching 👇", reply_markup: openBtn });
    }
  } catch (e) { console.error("bot reply failed:", e.message); }
  return res.status(200).send("ok");
}
