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
  const ru = /^(ru|be|uk|kk)/.test((msg.from && msg.from.language_code) || "");
  const text = String(msg.text || "");
  const openBtn = (label, path = "") => ({ inline_keyboard: [[{ text: label, web_app: { url: url + "/" + path } }]] });

  try {
    if (text.startsWith("/id")) {
      await tgCall("sendMessage", { chat_id: msg.chat.id, text: (ru ? "Ваш Telegram ID: " : "Sizning Telegram ID raqamingiz: ") + `<code>${msg.chat.id}</code>`, parse_mode: "HTML" });
    } else if (text.startsWith("/start")) {
      const name = (msg.from && msg.from.first_name) || "";
      await tgCall("sendMessage", {
        chat_id: msg.chat.id,
        parse_mode: "HTML",
        text: ru
          ? `☀️ Здравствуйте${name ? ", " + name : ""}!\n\nЗдесь вы можете выбрать солнечные панели, <b>рассчитать экономию</b> и оставить заявку на <b>бесплатную консультацию</b>.\n\nНажмите кнопку ниже 👇`
          : `☀️ Assalomu alaykum${name ? ", " + name : ""}!\n\nBu yerda quyosh panellarini tanlashingiz, <b>tejamni hisoblashingiz</b> va <b>bepul konsultatsiya</b>ga ariza qoldirishingiz mumkin.\n\nQuyidagi tugmani bosing 👇`,
        reply_markup: openBtn(ru ? "☀️ Открыть приложение" : "☀️ Ilovani ochish")
      });
    } else {
      await tgCall("sendMessage", {
        chat_id: msg.chat.id,
        text: ru ? "Спасибо за сообщение! Чтобы оформить заказ или заявку, откройте приложение 👇" : "Xabaringiz uchun rahmat! Buyurtma yoki ariza qoldirish uchun ilovani oching 👇",
        reply_markup: openBtn(ru ? "☀️ Открыть приложение" : "☀️ Ilovani ochish")
      });
    }
  } catch (e) {
    console.error("bot reply failed:", e.message);
  }
  return res.status(200).send("ok");
}
