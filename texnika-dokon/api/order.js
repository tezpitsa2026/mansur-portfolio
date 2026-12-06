import crypto from "node:crypto";
import { tgCall, botToken, adminChatIds, verifyInitData, escHtml } from "./_lib/telegram.js";

const money = (n) => Math.round(Number(n) || 0).toLocaleString("ru-RU").replace(/\s/g, " ") + " so'm";
const str = (v, max) => String(v == null ? "" : v).trim().slice(0, max);

export default async function handler(req, res) {
  if (req.method !== "POST") { res.setHeader("Allow", "POST"); return res.status(405).json({ ok: false, error: "Method not allowed" }); }
  if (!botToken() || !adminChatIds().length) return res.status(503).json({ ok: false, error: "Bot is not configured (TELEGRAM_BOT_TOKEN / ADMIN_CHAT_ID)" });
  let b = req.body;
  if (typeof b === "string") { try { b = JSON.parse(b); } catch (e) { b = null; } }
  if (!b || typeof b !== "object") return res.status(400).json({ ok: false, error: "Bad request" });

  const name = str(b.name, 80), phone = str(b.phone, 20);
  if (name.length < 2 || !/^\+998\d{9}$/.test(phone)) return res.status(400).json({ ok: false, error: "Invalid name or phone" });
  const items = Array.isArray(b.items) ? b.items.slice(0, 50) : [];
  if (!items.length) return res.status(400).json({ ok: false, error: "Cart is empty" });
  const pickup = b.mode === "pickup";

  let tgUser = null, verified = false;
  if (b.initData) {
    const v = verifyInitData(String(b.initData));
    if (!v) return res.status(401).json({ ok: false, error: "Invalid Telegram signature" });
    tgUser = v.user; verified = true;
  }

  const id = String(10000 + crypto.randomInt(90000));
  const L = [`🛒 <b>Yangi buyurtma #${id}</b>`, pickup ? "🏬 <b>Do'kondan olib ketish</b>" : "🚚 <b>Yetkazib berish</b>", ""];
  let sub = 0;
  items.forEach((it, i) => {
    const qty = Math.max(1, Math.min(20, parseInt(it.qty, 10) || 1));
    const price = Math.max(0, Number(it.price) || 0);
    sub += qty * price;
    L.push(`${i + 1}. <b>${escHtml(str(it.name, 100))}</b> × ${qty} — ${money(qty * price)}`);
  });
  const fee = pickup ? 0 : Math.max(0, Number(b.delivery) || 0);
  L.push("", `Mahsulotlar: ${money(sub)}`);
  if (!pickup) L.push(`Yetkazib berish: ${fee ? money(fee) : "bepul"}`);
  L.push(`💰 <b>Jami: ${money(sub + fee)}</b>`);
  if (b.pay === "installment") {
    const months = Math.max(1, Math.min(36, parseInt(b.months, 10) || 12));
    L.push(`📆 <b>Muddatli to'lov: ${months} oy</b> — oyiga ~${money(Number(b.monthly) || 0)} (jami ${money(Number(b.instTotal) || 0)})`);
  } else {
    L.push(`💳 To'lov: ${b.pay === "card" ? "karta" : "naqd pul"}`);
  }
  L.push("", `👤 ${escHtml(name)}`, `📞 ${escHtml(phone)}`);
  if (!pickup && b.address) L.push(`📍 ${escHtml(str(b.address, 250))}`);
  const loc = b.location;
  const lat = loc && Number(loc.lat), lng = loc && Number(loc.lng);
  const hasLoc = !pickup && Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180;
  if (hasLoc) L.push(`🗺 <a href="https://maps.google.com/?q=${lat},${lng}">Xaritada ochish</a> · <a href="https://yandex.uz/maps/?pt=${lng},${lat}&z=17&l=map">Yandex</a>`);
  if (b.note) L.push(`💬 ${escHtml(str(b.note, 300))}`);
  if (tgUser) {
    const tn = [tgUser.first_name, tgUser.last_name].filter(Boolean).join(" ");
    L.push(`✈️ <a href="tg://user?id=${tgUser.id}">${escHtml(tn || tgUser.id)}</a>${tgUser.username ? " @" + escHtml(tgUser.username) : ""}`);
  } else L.push("🌐 Brauzer orqali (Telegram tashqarisidan)");

  try {
    const results = await Promise.allSettled(adminChatIds().map(async (chat_id) => {
      await tgCall("sendMessage", { chat_id, text: L.join("\n"), parse_mode: "HTML", link_preview_options: { is_disabled: true } });
      if (hasLoc) { try { await tgCall("sendLocation", { chat_id, latitude: lat, longitude: lng }); } catch (e) { /* ignore */ } }
    }));
    if (!results.some(r => r.status === "fulfilled")) throw results[0].reason;
  } catch (e) {
    console.error("sendMessage to admin failed:", e.message);
    return res.status(502).json({ ok: false, error: "Could not deliver" });
  }
  if (verified && tgUser && tgUser.id) {
    const text = `✅ Buyurtma <b>#${id}</b> qabul qilindi!\nSumma: ${money(sub + fee)}${b.pay === "installment" ? "\nMuddatli to'lov rasmiylashtirish uchun pasport kerak bo'ladi." : ""}\nMenejer 15 daqiqa ichida qo'ng'iroq qiladi.`;
    try { await tgCall("sendMessage", { chat_id: tgUser.id, text, parse_mode: "HTML" }); } catch (e) { /* ignore */ }
  }
  return res.status(200).json({ ok: true, id });
}
