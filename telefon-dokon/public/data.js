// Brendlar, modellar (taxminiy olish narxi, so'm) va demo ma'lumotlar generatori
window.BRANDS = [
  { id: "Apple", color: "#111", models: [["iPhone 11", 2.9e6], ["iPhone 12", 3.9e6], ["iPhone 13", 5.2e6], ["iPhone 14", 6.6e6], ["iPhone 14 Pro", 8.6e6], ["iPhone 15", 8.2e6], ["iPhone 15 Pro Max", 12.8e6], ["iPhone 16", 10.4e6], ["iPhone 16 Pro Max", 15.6e6], ["iPhone 17 Pro", 16.8e6]] },
  { id: "Samsung", color: "#1428a0", models: [["Galaxy A15", 1.65e6], ["Galaxy A35", 3.3e6], ["Galaxy A55", 4.3e6], ["Galaxy S23", 6.2e6], ["Galaxy S24 Ultra", 11.8e6], ["Galaxy S25", 10.2e6], ["Galaxy Z Flip6", 9.2e6]] },
  { id: "Xiaomi", color: "#ff6900", models: [["Redmi 13", 1.45e6], ["Redmi Note 13", 2.3e6], ["Redmi Note 14 Pro", 3.6e6], ["Poco X6 Pro", 3.8e6], ["Xiaomi 14T", 6.2e6]] },
  { id: "Honor", color: "#0c6cf2", models: [["Honor X8b", 2.4e6], ["Honor 200", 4.6e6]] },
  { id: "Tecno", color: "#0a5bd3", models: [["Spark 30", 1.5e6], ["Camon 30", 2.6e6]] },
  { id: "Vivo", color: "#415fff", models: [["Vivo Y36", 2.1e6], ["Vivo V30", 4.1e6]] },
  { id: "Google", color: "#34a853", models: [["Pixel 8", 5.4e6], ["Pixel 9 Pro", 9.6e6]] },
  { id: "Boshqa", color: "#6b7280", models: [] }
];
window.MEMORIES = ["64 GB", "128 GB", "256 GB", "512 GB", "1 TB"];
window.COLORS = ["Qora", "Oq", "Kumush", "Ko'k", "Moviy", "Yashil", "Binafsha", "Pushti", "Qizil", "Oltin", "Titan", "Kulrang"];

// IMEI: 15 raqam, oxirgisi Luhn nazorat raqami
window.imeiCheckDigit = function (d14) {
  let sum = 0;
  for (let i = 0; i < 14; i++) { let n = +d14[i]; if (i % 2 === 1) { n *= 2; if (n > 9) n -= 9; } sum += n; }
  return (10 - (sum % 10)) % 10;
};
window.imeiValid = (s) => /^\d{15}$/.test(s) && window.imeiCheckDigit(s.slice(0, 14)) === +s[14];

