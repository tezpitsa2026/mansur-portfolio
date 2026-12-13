import crypto from "node:crypto";

const API_BASE = process.env.TELEGRAM_API_BASE || "https://api.telegram.org";

export const botToken = () => (process.env.TELEGRAM_BOT_TOKEN || "").trim();
export const adminChatIds = () => (process.env.ADMIN_CHAT_ID || "").split(/[,\s]+/).map(s => s.trim()).filter(Boolean);

export async function tgCall(method, params) {
  const token = botToken();
  if (!token) throw new Error("TELEGRAM_BOT_TOKEN is not set");
  const res = await fetch(`${API_BASE}/bot${token}/${method}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(params || {})
  });
  const data = await res.json().catch(() => ({ ok: false, description: "Bad JSON from Telegram" }));
  if (!data.ok) throw new Error(`${method}: ${data.description || res.status}`);
  return data.result;
}

// Telegram Mini App initData ni tekshirish (https://core.telegram.org/bots/webapps#validating-data-received-via-the-mini-app)
export function verifyInitData(initData, maxAgeSec = 86400) {
  const token = botToken();
  if (!token || !initData) return null;
  const params = new URLSearchParams(initData);
  const hash = params.get("hash");
  if (!hash) return null;
  params.delete("hash");
  const dataCheck = [...params.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([k, v]) => `${k}=${v}`).join("\n");
  const secret = crypto.createHmac("sha256", "WebAppData").update(token).digest();
  const calc = crypto.createHmac("sha256", secret).update(dataCheck).digest("hex");
  if (calc.length !== hash.length || !crypto.timingSafeEqual(Buffer.from(calc), Buffer.from(hash))) return null;
  const authDate = Number(params.get("auth_date") || 0);
  if (!authDate || Date.now() / 1000 - authDate > maxAgeSec) return null;
  let user = null;
  try { user = JSON.parse(params.get("user") || "null"); } catch (e) { user = null; }
  return { user };
}

// Webhook so'rovlari haqiqatan Telegram'dan kelganini tekshirish uchun maxfiy kalit (tokendan hosil qilinadi)
export const webhookSecret = () => crypto.createHash("sha256").update("webhook:" + botToken()).digest("hex").slice(0, 48);

export const escHtml = (s) => String(s == null ? "" : s).replace(/[&<>]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]));

export function appUrl(req) {
  const host = req.headers["x-forwarded-host"] || req.headers.host;
  const proto = (req.headers["x-forwarded-proto"] || "https").split(",")[0];
  return `${proto}://${host}`;
}
