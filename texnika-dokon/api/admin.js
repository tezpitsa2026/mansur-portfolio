// POST /api/admin — menyuni telefondan boshqarish (faqat ADMIN_CHAT_ID dagi Telegram foydalanuvchilar).
// action: "whoami" | "upload" (rasm) | "save" (butun mahsulotlar ro'yxati)
import { botToken, adminChatIds, verifyInitData } from "./_lib/telegram.js";
import { storeReady, saveFile, saveMenu } from "./_lib/store.js";

const s = (v, max) => String(v == null ? "" : v).trim().slice(0, max);
const int = (v) => Math.max(0, Math.min(1000000000, Math.round(Number(v) || 0)));
const tr = (o, max) => ({ uz: s(o && o.uz, max), ru: s(o && o.ru, max) || s(o && o.uz, max) });

function cleanProduct(p) {
  if (!p || typeof p !== "object") return null;
  const id = s(p.id, 40).toLowerCase().replace(/[^a-z0-9-]/g, "");
  const cat = s(p.cat, 20).toLowerCase().replace(/[^a-z]/g, "");
  const name = s(p.name, 100);
  if (!id || !cat || !name) return null;
  const out = { id, cat, name, brand: s(p.brand, 30), desc: s(p.desc, 600), price: int(p.price) };
  if (!out.price) return null;
  const old = int(p.oldPrice);
  if (old > out.price) out.oldPrice = old;
  out.warranty = Math.min(120, int(p.warranty));
  const photo = s(p.photo, 500);
  if (/^(https:\/\/|\/_local\/)[^\s"'<>]+$/.test(photo)) out.photo = photo;
  ["hit", "isNew", "hidden"].forEach(k => { if (p[k]) out[k] = true; });
  if (/^[a-z0-9]{1,20}$/.test(p.art || "")) out.art = p.art;
  if (Array.isArray(p.specs)) out.specs = p.specs.slice(0, 16).map(x => Array.isArray(x) ? [s(x[0], 40), s(x[1], 80)] : null).filter(x => x && x[0] && x[1]);
  return out;
}

export default async function handler(req, res) {
  if (req.method !== "POST") { res.setHeader("Allow", "POST"); return res.status(405).json({ ok: false, error: "Method not allowed" }); }
  let b = req.body;
  if (typeof b === "string") { try { b = JSON.parse(b); } catch (e) { b = null; } }
  if (!b || typeof b !== "object") return res.status(400).json({ ok: false, error: "Bad request" });

  if (!botToken()) return res.status(200).json({ ok: true, admin: false });
  const v = verifyInitData(String(b.initData || ""), 7 * 86400);
  const isAdmin = !!(v && v.user && adminChatIds().includes(String(v.user.id)));
  if (b.action === "whoami") return res.status(200).json({ ok: true, admin: isAdmin, storage: storeReady() });
  if (!isAdmin) return res.status(403).json({ ok: false, error: "Not an admin" });
  if (!storeReady()) return res.status(503).json({ ok: false, error: "storage" });

  try {
    if (b.action === "upload") {
      const m = /^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/.exec(String(b.image || ""));
      if (!m) return res.status(400).json({ ok: false, error: "Bad image" });
      const buf = Buffer.from(m[1], "base64");
      if (buf.length > 3 * 1024 * 1024 || buf[0] !== 0xff || buf[1] !== 0xd8) return res.status(400).json({ ok: false, error: "Bad image" });
      const url = await saveFile(`photos/p-${Date.now()}.jpg`, buf, "image/jpeg", false);
      return res.status(200).json({ ok: true, url });
    }
    if (b.action === "save") {
      if (!Array.isArray(b.products) || b.products.length > 300) return res.status(400).json({ ok: false, error: "Bad products" });
      const seen = new Set();
      const products = b.products.map(cleanProduct).filter(p => p && !seen.has(p.id) && seen.add(p.id));
      if (!products.length) return res.status(400).json({ ok: false, error: "Empty menu" });
      const updatedAt = Date.now();
      await saveMenu({ products, updatedAt, by: v.user.id });
      return res.status(200).json({ ok: true, products, updatedAt });
    }
  } catch (e) {
    console.error("admin:", e.message);
    return res.status(502).json({ ok: false, error: "storage" });
  }
  return res.status(400).json({ ok: false, error: "Unknown action" });
}
