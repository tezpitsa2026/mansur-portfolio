import { tgCall, botToken, adminChatIds, webhookSecret, appUrl, escHtml } from "./_lib/telegram.js";
import { STATUSES, STATUS_MARK, normPhone, newLeadId, notifyAdmins, pushWebhook, leadRow, getSite, rateLimited } from "./_lib/leads.js";

// Telegram webhook:
//  • mijoz: /start → salomlashish + «Raqamni yuborish» tugmasi → kontakt kelsa lid egasiga boradi, mijozga avtomatik javob
//  • mijozning boshqa savollari egasiga yetkaziladi
//  • admin: lid xabaridagi holat tugmalari (Bog'lanildi / Ko'rishga keladi / Shartnoma / Rad etdi)
const seen = new Set();
const FORMAT_ENTITIES = new Set(["bold", "italic", "underline", "strikethrough", "spoiler", "code", "pre", "text_link", "text_mention", "blockquote"]);

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(200).send("ok");
  if (!botToken() || req.headers["x-telegram-bot-api-secret-token"] !== webhookSecret()) return res.status(401).send("unauthorized");

  let update = req.body || {};
  if (typeof update === "string") { try { update = JSON.parse(update); } catch (e) { update = {}; } }
  if (update.update_id != null) {
    if (seen.has(update.update_id)) return res.status(200).send("ok");
    seen.add(update.update_id);
    if (seen.size > 500) seen.delete(seen.values().next().value);
  }

  try {
    if (update.callback_query) await onCallback(update.callback_query);
    else if (update.message) await onMessage(update.message, appUrl(req));
  } catch (e) {
    console.error("bot failed:", e.message);
  }
  return res.status(200).send("ok");
}

const isAdmin = (id) => adminChatIds().includes(String(id));

// Admin lid holatini o'zgartirdi
async function onCallback(cb) {
  const m = /^st:(\w+):([A-Z0-9]{3,12})$/.exec(cb.data || "");
  if (!m || !STATUSES[m[1]]) return tgCall("answerCallbackQuery", { callback_query_id: cb.id });
  if (!isAdmin(cb.from.id)) return tgCall("answerCallbackQuery", { callback_query_id: cb.id, text: "Ruxsat yo'q", show_alert: true });

  const [, st, id] = m;
  const msg = cb.message;
  const s = STATUSES[st];
  const time = new Date().toLocaleTimeString("ru-RU", { timeZone: "Asia/Tashkent", hour: "2-digit", minute: "2-digit" });
  const who = (cb.from.first_name || "Menejer").slice(0, 30);
  const newStatus = `${s.icon} ${s.label} — ${who}, ${time}`;

  if (msg && typeof msg.text === "string") {
    const cut = msg.text.lastIndexOf(STATUS_MARK);
    const base = cut >= 0 ? msg.text.slice(0, cut) : msg.text;
    // Formatlash (qalin matn, havolalar) saqlansin: faqat holat qatorigacha bo'lgan entity'larni qaytaramiz
    const entities = (msg.entities || []).filter(e => FORMAT_ENTITIES.has(e.type) && e.offset + e.length <= base.length);
    try {
      await tgCall("editMessageText", {
        chat_id: msg.chat.id, message_id: msg.message_id,
        text: base + STATUS_MARK + newStatus, entities,
        reply_markup: msg.reply_markup, link_preview_options: { is_disabled: true }
      });
    } catch (e) {
      if (!/not modified/i.test(e.message)) throw e;
    }
  }
  await tgCall("answerCallbackQuery", { callback_query_id: cb.id, text: `Holat: ${s.label}` });
  await pushWebhook({ event: "status", id, status: s.label, by: who, at: new Date().toISOString() });
}

