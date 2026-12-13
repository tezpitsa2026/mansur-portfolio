// AI-sotuvchi: mijoz botga yozgan savolga Claude javob beradi.
// Claude katalogdan qidiradi, muddatli to'lovni hisoblaydi, buyurtma/arizani menejerga (ADMIN_CHAT_ID) yuboradi.
import crypto from "node:crypto";
import Anthropic from "@anthropic-ai/sdk";
import { getCatalog, installment } from "./catalog.js";
import { tgCall, adminChatIds, escHtml } from "./telegram.js";

export const aiReady = () => !!(process.env.ANTHROPIC_API_KEY || "").trim();
const MODEL = () => (process.env.AI_MODEL || "claude-opus-5-5").trim();
const MAX_ROUNDS = 6;          // bitta savolga ko'pi bilan nechta tool aylanishi
const HISTORY_LIMIT = 40;      // suhbat shundan uzaysa, yangidan boshlanadi
const IDLE_RESET_MS = 2 * 3600 * 1000;
const HOURLY_LIMIT = 30;       // bitta mijoz soatiga nechta savol bera oladi (xarajatni cheklash)

let client = null;
const getClient = () => (client ||= new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY, maxRetries: 2, timeout: 50000 }));

/* ---------- Suhbat xotirasi (server xotirasida; server qayta ishga tushsa, suhbat yangidan boshlanadi) ---------- */
const chats = new Map();
function chatState(chatId) {
  let s = chats.get(chatId);
  if (!s || Date.now() - s.at > IDLE_RESET_MS || s.messages.length > HISTORY_LIMIT) s = { messages: [], at: 0, hits: [] };
  chats.set(chatId, s);
  if (chats.size > 2000) chats.delete(chats.keys().next().value);
  return s;
}
export const resetChat = (chatId) => chats.delete(chatId);

/* ---------- Yordamchilar ---------- */
const num = (n) => Math.round(Number(n) || 0).toLocaleString("ru-RU").replace(/\s/g, " ");
const money = (n) => num(n) + " so'm";
const lower = (s) => String(s || "").toLowerCase();
function normPhone(p) {
  let d = String(p || "").replace(/\D/g, "");
  if (d.length === 12 && d.startsWith("998")) d = d.slice(3);
  return d.length === 9 ? "+998" + d : null;
}

/* ---------- System prompt (o'zgarmas → keshlanadi) ---------- */
function systemPrompt({ config, categories }) {
  const plans = config.installment.map(x => `${x.m} months: ${x.p ? "+" + x.p + "% markup" : "no markup"}`).join("; ");
  return `You are the online sales consultant of ${config.name}, a home-appliance store in Uzbekistan, chatting with customers in the store's Telegram bot.

Store facts:
- Categories: ${categories.map(c => `${c.name} (id: ${c.id})`).join(", ")}.
- Delivery: ${money(config.delivery.fee)} within Tashkent, free for orders from ${money(config.delivery.freeFrom)}; takes ${config.delivery.time}.
- Pickup: ${config.pickup.address} (${config.pickup.time}).
- Working hours: ${config.workHours}. Phone: ${config.phone}.
- Payment: cash, card, or installments without a down payment, passport required (${plans}).
- Every product has an official warranty; the months are in the product data.
- The customer can also browse and order through the "Do'kon" button next to the message field.

How to work:
- Reply in the customer's language and script: Uzbek Latin, Uzbek Cyrillic or Russian. If unsure, use Uzbek Latin.
- Prices, stock, specs and installment amounts must come from the tools. Never invent a product, price, discount, gift or delivery promise. If the store doesn't have something, say so and offer the closest alternative.
- Help people choose. Ask one short clarifying question when it matters (room size for an air conditioner, family size for a fridge, budget), then recommend 1-3 concrete products with the reason each fits.
- When someone wants to buy, collect: which products and quantity, delivery or pickup (and the address for delivery), payment method (and months for installments), name, and phone number. Then show a short summary with the total and ask the customer to confirm. Call submit_order only after the customer clearly says yes. If they want a call before deciding, use request_callback.
- Stay on topic: this store, its products, delivery and payment. Politely decline anything else.
- This is Telegram: keep replies short (usually under 700 characters), plain text, no tables or headings. You may mark product names or totals in **bold**. For lists, use lines starting with "• ". Write prices like "6 490 000 so'm".`;
}

