// Lidlar serverda: tekshirish, Telegram xabari (holat tugmalari bilan), Google Sheets / webhook'ga yuborish.
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
import { tgCall, botToken, adminChatIds, escHtml } from "./telegram.js";

// public/config.js brauzer uchun yozilgan (window.SITE = ...) — uni "soxta window" bilan o'qiymiz
const here = path.dirname(fileURLToPath(import.meta.url));
let site = null;
export function getSite() {
  if (site) return site;
  const dir = [path.join(process.cwd(), "public"), path.join(here, "..", "..", "public")].find(d => fs.existsSync(path.join(d, "config.js")));
  const ctx = { window: {} };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(dir, "config.js"), "utf8"), ctx, { filename: "config.js" });
  site = ctx.window.SITE;
  return site;
}

export const STATUSES = {
  new: { icon: "🆕", label: "Yangi" },
  called: { icon: "📞", label: "Bog'lanildi" },
  visit: { icon: "🗓", label: "Ko'rishga keladi" },
  deal: { icon: "✅", label: "Shartnoma" },
  lost: { icon: "❌", label: "Rad etdi" }
};
const FORMS = { price: "Narxlar ro'yxati", layout: "Reja narxi", calc: "Kalkulyator", visit: "Ko'rishga yozilish", quiz: "Kviz (test)", "telegram-bot": "Telegram bot" };
const ANS = { rooms: "Xonalar", budget: "Byudjet", payment: "To'lov", when: "Qachon", layout: "Xonadon", down: "Boshlang'ich", months: "Muddat", monthly: "Oylik" };
export const SOURCES = { instagram: "Instagram", facebook: "Facebook", telegram: "Telegram", google: "Google", youtube: "YouTube", olx: "OLX", direct: "To'g'ridan-to'g'ri", "telegram-bot": "Telegram bot" };

export const STATUS_MARK = "\n\n📌 Holat: ";

const clean = (s, max) => String(s == null ? "" : s).replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, max);

// +998 XX XXX XX XX → +998XXXXXXXXX (noto'g'ri bo'lsa null)
export function normPhone(p) {
  let d = String(p || "").replace(/\D/g, "");
  if (d.length === 9) d = "998" + d;
  return /^998\d{9}$/.test(d) ? "+" + d : null;
}
export const fmtPhone = (p) => { const d = String(p).replace(/\D/g, ""); return d.length === 12 ? `+${d.slice(0, 3)} ${d.slice(3, 5)} ${d.slice(5, 8)}-${d.slice(8, 10)}-${d.slice(10)}` : p; };

export function newLeadId() {
  const a = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  return Array.from(crypto.randomBytes(5), b => a[b % a.length]).join("");
}

// Saytdan kelgan ma'lumotni tozalash. Xato bo'lsa { error } qaytaradi.
export function sanitizeLead(body) {
  const b = body && typeof body === "object" ? body : {};
  const name = clean(b.name, 60);
  const phone = normPhone(b.phone);
  if (name.length < 2) return { error: "name" };
  if (!phone) return { error: "phone" };
  const form = FORMS[b.form] ? b.form : "price";
  const answers = {};
  if (b.answers && typeof b.answers === "object") {
    for (const k of Object.keys(ANS)) if (b.answers[k] != null && b.answers[k] !== "") answers[k] = clean(b.answers[k], 80);
  }
  const source = clean(b.source, 30).toLowerCase().replace(/[^a-z0-9_-]/g, "") || "direct";
  return {
    lead: {
      id: newLeadId(), name, phone, form, answers, source,
      campaign: clean(b.campaign, 60), lang: b.lang === "ru" ? "ru" : "uz",
      createdAt: new Date().toISOString()
    }
  };
}

const tashkentTime = (iso) => new Date(iso).toLocaleString("ru-RU", { timeZone: "Asia/Tashkent", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });

// Telegram'ga boradigan xabar (HTML). Holat qatori doim oxirida — tugma bosilganda faqat u almashadi.
export function leadMessage(lead) {
  const ans = Object.entries(lead.answers || {}).map(([k, v]) => `${ANS[k] || k}: ${escHtml(v)}`).join(" · ");
  const who = lead.tgUserId
    ? `<a href="tg://user?id=${Number(lead.tgUserId)}">${escHtml(lead.name)}</a>${lead.username ? " (@" + escHtml(lead.username) + ")" : ""}`
    : escHtml(lead.name);
  const lines = [
    `<b>🔥 Yangi lid #${lead.id}</b>`,
    `👤 ${who}`,
    `📞 ${escHtml(fmtPhone(lead.phone))}`,
    `📝 ${escHtml(FORMS[lead.form] || lead.form)}${lead.lang === "ru" ? " · 🇷🇺 ruscha" : ""}`
  ];
  if (ans) lines.push(`🏠 ${ans}`);
  lines.push(`📍 Manba: ${escHtml(SOURCES[lead.source] || lead.source)}${lead.campaign ? " / " + escHtml(lead.campaign) : ""}`);
  lines.push(`🕒 ${tashkentTime(lead.createdAt)}`);
  return lines.join("\n") + STATUS_MARK + `${STATUSES.new.icon} ${STATUSES.new.label}`;
}

export function statusKeyboard(id) {
  const b = (st) => ({ text: `${STATUSES[st].icon} ${STATUSES[st].label}`, callback_data: `st:${st}:${id}` });
  return { inline_keyboard: [[b("called"), b("visit")], [b("deal"), b("lost")]] };
}

// Adminlarga yuborish. Natija: nechta adminga yetdi.
export async function notifyAdmins(lead) {
  const admins = adminChatIds();
  if (!botToken() || !admins.length) return 0;
  let n = 0;
  for (const chat_id of admins) {
    try {
      await tgCall("sendMessage", { chat_id, text: leadMessage(lead), parse_mode: "HTML", reply_markup: statusKeyboard(lead.id), link_preview_options: { is_disabled: true } });
      n++;
    } catch (e) { console.error("lead → admin failed:", chat_id, e.message); }
  }
  return n;
}

// Google Sheets (Apps Script), Make, n8n yoki amoCRM integratsiyasi uchun umumiy webhook.
export async function pushWebhook(payload) {
  const url = (process.env.SHEETS_WEBHOOK_URL || process.env.LEAD_WEBHOOK_URL || "").trim();
  if (!/^(https:\/\/|http:\/\/(localhost|127\.0\.0\.1)[:/])/.test(url)) return { skipped: true };
  try {
    const r = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      redirect: "manual", // Apps Script javobi 302 bo'ladi — bu normal, so'rov allaqachon bajarilgan
      signal: AbortSignal.timeout(6000)
    });
    const ok = r.ok || (r.status >= 300 && r.status < 400);
    if (!ok) console.error("webhook status", r.status);
    return { ok, status: r.status };
  } catch (e) {
    console.error("webhook failed:", e.message);
    return { ok: false, error: e.message };
  }
}

export const leadRow = (lead) => ({
  event: "lead", id: lead.id, created_at: lead.createdAt, name: lead.name, phone: lead.phone,
  form: FORMS[lead.form] || lead.form, source: SOURCES[lead.source] || lead.source, campaign: lead.campaign || "",
  details: Object.entries(lead.answers || {}).map(([k, v]) => `${ANS[k] || k}: ${v}`).join("; "),
  status: STATUSES.new.label, lang: lead.lang
});

// Oddiy cheklov (bitta server nusxasi ichida): IP bo'yicha 10 daqiqada 6 ta ariza
const hits = new Map();
export function rateLimited(key, limit = 6, windowMs = 600000) {
  const now = Date.now();
  const arr = (hits.get(key) || []).filter(t => now - t < windowMs);
  if (arr.length >= limit) { hits.set(key, arr); return true; }
  arr.push(now);
  hits.set(key, arr);
  if (hits.size > 5000) for (const [k, v] of hits) if (!v.length || now - v[v.length - 1] > windowMs) hits.delete(k);
  return false;
}