window.makeDemoData = function () {
  let seed = 20261206;
  const R = () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
  const pick = (a) => a[Math.floor(R() * a.length)];
  const round = (n, step) => Math.round(n / step) * step;
  const uid = () => Math.floor(R() * 36 ** 8).toString(36).padStart(8, "0");
  const imei = () => { const tac = pick(["35", "86", "35", "01"]) + String(Math.floor(R() * 1e6)).padStart(6, "0"); const d14 = tac + String(Math.floor(R() * 1e6)).padStart(6, "0"); return d14 + window.imeiCheckDigit(d14); };
  const first = ["Aziz", "Bekzod", "Dilshod", "Javohir", "Sardor", "Jasur", "Otabek", "Shoxrux", "Ulug'bek", "Sherzod", "Malika", "Dilnoza", "Nigora", "Madina", "Zarina", "Kamola", "Nodira", "Farrux", "Akmal", "Islom", "Bobur", "Rustam", "Gulnora", "Shahnoza"];
  const last = ["Karimov", "Toshmatov", "Rahimov", "Yusupov", "Abdullayev", "Ergashev", "Qodirov", "Nazarov", "Saidov", "Mirzayev", "Xolmatov", "Ismoilov"];
  const fem = (n) => /a$|ra$/.test(n) && !/Islom/.test(n);
  const now = Date.now(), DAY = 864e5;
  const sellers = [{ id: "s1", name: "Jasur" }, { id: "s2", name: "Sardor" }];
  const customers = [];
  const newCustomer = (t) => {
    const f = pick(first), l = pick(last) + (fem(f) ? "a" : "");
    const c = { id: uid(), name: f + " " + l, phone: "+998" + pick(["90", "91", "93", "94", "97", "99", "33", "88"]) + String(Math.floor(R() * 1e7)).padStart(7, "0"), passport: R() < .6 ? pick(["AA", "AB", "AC", "AD"]) + String(Math.floor(R() * 1e7)).padStart(7, "0") : "", note: "", createdAt: t };
    customers.push(c); return c;
  };
  const phones = [];
  // 95 kun ichida ~150 ta kirim
  for (let i = 0; i < 150; i++) {
    const buyAt = now - Math.floor(R() ** 0.85 * 95 * DAY) - Math.floor(R() * 8) * 3600e3;
    const brand = R() < .42 ? window.BRANDS[0] : R() < .55 ? window.BRANDS[1] : R() < .7 ? window.BRANDS[2] : pick(window.BRANDS.slice(3, 7));
    const [model, base] = pick(brand.models);
    const used = R() < .55;
    const mem = brand.id === "Apple" ? pick(["128 GB", "128 GB", "256 GB", "512 GB"]) : pick(["128 GB", "256 GB", "256 GB", "512 GB"]);
    const buyPrice = round(base * (used ? .78 + R() * .12 : 1 + R() * .06) * (mem === "256 GB" ? 1.08 : mem === "512 GB" ? 1.18 : 1), 50000);
    const from = used ? (R() < .3 && customers.length ? pick(customers) : newCustomer(buyAt)) : null;
    const p = {
      id: uid(), imei1: imei(), imei2: R() < .7 ? imei() : "", brand: brand.id, model, memory: mem, color: pick(window.COLORS.slice(0, brand.id === "Apple" ? 12 : 8)),
      cond: used ? "used" : "new", battery: used ? 78 + Math.floor(R() * 22) : 100, kit: used ? pick(["full", "box", "none", "box"]) : "full",
      buyPrice, buyAt, fromId: from ? from.id : null, supplier: used ? "" : pick(["Malika bozori ulgurji", "Abu Saxiy", "Samsung diler"]), buyBy: R() < .5 ? "owner" : pick(sellers).id,
      note: used && R() < .2 ? pick(["Ekranida mayda chiziq bor", "Quti yo'q", "Ta'mirlanmagan"]) : "", status: "stock"
    };
    const age = (now - buyAt) / DAY;
    if (age > 1 && R() < Math.min(.93, .25 + age / 30)) {
      p.status = "sold";
      p.soldAt = Math.min(now - 3600e3, buyAt + Math.floor((R() ** 2) * Math.min(age, 40) * DAY) + 3600e3);
      p.sellPrice = round(buyPrice * (1.05 + R() * .11), 50000);
      p.toId = (R() < .2 && customers.length ? pick(customers) : newCustomer(p.soldAt)).id;
      p.pay = pick(["cash", "cash", "card", "transfer"]);
      p.warranty = p.cond === "new" ? pick([3, 6, 12]) : pick([0, 1, 1, 3]);
      p.sellBy = R() < .35 ? "owner" : pick(sellers).id;
    }
    phones.push(p);
  }
  phones.sort((a, b) => a.buyAt - b.buyAt);
  return { v: 1, shop: { name: "Mobi Market", address: "Toshkent, Malika bozori, 2-qator", ownerPin: "1234" }, sellers, customers, phones, demo: true };
};