/* ---------- Toollar ---------- */
const TOOLS = [
  {
    name: "search_products",
    description: "Search the store catalog. Returns up to 8 matching products in stock with price, discount, warranty and the cheapest monthly installment. Use the category filter for a product type and the query for brands or features. Translate the customer's words into catalog keywords first: Latin Uzbek or English (e.g. 'samsung', 'robot', 'inverter', 'oled', '4k', 'no frost', 'kofe').",
    input_schema: {
      type: "object",
      properties: {
        query: { type: "string", description: "Keywords: brand, model or feature. Leave empty to list a whole category." },
        category: { type: "string", description: "Category id from the store facts." },
        min_price: { type: "integer", description: "Minimum price in so'm." },
        max_price: { type: "integer", description: "Maximum price in so'm." },
        sort: { type: "string", enum: ["popular", "cheapest", "most_expensive"] }
      },
      additionalProperties: false
    }
  },
  {
    name: "get_product",
    description: "Full details of one product: description, specs, warranty, delivery cost, and every installment plan (monthly payment and total).",
    input_schema: {
      type: "object",
      properties: { product_id: { type: "string" } },
      required: ["product_id"],
      additionalProperties: false
    }
  },
  {
    name: "installment_plans",
    description: "Installment plans for any amount in so'm, e.g. the total of several products. Returns the monthly payment and total for every term.",
    input_schema: {
      type: "object",
      properties: { amount: { type: "integer" } },
      required: ["amount"],
      additionalProperties: false
    }
  },
  {
    name: "submit_order",
    description: "Send a confirmed order to the store manager, who will call the customer. Call it only after you have shown the customer the summary and total and they clearly agreed. Prices are taken from the catalog automatically.",
    input_schema: {
      type: "object",
      properties: {
        customer_name: { type: "string" },
        phone: { type: "string", description: "Uzbek phone number, e.g. +998901234567." },
        items: {
          type: "array",
          items: {
            type: "object",
            properties: { product_id: { type: "string" }, qty: { type: "integer", minimum: 1, maximum: 20 } },
            required: ["product_id", "qty"],
            additionalProperties: false
          }
        },
        delivery_method: { type: "string", enum: ["delivery", "pickup"] },
        address: { type: "string", description: "Required for delivery." },
        payment: { type: "string", enum: ["cash", "card", "installment"] },
        installment_months: { type: "integer", description: "Required when payment is installment." },
        note: { type: "string", description: "Anything else the manager should know." }
      },
      required: ["customer_name", "phone", "items", "delivery_method", "payment"],
      additionalProperties: false
    }
  },
  {
    name: "request_callback",
    description: "Ask a manager to call the customer back, for customers who want to talk before ordering or whose question you can't answer.",
    input_schema: {
      type: "object",
      properties: {
        customer_name: { type: "string" },
        phone: { type: "string" },
        topic: { type: "string", description: "What the customer wants to discuss, in one or two sentences." }
      },
      required: ["customer_name", "phone", "topic"],
      additionalProperties: false
    }
  }
];

function brief(p, cat, config) {
  const best = installment(config, p.price, config.installment[config.installment.length - 1].m);
  const out = { id: p.id, name: p.name, brand: p.brand, category: cat ? cat.name : p.cat, price: p.price, warranty_months: p.warranty || 12, installment_from: best && `${num(best.monthly)} so'm × ${best.months} months` };
  if (p.oldPrice > p.price) { out.old_price = p.oldPrice; out.discount_percent = Math.round((1 - p.price / p.oldPrice) * 100); }
  if (p.hit) out.bestseller = true;
  if (p.isNew) out.new_arrival = true;
  return out;
}

async function notifyAdmins(text) {
  const ids = adminChatIds();
  if (!ids.length) throw new Error("ADMIN_CHAT_ID is not set");
  const res = await Promise.allSettled(ids.map(chat_id => tgCall("sendMessage", { chat_id, text, parse_mode: "HTML", link_preview_options: { is_disabled: true } })));
  if (!res.some(r => r.status === "fulfilled")) throw new Error("could not reach the manager");
}

