// GET /api/menu — admin o'zgartirgan katalog (yo'q bo'lsa {products:null} → standart catalog.js ishlatiladi)
import { readMenu } from "./_lib/store.js";

export default async function handler(req, res) {
  const data = await readMenu();
  res.setHeader("Cache-Control", "public, max-age=0, s-maxage=10, stale-while-revalidate=60");
  return res.status(200).json({ ok: true, products: data && Array.isArray(data.products) ? data.products : null, updatedAt: data ? data.updatedAt : null, ai: !!(process.env.ANTHROPIC_API_KEY || "").trim() });
}
