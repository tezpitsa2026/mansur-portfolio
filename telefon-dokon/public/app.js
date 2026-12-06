(function () {
  "use strict";
  const tg = window.Telegram && window.Telegram.WebApp;
  const inTg = !!(tg && tg.platform && tg.platform !== "unknown");
  const tgv = (v) => inTg && tg.isVersionAtLeast && tg.isVersionAtLeast(v);
  const BRANDS = window.BRANDS;

  /* ======================= Ma'lumotlar (shu telefonda saqlanadi) ======================= */
  const KEY = "mh_db_v1", UKEY = "mh_user";
  function loadDb() {
    try { const s = localStorage.getItem(KEY); if (s) { const d = JSON.parse(s); if (d && d.phones) return d; } } catch (e) { /* ignore */ }
    return window.makeDemoData();
  }
  let db = loadDb();
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) { toast("Xotira to'ldi — zaxira nusxa olib, eski ma'lumotlarni tozalang", true, 5000); }
  }
  save();
  let user = (() => { try { return JSON.parse(localStorage.getItem(UKEY) || "null"); } catch (e) { return null; } })();
  if (user && user.role === "seller" && !db.sellers.some(s => s.id === user.id)) user = null;
  const isOwner = () => !!user && user.role === "owner";
  const me = () => isOwner() ? "owner" : user ? user.id : "";
  const personName = (id) => id === "owner" ? "Ega" : ((db.sellers.find(s => s.id === id) || {}).name || "—");
  const userName = () => !user ? "" : isOwner() ? "Ega" : personName(user.id);

  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const phoneById = (id) => db.phones.find(p => p.id === id);
  const custById = (id) => db.customers.find(c => c.id === id);
  const brandOf = (id) => BRANDS.find(b => b.id === id) || BRANDS[BRANDS.length - 1];
  const inStock = () => db.phones.filter(p => p.status === "stock");
  const sold = () => db.phones.filter(p => p.status === "sold");
  const profitOf = (p) => (p.sellPrice || 0) - (p.buyPrice || 0);

  /* ======================= Format ======================= */
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const num = (n) => Math.round(n || 0).toLocaleString("ru-RU").replace(/\s/g, " ");
  const money = (n) => num(n) + " so'm";
  const short = (n) => { const a = Math.abs(n); return a >= 1e9 ? (n / 1e9).toFixed(2).replace(".", ",") + " mlrd" : a >= 1e6 ? (n / 1e6).toFixed(1).replace(".", ",") + " mln" : num(n); };
  const MONTHS = ["yanvar", "fevral", "mart", "aprel", "may", "iyun", "iyul", "avgust", "sentabr", "oktabr", "noyabr", "dekabr"];
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  const hm = (d) => String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0");
  const fdate = (ts, withTime) => { const d = new Date(ts); const now = new Date(); const y = d.getFullYear() !== now.getFullYear() ? " " + d.getFullYear() : ""; return d.getDate() + "-" + MONTHS[d.getMonth()] + y + (withTime ? ", " + hm(d) : ""); };
  const fday = (ts) => { const d = new Date(ts), t = new Date(); const diff = Math.floor((new Date(t.getFullYear(), t.getMonth(), t.getDate()) - new Date(d.getFullYear(), d.getMonth(), d.getDate())) / 864e5); return diff === 0 ? "Bugun, " + hm(d) : diff === 1 ? "Kecha, " + hm(d) : fdate(ts, true); };
  const days = (ts) => Math.max(0, Math.floor((Date.now() - ts) / 864e5));
  const fmtPhone = (d) => { d = (d || "").replace(/\D/g, "").slice(0, 9); return [d.slice(0, 2), d.slice(2, 5), d.slice(5, 7), d.slice(7, 9)].filter(Boolean).join(" "); };
  const showPhone = (p) => p ? "+998 " + fmtPhone(String(p).replace(/^\+?998/, "")) : "";
  const initials = (n) => String(n || "?").split(/\s+/).map(x => x[0]).join("").slice(0, 2).toUpperCase();
  const imeiShort = (s) => s ? "…" + s.slice(-6) : "";
  const COND = { new: "Yangi", used: "Ishlatilgan" };
  const KIT = { full: "To'liq komplekt", box: "Faqat quti", none: "Qutisiz" };
  const PAY = { cash: "Naqd", card: "Karta", transfer: "O'tkazma" };
  const $ = (s) => document.querySelector(s);

  function haptic(type) {
    if (!inTg || !tg.HapticFeedback) return;
    try {
      if (type === "success" || type === "error" || type === "warning") tg.HapticFeedback.notificationOccurred(type);
      else if (type === "select") tg.HapticFeedback.selectionChanged();
      else tg.HapticFeedback.impactOccurred(type || "light");
    } catch (e) { /* ignore */ }
  }
  const ask = (msg) => new Promise(r => (inTg && tgv("6.2") && tg.showConfirm) ? tg.showConfirm(msg, r) : r(window.confirm(msg)));

  /* ======================= Ikonkalar ======================= */
  const sv = (d, w = 22, extra = "") => `<svg width="${w}" height="${w}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" ${extra}>${d}</svg>`;
  const IC = {
    home: sv('<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/>', 24),
    stock: sv('<rect x="6" y="2.5" width="12" height="19" rx="2.5"/><path d="M10.5 18.5h3"/>', 24),
    people: sv('<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.6-3.6 3.2-5.5 6.5-5.5s5.9 1.9 6.5 5.5"/><path d="M16 4.6a3.5 3.5 0 0 1 0 6.8M18 14.7c2 .7 3.2 2.5 3.5 5.3"/>', 24),
    report: sv('<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>', 24),
    plus: sv('<path d="M12 5v14M5 12h14"/>', 26, 'stroke-width="2.6"'),
    scan: sv('<path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3"/><path d="M7 9v6M10 9v6M13 9v6M16.5 9v6"/>', 22),
    search: sv('<circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.2-4.2"/>', 20),
    back: sv('<path d="M15 5l-7 7 7 7"/>', 20, 'stroke-width="2.4"'),
    in: sv('<path d="M12 4v12M7 11l5 5 5-5M5 20h14"/>', 22, 'stroke-width="2.3"'),
    out: sv('<path d="M12 20V8M7 13l5-5 5 5M5 4h14"/>', 22, 'stroke-width="2.3"'),
    check: sv('<path d="m5 12.5 4.5 4.5L19 7.5"/>', 18, 'stroke-width="2.6"'),
    left: sv('<path d="M15 5l-7 7 7 7"/>', 20, 'stroke-width="2.4"'),
    right: sv('<path d="M9 5l7 7-7 7"/>', 20, 'stroke-width="2.4"'),
    close: sv('<path d="M6 6l12 12M18 6 6 18"/>', 16, 'stroke-width="2.6"'),
    user: sv('<circle cx="12" cy="8" r="4"/><path d="M4 21c.8-4.2 4-6.5 8-6.5s7.2 2.3 8 6.5"/>', 22),
    lock: sv('<rect x="4.5" y="10.5" width="15" height="10" rx="2.5"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3"/>', 22)
  };

  /* ======================= Holat ======================= */
  const state = {
    tab: "home", stack: [], q: "", stockQ: "", stockBrand: "all", stockMode: "stock", custQ: "",
    month: (() => { const d = new Date(); return { y: d.getFullYear(), m: d.getMonth() }; })(),
    draft: null, errors: {}
  };
  const top = () => state.stack[state.stack.length - 1] || null;
  function push(scr) { state.stack.push(scr); state.errors = {}; haptic("light"); render(true); }
  function pop() { state.stack.pop(); state.draft = null; state.errors = {}; render(true); }
  function goTab(t) { state.stack = []; state.draft = null; if (state.tab === t) { window.scrollTo({ top: 0, behavior: "smooth" }); return; } state.tab = t; haptic("select"); render(true); }

  /* ======================= Asosiy render ======================= */
  function renderChrome() {
    $("#shop-name").textContent = db.shop.name || "MobiHisob";
    $("#user-chip").innerHTML = user ? `<span class="av">${isOwner() ? "👑" : esc(initials(userName()))}</span>${esc(userName())}` : "";
    const back = state.stack.length > 0;
    if (inTg && tg.BackButton) back ? tg.BackButton.show() : tg.BackButton.hide();
    let bb = $("#web-back");
    if (!inTg) {
      if (back && !bb) { bb = document.createElement("button"); bb.id = "web-back"; bb.className = "icon-btn"; bb.dataset.action = "back"; bb.innerHTML = IC.back; $(".topbar").insertBefore(bb, $(".brand")); }
      else if (!back && bb) bb.remove();
    }
  }
  function renderTabbar() {
    const hide = state.stack.length > 0;
    $("#tabbar").classList.toggle("hidden", hide);
    $("#app").classList.toggle("no-tabbar", hide);
    const tabs = [["home", "Asosiy", IC.home], ["stock", "Ombor", IC.stock], ["fab"], ["customers", "Mijozlar", IC.people]].concat(isOwner() ? [["report", "Hisobot", IC.report]] : [["scan", "Tekshirish", IC.scan]]);
    $("#tabbar").innerHTML = tabs.map(([k, l, ic]) => k === "fab" ? `<button class="tab tab-fab" data-action="fab" aria-label="Yangi amal"><span>${IC.plus}</span></button>`
      : k === "scan" ? `<button class="tab" data-action="scan-search">${ic}<span>${l}</span></button>`
      : `<button class="tab ${state.tab === k ? "active" : ""}" data-action="tab" data-tab="${k}">${ic}<span>${l}</span></button>`).join("");
  }
  function renderCta() {
    const t = top();
    let html = "";
    if (t && t.name === "buy") html = `<button class="btn btn-primary btn-block" data-action="save-buy">${IC.in} ${state.draft && state.draft.editId ? "Saqlash" : "Kirim qilish"}</button>`;
    if (t && t.name === "sell") html = `<button class="btn btn-primary btn-block" data-action="save-sell">${IC.out} Sotish${state.draft && state.draft.price ? " · " + esc(money(state.draft.price)) : ""}</button>`;
    if (t && t.name === "cust-edit") html = `<button class="btn btn-primary btn-block" data-action="save-cust">Saqlash</button>`;
    $("#cta-bar").innerHTML = html;
    $("#cta-bar").classList.toggle("hidden", !html);
  }
  function render(scrollTop) {
    renderChrome(); renderTabbar();
    const t = top();
    let html;
    if (!user) html = "";
    else if (t) html = ({ buy: viewBuy, sell: viewSell, phone: viewPhone, customer: viewCustomer, "cust-edit": viewCustEdit, settings: viewSettings })[t.name](t);
    else html = ({ home: viewHome, stock: viewStock, customers: viewCustomers, report: viewReport })[state.tab]();
    $("#view").innerHTML = `<div class="view">${html}</div>`;
    renderCta();
    if (scrollTop) window.scrollTo(0, 0);
    if (!user) openLogin();
  }

  /* ======================= Asosiy sahifa ======================= */
  const monthRange = (y, m) => [new Date(y, m, 1).getTime(), new Date(y, m + 1, 1).getTime()];
  function monthStats(y, m, cutoff) {
    const [a, b0] = monthRange(y, m), b = cutoff ? Math.min(b0, cutoff) : b0;
    const s = sold().filter(p => p.soldAt >= a && p.soldAt < b);
    const bought = db.phones.filter(p => p.buyAt >= a && p.buyAt < b);
    const revenue = s.reduce((x, p) => x + p.sellPrice, 0), profit = s.reduce((x, p) => x + profitOf(p), 0);
    return { s, bought, revenue, profit, count: s.length, buySum: bought.reduce((x, p) => x + p.buyPrice, 0) };
  }
  // Joriy oy bo'lsa — o'tgan oyning xuddi shu kunigacha bo'lgan qismi bilan solishtiramiz
  function prevStats(y, m) {
    const now = new Date(), py = m ? y : y - 1, pm = m ? m - 1 : 11;
    const isCur = y === now.getFullYear() && m === now.getMonth();
    if (!isCur) return { ...monthStats(py, pm), partial: false };
    const dim = new Date(py, pm + 1, 0).getDate();
    const cut = new Date(py, pm, Math.min(now.getDate(), dim), now.getHours(), now.getMinutes()).getTime();
    return { ...monthStats(py, pm, cut), partial: true, label: `O'tgan oyning 1–${Math.min(now.getDate(), dim)}-kunlari` };
  }
  function trend(cur, prev) {
    if (!prev) return "";
    const d = Math.round((cur - prev) / Math.abs(prev) * 100);
    return `<span class="trend ${d >= 0 ? "up" : "down"}">${d >= 0 ? "▲" : "▼"} ${Math.abs(d)}%</span>`;
  }
  function events(limit, filter) {
    const ev = [];
    db.phones.forEach(p => { ev.push({ t: p.buyAt, type: "in", p }); if (p.status === "sold") ev.push({ t: p.soldAt, type: "out", p }); });
    return ev.filter(filter || (() => true)).sort((a, b) => b.t - a.t).slice(0, limit);
  }
  function eventRow(e) {
    const p = e.p, c = custById(e.type === "in" ? p.fromId : p.toId);
    const who = e.type === "in" ? (c ? c.name : p.supplier || "Ta'minotchi") : (c ? c.name : "Xaridor");
    const price = e.type === "in" ? (isOwner() ? "−" + num(p.buyPrice) : "") : "+" + num(p.sellPrice);
    return `<button class="item" data-action="open-phone" data-id="${p.id}"><div class="ph ${e.type}">${e.type === "in" ? IC.in : IC.out}</div>
      <div class="body"><div class="t">${esc(p.model)} ${esc(p.memory)}</div><div class="s">${e.type === "in" ? "Kirim" : "Sotuv"} · ${esc(who)}</div></div>
      <div class="r"><b>${price}</b><small>${esc(fday(e.t))}</small></div></button>`;
  }
  function viewHome() {
    return `${searchBox("q", state.q, "IMEI, model yoki mijoz qidirish", "scan-search")}<div id="home-body">${homeContent()}</div>`;
  }
  function homeContent() {
    if (state.q.trim()) return searchResults(state.q);
    const now = new Date(), y = now.getFullYear(), m = now.getMonth();
    const cur = monthStats(y, m), prev = prevStats(y, m);
    const st = inStock(), stValue = st.reduce((x, p) => x + p.buyPrice, 0);
    const todayStart = new Date(y, m, now.getDate()).getTime();
    let kpis;
    if (isOwner()) {
      kpis = `<div class="kpis">
        <div class="kpi hero wide"><small>${cap(MONTHS[m])} oyi foydasi</small><b>${esc(money(cur.profit))}${trend(cur.profit, prev.profit)}</b><div class="sub">${esc(prev.label || "O'tgan oy")}: ${esc(money(prev.profit))}</div></div>
        <div class="kpi"><small>Sotildi</small><b>${cur.count} ta</b><div class="sub">tushum ${esc(short(cur.revenue))}</div></div>
        <div class="kpi"><small>Kirim</small><b>${cur.bought.length} ta</b><div class="sub">${esc(short(cur.buySum))} so'm</div></div>
        <div class="kpi wide" data-action="tab" data-tab="stock" role="button"><small>Omborda</small><b>${st.length} ta telefon</b><div class="sub">qiymati ${esc(money(stValue))}</div></div></div>`;
    } else {
      const mine = sold().filter(p => p.sellBy === me());
      kpis = `<div class="kpis">
        <div class="kpi hero"><small>Bugun sotdim</small><b>${mine.filter(p => p.soldAt >= todayStart).length} ta</b></div>
        <div class="kpi"><small>Bu oy sotdim</small><b>${mine.filter(p => p.soldAt >= monthRange(y, m)[0]).length} ta</b></div>
        <div class="kpi wide" data-action="tab" data-tab="stock" role="button"><small>Omborda</small><b>${st.length} ta telefon</b></div></div>`;
    }
    return homeBody(kpis);
  }
  function homeBody(kpis) {
    const ev = events(8);
    return `<div class="actions">
        <button class="act in" data-action="new-buy"><span class="ico">${IC.in}</span><span><b>Kirim</b><small>Telefon sotib olish</small></span></button>
        <button class="act out" data-action="new-sell"><span class="ico">${IC.out}</span><span><b>Sotish</b><small>Ombordan sotish</small></span></button></div>
      <div class="section-h">${cap(MONTHS[new Date().getMonth()])}</div>${kpis}
      <div class="section-h">So'nggi amallar</div>
      ${ev.length ? `<div class="list">${ev.map(eventRow).join("")}</div>` : `<div class="empty"><b>Hali amal yo'q</b>Birinchi kirimni kiriting</div>`}
      ${db.demo ? `<p class="demo-note">Bu demo: ma'lumotlar namunaviy va faqat shu telefonda saqlanadi.<br>Tozalash: yuqoridagi ism → Sozlamalar.</p>` : ""}`;
  }
  const searchBox = (id, val, ph, scanAction) => `<div class="search">${IC.search}<input id="${id}" type="search" inputmode="search" placeholder="${esc(ph)}" value="${esc(val)}" autocomplete="off">${scanAction ? `<button class="scan-btn" data-action="${scanAction}" aria-label="Skanerlash">${IC.scan}</button>` : ""}</div>`;

  /* ---------- IMEI tekshirish / qidiruv ---------- */
  const phoneMatch = (p, q) => (p.imei1 + " " + p.imei2 + " " + p.brand + " " + p.model + " " + p.memory + " " + p.color).toLowerCase().includes(q);
  const custMatch = (c, q) => { const d = q.replace(/\D/g, ""); return c.name.toLowerCase().includes(q) || (d.length >= 3 && c.phone.replace(/\D/g, "").includes(d)) || (c.passport || "").toLowerCase().includes(q); };
  function searchResults(raw) {
    const q = raw.trim().toLowerCase(), digits = q.replace(/\D/g, "");
    let html = "";
    if (/^\d{15}$/.test(digits) && digits.length === q.replace(/\s/g, "").length) {
      const hits = db.phones.filter(p => p.imei1 === digits || p.imei2 === digits).sort((a, b) => b.buyAt - a.buyAt);
      const valid = window.imeiValid(digits);
      if (!hits.length) {
        html += `<div class="card" style="padding:16px;margin-top:12px"><div style="font-weight:800;font-size:17px">Bu IMEI bazada yo'q</div>
          <div class="${valid ? "ok-text" : "warn-text"}" style="font-size:14px;margin-top:4px">${valid ? "✓ IMEI raqami to'g'ri tuzilgan" : "⚠ IMEI nazorat raqami xato — raqamlarni qayta tekshiring"}</div>
          <p class="muted" style="margin:8px 0 12px;font-size:13.5px">Bu telefon do'koningizdan o'tmagan.</p>
          <button class="btn btn-ghost btn-block" data-action="new-buy" data-imei="${digits}">${IC.in} Shu IMEI bilan kirim qilish</button></div>`;
      } else {
        html += `<div class="section-h">IMEI tarixi</div>` + hits.map(p => imeiHistoryCard(p)).join("");
      }
      return html;
    }
    const ph = db.phones.filter(p => phoneMatch(p, q)).sort((a, b) => (a.status === "stock" ? -1 : 1) - (b.status === "stock" ? -1 : 1) || b.buyAt - a.buyAt).slice(0, 30);
    const cs = db.customers.filter(c => custMatch(c, q)).slice(0, 15);
    if (ph.length) html += `<div class="section-h">Telefonlar <span class="muted" style="font-size:14px">${ph.length}</span></div><div class="list">${ph.map(phoneRow).join("")}</div>`;
    if (cs.length) html += `<div class="section-h">Mijozlar</div><div class="list">${cs.map(custRow).join("")}</div>`;
    if (!html) html = `<div class="empty"><b>Hech narsa topilmadi</b>${digits.length > 0 && digits.length < 15 ? `IMEI ${digits.length}/15 raqam` : "Boshqa so'z bilan qidiring"}</div>`;
    return html;
  }
  function imeiHistoryCard(p) {
    const from = custById(p.fromId), to = custById(p.toId);
    return `<div class="card" style="padding:4px 16px;margin-bottom:10px" data-action="open-phone" data-id="${p.id}" role="button">
      <div class="kv"><b style="font-size:16px">${esc(p.model)} ${esc(p.memory)}</b><span class="badge ${p.status}">${p.status === "sold" ? "Sotilgan" : "Omborda"}</span></div>
      <div class="kv"><span>Olingan</span><span>${esc(fdate(p.buyAt, true))}</span></div>
      <div class="kv"><span>Kimdan</span><span>${from ? esc(from.name) + "<br><small class='muted'>" + esc(showPhone(from.phone)) + (from.passport ? " · " + esc(from.passport) : "") + "</small>" : esc(p.supplier || "—")}</span></div>
      ${p.status === "sold" ? `<div class="kv"><span>Sotilgan</span><span>${esc(fdate(p.soldAt, true))}</span></div><div class="kv"><span>Kimga</span><span>${to ? esc(to.name) + "<br><small class='muted'>" + esc(showPhone(to.phone)) + "</small>" : "—"}</span></div>
        ${p.warranty ? `<div class="kv"><span>Kafolat</span><span>${warrantyText(p)}</span></div>` : ""}` : ""}
    </div>`;
  }
  function warrantyText(p) {
    if (!p.warranty) return "Yo'q";
    const until = new Date(p.soldAt); until.setMonth(until.getMonth() + p.warranty);
    const active = until.getTime() > Date.now();
    return `${p.warranty} oy · ${fdate(until.getTime())} gacha <span class="badge ${active ? "stock" : "old"}">${active ? "amalda" : "tugagan"}</span>`;
  }

  /* ======================= Ombor ======================= */
  function phoneRow(p) {
    const b = brandOf(p.brand), d = days(p.buyAt);
    const right = p.status === "sold"
      ? `<b>${esc(num(p.sellPrice))}</b><small>${isOwner() ? `<span style="color:var(--green)">+${esc(short(profitOf(p)))}</span> · ` : ""}${esc(fdate(p.soldAt))}</small>`
      : `${isOwner() ? `<b>${esc(num(p.buyPrice))}</b>` : ""}<small>${d > 30 ? `<span class="badge old">${d} kun</span>` : d + " kun"}</small>`;
    return `<button class="item" data-action="open-phone" data-id="${p.id}"><div class="ph" style="background:${b.color}">${esc(b.id === "Boshqa" ? "📱" : b.id.slice(0, 2))}</div>
      <div class="body"><div class="t">${esc(p.model)} ${esc(p.memory)}</div><div class="s">${esc(p.color)} · ${p.cond === "new" ? "yangi" : "b/u " + (p.battery ? p.battery + "%" : "")} · <span class="mono">${esc(imeiShort(p.imei1))}</span></div></div>
      <div class="r">${right}</div></button>`;
  }
  function stockList() {
    const q = state.stockQ.trim().toLowerCase();
    let list = (state.stockMode === "stock" ? inStock() : sold());
    if (state.stockBrand !== "all") list = list.filter(p => p.brand === state.stockBrand);
    if (q) list = list.filter(p => phoneMatch(p, q));
    list.sort((a, b) => state.stockMode === "stock" ? a.buyAt - b.buyAt : b.soldAt - a.soldAt);
    const shown = list.slice(0, 120);
    return list.length ? `<div class="list">${shown.map(phoneRow).join("")}</div>${list.length > shown.length ? `<p class="demo-note">Yana ${list.length - shown.length} ta — qidiruvdan foydalaning</p>` : ""}` : `<div class="empty"><b>${state.stockMode === "stock" ? "Omborda telefon yo'q" : "Sotilgan telefon yo'q"}</b>${q ? "Qidiruvni o'zgartiring" : ""}</div>`;
  }
  function viewStock() {
    const base = state.stockMode === "stock" ? inStock() : sold();
    const brands = BRANDS.filter(b => base.some(p => p.brand === b.id));
    const val = inStock().reduce((x, p) => x + p.buyPrice, 0);
    return `<h1 class="page-title">Ombor</h1>
      <div class="seg" style="margin-bottom:12px"><button class="${state.stockMode === "stock" ? "active" : ""}" data-action="stock-mode" data-v="stock">Omborda · ${inStock().length}</button><button class="${state.stockMode === "sold" ? "active" : ""}" data-action="stock-mode" data-v="sold">Sotilgan · ${sold().length}</button></div>
      ${searchBox("stockQ", state.stockQ, "Model yoki IMEI", "scan-stock")}
      <div class="chips"><button class="chip ${state.stockBrand === "all" ? "active" : ""}" data-action="brand" data-v="all">Hammasi <i>${base.length}</i></button>${brands.map(b => `<button class="chip ${state.stockBrand === b.id ? "active" : ""}" data-action="brand" data-v="${esc(b.id)}">${esc(b.id)} <i>${base.filter(p => p.brand === b.id).length}</i></button>`).join("")}</div>
      ${isOwner() && state.stockMode === "stock" ? `<p class="muted" style="margin:-2px 4px 10px;font-size:13px">Ombor qiymati: <b style="color:var(--text)">${esc(money(val))}</b> · eskilari tepada</p>` : ""}
      <div id="stock-list">${stockList()}</div>`;
  }

  /* ======================= Telefon kartasi ======================= */
  function viewPhone(t) {
    const p = phoneById(t.id);
    if (!p) return `<div class="empty"><b>Topilmadi</b></div>`;
    const b = brandOf(p.brand), from = custById(p.fromId), to = custById(p.toId);
    const copy = (v) => `<span class="mono">${esc(v)}</span> <button class="copy" data-action="copy" data-v="${esc(v)}">nusxa</button>`;
    const pct = p.buyPrice ? Math.round(profitOf(p) / p.buyPrice * 100) : 0;
    return `<div class="d-head"><div class="d-ico" style="background:${b.color}">📱</div><div><h1>${esc(p.model)} ${esc(p.memory)}</h1>
        <div style="margin-top:5px"><span class="badge ${p.status}">${p.status === "sold" ? "Sotilgan" : "Omborda"}</span> <span class="badge ${p.cond}">${COND[p.cond]}</span> <span class="muted" style="font-size:13.5px">${esc(p.color)}</span></div></div></div>
      <div class="form-group"><div class="kv"><span>IMEI 1</span><span>${copy(p.imei1)}</span></div>${p.imei2 ? `<div class="kv"><span>IMEI 2</span><span>${copy(p.imei2)}</span></div>` : ""}
        ${p.cond === "used" ? `<div class="kv"><span>Batareya</span><span>${p.battery ? p.battery + "%" : "—"}</span></div><div class="kv"><span>Komplekt</span><span>${KIT[p.kit] || "—"}</span></div>` : ""}</div>
      <div class="block-label">📥 Kirim</div>
      <div class="form-group"><div class="kv"><span>Sana</span><span>${esc(fdate(p.buyAt, true))}</span></div>
        <div class="kv"><span>Kimdan</span><span>${from ? `<button class="copy" data-action="open-cust" data-id="${from.id}">${esc(from.name)}</button>` : esc(p.supplier || "—")}</span></div>
        ${isOwner() ? `<div class="kv"><span>Olish narxi</span><b>${esc(money(p.buyPrice))}</b></div>` : ""}
        <div class="kv"><span>Qabul qildi</span><span>${esc(personName(p.buyBy))}</span></div>
        ${p.status === "stock" ? `<div class="kv"><span>Omborda</span><span>${days(p.buyAt)} kun</span></div>` : ""}</div>
      ${p.status === "sold" ? `<div class="block-label">📤 Sotuv</div>
      <div class="form-group"><div class="kv"><span>Sana</span><span>${esc(fdate(p.soldAt, true))}</span></div>
        <div class="kv"><span>Kimga</span><span>${to ? `<button class="copy" data-action="open-cust" data-id="${to.id}">${esc(to.name)}</button>` : "—"}</span></div>
        <div class="kv"><span>Sotish narxi</span><b>${esc(money(p.sellPrice))}</b></div>
        ${isOwner() ? `<div class="kv"><span>Foyda</span><b style="color:${profitOf(p) >= 0 ? "var(--green)" : "var(--red)"}">${profitOf(p) >= 0 ? "+" : ""}${esc(money(profitOf(p)))} (${pct}%)</b></div>` : ""}
        <div class="kv"><span>To'lov</span><span>${PAY[p.pay] || "—"}</span></div>
        <div class="kv"><span>Kafolat</span><span>${warrantyText(p)}</span></div>
        <div class="kv"><span>Sotdi</span><span>${esc(personName(p.sellBy))}</span></div></div>` : ""}
      ${p.note ? `<div class="block-label">Izoh</div><div class="form-group"><div class="kv"><span>${esc(p.note)}</span><span></span></div></div>` : ""}
      <div class="btns">${p.status === "stock"
        ? `<button class="btn btn-primary" data-action="new-sell" data-id="${p.id}">${IC.out} Sotish</button><button class="btn btn-ghost" data-action="edit-phone" data-id="${p.id}">Tahrirlash</button>`
        : `<button class="btn btn-ghost" data-action="receipt" data-id="${p.id}">📋 Chek</button>${isOwner() ? `<button class="btn btn-ghost" data-action="unsell" data-id="${p.id}">↩ Qaytarish</button>` : ""}`}</div>
      ${isOwner() ? `<button class="btn btn-danger btn-block" style="margin-top:10px" data-action="del-phone" data-id="${p.id}">O'chirish</button>` : ""}`;
  }
  function receiptText(p) {
    const to = custById(p.toId);
    return [`${db.shop.name}${db.shop.address ? " — " + db.shop.address : ""}`, `Sotuv cheki · ${fdate(p.soldAt, true)}`, "",
      `Telefon: ${p.brand} ${p.model} ${p.memory}, ${p.color} (${COND[p.cond].toLowerCase()})`, `IMEI 1: ${p.imei1}`, p.imei2 ? `IMEI 2: ${p.imei2}` : "",
      `Narx: ${money(p.sellPrice)} (${(PAY[p.pay] || "").toLowerCase()})`, `Kafolat: ${p.warranty ? p.warranty + " oy" : "yo'q"}`, to ? `Xaridor: ${to.name}, ${showPhone(to.phone)}` : "", `Sotuvchi: ${personName(p.sellBy)}`].filter(x => x !== "").join("\n");
  }

  /* ======================= Mijozlar ======================= */
  function custStats(c) { return { sold: db.phones.filter(p => p.fromId === c.id).length, bought: db.phones.filter(p => p.toId === c.id).length }; }
  function custRow(c) {
    const s = custStats(c);
    const parts = [s.bought ? `${s.bought} ta oldi` : "", s.sold ? `${s.sold} ta sotdi` : ""].filter(Boolean).join(" · ");
    return `<button class="item" data-action="open-cust" data-id="${c.id}"><div class="ph out" style="border-radius:50%">${esc(initials(c.name))}</div>
      <div class="body"><div class="t">${esc(c.name)}</div><div class="s">${esc(showPhone(c.phone))}${c.passport ? " · " + esc(c.passport) : ""}</div></div>
      <div class="r"><small>${esc(parts)}</small></div></button>`;
  }
  function custList() {
    const q = state.custQ.trim().toLowerCase();
    const last = (c) => Math.max(c.createdAt || 0, ...db.phones.filter(p => p.fromId === c.id || p.toId === c.id).map(p => p.toId === c.id ? p.soldAt : p.buyAt));
    let list = db.customers.filter(c => !q || custMatch(c, q));
    list = list.map(c => [c, last(c)]).sort((a, b) => b[1] - a[1]).map(x => x[0]);
    const shown = list.slice(0, 100);
    return list.length ? `<div class="list">${shown.map(custRow).join("")}</div>${list.length > shown.length ? `<p class="demo-note">Yana ${list.length - shown.length} ta — qidiruvdan foydalaning</p>` : ""}` : `<div class="empty"><b>Mijoz topilmadi</b></div>`;
  }
  function viewCustomers() {
    return `<div class="section-h" style="margin-top:6px"><span class="page-title" style="margin:0">Mijozlar</span><button class="link-btn" data-action="new-cust">+ Yangi</button></div>
      ${searchBox("custQ", state.custQ, "Ism, telefon yoki pasport", "")}
      <p class="muted" style="margin:10px 4px;font-size:13px">Jami ${db.customers.length} ta mijoz · telefon sotgan va sotib olganlar</p>
      <div id="cust-list">${custList()}</div>`;
  }
  function viewCustomer(t) {
    const c = custById(t.id);
    if (!c) return `<div class="empty"><b>Topilmadi</b></div>`;
    const boughtList = db.phones.filter(p => p.toId === c.id).sort((a, b) => b.soldAt - a.soldAt);
    const soldList = db.phones.filter(p => p.fromId === c.id).sort((a, b) => b.buyAt - a.buyAt);
    const spent = boughtList.reduce((x, p) => x + p.sellPrice, 0);
    return `<div class="d-head"><div class="d-ico" style="background:var(--grad);border-radius:50%;font-size:22px;font-weight:800">${esc(initials(c.name))}</div><div><h1>${esc(c.name)}</h1><div class="muted" style="margin-top:3px">Mijoz · ${esc(fdate(c.createdAt))} dan</div></div></div>
      <div class="form-group"><div class="kv"><span>Telefon</span><span>${c.phone ? `<a class="copy" href="tel:${esc(c.phone)}">${esc(showPhone(c.phone))}</a>` : "—"}</span></div>
        <div class="kv"><span>Pasport</span><span class="mono">${esc(c.passport || "—")}</span></div>
        ${c.note ? `<div class="kv"><span>Izoh</span><span>${esc(c.note)}</span></div>` : ""}
        ${boughtList.length ? `<div class="kv"><span>Jami xarid</span><b>${esc(money(spent))}</b></div>` : ""}</div>
      <div class="btns">${c.phone ? `<a class="btn btn-primary" style="text-decoration:none" href="tel:${esc(c.phone)}">Qo'ng'iroq</a>` : ""}<button class="btn btn-ghost" data-action="edit-cust" data-id="${c.id}">Tahrirlash</button></div>
      ${boughtList.length ? `<div class="section-h">Bizdan sotib olgan · ${boughtList.length}</div><div class="list">${boughtList.map(phoneRow).join("")}</div>` : ""}
      ${soldList.length ? `<div class="section-h">Bizga sotgan · ${soldList.length}</div><div class="list">${soldList.map(phoneRow).join("")}</div>` : ""}`;
  }
  function viewCustEdit(t) {
    const d = state.draft;
    return `<h1 class="form-title">${t.id ? "Mijozni tahrirlash" : "Yangi mijoz"}</h1>
      <div class="form-group" style="margin-top:14px">${custFields(d, true)}
        ${field("note", "Izoh", `<textarea id="f-note" data-d="note" rows="2" maxlength="200" placeholder="Masalan: doimiy mijoz">${esc(d.note || "")}</textarea>`)}</div>`;
  }

  /* ======================= Formalar ======================= */
  function field(name, label, inner, extraHtml) {
    const err = state.errors[name];
    return `<div class="field ${err ? "error" : ""}" data-field="${name}"><label for="f-${name}">${esc(label)}</label>${inner}${err ? `<div class="err-text">${esc(err)}</div>` : ""}${extraHtml || ""}</div>`;
  }
  const moneyField = (name, label, val) => field(name, label, `<div class="money-input"><input id="f-${name}" data-d="${name}" data-money inputmode="numeric" placeholder="0" value="${val ? num(val) : ""}" autocomplete="off"><span>so'm</span></div>`);
  function custFields(d, standalone) {
    const linked = !standalone && d.custId && custById(d.custId);
    if (linked) {
      return `<div class="cust-pick"><div class="av">${esc(initials(linked.name))}</div><div style="flex:1;min-width:0"><b>${esc(linked.name)}</b><div class="muted" style="font-size:13px">${esc(showPhone(linked.phone))}${linked.passport ? " · " + esc(linked.passport) : ""}</div></div><button class="link-btn" data-action="unlink-cust">O'zgartirish</button></div>`;
    }
    return field("cname", "Ism familiya", `<input id="f-cname" data-d="cname" data-sugg="1" maxlength="60" placeholder="Masalan: Aziz Karimov" value="${esc(d.cname || "")}" autocomplete="off">`)
      + field("cphone", "Telefon", `<div class="with-btn"><span class="muted">+998</span><input id="f-cphone" data-d="cphone" data-sugg="1" type="tel" inputmode="numeric" placeholder="90 123 45 67" value="${esc(fmtPhone(d.cphone || ""))}" autocomplete="off"></div>`)
      + field("cpass", "Pasport seriyasi (ixtiyoriy)", `<input id="f-cpass" data-d="cpass" maxlength="9" placeholder="AA1234567" value="${esc(d.cpass || "")}" autocomplete="off" style="text-transform:uppercase">`)
      + (standalone ? "" : `<div id="sugg"></div>`);
  }
  function suggestions(d) {
    const q = (d.cname || "").trim().toLowerCase(), ph = (d.cphone || "").replace(/\D/g, "");
    if (q.length < 2 && ph.length < 3) return "";
    const list = db.customers.filter(c => (q.length >= 2 && c.name.toLowerCase().includes(q)) || (ph.length >= 3 && c.phone.replace(/\D/g, "").includes(ph))).slice(0, 4);
    if (!list.length) return `<div class="ok-text" style="padding:0 0 10px">Yangi mijoz sifatida saqlanadi</div>`;
    return `<div style="padding:0 0 6px"><div class="muted" style="font-size:12px;font-weight:700;margin:2px 0 2px">BAZADA BOR:</div>${list.map(c => `<button class="cust-pick" data-action="link-cust" data-id="${c.id}" style="padding:8px 0"><div class="av" style="width:34px;height:34px;font-size:13px">${esc(initials(c.name))}</div><div style="min-width:0"><b>${esc(c.name)}</b><div class="muted" style="font-size:12.5px">${esc(showPhone(c.phone))}</div></div></button>`).join("")}</div>`;
  }
  // Mijozni draft'dan olish yoki yaratish
  function resolveCustomer(d) {
    if (d.custId && custById(d.custId)) return d.custId;
    const name = (d.cname || "").trim(), phone = (d.cphone || "").replace(/\D/g, "");
    if (!name && !phone) return null;
    const c = { id: uid(), name: name || "Ismsiz mijoz", phone: phone ? "+998" + phone : "", passport: (d.cpass || "").toUpperCase().trim(), note: "", createdAt: Date.now() };
    db.customers.push(c);
    return c.id;
  }
  function custErrors(d, e) {
    if (d.custId) return;
    const phone = (d.cphone || "").replace(/\D/g, "");
    if (phone && phone.length !== 9) e.cphone = "Telefon 9 ta raqam bo'lsin: 90 123 45 67";
    if (d.cpass && !/^[A-Z]{2}\d{7}$/.test(d.cpass.toUpperCase().trim())) e.cpass = "Format: AA1234567";
  }

  /* ---------- Kirim ---------- */
  function imeiStatus(v, d, which) {
    if (!v) return which === 1 ? "" : "";
    if (!/^\d+$/.test(v)) return `<div class="err-text">Faqat raqam</div>`;
    if (v.length < 15) return `<div class="muted" style="font-size:12.5px;margin-top:3px">${v.length}/15 raqam</div>`;
    if (!window.imeiValid(v)) return `<div class="err-text">Nazorat raqami xato — IMEI ni qayta tekshiring</div>`;
    const other = db.phones.filter(p => p.id !== d.editId && (p.imei1 === v || p.imei2 === v));
    const st = other.find(p => p.status === "stock");
    if (st) return `<div class="err-text">Bu IMEI omborda bor: ${esc(st.model)} (${esc(fdate(st.buyAt))})</div>`;
    const was = other.sort((a, b) => b.soldAt - a.soldAt)[0];
    if (was) { const to = custById(was.toId); return `<div class="warn-text">⚠ Bu telefon oldin sotilgan: ${esc(fdate(was.soldAt))}${to ? ", " + esc(to.name) : ""}</div>`; }
    return `<div class="ok-text">✓ IMEI to'g'ri</div>`;
  }
  function newBuyDraft(imei) { return { imei1: imei || "", imei2: "", brand: "", model: "", memory: "128 GB", color: "", cond: "used", battery: "", kit: "full", price: 0, src: "cust", supplier: "", custId: null, cname: "", cphone: "", cpass: "", note: "" }; }
  function viewBuy() {
    const d = state.draft, br = brandOf(d.brand);
    const imeiInput = (k, label) => field(k, label, `<div class="with-btn"><input id="f-${k}" class="mono" data-d="${k}" inputmode="numeric" maxlength="15" placeholder="15 ta raqam" value="${esc(d[k])}" autocomplete="off" style="font-size:18px"><button class="scan-btn" data-action="scan-field" data-v="${k}" aria-label="Skanerlash">${IC.scan}</button></div>`, `<div id="st-${k}">${imeiStatus(d[k], d, k === "imei1" ? 1 : 2)}</div>`);
    return `<h1 class="form-title">${d.editId ? "Tahrirlash" : "Kirim — telefon olish"}</h1>
      <p class="form-sub">IMEI ni qutidagi shtrix-koddan skanerlang yoki <b>*#06#</b> terib ko'ring.</p>
      <div class="form-group">${imeiInput("imei1", "IMEI 1 *")}${imeiInput("imei2", "IMEI 2 (ikki SIM bo'lsa)")}</div>
      <div class="block-label">Telefon</div>
      <div class="form-group">${field("brand", "Brend *", `<div class="opt-row" style="padding:4px 0 2px">${BRANDS.map(b => `<button class="opt ${d.brand === b.id ? "active" : ""}" data-action="set" data-k="brand" data-v="${esc(b.id)}">${esc(b.id)}</button>`).join("")}</div>`)}
        ${field("model", "Model *", `<input id="f-model" data-d="model" list="models" maxlength="40" placeholder="${esc(br.models[0] ? br.models[0][0] : "Model nomi")}" value="${esc(d.model)}" autocomplete="off"><datalist id="models">${br.models.map(m => `<option value="${esc(m[0])}">`).join("")}</datalist>`)}
        ${field("memory", "Xotira", `<div class="opt-row" style="padding:4px 0 2px">${window.MEMORIES.map(m => `<button class="opt ${d.memory === m ? "active" : ""}" data-action="set" data-k="memory" data-v="${m}">${m}</button>`).join("")}</div>`)}
        ${field("color", "Rang", `<input id="f-color" data-d="color" list="colors" maxlength="20" placeholder="Masalan: Qora" value="${esc(d.color)}" autocomplete="off"><datalist id="colors">${window.COLORS.map(c => `<option value="${esc(c)}">`).join("")}</datalist>`)}</div>
      <div class="block-label">Holati</div>
      <div class="seg"><button class="${d.cond === "new" ? "active" : ""}" data-action="set" data-k="cond" data-v="new">Yangi</button><button class="${d.cond === "used" ? "active" : ""}" data-action="set" data-k="cond" data-v="used">Ishlatilgan (b/u)</button></div>
      ${d.cond === "used" ? `<div class="form-group" style="margin-top:10px"><div class="field-row">${field("battery", "Batareya, %", `<input id="f-battery" data-d="battery" inputmode="numeric" maxlength="3" placeholder="85" value="${esc(d.battery)}">`)}
          ${field("kit", "Komplekt", `<select id="f-kit" data-d="kit">${Object.keys(KIT).map(k => `<option value="${k}" ${d.kit === k ? "selected" : ""}>${KIT[k]}</option>`).join("")}</select>`)}</div></div>` : ""}
      <div class="block-label">Narx</div>
      <div class="form-group">${moneyField("price", "Olish narxi *", d.price)}</div>
      <div class="block-label">Kimdan olindi</div>
      <div class="seg" style="margin-bottom:10px"><button class="${d.src === "cust" ? "active" : ""}" data-action="set" data-k="src" data-v="cust">Mijozdan</button><button class="${d.src === "supplier" ? "active" : ""}" data-action="set" data-k="src" data-v="supplier">Ta'minotchidan</button></div>
      <div class="form-group" id="cust-block">${d.src === "cust" ? custFields(d) : field("supplier", "Ta'minotchi (ulgurji, diler)", `<input id="f-supplier" data-d="supplier" maxlength="60" placeholder="Masalan: Malika bozori ulgurji" value="${esc(d.supplier)}">`)}</div>
      ${d.src === "cust" ? `<p class="muted" style="margin:8px 4px 0;font-size:12.5px">B/u telefon olganda pasportni yozib qo'ying — o'g'irlangan telefon chiqsa, kimdan olinganini ko'rsatasiz.</p>` : ""}
      <div class="block-label">Izoh</div>
      <div class="form-group">${field("note", "Izoh", `<textarea id="f-note" data-d="note" rows="2" maxlength="200" placeholder="Masalan: ekranida mayda chiziq bor">${esc(d.note)}</textarea>`)}</div>`;
  }
  function saveBuy() {
    const d = state.draft, e = {};
    const i1 = d.imei1.trim(), i2 = d.imei2.trim();
    const dupStock = (v) => db.phones.some(p => p.id !== d.editId && p.status === "stock" && (p.imei1 === v || p.imei2 === v));
    if (!window.imeiValid(i1)) e.imei1 = i1.length === 15 ? "IMEI xato (nazorat raqami mos emas)" : "IMEI 15 ta raqam bo'lishi kerak";
    else if (dupStock(i1)) e.imei1 = "Bu IMEI allaqachon omborda";
    if (i2 && !window.imeiValid(i2)) e.imei2 = "IMEI 2 xato";
    else if (i2 && (i2 === i1 || dupStock(i2))) e.imei2 = "Bu IMEI takrorlangan";
    if (!d.brand) e.brand = "Brendni tanlang";
    if (!d.model.trim()) e.model = "Modelni yozing";
    if (!d.price) e.price = "Narxni yozing";
    if (d.battery && (+d.battery < 1 || +d.battery > 100)) e.battery = "1–100";
    if (d.src === "cust") custErrors(d, e);
    state.errors = e;
    if (Object.keys(e).length) return failForm();
    const rec = {
      imei1: i1, imei2: i2, brand: d.brand, model: d.model.trim(), memory: d.memory, color: d.color.trim() || "—", cond: d.cond,
      battery: d.cond === "used" ? (+d.battery || 0) : 100, kit: d.cond === "used" ? d.kit : "full", buyPrice: d.price,
      fromId: d.src === "cust" ? resolveCustomer(d) : null, supplier: d.src === "supplier" ? d.supplier.trim() : "", note: d.note.trim()
    };
    let id;
    if (d.editId) { const p = phoneById(d.editId); Object.assign(p, rec); id = p.id; }
    else { id = uid(); db.phones.push({ id, ...rec, buyAt: Date.now(), buyBy: me(), status: "stock" }); }
    save(); haptic("success");
    toast(d.editId ? "Saqlandi" : "Kirim qilindi");
    state.stack.pop(); state.draft = null;
    if (!d.editId) state.stack.push({ name: "phone", id });
    render(true);
  }
  function failForm() {
    haptic("error"); render();
    const f = document.querySelector(".field.error");
    if (f) f.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  /* ---------- Sotish ---------- */
  function newSellDraft(id) { return { phoneId: id || null, pq: "", price: 0, pay: "cash", warranty: 0, custId: null, cname: "", cphone: "", cpass: "", note: "" }; }
  function pickList(q) {
    q = q.trim().toLowerCase();
    const list = inStock().filter(p => !q || phoneMatch(p, q)).sort((a, b) => b.buyAt - a.buyAt).slice(0, 8);
    return list.length ? `<div class="list" style="margin-top:10px">${list.map(p => phoneRow(p).replace('data-action="open-phone"', 'data-action="pick-phone"')).join("")}</div>` : `<div class="empty" style="padding:20px">Omborda mos telefon yo'q</div>`;
  }
  function profitBox(d) {
    const p = phoneById(d.phoneId);
    if (!isOwner() || !p || !d.price) return "";
    const pr = d.price - p.buyPrice, pct = Math.round(pr / p.buyPrice * 100);
    return `<div class="profit-box ${pr < 0 ? "neg" : ""}"><span>${pr < 0 ? "Zarar" : "Foyda"}</span><b>${pr >= 0 ? "+" : ""}${esc(money(pr))} · ${pct}%</b></div>`;
  }
  function viewSell() {
    const d = state.draft, p = phoneById(d.phoneId);
    if (!p) {
      return `<h1 class="form-title">Sotish</h1><p class="form-sub">Ombordan telefonni tanlang yoki IMEI ni skanerlang.</p>
        ${searchBox("pq", d.pq, "Model yoki IMEI", "scan-pick")}
        ${state.errors.phone ? `<div class="err-text" style="margin:8px 4px">${esc(state.errors.phone)}</div>` : ""}
        <div id="pick-list">${pickList(d.pq)}</div>`;
    }
    return `<h1 class="form-title">Sotish</h1>
      <div class="list" style="margin-top:12px">${phoneRow(p).replace('data-action="open-phone"', 'data-action="unpick-phone"').replace('<div class="r">', '<div class="r"><small class="link-btn">O\'zgartirish</small><br>')}</div>
      ${isOwner() ? `<p class="muted" style="margin:8px 4px 0;font-size:13px">Olingan narx: <b style="color:var(--text)">${esc(money(p.buyPrice))}</b> · ${days(p.buyAt)} kun omborda</p>` : ""}
      <div class="block-label">Narx</div>
      <div class="form-group">${moneyField("price", "Sotish narxi *", d.price)}</div>
      <div id="profit">${profitBox(d)}</div>
      <div class="block-label">Xaridor</div>
      <div class="form-group" id="cust-block">${custFields(d)}</div>
      <div class="block-label">To'lov turi</div>
      <div class="seg">${Object.keys(PAY).map(k => `<button class="${d.pay === k ? "active" : ""}" data-action="set" data-k="pay" data-v="${k}">${PAY[k]}</button>`).join("")}</div>
      <div class="block-label">Kafolat</div>
      <div class="opt-row">${[0, 1, 3, 6, 12].map(m => `<button class="opt ${d.warranty === m ? "active" : ""}" data-action="set" data-k="warranty" data-v="${m}">${m ? m + " oy" : "Yo'q"}</button>`).join("")}</div>
      <div class="block-label">Izoh</div>
      <div class="form-group">${field("note", "Izoh", `<textarea id="f-note" data-d="note" rows="2" maxlength="200" placeholder="Masalan: chexol sovg'a qilindi">${esc(d.note)}</textarea>`)}</div>`;
  }
  async function saveSell() {
    const d = state.draft, e = {};
    const p = phoneById(d.phoneId);
    if (!p || p.status !== "stock") e.phone = "Telefonni tanlang";
    if (!d.price) e.price = "Narxni yozing";
    custErrors(d, e);
    state.errors = e;
    if (Object.keys(e).length) return failForm();
    if (isOwner() && d.price < p.buyPrice && !(await ask(`Sotish narxi olingan narxdan past (zarar ${money(p.buyPrice - d.price)}). Davom etamizmi?`))) return;
    Object.assign(p, { status: "sold", soldAt: Date.now(), sellPrice: d.price, toId: resolveCustomer(d), pay: d.pay, warranty: d.warranty, sellBy: me() });
    if (d.note.trim()) p.note = (p.note ? p.note + " · " : "") + d.note.trim();
    save(); haptic("success"); toast("Sotildi");
    state.stack.pop(); state.draft = null;
    const t = top();
    if (!(t && t.name === "phone" && t.id === p.id)) state.stack.push({ name: "phone", id: p.id });
    render(true);
  }

  /* ======================= Hisobot ======================= */
  function viewReport() {
    const { y, m } = state.month, now = new Date();
    const isCur = y === now.getFullYear() && m === now.getMonth();
    const cur = monthStats(y, m), prev = prevStats(y, m);
    const avg = cur.count ? cur.profit / cur.count : 0;
    const margin = cur.revenue - cur.profit ? Math.round(cur.profit / (cur.revenue - cur.profit) * 100) : 0;
    const dim = new Date(y, m + 1, 0).getDate();
    const daily = Array.from({ length: dim }, (_, i) => cur.s.filter(p => new Date(p.soldAt).getDate() === i + 1).reduce((x, p) => x + p.sellPrice, 0));
    const mx = Math.max(1, ...daily);
    const group = (keyFn) => { const g = {}; cur.s.forEach(p => { const k = keyFn(p); g[k] = g[k] || { n: 0, rev: 0, pr: 0 }; g[k].n++; g[k].rev += p.sellPrice; g[k].pr += profitOf(p); }); return Object.entries(g).sort((a, b) => b[1].rev - a[1].rev); };
    const byBrand = group(p => p.brand), bySeller = group(p => personName(p.sellBy)), byModel = group(p => p.model + " " + p.memory).sort((a, b) => b[1].n - a[1].n).slice(0, 5), byPay = group(p => PAY[p.pay] || "—");
    const st = inStock(), old = st.filter(p => days(p.buyAt) > 30);
    const tbl = (rows, cols) => `<div class="list"><table class="tbl"><tr>${cols.map(c => `<th>${c}</th>`).join("")}</tr>${rows}</table></div>`;
    return `<h1 class="page-title">Oylik hisobot</h1>
      <div class="month-nav"><button data-action="month" data-v="-1" aria-label="Oldingi oy">${IC.left}</button><b>${cap(MONTHS[m])} ${y}</b><button data-action="month" data-v="1" ${isCur ? "disabled" : ""} aria-label="Keyingi oy">${IC.right}</button></div>
      <div class="kpis">
        <div class="kpi hero wide"><small>Sof foyda</small><b>${esc(money(cur.profit))}${trend(cur.profit, prev.profit)}</b><div class="sub">${esc(prev.label || "O'tgan oy")}: ${esc(money(prev.profit))}</div></div>
        <div class="kpi"><small>Tushum</small><b>${esc(short(cur.revenue))}</b><div class="sub">${trend(cur.revenue, prev.revenue) || "&nbsp;"}</div></div>
        <div class="kpi"><small>Sotildi</small><b>${cur.count} ta</b><div class="sub">${prev.partial ? "o'tgan oy shu vaqtda" : "o'tgan oy"} ${prev.count} ta</div></div>
        <div class="kpi"><small>O'rtacha foyda</small><b>${esc(short(avg))}</b><div class="sub">har bir telefondan · ${margin}%</div></div>
        <div class="kpi"><small>Kirim (sotib olindi)</small><b>${cur.bought.length} ta</b><div class="sub">${esc(short(cur.buySum))} so'm</div></div></div>
      <div class="section-h">Kunlik tushum</div>
      <div class="list"><div class="bars">${daily.map(v => `<i class="${v ? "" : "zero"}" style="height:${Math.max(2, v / mx * 100)}%" title="${num(v)}"></i>`).join("")}</div><div class="bars-x"><span>1</span><span>${Math.ceil(dim / 2)}</span><span>${dim}</span></div></div>
      ${byBrand.length ? `<div class="section-h">Brendlar bo'yicha</div>${tbl(byBrand.map(([k, v]) => `<tr><td><b>${esc(k)}</b></td><td>${v.n}</td><td>${esc(short(v.rev))}</td><td style="color:var(--green)">+${esc(short(v.pr))}</td></tr>`).join(""), ["Brend", "Soni", "Tushum", "Foyda"])}` : ""}
      ${byModel.length ? `<div class="section-h">Ko'p sotilgan modellar</div>${tbl(byModel.map(([k, v], i) => `<tr><td>${i + 1}. ${esc(k)}</td><td>${v.n} ta</td></tr>`).join(""), ["Model", "Soni"])}` : ""}
      ${bySeller.length ? `<div class="section-h">Sotuvchilar</div>${tbl(bySeller.map(([k, v]) => `<tr><td><b>${esc(k)}</b></td><td>${v.n} ta</td><td>${esc(short(v.rev))}</td></tr>`).join(""), ["Kim", "Soni", "Tushum"])}` : ""}
      ${byPay.length ? `<div class="section-h">To'lov turlari</div><div class="list" style="padding:4px 14px">${byPay.map(([k, v]) => `<div class="kv" style="display:block"><div style="display:flex;justify-content:space-between"><span style="color:var(--text);font-weight:650">${esc(k)}</span><span>${v.n} ta · ${esc(short(v.rev))}</span></div><div class="share-bar"><i style="width:${Math.round(v.rev / cur.revenue * 100)}%"></i></div></div>`).join("")}</div>` : ""}
      <div class="section-h">Ombor holati (hozir)</div>
      <div class="kpis"><div class="kpi"><small>Omborda</small><b>${st.length} ta</b><div class="sub">${esc(short(st.reduce((x, p) => x + p.buyPrice, 0)))} so'm</div></div>
        <div class="kpi" ${old.length ? 'data-action="tab" data-tab="stock" role="button"' : ""}><small>30 kundan ko'p turgan</small><b style="color:${old.length ? "var(--red)" : "inherit"}">${old.length} ta</b><div class="sub">${old.length ? "chegirma qilish kerak" : "hammasi yaxshi"}</div></div></div>
      ${!cur.count ? `<div class="empty"><b>Bu oyda sotuv yo'q</b></div>` : ""}
      <div class="btns" style="margin-top:18px"><button class="btn btn-ghost" data-action="report-copy">📋 Nusxalash</button><button class="btn btn-ghost" data-action="report-csv">⬇️ Excel (CSV)</button></div>`;
  }
  function reportText() {
    const { y, m } = state.month, c = monthStats(y, m);
    return [`${db.shop.name} — ${cap(MONTHS[m])} ${y} hisoboti`, "", `Sotildi: ${c.count} ta`, `Tushum: ${money(c.revenue)}`, `Sof foyda: ${money(c.profit)}`, `Kirim: ${c.bought.length} ta (${money(c.buySum)})`, `Omborda: ${inStock().length} ta`].join("\n");
  }
  function reportCsv() {
    const { y, m } = state.month, [a, b] = monthRange(y, m);
    const rows = db.phones.filter(p => (p.buyAt >= a && p.buyAt < b) || (p.status === "sold" && p.soldAt >= a && p.soldAt < b));
    const cell = (v) => { const s = String(v == null ? "" : v); return /[;"\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
    const dt = (ts) => ts ? new Date(ts).toLocaleString("ru-RU") : "";
    const head = ["IMEI 1", "IMEI 2", "Brend", "Model", "Xotira", "Rang", "Holati", "Kirim sanasi", "Kimdan", "Olish narxi", "Holat", "Sotuv sanasi", "Kimga", "Kimga telefon", "Sotish narxi", "Foyda", "To'lov", "Kafolat (oy)", "Sotuvchi"];
    const lines = rows.map(p => { const f = custById(p.fromId), t = custById(p.toId); return ["'" + p.imei1, p.imei2 ? "'" + p.imei2 : "", p.brand, p.model, p.memory, p.color, COND[p.cond], dt(p.buyAt), f ? f.name : p.supplier, p.buyPrice, p.status === "sold" ? "Sotilgan" : "Omborda", dt(p.soldAt), t ? t.name : "", t ? t.phone : "", p.sellPrice || "", p.status === "sold" ? profitOf(p) : "", PAY[p.pay] || "", p.status === "sold" ? p.warranty : "", p.status === "sold" ? personName(p.sellBy) : ""].map(cell).join(";"); });
    const blob = new Blob(["﻿" + [head.join(";")].concat(lines).join("\r\n")], { type: "text/csv;charset=utf-8" });
    const a2 = document.createElement("a");
    a2.href = URL.createObjectURL(blob); a2.download = `hisobot-${y}-${String(m + 1).padStart(2, "0")}.csv`;
    document.body.appendChild(a2); a2.click(); a2.remove();
    setTimeout(() => URL.revokeObjectURL(a2.href), 5000);
    toast("Fayl yuklandi — Excel'da oching");
  }

  /* ======================= Sozlamalar ======================= */
  function viewSettings() {
    const owner = isOwner();
    return `<h1 class="form-title">Sozlamalar</h1>
      <div class="block-label">Hozir ishlayapti</div>
      <div class="list"><button class="menu-btn" data-action="switch-user"><span class="ico" style="background:var(--accent-soft);color:var(--accent-text)">${IC.user}</span><span style="flex:1">${esc(userName())}<small>Boshqa foydalanuvchiga o'tish</small></span></button></div>
      ${owner ? `<div class="block-label">Do'kon</div>
      <div class="form-group">${field("shopName", "Do'kon nomi", `<input id="f-shopName" data-set="name" maxlength="40" value="${esc(db.shop.name)}">`)}${field("shopAddr", "Manzil (chekda chiqadi)", `<input id="f-shopAddr" data-set="address" maxlength="80" value="${esc(db.shop.address || "")}">`)}</div>
      <div class="block-label">Sotuvchilar</div>
      <div class="list">${db.sellers.map(s => `<div class="item"><div class="ph out" style="border-radius:50%">${esc(initials(s.name))}</div><div class="body"><div class="t">${esc(s.name)}</div><div class="s">${sold().filter(p => p.sellBy === s.id).length} ta sotuv</div></div><button class="link-btn" style="color:var(--red)" data-action="del-seller" data-id="${s.id}">O'chirish</button></div>`).join("")}
        <div class="item"><input id="new-seller" maxlength="30" placeholder="Yangi sotuvchi ismi" style="flex:1;min-width:0;border:0;outline:none;background:none;font-size:16px"><button class="btn btn-ghost btn-sm" data-action="add-seller">Qo'shish</button></div></div>
      <p class="muted" style="margin:8px 4px 0;font-size:12.5px">Sotuvchilar olish narxi, foyda va hisobotni ko'rmaydi.</p>
      <div class="block-label">Ega PIN-kodi</div>
      <div class="form-group"><div class="item" style="padding:6px 0"><input id="new-pin" inputmode="numeric" maxlength="4" placeholder="Yangi 4 xonali PIN" style="flex:1;min-width:0;border:0;outline:none;background:none;font-size:16px"><button class="btn btn-ghost btn-sm" data-action="set-pin">Saqlash</button></div></div>
      <div class="block-label">Ma'lumotlar</div>
      <div class="list">
        <button class="menu-btn" data-action="backup"><span class="ico" style="background:var(--green-soft);color:var(--green)">⬇️</span><span>Zaxira nusxa yuklab olish<small>Hamma ma'lumot bitta faylda</small></span></button>
        <label class="menu-btn" style="cursor:pointer"><span class="ico" style="background:var(--accent-soft)">⬆️</span><span>Zaxiradan tiklash<small>Oldin yuklab olingan fayldan</small></span><input type="file" id="restore-file" accept=".json,application/json" hidden></label>
        <button class="menu-btn" data-action="demo-reset"><span class="ico" style="background:var(--orange-soft)">🔄</span><span>Demo ma'lumotlarni qayta yuklash</span></button>
        <button class="menu-btn" data-action="wipe" style="color:var(--red)"><span class="ico" style="background:var(--red-soft)">🗑</span><span>Hammasini tozalash<small>Toza do'kon bilan boshlash</small></span></button></div>` : ""}
      <p class="demo-note">MobiHisob demo · ma'lumotlar shu qurilmada saqlanadi (${db.phones.length} ta telefon, ${db.customers.length} ta mijoz).</p>`;
  }

  /* ======================= Oynalar (sheet) ======================= */
  function openSheet(html, locked) {
    const root = $("#modal-root");
    root.innerHTML = `<div class="backdrop" ${locked ? "" : 'data-action="close-sheet"'}></div><div class="sheet" role="dialog" aria-modal="true"><div class="grab"></div>${html}</div>`;
    requestAnimationFrame(() => requestAnimationFrame(() => root.querySelectorAll(".backdrop, .sheet").forEach(el => el.classList.add("show"))));
  }
  function closeSheet() {
    const root = $("#modal-root");
    root.querySelectorAll(".backdrop, .sheet").forEach(el => el.classList.remove("show"));
    setTimeout(() => { if (!root.querySelector(".show")) root.innerHTML = ""; }, 300);
  }
  const sheetOpen = () => !!$("#modal-root .sheet");
  function openFab() {
    openSheet(`<h3>Yangi amal</h3><div class="list">
      <button class="menu-btn" data-action="new-buy"><span class="ico" style="background:var(--green-soft);color:var(--green)">${IC.in}</span><span>Kirim<small>Telefon sotib olish, omborga qo'shish</small></span></button>
      <button class="menu-btn" data-action="new-sell"><span class="ico" style="background:var(--accent-soft);color:var(--accent-text)">${IC.out}</span><span>Sotish<small>Ombordagi telefonni sotish</small></span></button>
      <button class="menu-btn" data-action="scan-search"><span class="ico" style="background:var(--orange-soft);color:var(--orange)">${IC.scan}</span><span>IMEI tekshirish<small>Kamera bilan skanerlab, tarixini ko'rish</small></span></button></div>`);
  }
  function openLogin() {
    if ($("#modal-root .login")) return;
    openSheet(`<div class="login"><h3>Kim ishlayapti?</h3><div class="list">
      <button class="menu-btn" data-action="login-owner"><span class="ico" style="background:var(--grad);color:#fff">👑</span><span style="flex:1">Ega<small>Hamma narsa: foyda, hisobot, sozlamalar</small></span>${IC.lock}</button>
      ${db.sellers.map(s => `<button class="menu-btn" data-action="login-seller" data-id="${s.id}"><span class="ico" style="background:var(--accent-soft);color:var(--accent-text);font-weight:800">${esc(initials(s.name))}</span><span>${esc(s.name)}<small>Sotuvchi · kirim va sotuv</small></span></button>`).join("")}</div>
      ${db.demo ? `<p class="demo-note">Demo: ega PIN-kodi <b>${esc(db.shop.ownerPin)}</b></p>` : ""}</div>`, true);
  }
  let pin = "";
  function openPin() {
    pin = "";
    openSheet(`<div class="login"><h3 style="text-align:center">Ega PIN-kodi</h3><div class="pin-dots" id="pin-dots">${"<i></i>".repeat(4)}</div>
      <div class="keypad">${[1, 2, 3, 4, 5, 6, 7, 8, 9, "", 0, "⌫"].map(k => k === "" ? "<span></span>" : `<button data-action="pin" data-v="${k}">${k}</button>`).join("")}</div>
      <button class="btn btn-block" style="margin-top:12px;color:var(--hint)" data-action="login-back">Orqaga</button></div>`, true);
  }
  function pinKey(k) {
    if (k === "⌫") pin = pin.slice(0, -1); else if (pin.length < 4) pin += k;
    haptic("select");
    const dots = $("#pin-dots");
    dots.classList.remove("err");
    dots.innerHTML = [0, 1, 2, 3].map(i => `<i class="${i < pin.length ? "on" : ""}"></i>`).join("");
    if (pin.length === 4) {
      if (pin === String(db.shop.ownerPin)) { setUser({ role: "owner" }); }
      else { haptic("error"); dots.classList.add("err"); pin = ""; setTimeout(() => { dots.classList.remove("err"); dots.innerHTML = "<i></i>".repeat(4); }, 500); }
    }
  }
  function setUser(u) {
    user = u; localStorage.setItem(UKEY, JSON.stringify(u));
    closeSheet(); haptic("success");
    state.stack = []; state.tab = "home"; render(true);
    toast("Xush kelibsiz, " + userName());
  }

  /* ======================= Skaner ======================= */
  async function scan(title, cb) {
    const r = await window.Scanner.open({ title, onResult: (imei) => { haptic("success"); cb(imei); } });
    if (r && r.error) toast(r.error === "camera" ? "Kameraga ruxsat berilmadi — IMEI ni qo'lda yozing" : "Skaner yuklanmadi — IMEI ni qo'lda yozing", true, 4000);
  }

  /* ======================= Toast ======================= */
  let toastTimer;
  function toast(msg, err, ms) {
    const el = $("#toast");
    el.innerHTML = (err ? "" : IC.check) + `<span>${esc(msg)}</span>`;
    el.classList.toggle("err", !!err);
    el.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("show"), ms || 1800);
  }
  async function copyText(text, okMsg) {
    try { await navigator.clipboard.writeText(text); toast(okMsg || "Nusxa olindi"); }
    catch (e) { const ta = document.createElement("textarea"); ta.value = text; document.body.appendChild(ta); ta.select(); try { document.execCommand("copy"); toast(okMsg || "Nusxa olindi"); } catch (e2) { toast("Nusxa olib bo'lmadi", true); } ta.remove(); }
  }
  function download(name, text, type) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
  }

  /* ======================= Hodisalar ======================= */
  function clearError(name) {
    if (!state.errors[name]) return;
    delete state.errors[name];
    const f = document.querySelector(`[data-field="${name}"]`);
    if (f) { f.classList.remove("error"); const et = f.querySelector(".err-text"); if (et) et.remove(); }
  }
  document.addEventListener("click", async (e) => {
    const el = e.target.closest("[data-action]");
    if (!el) return;
    const a = el.dataset.action, id = el.dataset.id, d = state.draft;
    if (sheetOpen() && !["pin", "login-owner", "login-seller", "login-back", "close-sheet"].includes(a)) closeSheet();
    switch (a) {
      case "tab": goTab(el.dataset.tab); break;
      case "back": goBack(); break;
      case "fab": haptic("light"); openFab(); break;
      case "close-sheet": closeSheet(); break;
      case "settings": if (user) { if (top() && top().name === "settings") break; push({ name: "settings" }); } break;
      case "new-buy": state.draft = newBuyDraft(el.dataset.imei); push({ name: "buy" }); break;
      case "new-sell": state.draft = newSellDraft(id); push({ name: "sell" }); break;
      case "edit-phone": { const p = phoneById(id); state.draft = { ...newBuyDraft(), ...p, price: p.buyPrice, battery: p.cond === "used" ? String(p.battery || "") : "", src: p.fromId ? "cust" : "supplier", custId: p.fromId, editId: p.id }; push({ name: "buy" }); break; }
      case "open-phone": push({ name: "phone", id }); break;
      case "open-cust": push({ name: "customer", id }); break;
      case "new-cust": state.draft = { cname: "", cphone: "", cpass: "", note: "" }; push({ name: "cust-edit" }); break;
      case "edit-cust": { const c = custById(id); state.draft = { cname: c.name, cphone: c.phone.replace(/^\+998/, ""), cpass: c.passport, note: c.note || "", editId: c.id }; push({ name: "cust-edit", id }); break; }
      case "save-cust": {
        const e2 = {};
        if (!d.cname.trim()) e2.cname = "Ismni yozing";
        custErrors(d, e2); state.errors = e2;
        if (Object.keys(e2).length) return failForm();
        const rec = { name: d.cname.trim(), phone: d.cphone ? "+998" + d.cphone.replace(/\D/g, "") : "", passport: (d.cpass || "").toUpperCase().trim(), note: (d.note || "").trim() };
        if (d.editId) Object.assign(custById(d.editId), rec); else db.customers.push({ id: uid(), ...rec, createdAt: Date.now() });
        save(); haptic("success"); toast("Saqlandi"); pop(); break;
      }
      case "save-buy": saveBuy(); break;
      case "save-sell": saveSell(); break;
      case "set": {
        const k = el.dataset.k; let v = el.dataset.v;
        if (k === "warranty") v = +v;
        d[k] = v; clearError(k); haptic("select");
        if (k === "brand" && d.model && !brandOf(v).models.some(m => m[0] === d.model)) d.model = "";
        if (k === "cond" && v === "new") d.src = "supplier";
        if (k === "cond" && v === "used") d.src = "cust";
        render(); break;
      }
      case "link-cust": d.custId = id; clearError("cphone"); clearError("cpass"); haptic("select"); $("#cust-block").innerHTML = custFields(d); break;
      case "unlink-cust": d.custId = null; d.cname = ""; d.cphone = ""; d.cpass = ""; $("#cust-block").innerHTML = custFields(d); break;
      case "pick-phone": d.phoneId = id; delete state.errors.phone; haptic("select"); render(true); break;
      case "unpick-phone": d.phoneId = null; render(true); break;
      case "scan-field": { const k = el.dataset.v; scan(k === "imei2" ? "IMEI 2 shtrix-kodini ramkaga to'g'rilang" : null, (imei) => { d[k] = imei; clearError(k); render(); }); break; }
      case "scan-search": scan(null, (imei) => { state.stack = []; state.tab = "home"; state.q = imei; render(true); }); break;
      case "scan-stock": scan(null, (imei) => { state.stockQ = imei; render(); }); break;
      case "scan-pick": scan(null, (imei) => {
        const p = inStock().find(x => x.imei1 === imei || x.imei2 === imei);
        if (p) { d.phoneId = p.id; render(true); } else { d.pq = imei; render(); toast("Bu IMEI omborda yo'q", true, 3000); }
      }); break;
      case "copy": copyText(el.dataset.v, "IMEI nusxa olindi"); break;
      case "receipt": copyText(receiptText(phoneById(id)), "Chek nusxa olindi — Telegram'da xaridorga yuboring"); break;
      case "unsell": {
        if (!(await ask("Sotuv bekor qilinib, telefon omborga qaytarilsinmi?"))) break;
        const p = phoneById(id); ["soldAt", "sellPrice", "toId", "pay", "warranty", "sellBy"].forEach(k => delete p[k]); p.status = "stock";
        save(); toast("Omborga qaytarildi"); render(); break;
      }
      case "del-phone": {
        if (!(await ask("Bu telefon yozuvi butunlay o'chirilsinmi?"))) break;
        db.phones = db.phones.filter(p => p.id !== id); save(); toast("O'chirildi"); pop(); break;
      }
      case "stock-mode": state.stockMode = el.dataset.v; state.stockBrand = "all"; haptic("select"); render(); break;
      case "brand": state.stockBrand = el.dataset.v; haptic("select"); render(); break;
      case "month": { let { y, m } = state.month; m += +el.dataset.v; if (m < 0) { m = 11; y--; } if (m > 11) { m = 0; y++; } state.month = { y, m }; haptic("select"); render(); break; }
      case "report-copy": copyText(reportText(), "Hisobot nusxa olindi"); break;
      case "report-csv": reportCsv(); break;
      case "switch-user": user = null; localStorage.removeItem(UKEY); state.stack = []; render(true); break;
      case "login-owner": haptic("light"); openPin(); break;
      case "login-seller": setUser({ role: "seller", id }); break;
      case "login-back": $("#modal-root").innerHTML = ""; openLogin(); break;
      case "pin": pinKey(el.dataset.v); break;
      case "add-seller": { const inp = $("#new-seller"), n = inp.value.trim(); if (!n) break; db.sellers.push({ id: uid(), name: n }); save(); toast("Sotuvchi qo'shildi"); render(); break; }
      case "del-seller": { if (!(await ask("Sotuvchi o'chirilsinmi? (Uning sotuvlari hisobotda qoladi)"))) break; db.sellers = db.sellers.filter(s => s.id !== id); save(); render(); break; }
      case "set-pin": { const v = $("#new-pin").value.trim(); if (!/^\d{4}$/.test(v)) { toast("PIN 4 ta raqam bo'lsin", true); break; } db.shop.ownerPin = v; save(); toast("PIN o'zgartirildi"); render(); break; }
      case "backup": download(`mobihisob-zaxira-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(db), "application/json"); toast("Zaxira fayl yuklandi"); break;
      case "demo-reset": if (await ask("Hozirgi ma'lumotlar o'chib, demo ma'lumotlar yuklansinmi?")) { db = window.makeDemoData(); save(); toast("Demo ma'lumotlar yuklandi"); state.stack = []; state.tab = "home"; render(true); } break;
      case "wipe": if (await ask("HAMMA ma'lumot o'chiriladi (telefonlar, mijozlar). Ishonchingiz komilmi?")) { db = { v: 1, shop: { ...db.shop }, sellers: db.sellers, customers: [], phones: [], demo: false }; save(); toast("Tozalandi"); state.stack = []; state.tab = "home"; render(true); } break;
    }
  });
  function goBack() {
    if (sheetOpen() && user) return closeSheet();
    if (state.stack.length) pop();
  }
  document.addEventListener("input", (e) => {
    const el = e.target, d = state.draft;
    if (el.id === "q") { state.q = el.value; $("#home-body").innerHTML = homeContent(); return; }
    if (el.id === "stockQ") { state.stockQ = el.value; $("#stock-list").innerHTML = stockList(); return; }
    if (el.id === "custQ") { state.custQ = el.value; $("#cust-list").innerHTML = custList(); return; }
    if (el.id === "pq" && d) { d.pq = el.value; $("#pick-list").innerHTML = pickList(el.value); return; }
    if (el.dataset.set) { db.shop[el.dataset.set] = el.value; save(); $("#shop-name").textContent = db.shop.name || "MobiHisob"; return; }
    if (!el.dataset.d || !d) return;
    const k = el.dataset.d;
    if (k === "imei1" || k === "imei2") { el.value = el.value.replace(/\D/g, "").slice(0, 15); d[k] = el.value; clearError(k); $("#st-" + k).innerHTML = imeiStatus(d[k], d, 1); if (k === "imei1" && el.value.length === 15 && window.imeiValid(el.value)) haptic("success"); return; }
    if (el.dataset.money !== undefined) { const v = el.value.replace(/\D/g, "").slice(0, 10); d[k] = +v || 0; el.value = v ? num(+v) : ""; clearError(k); if ($("#profit")) $("#profit").innerHTML = profitBox(d); renderCta(); return; }
    if (k === "cphone") { const v = el.value.replace(/\D/g, "").replace(/^998(?=\d{9})/, "").slice(0, 9); d.cphone = v; el.value = fmtPhone(v); }
    else if (k === "battery") { el.value = el.value.replace(/\D/g, "").slice(0, 3); d.battery = el.value; }
    else if (k === "cpass") { el.value = el.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 9); d.cpass = el.value; }
    else d[k] = el.value;
    clearError(k);
    if (el.dataset.sugg && $("#sugg")) $("#sugg").innerHTML = suggestions(d);
  });
  document.addEventListener("change", (e) => {
    const el = e.target;
    if (el.dataset.d === "kit" && state.draft) state.draft.kit = el.value;
    if (el.id === "restore-file" && el.files && el.files[0]) {
      const r = new FileReader();
      r.onload = async () => {
        try {
          const nd = JSON.parse(r.result);
          if (!nd || !Array.isArray(nd.phones) || !Array.isArray(nd.customers) || !nd.shop) throw new Error("bad");
          if (!(await ask(`Zaxiradan tiklansinmi? (${nd.phones.length} ta telefon, ${nd.customers.length} ta mijoz). Hozirgi ma'lumotlar almashtiriladi.`))) return;
          db = nd; save(); toast("Tiklandi"); state.stack = []; state.tab = "home"; render(true);
        } catch (err) { toast("Fayl noto'g'ri", true); }
      };
      r.readAsText(el.files[0]);
      el.value = "";
    }
  });

  /* ======================= Mavzu va Telegram ======================= */
  function applyTheme() {
    const dark = inTg ? tg.colorScheme === "dark" : window.matchMedia("(prefers-color-scheme: dark)").matches;
    document.documentElement.classList.toggle("dark", dark);
    if (inTg) { try { if (tgv("6.1")) { tg.setHeaderColor("secondary_bg_color"); tg.setBackgroundColor("secondary_bg_color"); } } catch (e) { /* ignore */ } }
  }
  applyTheme();
  if (inTg) {
    tg.ready(); tg.expand();
    if (tgv("7.7") && tg.disableVerticalSwipes) tg.disableVerticalSwipes();
    tg.onEvent("themeChanged", applyTheme);
    if (tg.BackButton) tg.BackButton.onClick(goBack);
  } else {
    window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", applyTheme);
  }
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") goBack(); });
  render();
})();
