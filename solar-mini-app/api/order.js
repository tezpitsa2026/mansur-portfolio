import crypto from "node:crypto";
import { tgCall, botToken, adminChatIds, verifyInitData, escHtml } from "./_lib/telegram.js";

const money = (n) => Math.round(Number(n) || 0).toLocaleString("ru-RU").replace(/ /g, " ") + " so'm";
const str = (v, max) => String(v == null ? "" : v).trim().slice(0, max);

export default async function handler(req, res) {
  if (req.method !== "POST") { res.setHeader("Allow", "POST"); return res.status(405).json({ ok: false, error: "Method not allowed" }); }

  if (!botToken() || !adminChatIds().length) {
    return res.status(503).json({ ok: false, error: "Bot is not configured (TELEGRAM_BOT_TOKEN / ADMIN_CHAT_ID)" });
  }

  let b = req.body;
  if (typeof b === "string") { try { b = JSON.parse(b); } catch (e) { b = null; } }
  if (!b || typeof b !== "object") return res.status(400).json({ ok: false, error: "Bad request" });

  const type = b.type === "order" ? "order" : "lead";
  const name = str(b.name, 80);
  const phone = str(b.phone, 20);
  if (name.length < 2 || !/^\+998\d{9}$/.test(phone)) return res.status(400).json({ ok: false, error: "Invalid name or phone" });

  // Mini App ichidan kelgan bo'lsa — imzoni tekshiramiz
  let tgUser = null, verified = false;
  if (b.initData) {
    const v = verifyInitData(String(b.initData));
    if (!v) return res.status(401).json({ ok: false, error: "Invalid Telegram signature" });
    tgUser = v.user; verified = true;
  }

  const id = crypto.randomBytes(3).toString("hex").toUpperCase();
  const lines = [];
  if (type === "order") {
    const items = Array.isArray(b.items) ? b.items.slice(0, 50) : [];
    if (!items.length) return res.status(400).json({ ok: false, error: "Cart is empty" });
    lines.push(`🛒 <b>Yangi buyurtma #${id}</b>`, "");
    let total = 0;
    items.forEach((it, i) => {
      const qty = Math.max(1, Math.min(99, parseInt(it.qty, 10) || 1));
      const price = Math.max(0, Number(it.price) || 0);
      total += qty * price;
      lines.push(`${i + 1}. ${escHtml(str(it.name, 120))} — ${qty} × ${money(price)}`);
    });
    lines.push(`💰 <b>Jami: ${money(total)}</b>`, "");
  } else {
    lines.push(`📝 <b>Yangi ariza (konsultatsiya) #${id}</b>`, "");
    if (b.objType) lines.push(`🏠 Obyekt: ${escHtml(str(b.objType, 40))}`);
    const c = b.calc;
    if (c && typeof c === "object") {
      lines.push("", "📊 <b>Kalkulyator natijasi:</b>",
        `• Sarf: ${Math.round(+c.kwh || 0)} kVt·soat/oy (${c.type === "business" ? "biznes" : "uy"})`,
        `• Tizim: ${+c.kw || 0} kVt, ${Math.round(+c.panels || 0)} ta panel${+c.battery ? `, akkumulyator ${+c.battery} kVt·soat` : ""}`,
        `• Taxminiy narx: ${money(c.cost)}`,
        `• Oylik tejam: ${money(c.saveM)}, o'zini oqlash ~${+c.payback || 0} yil`);
    }
    lines.push("");
  }

  lines.push(`👤 Ism: ${escHtml(name)}`, `📞 Telefon: ${escHtml(phone)}`);
  if (b.region) lines.push(`📍 Viloyat: ${escHtml(str(b.region, 60))}`);
  if (b.address) lines.push(`🏡 Manzil: ${escHtml(str(b.address, 200))}`);
  if (type === "order") lines.push(`🔧 O'rnatish kerak: ${b.install ? "Ha" : "Yo'q"}`);
  if (b.comment) lines.push(`💬 Izoh: ${escHtml(str(b.comment, 500))}`);
  lines.push("");
  if (tgUser) {
    const tn = [tgUser.first_name, tgUser.last_name].filter(Boolean).join(" ");
    lines.push(`✈️ Telegram: <a href="tg://user?id=${tgUser.id}">${escHtml(tn || tgUser.id)}</a>${tgUser.username ? " @" + escHtml(tgUser.username) : ""}`);
  } else {
    lines.push("🌐 Brauzer orqali yuborildi (Telegram tashqarisidan)");
  }
  lines.push(`🌍 Til: ${b.lang === "ru" ? "rus" : "o'zbek"}`);

  try {
    const results = await Promise.allSettled(adminChatIds().map(chat_id =>
      tgCall("sendMessage", { chat_id, text: lines.join("\n"), parse_mode: "HTML", link_preview_options: { is_disabled: true } })));
    if (!results.some(r => r.status === "fulfilled")) throw results[0].reason;
  } catch (e) {
    console.error("sendMessage to admin failed:", e.message);
    return res.status(502).json({ ok: false, error: "Could not deliver" });
  }

  // Mijozga tasdiq xabari (xato bo'lsa — e'tiborsiz qoldiramiz)
  if (verified && tgUser && tgUser.id) {
    const ru = b.lang === "ru";
    const text = type === "order"
      ? (ru ? `✅ Ваш заказ <b>#${id}</b> принят!\nМенеджер скоро свяжется с вами по номеру ${escHtml(phone)}.` : `✅ Buyurtmangiz <b>#${id}</b> qabul qilindi!\nMenejerimiz tez orada ${escHtml(phone)} raqami orqali bog'lanadi.`)
      : (ru ? `✅ Заявка <b>#${id}</b> принята!\nИнженер перезвонит вам в рабочее время.` : `✅ Arizangiz <b>#${id}</b> qabul qilindi!\nMuhandisimiz ish vaqtida qo'ng'iroq qiladi.`);
    try { await tgCall("sendMessage", { chat_id: tgUser.id, text, parse_mode: "HTML" }); } catch (e) { /* ignore */ }
  }

  return res.status(200).json({ ok: true, id });
}