async function onMessage(msg, url) {
  if (!msg.chat || msg.chat.type !== "private") return;
  const from = msg.from || {};
  const ru = /^(ru|be|uk|kk)/.test(from.language_code || "");
  const text = String(msg.text || "");
  const site = getSite();
  const contactKb = {
    keyboard: [[{ text: ru ? "📱 Отправить номер" : "📱 Raqamni yuborish", request_contact: true }]],
    resize_keyboard: true, one_time_keyboard: true,
    input_field_placeholder: ru ? "Нажмите кнопку ниже" : "Pastdagi tugmani bosing"
  };
  const send = (t, extra) => tgCall("sendMessage", Object.assign({ chat_id: msg.chat.id, text: t, parse_mode: "HTML", link_preview_options: { is_disabled: true } }, extra || {}));

  if (text.startsWith("/id")) {
    return send((ru ? "Ваш Telegram ID: " : "Sizning Telegram ID raqamingiz: ") + `<code>${msg.chat.id}</code>`);
  }

  if (text.startsWith("/start")) {
    const name = escHtml(from.first_name || "");
    return send(ru
      ? `🏢 Здравствуйте${name ? ", " + name : ""}! Это бот <b>${escHtml(site.name)}</b>.\n\nОтправьте номер кнопкой ниже — менеджер пришлёт <b>прайс-лист</b> и ответит на вопросы.\n\n🌐 Сайт: ${escHtml(url)}`
      : `🏢 Assalomu alaykum${name ? ", " + name : ""}! Bu <b>${escHtml(site.name)}</b> boti.\n\nPastdagi tugma orqali raqamingizni yuboring — menejer <b>narxlar ro'yxatini</b> yuboradi va savollaringizga javob beradi.\n\n🌐 Sayt: ${escHtml(url)}`,
    { reply_markup: contactKb });
  }

  // Mijoz o'z raqamini yubordi → lid
  if (msg.contact) {
    const c = msg.contact;
    const phone = normPhone(c.phone_number);
    if (!c.user_id || c.user_id !== from.id || !phone) {
      return send(ru ? "Пожалуйста, отправьте <b>свой</b> номер кнопкой ниже." : "Iltimos, pastdagi tugma orqali <b>o'zingizning</b> raqamingizni yuboring.", { reply_markup: contactKb });
    }
    if (rateLimited("tg:" + from.id, 3, 600000)) {
      return send(ru ? "Заявка уже принята, менеджер скоро свяжется 🙏" : "Arizangiz allaqachon qabul qilingan, menejer tez orada bog'lanadi 🙏", { reply_markup: { remove_keyboard: true } });
    }
    const lead = {
      id: newLeadId(), name: [c.first_name, c.last_name].filter(Boolean).join(" ").slice(0, 60) || "Mijoz", phone,
      form: "telegram-bot", answers: {}, source: "telegram-bot", campaign: "", lang: ru ? "ru" : "uz",
      tgUserId: from.id, username: from.username || "", createdAt: new Date().toISOString()
    };
    await Promise.all([notifyAdmins(lead), pushWebhook(leadRow(lead))]);
    const price = Math.round(site.pricePerM2 / 1e5) / 10;
    const rows = site.layouts.map(l => {
      const mln = String(Math.round(l.area * site.pricePerM2 / 1e6)).replace(/\B(?=(\d{3})+(?!\d))/g, " ");
      return ru ? `• ${l.rooms}-комн., ${String(l.area).replace(".", ",")} м² — от ${mln} млн сум` : `• ${l.rooms} xonali, ${String(l.area).replace(".", ",")} m² — ${mln} mln so'mdan`;
    }).join("\n");
    return send(ru
      ? `✅ Спасибо! Заявка <b>#${lead.id}</b> принята, менеджер свяжется в течение 15 минут (в рабочее время).\n\n<b>Цены (ориентир):</b>\n${rows}\n\n1 м² — от ${String(price).replace(".", ",")} млн сум. Рассрочка до 36 месяцев без процентов.`
      : `✅ Rahmat! <b>#${lead.id}</b> arizangiz qabul qilindi, menejer 15 daqiqa ichida bog'lanadi (ish vaqtida).\n\n<b>Narxlar (taxminiy):</b>\n${rows}\n\n1 m² — ${String(price).replace(".", ",")} mln so'mdan. 36 oygacha foizsiz bo'lib to'lash.`,
    { reply_markup: { remove_keyboard: true } });
  }

  // Boshqa matn: egasiga yetkazamiz va mijozdan raqam so'raymiz
  if (text && !isAdmin(from.id)) {
    if (!rateLimited("q:" + from.id, 10, 3600000)) {
      const who = `<a href="tg://user?id=${Number(from.id)}">${escHtml(from.first_name || "Mijoz")}</a>${from.username ? " (@" + escHtml(from.username) + ")" : ""}`;
      for (const chat_id of adminChatIds()) {
        await tgCall("sendMessage", { chat_id, parse_mode: "HTML", text: `💬 <b>Botga savol</b>\n👤 ${who}\n\n${escHtml(text.slice(0, 1500))}` }).catch(e => console.error("forward failed:", e.message));
      }
    }
    return send(ru
      ? "Спасибо, вопрос передан менеджеру 🙌 Чтобы он мог перезвонить, отправьте номер кнопкой ниже."
      : "Rahmat, savolingiz menejerga yetkazildi 🙌 U sizga qo'ng'iroq qilishi uchun pastdagi tugma orqali raqamingizni yuboring.",
    { reply_markup: contactKb });
  }

  if (isAdmin(from.id)) {
    return send("Siz adminsiz: saytdan tushgan lidlar shu yerga keladi. Holatni xabar ostidagi tugmalar bilan belgilang.");
  }
}
