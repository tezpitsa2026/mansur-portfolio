// Katalog serverda: admin saqlagan (Blob) bo'lsa o'sha, bo'lmasa public/catalog.js dagi standart.
// public/*.js brauzer uchun yozilgan (window.X = ...), shuning uchun ularni vm ichida "soxta window" bilan o'qiymiz.
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";
import { readMenu } from "./store.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const publicDir = () => [path.join(process.cwd(), "public"), path.join(here, "..", "..", "public")].find(d => fs.existsSync(path.join(d, "catalog.js")));

let defaults = null;
function loadDefaults() {
  if (defaults) return defaults;
  const ctx = { window: {} };
  vm.createContext(ctx);
  for (const f of ["config.js", "catalog.js"]) {
    vm.runInContext(fs.readFileSync(path.join(publicDir(), f), "utf8"), ctx, { filename: f });
  }
  const w = ctx.window;
  defaults = { config: w.APP_CONFIG, categories: w.CATEGORIES, products: w.PRODUCTS };
  return defaults;
}

let cache = null, cacheAt = 0;
export async function getCatalog() {
  if (cache && Date.now() - cacheAt < 60000) return cache;
  const d = loadDefaults();
  const saved = await readMenu();
  const list = saved && Array.isArray(saved.products) && saved.products.length ? saved.products : d.products;
  cache = { config: d.config, categories: d.categories, products: list.filter(p => !p.hidden) };
  cacheAt = Date.now();
  return cache;
}

// Muddatli to'lov — mini app'dagi bilan bir xil formula
export function installment(config, price, months) {
  const plan = config.installment.find(x => x.m === months);
  if (!plan) return null;
  const total = Math.round(price * (1 + plan.p / 100) / 1000) * 1000;
  return { months, markup_percent: plan.p, monthly: Math.ceil(total / months / 1000) * 1000, total };
}
