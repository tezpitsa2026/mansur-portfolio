import { tgCall, botToken, webhookSecret, appUrl } from "./_lib/telegram.js";
import { aiReady, aiReply, resetChat, toTelegramHtml } from "./_lib/ai.js";

// Telegram webhook: /start, /id; boshqa xabarlarga AI-sotuvchi javob beradi (ANTHROPIC_API_KEY bo'lsa)
const seen = new Set(); // Telegram bir xabarni qayta yuborsa, ikki marta javob bermaslik uchun

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(200).send("ok");
  if (!botToken() || req.headers["x-telegram-bot-api-secret-token"] !== webhookSecret()) return res.status(401).send("unauthorized");
  let update = req.body || {};
  if (typeof update === "string") { try { update = JSON.parse(update); } catch (e) { update = {}; } }
  const msg = update.message;
  if (!msg || !msg.chat || msg.chat.type !== "private") return res.status(200).send("ok");
  if (seen.has(update.update_id)) return res.status(200).send("ok");
  seen.add(update.update_id);
  if (seen.size > 5000) seen.delete(seen.values().next().value);

  const chatId = msg.chat.id;
  const url = appUrl(req);
  const text = String(msg.text || "").trim();
  const openBtn = { inline_keyboard: [[{ text: "🛒 Do'konni ochish", web_app: { url: url + "/" } }]] };
  try {
    if (text.startsWith("/id")) {
      await tgCall("sendMessage", { chat_id: chatId, text: `Sizning Telegram ID raqamingiz: <code>${chatId}</code>`, parse_mode: "HTML" });
    } else if (text.startsWith("/start")) {
      resetChat(chatId);
      const name = (msg.from && msg.from.first_name) || "";
      await tgCall("sendMessage", {
        chat_id: chatId, parse_mode: "HTML", reply_markup: openBtn,
        text: `📺 Assalomu alaykum${name ? ", " + name : ""}!\n\nTelevizor, muzlatkich, kir yuvish mashinasi, changyutgich va boshqa maishiy texnika — <b>rasmiy kafolat</b> bilan.\n\n✅ Naqd, karta yoki <b>muddatli to'lov</b> (3–24 oy)\n🚚 Toshkent bo'ylab yetkazib berish\n\n` +
          (aiReady() ? `🤖 Savolingiz bo'lsa, shu yerga yozing — <b>AI-maslahatchi</b> texnika tanlashga yordam beradi va buyurtmani rasmiylashtiradi.\nMasalan: <i>«3 xonali uyga 7 mln gacha muzlatkich kerak»</i>\n\nYoki do'konni oching 👇` : `Quyidagi tugmani bosing 👇`)
      });
    } else if (aiReady() && (text || msg.contact)) {
      const question = msg.contact ? `Mening telefon raqamim: +${String(msg.contact.phone_number || "").replace(/\D/g, "")}` : text;
      await answerWithAi(chatId, msg.from, question, openBtn);
    } else {
      await tgCall("sendMessage", { chat_id: chatId, text: "Texnika tanlash va buyurtma berish uchun do'konni oching 👇", reply_markup: openBtn });
    }
  } catch (e) { console.error("bot reply failed:", e.message); }
  return res.status(200).send("ok");
}

async function answerWithAi(chatId, from, question, openBtn) {
  const typing = () => tgCall("sendChatAction", { chat_id: chatId, action: "typing" }).catch(() => {});
  typing();
  const timer = setInterval(typing, 4500);
  let reply;
  try {
    reply = await aiReply(chatId, from || null, question);
  } catch (e) {
    clearInterval(timer);
    await tgCall("sendMessage", { chat_id: chatId, text: "Kechirasiz, hozir javob bera olmadim. Birozdan keyin qayta yozing yoki do'konni oching 👇", reply_markup: openBtn });
    return;
  }
  clearInterval(timer);
  for (const part of split(reply, 3800)) {
    try {
      await tgCall("sendMessage", { chat_id: chatId, text: toTelegramHtml(part), parse_mode: "HTML", link_preview_options: { is_disabled: true } });
    } catch (e) {
      await tgCall("sendMessage", { chat_id: chatId, text: part.replace(/\*\*/g, "") }); // HTML xato bo'lsa — oddiy matn
    }
  }
}

function split(text, max) {
  const parts = [];
  let rest = text;
  while (rest.length > max) {
    let cut = rest.lastIndexOf("\n", max);
    if (cut < max / 2) cut = max;
    parts.push(rest.slice(0, cut));
    rest = rest.slice(cut).trimStart();
  }
  if (rest) parts.push(rest);
  return parts;
}
