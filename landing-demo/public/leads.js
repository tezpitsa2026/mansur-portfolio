// Umumiy yordamchilar: lid holatlari, brauzerdagi demo-CRM ombori, manba (UTM), formatlash.
// Demo: arizalar faqat shu brauzerda (localStorage) saqlanadi. Haqiqiy nusxa egasining Telegram'iga boradi.
(function () {
  const KEY = "ld_leads_v1";
  const SRC_KEY = "ld_src_v1";

  const STATUSES = [
    { id: "new", icon: "🆕", uz: "Yangi", ru: "Новая", color: "#2563eb" },
    { id: "called", icon: "📞", uz: "Bog'lanildi", ru: "Связались", color: "#0891b2" },
    { id: "visit", icon: "🗓", uz: "Ko'rishga keladi", ru: "Придёт на просмотр", color: "#d97706" },
    { id: "deal", icon: "✅", uz: "Shartnoma", ru: "Договор", color: "#16a34a" },
    { id: "lost", icon: "❌", uz: "Rad etdi", ru: "Отказ", color: "#9ca3af" }
  ];

  const SOURCES = {
    instagram: "Instagram", facebook: "Facebook", telegram: "Telegram", google: "Google",
    youtube: "YouTube", olx: "OLX", direct: "To'g'ridan-to'g'ri", "telegram-bot": "Telegram bot"
  };

  // Mijoz saytga qayerdan kelganini aniqlash (utm_source yoki referrer). Birinchi tashrif saqlanadi.
  function detectSource() {
    try {
      const saved = JSON.parse(sessionStorage.getItem(SRC_KEY) || "null");
      if (saved) return saved;
    } catch (e) { /* ignore */ }
    const q = new URLSearchParams(location.search);
    let source = (q.get("utm_source") || "").toLowerCase().replace(/[^a-z0-9_-]/g, "").slice(0, 30);
    if (!source) {
      const r = (document.referrer || "").toLowerCase();
      if (/instagram|l\.instagram/.test(r)) source = "instagram";
      else if (/facebook|fb\.com/.test(r)) source = "facebook";
      else if (/t\.me|telegram/.test(r)) source = "telegram";
      else if (/google\./.test(r)) source = "google";
      else if (/youtube|youtu\.be/.test(r)) source = "youtube";
      else if (/olx\./.test(r)) source = "olx";
      else source = "direct";
    }
    const src = { source, campaign: (q.get("utm_campaign") || "").slice(0, 60) };
    try { sessionStorage.setItem(SRC_KEY, JSON.stringify(src)); } catch (e) { /* ignore */ }
    return src;
  }

  function load() {
    try {
      const data = JSON.parse(localStorage.getItem(KEY) || "null");
      if (Array.isArray(data)) return data;
    } catch (e) { /* ignore */ }
    const seeded = demoLeads();
    save(seeded);
    return seeded;
  }
  function save(list) { try { localStorage.setItem(KEY, JSON.stringify(list)); } catch (e) { /* ignore */ } }
  function add(lead) { const list = load(); list.unshift(lead); save(list); return lead; }
  function update(id, patch) {
    const list = load();
    const i = list.findIndex(l => l.id === id);
    if (i >= 0) { list[i] = Object.assign({}, list[i], patch); save(list); }
    return list;
  }
  function reset() { const s = demoLeads(); save(s); return s; }

  function newId() {
    const a = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    let s = "";
    const r = (window.crypto && crypto.getRandomValues) ? crypto.getRandomValues(new Uint8Array(5)) : Array.from({ length: 5 }, () => Math.random() * 256);
    for (let i = 0; i < 5; i++) s += a[Math.floor(r[i]) % a.length];
    return s;
  }

  // Namunaviy lidlar — CRM bo'sh ko'rinmasligi uchun
  function demoLeads() {
    const now = Date.now(), H = 3600e3;
    const rows = [
      ["Dilnoza", "+998901112233", "quiz", "instagram", "new", 0.3, { rooms: "2 xonali", budget: "600–900 mln", payment: "Bo'lib to'lash", when: "1–3 oy ichida" }],
      ["Javohir", "+998935554411", "price", "google", "new", 1.2, null],
      ["Sardor", "+998977001020", "calc", "instagram", "called", 5, { layout: "3 xonali · 86,2 m²", down: "40%", months: "24 oy", monthly: "27,8 mln so'm" }],
      ["Malika", "+998909998877", "visit", "telegram", "visit", 20, null],
      ["Bekzod", "+998946663322", "quiz", "facebook", "called", 26, { rooms: "1 xonali", budget: "600 mln gacha", payment: "Ipoteka", when: "Shu oy" }],
      ["Nodira", "+998881234567", "layout", "instagram", "deal", 52, { layout: "2 xonali · 64,8 m²" }],
      ["Rustam", "+998951112200", "price", "direct", "lost", 70, null],
      ["Gulnora", "+998973334455", "quiz", "instagram", "visit", 75, { rooms: "3 xonali", budget: "900 mln – 1,2 mlrd", payment: "Bo'lib to'lash", when: "Shu oy" }],
      ["Akmal", "+998901230099", "telegram-bot", "telegram-bot", "called", 98, null],
      ["Shahnoza", "+998935550011", "visit", "google", "deal", 120, null],
      ["Otabek", "+998977778899", "calc", "olx", "new", 140, { layout: "1 xonali · 42,5 m²", down: "30%", months: "36 oy", monthly: "10,7 mln so'm" }],
      ["Zarina", "+998903332211", "quiz", "instagram", "lost", 170, { rooms: "4 xonali", budget: "1,2 mlrd dan ko'p", payment: "To'liq to'lov", when: "3 oydan keyin" }]
    ];
    return rows.map(([name, phone, form, source, status, ago, answers], i) => ({
      id: "D" + (101 + i), name, phone, form, source, campaign: source === "instagram" ? "reels_dekabr" : "",
      status, answers, note: "", createdAt: new Date(now - ago * H).toISOString(), demo: true
    }));
  }

  // +998901234567 → +998 90 123-45-67
  function fmtPhone(p) {
    const d = String(p || "").replace(/\D/g, "");
    if (d.length !== 12) return p || "";
    return `+${d.slice(0, 3)} ${d.slice(3, 5)} ${d.slice(5, 8)}-${d.slice(8, 10)}-${d.slice(10)}`;
  }
  // So'mni chiroyli yozish: 548250000 → "548 250 000"
  const fmtNum = (n) => Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  // Millionlarda: 548250000 → "548,3"
  const fmtMln = (n) => (Math.round(n / 1e5) / 10).toLocaleString("ru-RU", { maximumFractionDigits: 1 }).replace(/\s/g, " ");

  window.LEADS = { STATUSES, SOURCES, detectSource, load, save, add, update, reset, newId, fmtPhone, fmtNum, fmtMln };
})();
