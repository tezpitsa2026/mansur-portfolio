(function () {
  "use strict";
  const CFG = window.APP_CONFIG, CATS = window.CATEGORIES, PRODUCTS = window.PRODUCTS;
  const DEFAULTS = JSON.parse(JSON.stringify(PRODUCTS));
  const tg = window.Telegram && window.Telegram.WebApp;
  const inTg = !!(tg && tg.platform && tg.platform !== "unknown");
  const tgv = (v) => inTg && tg.isVersionAtLeast && tg.isVersionAtLeast(v);
  const tgUser = (inTg && tg.initDataUnsafe && tg.initDataUnsafe.user) || null;

  /* ======================= Saqlash ======================= */
  const store = {
    get(k, d) { try { const v = localStorage.getItem("tm_" + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem("tm_" + k, JSON.stringify(v)); } catch (e) { /* ignore */ } }
  };
  const byId = (id) => PRODUCTS.find(p => p.id === id);
  const visible = () => PRODUCTS.filter(p => !p.hidden);
  function applyMenu(list) { PRODUCTS.splice(0, PRODUCTS.length, ...JSON.parse(JSON.stringify(list && list.length ? list : DEFAULTS))); }
  const cleanCart = (c) => Array.isArray(c) ? c.filter(l => l && byId(l.id) && !byId(l.id).hidden && l.qty > 0).map(l => ({ id: l.id, qty: Math.min(20, l.qty | 0) })) : [];

  const saved = store.get("form", {});
  const state = {
    tab: "home", stack: [], q: "", cat: "all", sort: "pop",
    cart: [], favs: store.get("favs", []), orders: store.get("orders", []),
    instM: 12,
    form: { mode: saved.mode || "delivery", address: saved.address || "", name: saved.name || (tgUser ? [tgUser.first_name, tgUser.last_name].filter(Boolean).join(" ") : ""), phone: saved.phone || "", pay: "cash", months: 12, note: "", loc: null, locStatus: "" },
    errors: {}, sending: false, success: null,
    admin: false, storage: true, draft: null, admSaving: false, uploading: false
  };

  /* ======================= Format ======================= */
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const num = (n) => Math.round(n || 0).toLocaleString("ru-RU").replace(/\s/g, " ");
  const money = (n) => num(n) + " so'm";
  const $ = (s) => document.querySelector(s);
  const disc = (p) => p.oldPrice > p.price ? Math.round((1 - p.price / p.oldPrice) * 100) : 0;
  const instPlan = (m) => CFG.installment.find(x => x.m === m) || CFG.installment[CFG.installment.length - 2];
  const instTotal = (price, m) => Math.round(price * (1 + instPlan(m).p / 100) / 1000) * 1000;
  const monthly = (price, m) => Math.ceil(instTotal(price, m) / m / 1000) * 1000;
  const fmtPhone = (d) => { d = (d || "").replace(/\D/g, "").slice(0, 9); return [d.slice(0, 2), d.slice(2, 5), d.slice(5, 7), d.slice(7, 9)].filter(Boolean).join(" "); };
  const MONTHS = ["yanvar", "fevral", "mart", "aprel", "may", "iyun", "iyul", "avgust", "sentabr", "oktabr", "noyabr", "dekabr"];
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
  const sv = (d, w = 24, extra = "") => `<svg width="${w}" height="${w}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" ${extra}>${d}</svg>`;
  const IC = {
    home: (a) => sv(`<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z" ${a ? 'fill="currentColor"' : ""}/>`),
    fav: (a) => sv(`<path d="M12 20.5s-8-4.7-8-10.6A4.6 4.6 0 0 1 12 7a4.6 4.6 0 0 1 8 2.9c0 5.9-8 10.6-8 10.6z" ${a ? 'fill="currentColor"' : ""}/>`),
    cart: (a) => sv(`<path d="M3 4h2.2l2.3 11.2a1.5 1.5 0 0 0 1.5 1.2h8.3a1.5 1.5 0 0 0 1.5-1.1L20.5 8H6.2" ${a ? 'fill="currentColor" fill-opacity=".25"' : ""}/><circle cx="9.5" cy="20" r="1.4"/><circle cx="17" cy="20" r="1.4"/>`),
    orders: (a) => sv(`<rect x="4" y="3" width="16" height="18" rx="3" ${a ? 'fill="currentColor" fill-opacity=".25"' : ""}/><path d="M8 8h8M8 12h8M8 16h5"/>`),
    admin: (a) => sv(`<circle cx="12" cy="12" r="3" ${a ? 'fill="currentColor"' : ""}/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>`),
    heart: (a) => sv(`<path d="M12 20.5s-8-4.7-8-10.6A4.6 4.6 0 0 1 12 7a4.6 4.6 0 0 1 8 2.9c0 5.9-8 10.6-8 10.6z" ${a ? 'fill="currentColor"' : ""}/>`, 19),
    plus: sv('<path d="M12 5v14M5 12h14"/>', 18, 'stroke-width="2.6"'),
    minus: sv('<path d="M5 12h14"/>', 18, 'stroke-width="2.6"'),
    trash: sv('<path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4.5h6V7"/>', 17),
    search: sv('<circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.2-4.2"/>', 20),
    close: sv('<path d="M6 6l12 12M18 6 6 18"/>', 14, 'stroke-width="2.6"'),
    back: sv('<path d="M15 5l-7 7 7 7"/>', 20, 'stroke-width="2.4"'),
    check: sv('<path d="m5 12.5 4.5 4.5L19 7.5"/>', 18, 'stroke-width="2.6"'),
    checkBig: sv('<path d="m5 12.5 4.5 4.5L19 7.5"/>', 42, 'stroke-width="2.8"'),
    phone: sv('<path d="M5 3.5h3.5l1.7 4.3-2.2 1.4a11 11 0 0 0 6.8 6.8l1.4-2.2 4.3 1.7V19a1.5 1.5 0 0 1-1.6 1.5C10.6 20 4 13.4 3.5 5.1A1.5 1.5 0 0 1 5 3.5z"/>', 18),
    pin: sv('<path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>', 17),
    send: sv('<path d="M21 3 3 10.5l7 2.5 2.5 7z"/><path d="m21 3-11 10"/>', 17),
    sort: sv('<path d="M7 4v16M3 16l4 4 4-4M17 20V4M13 8l4-4 4 4"/>', 15),
    cartAdd: sv('<path d="M3 4h2.2l2.3 11.2a1.5 1.5 0 0 0 1.5 1.2h8.3a1.5 1.5 0 0 0 1.5-1.1L20.5 8H6.2"/><circle cx="9.5" cy="20" r="1.4"/><circle cx="17" cy="20" r="1.4"/>', 17),
    camera: sv('<path d="M4 8h3l2-2.5h6L17 8h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>', 18)
  };

  /* ======================= Savat ======================= */
  const qtyOf = (id) => (state.cart.find(l => l.id === id) || { qty: 0 }).qty;
  const subtotal = () => state.cart.reduce((s, l) => s + byId(l.id).price * l.qty, 0);
  const count = () => state.cart.reduce((s, l) => s + l.qty, 0);
  const deliveryFee = (mode) => (mode || state.form.mode) === "pickup" || subtotal() >= CFG.delivery.freeFrom ? 0 : CFG.delivery.fee;
  const saveCart = () => store.set("cart", state.cart);
  function changeQty(id, d) {
    const l = state.cart.find(x => x.id === id);
    if (!l && d > 0) state.cart.push({ id, qty: 1 });
    else if (l) { l.qty = Math.min(20, l.qty + d); if (l.qty <= 0) state.cart = state.cart.filter(x => x.id !== id); }
    saveCart(); haptic(d > 0 ? "light" : "select");
  }
  function toggleFav(id) {
    state.favs = state.favs.includes(id) ? state.favs.filter(x => x !== id) : state.favs.concat(id);
    store.set("favs", state.favs); haptic("light");
    return state.favs.includes(id);
  }

  /* ======================= Navigatsiya ======================= */
  const top = () => state.stack[state.stack.length - 1] || null;
  function push(s) { state.stack.push(s); state.errors = {}; haptic("light"); render(true); }
  function pop() { const t = state.stack.pop(); if (t && t.name === "edit") state.draft = null; if (t && t.name === "success") { state.stack = []; state.tab = "home"; } render(true); }
  function goTab(t) { state.stack = []; if (state.tab === t) { window.scrollTo({ top: 0, behavior: "smooth" }); return; } state.tab = t; haptic("select"); render(true); }
  const goBack = () => { if (state.stack.length) pop(); else if (state.tab !== "home") goTab("home"); };

  /* ======================= Render ======================= */
  function renderChrome() {
    $("#brand-name").textContent = CFG.name;
    $("#brand-sub").textContent = CFG.tagline;
    const cb = $("#call-btn"); cb.innerHTML = IC.phone; cb.href = "tel:" + CFG.phone.replace(/\s/g, "");
    const back = state.stack.length > 0 || state.tab !== "home";
    if (inTg && tg.BackButton) back ? tg.BackButton.show() : tg.BackButton.hide();
    let bb = $("#web-back");
    if (!inTg) {
      if (state.stack.length && !bb) { bb = document.createElement("button"); bb.id = "web-back"; bb.className = "icon-btn"; bb.dataset.action = "back"; bb.innerHTML = IC.back; $(".topbar").insertBefore(bb, $(".brand")); }
      else if (!state.stack.length && bb) bb.remove();
    }
  }
  function renderTabbar(bump) {
    const hide = state.stack.length > 0;
    $("#tabbar").classList.toggle("hidden", hide);
    $("#app").classList.toggle("no-tabbar", hide);
    const c = count(), f = state.favs.filter(id => byId(id)).length;
    const tabs = [["home", "Katalog"], ["fav", "Sevimlilar"], ["cart", "Savat"], ["orders", "Buyurtmalar"]].concat(state.admin ? [["admin", "Boshqaruv"]] : []);
    $("#tabbar").innerHTML = tabs.map(([k, l]) => `<button class="tab ${state.tab === k ? "active" : ""}" data-action="tab" data-tab="${k}">${IC[k](state.tab === k)}<span>${l}</span>${k === "cart" && c ? `<i class="tab-badge">${c}</i>` : k === "fav" && f ? `<i class="tab-badge" style="background:var(--hint)">${f}</i>` : ""}</button>`).join("");
  }
  function renderCta() {
    const t = top(), bar = $("#cta-bar");
    let html = "";
    if (t && t.name === "product") {
      const p = byId(t.id), q = qtyOf(t.id);
      if (p && !p.hidden) html = q
        ? `<div class="stepper lg"><button data-action="dec" data-id="${p.id}" aria-label="-">${q === 1 ? IC.trash : IC.minus}</button><span>${q}</span><button data-action="inc" data-id="${p.id}" aria-label="+">${IC.plus}</button></div><button class="btn btn-primary" data-action="tab" data-tab="cart">Savatga o'tish</button>`
        : `<button class="btn btn-primary btn-block btn-split" data-action="inc" data-id="${p.id}"><span>${IC.cartAdd} Savatga qo'shish</span><b>${esc(money(p.price))}</b></button>`;
    } else if (t && t.name === "checkout") {
      html = `<button class="btn btn-primary btn-block btn-split" data-action="submit" ${state.sending ? "disabled" : ""}><span>${state.sending ? "Yuborilmoqda…" : "Buyurtma berish"}</span><b>${esc(money(subtotal() + deliveryFee()))}</b></button>`;
    } else if (t && t.name === "edit") {
      html = `<button class="btn btn-primary btn-block" data-action="adm-save" ${state.admSaving || state.uploading ? "disabled" : ""}>${state.admSaving ? "Saqlanmoqda…" : "Saqlash"}</button>`;
    } else if (!t && state.tab === "cart" && count()) {
      html = `<button class="btn btn-primary btn-block btn-split" data-action="checkout"><span>Rasmiylashtirish</span><b>${esc(money(subtotal() + deliveryFee("delivery")))}</b></button>`;
    }
    bar.innerHTML = html;
    bar.classList.toggle("hidden", !html);
    bar.classList.toggle("solo", state.stack.length > 0);
    $("#app").classList.toggle("has-cta", !!html && !state.stack.length);
  }
  function render(scrollTop) {
    renderChrome(); renderTabbar();
    const t = top();
    const html = t ? ({ product: viewProduct, checkout: viewCheckout, success: viewSuccess, edit: viewEdit })[t.name](t)
      : ({ home: viewHome, fav: viewFav, cart: viewCart, orders: viewOrders, admin: viewAdmin })[state.tab]();
    $("#view").innerHTML = `<div class="view">${html}</div>`;
    renderCta();
    if (scrollTop) window.scrollTo(0, 0);
  }
  function refreshControls(id) {
    document.querySelectorAll(`[data-ctl="${id}"]`).forEach(el => { el.innerHTML = control(byId(id)); });
    renderTabbar(); renderCta();
  }

  /* ======================= Katalog ======================= */
  const control = (p) => {
    const q = qtyOf(p.id);
    if (!q) return `<button class="add-btn" data-action="inc" data-id="${p.id}">${IC.cartAdd} Savatga</button>`;
    return `<div class="stepper" style="width:100%;justify-content:space-between"><button data-action="dec" data-id="${p.id}" aria-label="-">${q === 1 ? IC.trash : IC.minus}</button><span>${q}</span><button data-action="inc" data-id="${p.id}" aria-label="+">${IC.plus}</button></div>`;
  };
  const badges = (p) => `<div class="badges">${disc(p) ? `<span class="badge sale">−${disc(p)}%</span>` : ""}${p.isNew ? `<span class="badge new">Yangi</span>` : ""}${p.hit && !p.isNew ? `<span class="badge">Hit</span>` : ""}</div>`;
  const favBtn = (p) => `<button class="fav-btn ${state.favs.includes(p.id) ? "on" : ""}" data-action="fav" data-id="${p.id}" aria-label="Sevimli">${IC.heart(state.favs.includes(p.id))}</button>`;
  function card(p, mini) {
    return `<div class="card ${mini ? "mini" : ""}" data-action="open" data-id="${p.id}" role="button" tabindex="0">
      <div class="img">${window.productArt(p)}${badges(p)}${favBtn(p)}</div>
      <div class="body"><div class="brand-t">${esc(p.brand)}</div><div class="name">${esc(p.name)}</div>
        ${p.oldPrice > p.price ? `<div class="old">${esc(num(p.oldPrice))}</div>` : `<div class="old" style="visibility:hidden">0</div>`}
        <div class="price">${esc(money(p.price))}</div>
        <div class="monthly">${esc(num(monthly(p.price, 12)))} so'm × 12 oy</div>
        ${mini ? "" : `<div class="foot" data-ctl="${p.id}">${control(p)}</div>`}</div></div>`;
  }
  const SORTS = { pop: "Ommabop", cheap: "Arzonroq", exp: "Qimmatroq" };
  function listItems() {
    const q = state.q.trim().toLowerCase();
    let items = visible();
    if (q) items = items.filter(p => (p.name + " " + p.brand + " " + (CATS.find(c => c.id === p.cat) || {}).name + " " + p.desc).toLowerCase().includes(q));
    else if (state.cat !== "all") items = items.filter(p => p.cat === state.cat);
    if (state.sort === "cheap") items = items.slice().sort((a, b) => a.price - b.price);
    if (state.sort === "exp") items = items.slice().sort((a, b) => b.price - a.price);
    if (state.sort === "pop") items = items.slice().sort((a, b) => (b.hit ? 1 : 0) - (a.hit ? 1 : 0));
    return items;
  }
  function gridHtml() {
    const items = listItems();
    return items.length ? `<div class="grid">${items.map(p => card(p)).join("")}</div>` : `<div class="empty">${IC.search}<b>Hech narsa topilmadi</b>Boshqa so'z bilan qidirib ko'ring</div>`;
  }
  function viewHome() {
    const q = state.q.trim();
    const sale = visible().filter(p => disc(p) > 0).sort((a, b) => disc(b) - disc(a));
    const catCount = (id) => visible().filter(p => p.cat === id).length;
    return `<div class="search">${IC.search}<input id="search" type="search" placeholder="Televizor, muzlatkich, brend…" value="${esc(state.q)}" autocomplete="off" enterkeyhint="search"><button class="search-clear ${q ? "" : "hidden"}" data-action="clear-search" aria-label="Tozalash">${IC.close}</button></div>
      <div id="home-top" class="${q ? "hidden" : ""}">
        <div class="hscroll" style="margin-top:12px">${window.PROMOS.map((pr, i) => `<button class="promo" style="background:${pr.bg}" data-action="promo" data-i="${i}"><b>${esc(pr.title)}</b><span>${esc(pr.sub)}</span><div class="p-art">${window.drawnArt(pr.art)}</div></button>`).join("")}</div>
        ${inTg && store.get("ai", false) ? `<button class="ai-card" data-action="ai-chat"><span class="ai-ico">🤖</span><span><b>AI-maslahatchi</b><small>Qaysi texnika mos kelishini so'rang — botga yozing</small></span><span class="ai-go">›</span></button>` : ""}
        <div class="cats">${CATS.filter(c => catCount(c.id)).map(c => `<button class="cat-tile ${state.cat === c.id ? "active" : ""}" data-action="cat" data-cat="${c.id}"><span class="ci">${window.drawnArt(c.art)}</span>${esc(c.name)}</button>`).join("")}</div>
        ${sale.length ? `<div class="section-h">🔥 Chegirmalar</div><div class="hscroll">${sale.map(p => card(p, true)).join("")}</div>` : ""}
      </div>
      <div class="section-h" id="catalog-h"><span>${q ? "Qidiruv natijasi" : "Katalog"}</span><button class="sort-btn" data-action="sort">${IC.sort} ${SORTS[state.sort]}</button></div>
      <div class="chips-wrap ${q ? "hidden" : ""}"><div class="chips">${[{ id: "all", name: "Hammasi", emoji: "✨" }].concat(CATS.filter(c => catCount(c.id))).map(c => `<button class="chip ${state.cat === c.id ? "active" : ""}" data-action="cat" data-cat="${c.id}">${c.emoji} ${esc(c.name)}</button>`).join("")}</div></div>
      <div id="grid">${gridHtml()}</div>`;
  }
  function scrollToCatalog() { const h = $("#catalog-h"); if (h) window.scrollTo({ top: h.getBoundingClientRect().top + window.scrollY - 64, behavior: "smooth" }); }

  /* ---------- Mahsulot ---------- */
  function viewProduct(t) {
    const p = byId(t.id);
    if (!p) return `<div class="empty"><b>Mahsulot topilmadi</b></div>`;
    const m = state.instM, plan = instPlan(m);
    const cat = CATS.find(c => c.id === p.cat) || {};
    const similar = visible().filter(x => x.cat === p.cat && x.id !== p.id).slice(0, 6);
    return `<div class="p-hero">${window.productArt(p)}${badges(p)}${favBtn(p)}</div>
      <div class="p-info"><div class="brand-t">${esc(p.brand)} · ${esc(cat.name || "")}</div><h1>${esc(p.name)}</h1>
        <div class="p-price"><span class="price">${esc(money(p.price))}</span>${p.oldPrice > p.price ? `<span class="old">${esc(money(p.oldPrice))}</span><span class="disc">−${disc(p)}%</span>` : ""}</div>
        ${p.hidden ? `<div class="err-text" style="font-size:14px;margin-top:6px">Hozircha sotuvda yo'q</div>` : ""}</div>
      <div class="box"><h3>📆 Muddatli to'lov</h3>
        <div class="seg">${CFG.installment.map(x => `<button class="${m === x.m ? "active" : ""}" data-action="inst" data-v="${x.m}">${x.m} oy</button>`).join("")}</div>
        <div class="inst-sum"><span><b>${esc(num(monthly(p.price, m)))} so'm</b> / oyiga</span><small>jami ${esc(money(instTotal(p.price, m)))}${plan.p ? "" : " · ustamasiz"}</small></div>
        <div class="note" style="margin:8px 0 0">Faqat pasport bilan, boshlang'ich to'lovsiz. Buyurtmada «Muddatli to'lov» ni tanlang.</div></div>
      <div class="box">${[["🛡", `Kafolat ${p.warranty || 12} oy`, "Rasmiy servis markazi"], ["🚚", `Yetkazib berish ${CFG.delivery.time}`, p.price >= CFG.delivery.freeFrom ? "Bepul" : `${money(CFG.delivery.fee)} · ${num(CFG.delivery.freeFrom)} so'mdan bepul`], ["🏬", "Do'kondan olib ketish", CFG.pickup.time]].map(([i, b, s]) => `<div class="info-row"><span class="ico">${i}</span><div><b>${esc(b)}</b><small>${esc(s)}</small></div></div>`).join("")}</div>
      ${p.specs && p.specs.length ? `<div class="box"><h3>Xususiyatlari</h3><table class="specs">${p.specs.map(([k, v]) => `<tr><td>${esc(k)}</td><td>${esc(v)}</td></tr>`).join("")}</table></div>` : ""}
      ${p.desc ? `<div class="box"><h3>Tavsif</h3><p class="p-desc">${esc(p.desc)}</p></div>` : ""}
      ${similar.length ? `<div class="section-h">O'xshash mahsulotlar</div><div class="hscroll">${similar.map(x => card(x, true)).join("")}</div>` : ""}`;
  }

  /* ---------- Sevimlilar ---------- */
  function viewFav() {
    const items = state.favs.map(byId).filter(p => p && !p.hidden);
    return `<h1 class="page-title">Sevimlilar</h1>${items.length ? `<div class="grid">${items.map(p => card(p)).join("")}</div>`
      : `<div class="empty">${IC.fav(false)}<b>Hali hech narsa yo'q</b>Yoqqan mahsulotdagi ♡ belgisini bosing<br><button class="btn btn-primary" data-action="tab" data-tab="home">Katalogga o'tish</button></div>`}`;
  }

  /* ---------- Savat ---------- */
  function viewCart() {
    if (!state.cart.length) return `<h1 class="page-title">Savat</h1><div class="empty">${IC.cart(false)}<b>Savat bo'sh</b>Katalogdan texnika tanlang<br><button class="btn btn-primary" data-action="tab" data-tab="home">Katalogga o'tish</button></div>`;
    const sub = subtotal(), left = CFG.delivery.freeFrom - sub, fee = deliveryFee("delivery");
    const inCart = new Set(state.cart.map(l => l.id));
    const ups = visible().filter(p => !inCart.has(p.id) && p.price < 1500000).slice(0, 6);
    return `<div class="section-h" style="margin-top:6px"><span class="page-title" style="margin:0">Savat</span><button class="link-btn" data-action="clear-cart">Tozalash</button></div>
      <div class="list">${state.cart.map(l => { const p = byId(l.id); return `<div class="c-item"><div class="thumb" data-action="open" data-id="${p.id}">${window.productArt(p)}</div>
        <div class="c-info"><b>${esc(p.name)}</b><div class="p">${esc(money(p.price * l.qty))}</div><small>yoki ${esc(num(monthly(p.price * l.qty, 12)))} so'm × 12 oy</small></div>
        <div class="stepper" style="flex-direction:column;height:auto;width:38px"><button data-action="inc-cart" data-id="${p.id}" aria-label="+">${IC.plus}</button><span>${l.qty}</span><button data-action="dec-cart" data-id="${p.id}" aria-label="-">${l.qty === 1 ? IC.trash : IC.minus}</button></div></div>`; }).join("")}</div>
      <div class="free-bar ${left <= 0 ? "ok" : ""}">${left > 0 ? `Bepul yetkazib berishga yana ${esc(money(left))} qoldi` : "🎉 Yetkazib berish bepul!"}<div class="bar"><i style="width:${Math.min(100, sub / CFG.delivery.freeFrom * 100)}%"></i></div></div>
      ${ups.length ? `<div class="section-h">Qo'shib oling</div><div class="hscroll">${ups.map(p => card(p, true)).join("")}</div>` : ""}
      <div class="summary"><div class="sum-row"><span>Mahsulotlar (${count()})</span><span>${esc(money(sub))}</span></div>
        <div class="sum-row"><span>Yetkazib berish</span><span class="${fee ? "" : "green"}">${fee ? esc(money(fee)) : "Bepul"}</span></div>
        <div class="sum-row total"><span>Jami</span><span>${esc(money(sub + fee))}</span></div></div>`;
  }

  /* ---------- Rasmiylashtirish ---------- */
  function field(name, label, inner) {
    const err = state.errors[name];
    return `<div class="field ${err ? "error" : ""}" data-field="${name}"><label for="f-${name}">${esc(label)}</label>${inner}${err ? `<div class="err-text">${esc(err)}</div>` : ""}</div>`;
  }
  function viewCheckout() {
    const f = state.form, del = f.mode === "delivery", sub = subtotal(), fee = deliveryFee(), total = sub + fee;
    return `<h1 class="form-title">Rasmiylashtirish</h1>
      <div class="seg tall"><button class="${del ? "active" : ""}" data-action="mode" data-v="delivery">🚚 Yetkazib berish<small>${esc(CFG.delivery.time)}</small></button><button class="${del ? "" : "active"}" data-action="mode" data-v="pickup">🏬 Olib ketish<small>${esc(CFG.pickup.time)}</small></button></div>
      ${del ? `<div class="block-label">Manzil</div><div class="form-group">${field("address", "Manzil", `<textarea id="f-address" data-f="address" rows="2" maxlength="250" placeholder="Shahar, ko'cha, uy, xonadon, mo'ljal">${esc(f.address)}</textarea>
          <button class="inline-act" data-action="location">${IC.pin} Joylashuvimni yuborish</button>${f.locStatus ? `<div class="loc-status ${f.loc ? "ok" : ""}">${esc(f.locStatus)}</div>` : ""}`)}</div>`
        : `<div class="block-label">Do'kon manzili</div><div class="form-group pickup-card"><span class="ico">🏬</span><div><b>${esc(CFG.pickup.address)}</b><small>${esc(CFG.workHours)}</small></div></div>`}
      <div class="block-label">Aloqa</div>
      <div class="form-group">${field("name", "Ismingiz", `<input id="f-name" data-f="name" maxlength="80" autocomplete="name" placeholder="Ism familiya" value="${esc(f.name)}">`)}
        ${field("phone", "Telefon", `<div class="phone-wrap"><span>+998</span><input id="f-phone" data-f="phone" type="tel" inputmode="numeric" placeholder="90 123 45 67" value="${esc(fmtPhone(f.phone))}"></div>${tgv("6.9") ? `<button class="inline-act" data-action="share-phone">${IC.send} Telegram raqamimni yuborish</button>` : ""}`)}</div>
      <div class="block-label">To'lov</div>
      <div class="pay-opts">${[["cash", "💵", "Naqd"], ["card", "💳", "Karta"], ["installment", "📆", "Muddatli"]].map(([k, i, l]) => `<button class="pay-opt ${f.pay === k ? "on" : ""}" data-action="pay" data-v="${k}"><span>${i}</span>${l}</button>`).join("")}</div>
      ${f.pay === "installment" ? `<div class="box"><div class="seg">${CFG.installment.map(x => `<button class="${f.months === x.m ? "active" : ""}" data-action="months" data-v="${x.m}">${x.m} oy</button>`).join("")}</div>
        <div class="inst-sum"><span><b>${esc(num(monthly(total, f.months)))} so'm</b> / oyiga</span><small>jami ${esc(money(instTotal(total, f.months)))}</small></div>
        <div class="note" style="margin:8px 0 0">Menejer qo'ng'iroq qilib, pasport ma'lumotlarini so'raydi. Boshlang'ich to'lov yo'q.</div></div>` : ""}
      <div class="form-group" style="margin-top:12px">${field("note", "Izoh (ixtiyoriy)", `<textarea id="f-note" data-f="note" rows="2" maxlength="300" placeholder="Masalan: 3-qavat, lift yo'q; o'rnatish kerak">${esc(f.note)}</textarea>`)}</div>
      <div class="summary"><div class="sum-row"><span>Mahsulotlar (${count()})</span><span>${esc(money(sub))}</span></div>
        ${del ? `<div class="sum-row"><span>Yetkazib berish</span><span class="${fee ? "" : "green"}">${fee ? esc(money(fee)) : "Bepul"}</span></div>` : ""}
        <div class="sum-row total"><span>Jami</span><span>${esc(money(total))}</span></div></div>
      <p class="note" style="text-align:center">Buyurtmadan so'ng menejer 15 daqiqada qo'ng'iroq qiladi.</p>`;
  }
  function validate() {
    const f = state.form, e = {};
    if (f.name.trim().length < 2) e.name = "Ismingizni yozing";
    if (f.phone.replace(/\D/g, "").length !== 9) e.phone = "Telefon raqamni to'liq yozing";
    if (f.mode === "delivery" && f.address.trim().length < 5 && !f.loc) e.address = "Manzilni yozing yoki joylashuvni yuboring";
    state.errors = e;
    return !Object.keys(e).length;
  }
  async function submit() {
    if (state.sending) return;
    if (!validate()) { haptic("error"); render(); const el = document.querySelector(".field.error"); if (el) el.scrollIntoView({ behavior: "smooth", block: "center" }); return; }
    const f = state.form, sub = subtotal(), fee = deliveryFee(), total = sub + fee;
    const payload = {
      initData: inTg ? tg.initData : "", name: f.name.trim(), phone: "+998" + f.phone.replace(/\D/g, ""), mode: f.mode, pay: f.pay,
      months: f.months, monthly: monthly(total, f.months), instTotal: instTotal(total, f.months), note: f.note.trim(),
      address: f.mode === "delivery" ? f.address.trim() : "", location: f.mode === "delivery" ? f.loc : null,
      items: state.cart.map(l => { const p = byId(l.id); return { name: p.name, qty: l.qty, price: p.price }; }), delivery: fee, total
    };
    state.sending = true; renderCta();
    try {
      const res = await fetch("/api/order", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok) throw new Error(data.error || "HTTP " + res.status);
      haptic("success");
      state.orders.unshift({ id: data.id, at: Date.now(), total, pay: f.pay, months: f.months, mode: f.mode, lines: state.cart.slice() });
      state.orders = state.orders.slice(0, 30); store.set("orders", state.orders);
      store.set("form", { name: f.name, phone: f.phone, address: f.address, mode: f.mode });
      state.cart = []; saveCart(); f.note = "";
      state.success = { id: data.id, pay: f.pay };
      state.sending = false;
      state.stack = [{ name: "success" }]; render(true);
    } catch (err) {
      state.sending = false; renderCta(); haptic("error");
      toast(`Yuborib bo'lmadi. Qayta urinib ko'ring yoki qo'ng'iroq qiling: ${CFG.phone}`, true, 5000);
    }
  }
  function viewSuccess() {
    const s = state.success || {};
    return `<div class="success"><div class="success-ico">${IC.checkBig}</div><h2>Buyurtma qabul qilindi!</h2>
      <p>Buyurtma raqami <b>#${esc(s.id)}</b>. Menejer 15 daqiqa ichida qo'ng'iroq qilib tasdiqlaydi${s.pay === "installment" ? " va muddatli to'lovni rasmiylashtiradi" : ""}.</p>
      <div class="btns"><button class="btn btn-primary" data-action="home">Xaridni davom ettirish</button><button class="btn btn-ghost" data-action="tab" data-tab="orders">Buyurtmalarim</button></div></div>`;
  }

  /* ---------- Buyurtmalar ---------- */
  function viewOrders() {
    const contact = `<div class="section-h">Aloqa</div><div class="form-group pickup-card"><span class="ico">📞</span><div style="flex:1"><b>${esc(CFG.phone)}</b><small>${esc(CFG.workHours)}</small></div><a class="btn btn-ghost" style="height:40px;font-size:14px;padding:0 14px" href="tel:${esc(CFG.phone.replace(/\s/g, ""))}">Qo'ng'iroq</a></div>`;
    if (!state.orders.length) return `<h1 class="page-title">Buyurtmalar</h1><div class="empty">${IC.orders(false)}<b>Hali buyurtma yo'q</b>Birinchi xaridingizni qiling<br><button class="btn btn-primary" data-action="tab" data-tab="home">Katalogga o'tish</button></div>${contact}`;
    const d = (ts) => { const x = new Date(ts); return x.getDate() + "-" + MONTHS[x.getMonth()] + ", " + String(x.getHours()).padStart(2, "0") + ":" + String(x.getMinutes()).padStart(2, "0"); };
    return `<h1 class="page-title">Buyurtmalar</h1>${state.orders.map((o, i) => `<div class="order"><div class="order-head"><div><b>#${esc(o.id)}</b><small>${esc(d(o.at))} · ${o.mode === "pickup" ? "olib ketish" : "yetkazib berish"}${o.pay === "installment" ? ` · ${o.months} oyga` : ""}</small></div><span class="status">Qabul qilindi</span></div>
      <div class="order-items">${o.lines.filter(l => byId(l.id)).map(l => esc(byId(l.id).name) + " × " + l.qty).join("<br>")}</div>
      <div class="order-foot"><b>${esc(money(o.total))}</b><button class="btn btn-ghost" style="height:38px;font-size:14px;padding:0 14px" data-action="repeat" data-i="${i}">Takrorlash</button></div></div>`).join("")}${contact}`;
  }

  /* ======================= Boshqaruv (admin) ======================= */
  async function adminCall(body) {
    const res = await fetch("/api/admin", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...body, initData: inTg ? tg.initData : "" }) });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.ok) throw new Error(data.error || "HTTP " + res.status);
    return data;
  }
  async function checkAdmin() {
    if (!inTg || !tg.initData) return;
    try { const d = await adminCall({ action: "whoami" }); if (d.admin) { state.admin = true; state.storage = d.storage !== false; renderTabbar(); } } catch (e) { /* oddiy mijoz */ }
  }
  async function saveProducts(list) {
    const d = await adminCall({ action: "save", products: list });
    applyMenu(d.products);
    store.set("menu", { products: d.products, updatedAt: d.updatedAt });
    state.cart = cleanCart(state.cart); saveCart();
  }
  function viewAdmin() {
    return `<h1 class="page-title">Boshqaruv</h1>
      ${state.storage ? "" : `<div class="adm-warn">Saqlash joyi ulanmagan — o'zgarishlar saqlanmaydi. Claude'ga yozing.</div>`}
      <p class="adm-hint">Narx, chegirma, rasm yoki tavsifni o'zgartirish uchun mahsulotni bosing. Tugagan mahsulotni yashil tugma bilan yashiring. Mijozlar o'zgarishni 1 daqiqada ko'radi.</p>
      <button class="btn btn-primary btn-block" data-action="adm-new">${IC.plus} Yangi mahsulot</button>
      ${CATS.map(c => { const items = PRODUCTS.filter(p => p.cat === c.id); return items.length ? `<div class="block-label">${c.emoji} ${esc(c.name)}</div><div class="list">${items.map(p => `<div class="c-item adm-item ${p.hidden ? "is-off" : ""}" data-action="adm-edit" data-id="${p.id}" role="button">
        <div class="thumb">${window.productArt(p)}</div><div class="c-info"><b>${esc(p.name)}</b><div class="p">${esc(money(p.price))}${p.oldPrice ? ` <small style="text-decoration:line-through">${esc(num(p.oldPrice))}</small>` : ""}</div><small>${p.hidden ? "Yashirilgan" : "Sotuvda"}</small></div>
        <button class="switch ${p.hidden ? "" : "on"}" data-action="adm-toggle" data-id="${p.id}" aria-label="Sotuvda"><i></i></button></div>`).join("")}</div>` : ""; }).join("")}`;
  }
  function openEditor(id) {
    const p = id ? byId(id) : null;
    const d = p ? JSON.parse(JSON.stringify(p)) : { id: "", cat: state.cat !== "all" ? state.cat : "tv", brand: "", name: "", desc: "", price: 0, oldPrice: 0, warranty: 12, specs: [], isNew: true, _new: true };
    d.specsText = (d.specs || []).map(([k, v]) => k + ": " + v).join("\n");
    state.draft = d; state.errors = {};
    push({ name: "edit" });
  }
  function editPhoto() {
    const d = state.draft;
    return `<div class="adm-photo">${window.productArt({ ...d, art: d.art || (CATS.find(c => c.id === d.cat) || {}).art })}</div>
      <div class="adm-photo-btns"><label class="btn btn-ghost ${state.uploading ? "disabled" : ""}">${IC.camera} ${state.uploading ? "Yuklanmoqda…" : "Rasm yuklash"}<input type="file" accept="image/*" id="adm-file" hidden ${state.uploading ? "disabled" : ""}></label>
        ${d.photo ? `<button class="btn btn-ghost" data-action="adm-nophoto" aria-label="Rasmni olib tashlash">${IC.trash}</button>` : ""}</div>`;
  }
  function viewEdit() {
    const d = state.draft;
    const inp = (k, label, val, extra) => field(k, label, `<input id="f-${k}" data-ed="${k}" value="${esc(val)}" ${extra || ""}>`);
    const moneyInp = (k, label, val) => inp(k, label, val ? num(val) : "", 'inputmode="numeric" placeholder="0" maxlength="14"');
    const tog = (k, label, on) => `<button class="adm-tog" data-action="adm-flag" data-v="${k}"><span>${label}</span><span class="switch ${on ? "on" : ""}"><i></i></span></button>`;
    return `<h1 class="form-title">${d._new ? "Yangi mahsulot" : "Tahrirlash"}</h1>
      <div id="adm-photo">${editPhoto()}</div>
      <div class="block-label">Bo'lim</div>
      <div class="chips wrap">${CATS.map(c => `<button class="chip ${d.cat === c.id ? "active" : ""}" data-action="adm-cat" data-v="${c.id}">${c.emoji} ${esc(c.name)}</button>`).join("")}</div>
      <div class="block-label">Narx</div>
      <div class="form-group"><div class="field-row">${moneyInp("price", "Narxi (so'm) *", d.price)}${moneyInp("oldPrice", "Eski narx (chegirma uchun)", d.oldPrice)}</div></div>
      <div class="block-label">Mahsulot</div>
      <div class="form-group">${inp("name", "Nomi *", d.name, 'maxlength="100" placeholder="Masalan: Samsung 55\\" Crystal UHD"')}${inp("brand", "Brend", d.brand, 'maxlength="30" placeholder="Samsung"')}
        ${inp("warranty", "Kafolat (oy)", d.warranty || "", 'inputmode="numeric" maxlength="3"')}
        ${field("desc", "Tavsif", `<textarea id="f-desc" data-ed="desc" rows="3" maxlength="600">${esc(d.desc)}</textarea>`)}
        ${field("specsText", "Xususiyatlar (har qatorda «Nomi: qiymati»)", `<textarea id="f-specsText" data-ed="specsText" rows="5" maxlength="1500" placeholder="Diagonal: 55&quot;\nRuxsat: 4K">${esc(d.specsText)}</textarea>`)}</div>
      <div class="block-label">Belgilar</div>
      <div class="form-group">${tog("available", "Sotuvda bor", !d.hidden)}${tog("hit", "Hit (ommabop)", !!d.hit)}${tog("isNew", "Yangi", !!d.isNew)}</div>
      ${d._new ? "" : `<button class="btn btn-block adm-del" data-action="adm-del">${IC.trash} Mahsulotni o'chirish</button>`}`;
  }
  async function saveDraft() {
    if (state.admSaving || state.uploading) return;
    const d = state.draft, e = {};
    if (!d.name.trim()) e.name = "Nomini yozing";
    if (!d.price) e.price = "Narxni yozing";
    if (d.oldPrice && d.oldPrice <= d.price) e.oldPrice = "Eski narx hozirgidan katta bo'lsin";
    state.errors = e;
    if (Object.keys(e).length) { haptic("error"); render(); const f = document.querySelector(".field.error"); if (f) f.scrollIntoView({ behavior: "smooth", block: "center" }); return; }
    const { _new, specsText, ...p } = d;
    p.name = p.name.trim(); p.brand = (p.brand || "").trim(); p.desc = (p.desc || "").trim();
    p.specs = String(specsText || "").split("\n").map(l => { const i = l.indexOf(":"); return i > 0 ? [l.slice(0, i).trim(), l.slice(i + 1).trim()] : null; }).filter(x => x && x[0] && x[1]);
    if (!p.oldPrice) delete p.oldPrice;
    if (!p.photo) delete p.photo;
    if (_new) { p.id = (p.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 28) || "item") + "-" + Date.now().toString(36).slice(-4); p.art = (CATS.find(c => c.id === p.cat) || {}).art; }
    const list = PRODUCTS.map(x => x.id === p.id ? p : x);
    if (_new) list.unshift(p);
    state.admSaving = true; renderCta();
    try { await saveProducts(list); haptic("success"); toast("Saqlandi"); state.admSaving = false; state.draft = null; state.stack = []; state.tab = "admin"; render(true); }
    catch (err) { state.admSaving = false; renderCta(); haptic("error"); toast("Saqlab bo'lmadi. Internetni tekshirib, qayta urinib ko'ring.", true, 4000); }
  }
  async function toggleAvailable(id) {
    const list = PRODUCTS.map(x => x.id === id ? { ...x, hidden: !x.hidden } : x);
    const it = list.find(x => x.id === id); if (!it.hidden) delete it.hidden;
    haptic("select");
    try { await saveProducts(list); toast(it.hidden ? "Yashirildi" : "Sotuvga qaytdi"); } catch (e) { haptic("error"); toast("Saqlab bo'lmadi", true, 3000); }
    if (state.tab === "admin" && !state.stack.length) render();
  }
  async function deleteDraft() {
    if (!(await ask("Mahsulot butunlay o'chirilsinmi?"))) return;
    state.admSaving = true; renderCta();
    try { await saveProducts(PRODUCTS.filter(x => x.id !== state.draft.id)); toast("O'chirildi"); state.admSaving = false; state.draft = null; state.stack = []; state.tab = "admin"; render(true); }
    catch (e) { state.admSaving = false; renderCta(); toast("O'chirib bo'lmadi", true, 3000); }
  }
  function shrinkImage(file) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file), img = new Image();
      img.onload = () => {
        const side = Math.min(img.naturalWidth, img.naturalHeight), out = Math.min(900, side);
        const c = document.createElement("canvas"); c.width = c.height = out;
        const ctx = c.getContext("2d"); ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, out, out);
        ctx.drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, out, out);
        URL.revokeObjectURL(url); resolve(c.toDataURL("image/jpeg", 0.84));
      };
      img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("decode")); };
      img.src = url;
    });
  }
  async function uploadPhoto(file) {
    if (!file || !state.draft) return;
    state.uploading = true; $("#adm-photo").innerHTML = editPhoto(); renderCta();
    try { const d = await adminCall({ action: "upload", image: await shrinkImage(file) }); if (state.draft) state.draft.photo = d.url; haptic("success"); }
    catch (e) { haptic("error"); toast("Rasmni yuklab bo'lmadi", true, 3500); }
    state.uploading = false;
    if (top() && top().name === "edit") { $("#adm-photo").innerHTML = editPhoto(); renderCta(); }
  }

  /* ======================= Toast ======================= */
  let toastTimer;
  function toast(msg, err, ms) {
    const el = $("#toast");
    el.innerHTML = (err ? "" : IC.check) + `<span>${esc(msg)}</span>`;
    el.classList.toggle("err", !!err); el.classList.add("show");
    clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove("show"), ms || 1700);
  }

  /* ======================= Hodisalar ======================= */
  function clearError(name) {
    if (!state.errors[name]) return;
    delete state.errors[name];
    const f = document.querySelector(`[data-field="${name}"]`);
    if (f) { f.classList.remove("error"); const et = f.querySelector(".err-text"); if (et) et.remove(); }
  }
  document.addEventListener("click", (e) => {
    const el = e.target.closest("[data-action]");
    if (!el) return;
    const a = el.dataset.action, id = el.dataset.id, f = state.form, d = state.draft;
    switch (a) {
      case "tab": e.stopPropagation(); goTab(el.dataset.tab); break;
      case "home": state.stack = []; state.tab = "home"; render(true); break;
      case "back": goBack(); break;
      case "open": if (top() && top().name === "product" && top().id === id) break; push({ name: "product", id }); break;
      case "fav": { e.stopPropagation(); const on = toggleFav(id); el.classList.toggle("on", on); el.innerHTML = IC.heart(on); renderTabbar(); toast(on ? "Sevimlilarga qo'shildi" : "Sevimlilardan olindi"); if (state.tab === "fav" && !state.stack.length) render(); break; }
      case "inc": e.stopPropagation(); { const first = !qtyOf(id); changeQty(id, 1); if (first) toast("Savatga qo'shildi"); refreshControls(id); } break;
      case "dec": e.stopPropagation(); changeQty(id, -1); refreshControls(id); break;
      case "inc-cart": changeQty(id, 1); render(); break;
      case "dec-cart": changeQty(id, -1); render(); break;
      case "clear-cart": state.cart = []; saveCart(); haptic("warning"); render(); break;
      case "checkout": state.errors = {}; push({ name: "checkout" }); break;
      case "cat": state.cat = el.dataset.cat === state.cat && el.classList.contains("cat-tile") ? "all" : el.dataset.cat; haptic("select"); render(); scrollToCatalog(); break;
      case "promo": state.cat = window.PROMOS[+el.dataset.i].cat; haptic("select"); render(); scrollToCatalog(); break;
      case "sort": { const k = Object.keys(SORTS); state.sort = k[(k.indexOf(state.sort) + 1) % k.length]; haptic("select"); el.innerHTML = IC.sort + " " + SORTS[state.sort]; $("#grid").innerHTML = gridHtml(); break; }
      case "clear-search": state.q = ""; render(); break;
      case "inst": state.instM = +el.dataset.v; haptic("select"); { const y = window.scrollY; render(); window.scrollTo(0, y); } break;
      case "mode": f.mode = el.dataset.v; haptic("select"); state.errors = {}; render(); break;
      case "pay": f.pay = el.dataset.v; haptic("select"); { const y = window.scrollY; render(); window.scrollTo(0, y); } break;
      case "months": f.months = +el.dataset.v; haptic("select"); { const y = window.scrollY; render(); window.scrollTo(0, y); } break;
      case "submit": submit(); break;
      case "repeat": { const o = state.orders[+el.dataset.i]; if (!o) break; o.lines.filter(l => byId(l.id) && !byId(l.id).hidden).forEach(l => { for (let i = 0; i < l.qty; i++) changeQty(l.id, 1); }); goTab("cart"); toast("Savatga qo'shildi"); break; }
      case "location":
        e.preventDefault();
        if (!navigator.geolocation) { f.locStatus = "Joylashuvni aniqlab bo'lmadi"; render(); break; }
        f.locStatus = "Aniqlanmoqda…"; render();
        navigator.geolocation.getCurrentPosition(
          (pos) => { f.loc = { lat: +pos.coords.latitude.toFixed(6), lng: +pos.coords.longitude.toFixed(6) }; f.locStatus = "Joylashuv qo'shildi ✓"; clearError("address"); haptic("success"); if (top() && top().name === "checkout") render(); },
          () => { f.loc = null; f.locStatus = "Ruxsat berilmadi — manzilni yozing"; haptic("error"); if (top() && top().name === "checkout") render(); },
          { enableHighAccuracy: true, timeout: 12000 });
        break;
      case "share-phone":
        e.preventDefault();
        tg.requestContact((ok, resp) => {
          const ph = ok && resp && resp.responseUnsafe && resp.responseUnsafe.contact && resp.responseUnsafe.contact.phone_number;
          if (!ph) return;
          const dg = String(ph).replace(/\D/g, ""); f.phone = dg.startsWith("998") ? dg.slice(3) : dg.slice(-9);
          const inp = $("#f-phone"); if (inp) inp.value = fmtPhone(f.phone); clearError("phone");
        });
        break;
      case "ai-chat": haptic("light"); if (inTg && tgv("6.2") && tg.showPopup) tg.showPopup({ title: "AI-maslahatchi", message: "Do'kon yopiladi — bot chatiga savolingizni yozing. Masalan: «4 kishilik oilaga muzlatkich, 10 mln gacha».", buttons: [{ id: "go", type: "default", text: "Chatga o'tish" }, { type: "cancel" }] }, (b) => { if (b === "go") tg.close(); }); else if (inTg) tg.close(); break;
      case "adm-new": openEditor(null); break;
      case "adm-edit": openEditor(id); break;
      case "adm-toggle": e.stopPropagation(); toggleAvailable(id); break;
      case "adm-cat": d.cat = el.dataset.v; if (d._new || !d.photo) d.art = (CATS.find(c => c.id === d.cat) || {}).art; haptic("select"); document.querySelectorAll('[data-action="adm-cat"]').forEach(b => b.classList.toggle("active", b === el)); $("#adm-photo").innerHTML = editPhoto(); break;
      case "adm-flag": { const k = el.dataset.v; if (k === "available") { if (d.hidden) delete d.hidden; else d.hidden = true; } else d[k] = !d[k]; haptic("select"); el.querySelector(".switch").classList.toggle("on", k === "available" ? !d.hidden : !!d[k]); break; }
      case "adm-nophoto": delete d.photo; $("#adm-photo").innerHTML = editPhoto(); break;
      case "adm-save": saveDraft(); break;
      case "adm-del": deleteDraft(); break;
    }
  });
  document.addEventListener("keydown", (e) => {
    if ((e.key === "Enter" || e.key === " ") && e.target.matches(".card[data-action]")) { e.preventDefault(); push({ name: "product", id: e.target.dataset.id }); }
    if (e.key === "Escape") goBack();
  });
  document.addEventListener("input", (e) => {
    const el = e.target;
    if (el.id === "search") {
      state.q = el.value;
      $("#grid").innerHTML = gridHtml();
      const q = !!el.value.trim();
      $("#home-top").classList.toggle("hidden", q); $(".chips-wrap").classList.toggle("hidden", q); $(".search-clear").classList.toggle("hidden", !q);
      $("#catalog-h span").textContent = q ? "Qidiruv natijasi" : "Katalog";
      return;
    }
    if (el.dataset.ed && state.draft) {
      const k = el.dataset.ed;
      if (k === "price" || k === "oldPrice") { const v = el.value.replace(/\D/g, "").slice(0, 10); state.draft[k] = +v || 0; el.value = v ? num(+v) : ""; }
      else if (k === "warranty") { el.value = el.value.replace(/\D/g, "").slice(0, 3); state.draft.warranty = +el.value || 0; }
      else state.draft[k] = el.value;
      clearError(k); return;
    }
    if (el.dataset.f) {
      const k = el.dataset.f;
      if (k === "phone") { const v = el.value.replace(/\D/g, "").replace(/^998(?=\d{9})/, "").slice(0, 9); state.form.phone = v; el.value = fmtPhone(v); }
      else state.form[k] = el.value;
      clearError(k);
    }
  });
  document.addEventListener("change", (e) => { if (e.target.id === "adm-file") { uploadPhoto(e.target.files && e.target.files[0]); e.target.value = ""; } });

  /* ======================= Ishga tushirish ======================= */
  function applyTheme() {
    const dark = inTg ? tg.colorScheme === "dark" : window.matchMedia("(prefers-color-scheme: dark)").matches;
    document.documentElement.classList.toggle("dark", dark);
    if (inTg) { try { if (tgv("6.1")) { tg.setHeaderColor("secondary_bg_color"); tg.setBackgroundColor("secondary_bg_color"); } } catch (e) { /* ignore */ } }
  }
  async function loadMenu() {
    try {
      const r = await fetch("/api/menu", { cache: "no-store" });
      const d = await r.json();
      if (d && typeof d.ai === "boolean" && d.ai !== store.get("ai", false)) { store.set("ai", d.ai); if (!state.stack.length && state.tab === "home") render(); }
      const cached = store.get("menu", null);
      if (d && Array.isArray(d.products) && d.products.length) {
        if (cached && cached.updatedAt === d.updatedAt) return false;
        store.set("menu", { products: d.products, updatedAt: d.updatedAt }); applyMenu(d.products); return true;
      }
      if (d && d.ok && cached) { store.set("menu", null); applyMenu(null); return true; }
    } catch (e) { /* internet yo'q — saqlangan yoki standart katalog */ }
    return false;
  }
  async function init() {
    applyTheme();
    if (inTg) {
      tg.ready(); tg.expand();
      if (tgv("7.7") && tg.disableVerticalSwipes) tg.disableVerticalSwipes();
      tg.onEvent("themeChanged", applyTheme);
      if (tg.BackButton) tg.BackButton.onClick(goBack);
    } else window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", applyTheme);
    const cached = store.get("menu", null);
    if (cached && cached.products) applyMenu(cached.products);
    const fresh = loadMenu();
    if (!cached) await Promise.race([fresh, new Promise(r => setTimeout(r, 2500))]);
    state.cart = cleanCart(store.get("cart", []));
    render();
    fresh.then((changed) => { if (!changed) return; state.cart = cleanCart(state.cart); saveCart(); if (!state.stack.length) render(); });
    checkAdmin();
  }
  init();
})();