async function runTool(name, input, ctx) {
  const cat = await getCatalog();
  const { config, categories, products } = cat;
  const catOf = (p) => categories.find(c => c.id === p.cat);
  const find = (id) => products.find(p => p.id === String(id || ""));
  const userLine = ctx.user ? `✈️ <a href="tg://user?id=${ctx.user.id}">${escHtml([ctx.user.first_name, ctx.user.last_name].filter(Boolean).join(" ") || "Mijoz")}</a>${ctx.user.username ? " @" + escHtml(ctx.user.username) : ""}` : "";

  if (name === "search_products") {
    let list = products.slice();
    if (input.category) list = list.filter(p => p.cat === input.category);
    if (input.min_price) list = list.filter(p => p.price >= input.min_price);
    if (input.max_price) list = list.filter(p => p.price <= input.max_price);
    const words = lower(input.query).split(/[^a-z0-9а-яёўқғҳ'"]+/i).filter(w => w.length > 1);
    if (words.length) {
      const scored = list.map(p => {
        const hay = lower([p.name, p.brand, p.desc, (catOf(p) || {}).name, ...(p.specs || []).flat()].join(" "));
        return { p, s: words.filter(w => hay.includes(w)).length };
      }).filter(x => x.s > 0);
      scored.sort((a, b) => b.s - a.s);
      list = scored.map(x => x.p);
    }
    if (input.sort === "cheapest") list.sort((a, b) => a.price - b.price);
    else if (input.sort === "most_expensive") list.sort((a, b) => b.price - a.price);
    else if (!words.length) list.sort((a, b) => (b.hit ? 1 : 0) - (a.hit ? 1 : 0));
    return { found: list.length, products: list.slice(0, 8).map(p => brief(p, catOf(p), config)) };
  }

  if (name === "get_product") {
    const p = find(input.product_id);
    if (!p) return { error: "No product with this id. Use search_products to find the right id." };
    return {
      ...brief(p, catOf(p), config),
      description: p.desc || "",
      specs: Object.fromEntries(p.specs || []),
      delivery: p.price >= config.delivery.freeFrom ? "free" : `${money(config.delivery.fee)} (free for orders from ${money(config.delivery.freeFrom)})`,
      installment_plans: config.installment.map(x => installment(config, p.price, x.m))
    };
  }

  if (name === "installment_plans") {
    const amount = Math.round(Number(input.amount) || 0);
    if (amount <= 0) return { error: "amount must be a positive number of so'm" };
    return { amount, plans: config.installment.map(x => installment(config, amount, x.m)) };
  }

  if (name === "submit_order") {
    const phone = normPhone(input.phone);
    const customer = String(input.customer_name || "").trim().slice(0, 80);
    if (!phone) return { error: "Invalid phone. Ask the customer for an Uzbek number with 9 digits after +998." };
    if (customer.length < 2) return { error: "Ask the customer for their name." };
    const lines = [];
    let sub = 0;
    for (const it of Array.isArray(input.items) ? input.items.slice(0, 20) : []) {
      const p = find(it.product_id);
      if (!p) return { error: `Unknown product id ${it.product_id}. Search again.` };
      const qty = Math.max(1, Math.min(20, parseInt(it.qty, 10) || 1));
      sub += p.price * qty;
      lines.push({ p, qty });
    }
    if (!lines.length) return { error: "The order has no products." };
    const pickup = input.delivery_method === "pickup";
    const address = String(input.address || "").trim().slice(0, 250);
    if (!pickup && address.length < 5) return { error: "Ask the customer for the delivery address." };
    const fee = pickup || sub >= config.delivery.freeFrom ? 0 : config.delivery.fee;
    const total = sub + fee;
    let inst = null;
    if (input.payment === "installment") {
      inst = installment(config, total, Number(input.installment_months));
      if (!inst) return { error: `installment_months must be one of: ${config.installment.map(x => x.m).join(", ")}` };
    }
    const id = String(10000 + crypto.randomInt(90000));
    const L = [`🤖🛒 <b>Yangi buyurtma #${id}</b> (AI-sotuvchi orqali)`, pickup ? "🏬 <b>Do'kondan olib ketish</b>" : "🚚 <b>Yetkazib berish</b>", ""];
    lines.forEach(({ p, qty }, i) => L.push(`${i + 1}. <b>${escHtml(p.name)}</b> × ${qty} — ${money(p.price * qty)}`));
    L.push("", `Mahsulotlar: ${money(sub)}`);
    if (!pickup) L.push(`Yetkazib berish: ${fee ? money(fee) : "bepul"}`);
    L.push(`💰 <b>Jami: ${money(total)}</b>`);
    L.push(inst ? `📆 <b>Muddatli to'lov: ${inst.months} oy</b> — oyiga ${money(inst.monthly)} (jami ${money(inst.total)})` : `💳 To'lov: ${input.payment === "card" ? "karta" : "naqd"}`);
    L.push("", `👤 ${escHtml(customer)}`, `📞 ${phone}`);
    if (!pickup) L.push(`📍 ${escHtml(address)}`);
    if (input.note) L.push(`💬 ${escHtml(String(input.note).slice(0, 300))}`);
    if (userLine) L.push(userLine);
    await notifyAdmins(L.join("\n"));
    return { ok: true, order_id: id, products_total: sub, delivery_fee: fee, total, installment: inst, next_step: "A manager will call the customer within 15 minutes during working hours to confirm." };
  }

  if (name === "request_callback") {
    const phone = normPhone(input.phone);
    if (!phone) return { error: "Invalid phone. Ask the customer for an Uzbek number with 9 digits after +998." };
    await notifyAdmins([`🤖📞 <b>Qayta qo'ng'iroq so'rovi</b> (AI-sotuvchi orqali)`, "", `👤 ${escHtml(String(input.customer_name || "").slice(0, 80))}`, `📞 ${phone}`, `💬 ${escHtml(String(input.topic || "").slice(0, 400))}`, userLine].filter(Boolean).join("\n"));
    return { ok: true, next_step: "A manager will call the customer back during working hours." };
  }

  return { error: "Unknown tool" };
}

/* ---------- Claude'ga so'rov ---------- */
let minimalMode = false; // qo'shimcha parametrlar rad etilsa, oddiy so'rovga o'tamiz
async function callClaude(system, messages) {
  const base = { model: MODEL(), max_tokens: 8000, system, tools: TOOLS, messages };
  if (!minimalMode) {
    try {
      return await getClient().beta.messages.create({
        ...base,
        betas: ["server-side-fallback-2026-07-01"],
        fallbacks: "default",
        output_config: { effort: "low" },
        cache_control: { type: "ephemeral" }
      });
    } catch (e) {
      if (!(e instanceof Anthropic.BadRequestError)) throw e;
      console.error("AI: full request rejected, retrying minimal:", e.message);
      minimalMode = true;
    }
  }
  return getClient().messages.create(base);
}

// /api/setup uchun: haqiqiy qisqa so'rov bilan kalit, model va so'rov shaklini tekshiradi
export async function aiSelfTest() {
  const cat = await getCatalog();
  const r = await callClaude(systemPrompt(cat), [{ role: "user", content: "Salom! Eng arzon televizoringiz qaysi? Bir gapda javob bering." }]);
  const tool = r.content.find(b => b.type === "tool_use");
  const text = r.content.filter(b => b.type === "text").map(b => b.text).join(" ").trim();
  return { model: r.model, stop: r.stop_reason, preview: tool ? `katalogdan qidiryapti (${tool.name})` : text.slice(0, 120), minimal: minimalMode };
}

/* ---------- Asosiy funksiya: mijoz xabari → AI javobi (Telegram HTML) ---------- */
export async function aiReply(chatId, user, text) {
  const s = chatState(chatId);
  const now = Date.now();
  s.hits = s.hits.filter(t => now - t < 3600 * 1000);
  if (s.hits.length >= HOURLY_LIMIT) return "Savollaringiz ko'p bo'ldi 🙂 Biroz keyinroq yozing yoki do'konimizga qo'ng'iroq qiling.";
  s.hits.push(now);

  const cat = await getCatalog();
  const system = systemPrompt(cat);
  const before = s.messages.length;
  s.messages.push({ role: "user", content: String(text).slice(0, 2000) });
  const ctx = { user };

  try {
    let final = null;
    for (let round = 0; round < MAX_ROUNDS; round++) {
      const response = await callClaude(system, s.messages);
      s.messages.push({ role: "assistant", content: response.content });
      if (response.stop_reason === "refusal") { final = null; break; }
      if (response.stop_reason !== "tool_use") { final = response; break; }

      const calls = response.content.filter(b => b.type === "tool_use");
      const results = await Promise.all(calls.map(async (c) => {
        try {
          const out = await runTool(c.name, c.input || {}, ctx);
          return { type: "tool_result", tool_use_id: c.id, content: JSON.stringify(out), ...(out && out.error ? { is_error: true } : {}) };
        } catch (e) {
          console.error("tool failed:", c.name, e.message);
          return { type: "tool_result", tool_use_id: c.id, content: "Error: " + e.message, is_error: true };
        }
      }));
      s.messages.push({ role: "user", content: results });
    }
    s.at = Date.now();
    const out = final ? final.content.filter(b => b.type === "text").map(b => b.text).join("\n").trim() : "";
    if (!out) {
      // Javob chiqmadi (rad etildi yoki aylanish tugadi) — suhbatni toza holatga qaytaramiz
      s.messages.length = before;
      return "Kechirasiz, bu savolga javob bera olmayman. Boshqa savolingiz bo'lsa yozing yoki «Do'kon» tugmasini bosing.";
    }
    return out;
  } catch (e) {
    s.messages.length = before; // yarim qolgan aylanishni o'chiramiz, keyingi savol toza boshlanadi
    s.hits.pop();
    if (e instanceof Anthropic.RateLimitError) console.error("AI rate limited");
    else if (e instanceof Anthropic.AuthenticationError) console.error("AI: invalid ANTHROPIC_API_KEY");
    else if (e instanceof Anthropic.APIError) console.error("AI API error", e.status, e.message);
    else console.error("AI failed:", e.message);
    throw e;
  }
}

// Model matnini Telegram HTML ga: hammasini xavfsiz qilamiz, faqat **qalin** ni <b> ga aylantiramiz
export function toTelegramHtml(text) {
  return escHtml(text)
    .replace(/\*\*(.+?)\*\*/gs, "<b>$1</b>")
    .replace(/^#{1,6}\s*/gm, "")
    .replace(/^\s*[-*]\s+/gm, "• ");
}
