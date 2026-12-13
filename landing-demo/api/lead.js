import { botToken, adminChatIds } from "./_lib/telegram.js";
import { sanitizeLead, notifyAdmins, pushWebhook, leadRow, rateLimited, newLeadId } from "./_lib/leads.js";

// Saytdagi formalar shu yerga yuboradi: tekshiradi → egasining Telegram'iga (holat tugmalari bilan) → Google Sheets/CRM webhook.
const recent = new Map(); // bir xil raqam + forma 2 daqiqa ichida qayta yuborilsa, ikkinchi marta jo'natmaymiz

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ ok: false, error: "method" });

  let body = req.body || {};
  if (typeof body === "string") { try { body = JSON.parse(body); } catch (e) { body = {}; } }

  // Bot to'ldiradigan yashirin maydon — odam ko'rmaydi. To'ldirilgan bo'lsa, jim "muvaffaqiyat" qaytaramiz.
  if (body.website) return res.status(200).json({ ok: true, id: newLeadId(), delivered: false });

  const ip = String(req.headers["x-forwarded-for"] || req.socket?.remoteAddress || "?").split(",")[0].trim();
  if (rateLimited("ip:" + ip)) return res.status(429).json({ ok: false, error: "rate" });

  const { lead, error } = sanitizeLead(body);
  if (error) return res.status(400).json({ ok: false, error });

  const key = lead.phone + ":" + lead.form;
  const prev = recent.get(key);
  if (prev && Date.now() - prev.at < 120000) return res.status(200).json({ ok: true, id: prev.id, delivered: prev.delivered, duplicate: true });

  const [sent, hook] = await Promise.all([notifyAdmins(lead), pushWebhook(leadRow(lead))]);
  // Bot sozlangan, lekin ariza hech qayerga yetmadi — mijozga xato ko'rsatamiz (qayta urinsin yoki qo'ng'iroq qilsin)
  const configured = !!botToken() && adminChatIds().length > 0;
  if (configured && sent === 0 && !hook.ok) return res.status(502).json({ ok: false, error: "deliver" });
  recent.set(key, { id: lead.id, at: Date.now(), delivered: sent > 0 });
  if (recent.size > 2000) for (const [k, v] of recent) if (Date.now() - v.at > 120000) recent.delete(k);

  return res.status(200).json({ ok: true, id: lead.id, delivered: sent > 0 });
}
