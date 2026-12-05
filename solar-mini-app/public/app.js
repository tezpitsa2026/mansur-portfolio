(function () {
  "use strict";

  const CFG = window.APP_CONFIG;
  const I18N = window.I18N;
  const PRODUCTS = window.PRODUCTS;
  const tg = window.Telegram && window.Telegram.WebApp;
  const inTg = !!(tg && tg.platform && tg.platform !== "unknown");
  const tgv = (v) => inTg && tg.isVersionAtLeast && tg.isVersionAtLeast(v);

  /* ======================= State ======================= */
  const store = {
    get(k, d) { try { const v = localStorage.getItem("qe_" + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem("qe_" + k, JSON.stringify(v)); } catch (e) { /* ignore */ } }
  };
  const tgUser = (inTg && tg.initDataUnsafe && tg.initDataUnsafe.user) || null;

  const state = {
    lang: store.get("lang", tgUser && /^(ru|be|uk|kk)/.test(tgUser.language_code || "") ? "ru" : "uz"),
    tab: "home",
    screen: null,            // null | "order" | "lead" | "success"
    cart: sanitizeCart(store.get("cart", {})),
    cat: "all",
    q: "",
    calc: { mode: "kwh", kwh: 400, bill: 400000, type: "home", battery: false },
    leadCalc: false,
    form: { name: tgUser ? [tgUser.first_name, tgUser.last_name].filter(Boolean).join(" ") : "", phone: "", region: "", address: "", obj: 0, install: true, comment: "" },
    errors: {},
    sending: false,
    success: null,
    sheet: null,
    faqOpen: -1
  };

  function sanitizeCart(c) {
    const out = {};
    if (c && typeof c === "object") for (const id in c) if (PRODUCTS.some(p => p.id === id) && c[id] > 0) out[id] = Math.min(99, c[id] | 0);
    return out;
  }

  const t = (k) => { const v = I18N[state.lang][k]; return v === undefined ? k : v; };
  const L = (o) => (o && typeof o === "object" && !Array.isArray(o)) ? (o[state.lang] || o.uz) : o;
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const num = (n) => Math.round(n).toLocaleString("ru-RU").replace(/ /g, " ");
  const money = (n) => num(n) + " " + t("currency");
  const $ = (s) => document.querySelector(s);
  const productById = (id) => PRODUCTS.find(p => p.id === id);

  function haptic(type) {
    if (!inTg || !tg.HapticFeedback) return;
    try {
      if (type === "success" || type === "error" || type === "warning") tg.HapticFeedback.notificationOccurred(type);
      else if (type === "select") tg.HapticFeedback.selectionChanged();
      else tg.HapticFeedback.impactOccurred(type || "light");
    } catch (e) { /* ignore */ }
  }

  /* ======================= Icons ======================= */
  const sv = (d, w = 24, extra = "") => `<svg width="${w}" height="${w}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" ${extra}>${d}</svg>`;
  const IC = {
    home: (a) => sv(a ? '<path d="M3.5 10.2 12 3.5l8.5 6.7V20a1 1 0 0 1-1 1h-5v-6.5h-5V21h-5a1 1 0 0 1-1-1z" fill="currentColor" stroke="none"/>' : '<path d="M3.5 10.2 12 3.5l8.5 6.7V20a1 1 0 0 1-1 1h-5v-6.5h-5V21h-5a1 1 0 0 1-1-1z"/>'),
    catalog: (a) => sv(a ? '<rect x="3" y="3" width="8" height="8" rx="2.2" fill="currentColor" stroke="none"/><rect x="13" y="3" width="8" height="8" rx="2.2" fill="currentColor" stroke="none"/><rect x="3" y="13" width="8" height="8" rx="2.2" fill="currentColor" stroke="none"/><rect x="13" y="13" width="8" height="8" rx="2.2" fill="currentColor" stroke="none"/>' : '<rect x="3.5" y="3.5" width="7" height="7" rx="2"/><rect x="13.5" y="3.5" width="7" height="7" rx="2"/><rect x="3.5" y="13.5" width="7" height="7" rx="2"/><rect x="13.5" y="13.5" width="7" height="7" rx="2"/>'),
    calc: (a) => sv(a ? '<rect x="4" y="2.5" width="16" height="19" rx="3.5" fill="currentColor" stroke="none"/><rect x="7" y="5.5" width="10" height="4" rx="1" fill="#fff" stroke="none" opacity=".9"/><g fill="#fff" stroke="none"><circle cx="8.5" cy="13.5" r="1.2"/><circle cx="12" cy="13.5" r="1.2"/><circle cx="15.5" cy="13.5" r="1.2"/><circle cx="8.5" cy="17.5" r="1.2"/><circle cx="12" cy="17.5" r="1.2"/><circle cx="15.5" cy="17.5" r="1.2"/></g>' : '<rect x="4.5" y="2.5" width="15" height="19" rx="3"/><path d="M8 7h8M8.5 13h.01M12 13h.01M15.5 13h.01M8.5 17h.01M12 17h.01M15.5 17h.01" stroke-width="2.4"/>'),
    cart: (a) => sv(a ? '<path d="M2.5 3.5h2.2l2.4 11.2a2 2 0 0 0 2 1.6h8.4a2 2 0 0 0 2-1.5l1.6-6.8H6" /><path d="M6.2 7.9h14.8l-1.6 6.8a2 2 0 0 1-2 1.5H9.1a2 2 0 0 1-2-1.6z" fill="currentColor"/><circle cx="9.5" cy="20" r="1.5" fill="currentColor"/><circle cx="17" cy="20" r="1.5" fill="currentColor"/>' : '<path d="M2.5 3.5h2.2l2.4 11.2a2 2 0 0 0 2 1.6h8.4a2 2 0 0 0 2-1.5l1.6-6.8H6"/><circle cx="9.5" cy="20" r="1.4"/><circle cx="17" cy="20" r="1.4"/>'),
    about: (a) => sv(a ? '<rect x="2.5" y="4" width="19" height="16" rx="3" fill="currentColor" stroke="none"/><path d="m5 17 4.5-5 3.5 3.5 2.5-2.5L19 17z" fill="#fff" stroke="none" opacity=".9"/><circle cx="16.5" cy="8.5" r="1.8" fill="#fff" stroke="none"/>' : '<rect x="2.5" y="4" width="19" height="16" rx="3"/><path d="m5.5 17 4-4.5 3.5 3.5 2.5-2.5 3 3.5"/><circle cx="16.5" cy="8.5" r="1.6"/>'),
    plus: sv('<path d="M12 5v14M5 12h14"/>', 18, 'stroke-width="2.6"'),
    minus: sv('<path d="M5 12h14"/>', 18, 'stroke-width="2.6"'),
    trash: sv('<path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4.5h6V7"/>', 18),
    search: sv('<circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.2-4.2"/>', 20),
    chevron: sv('<path d="m6 9 6 6 6-6"/>', 20),
    back: sv('<path d="M15 5l-7 7 7 7"/>', 22, 'stroke-width="2.4"'),
    close: sv('<path d="M6 6l12 12M18 6 6 18"/>', 18, 'stroke-width="2.4"'),
    phone: sv('<path d="M5 3.5h3.5l1.7 4.3-2.2 1.4a11 11 0 0 0 6.8 6.8l1.4-2.2 4.3 1.7V19a1.5 1.5 0 0 1-1.6 1.5C10.6 20 4 13.4 3.5 5.1A1.5 1.5 0 0 1 5 3.5z"/>', 20),
    send: sv('<path d="M21 3 3 10.5l7 2.5 2.5 7z"/><path d="m21 3-11 10"/>', 20),
    pin: sv('<path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>', 20),
    pinSm: sv('<path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>', 13),
    clock: sv('<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>', 20),
    shield: sv('<path d="M12 3 4.5 6v5.5c0 4.6 3.2 8.4 7.5 9.5 4.3-1.1 7.5-4.9 7.5-9.5V6z"/><path d="m9 12 2.2 2.2L15.5 10"/>', 20),
    bolt: sv('<path d="M13 2.5 4.5 13.5H12L11 21.5l8.5-11H12z"/>', 20),
    tool: sv('<path d="M14.5 6.5a4 4 0 0 0 5 5L13 18a2.1 2.1 0 0 1-3-3l6.5-6.5"/><path d="M14.5 6.5 17 4l3 3-2.5 2.5"/><path d="m5 19 4-4"/>', 20),
    card: sv('<rect x="2.5" y="5" width="19" height="14" rx="2.5"/><path d="M2.5 10h19M6.5 15h4"/>', 20),
    info: sv('<circle cx="12" cy="12" r="9"/><path d="M12 11v5.5M12 7.5h.01"/>', 16),
    check: sv('<path d="m5 12.5 4.5 4.5L19 7.5"/>', 18, 'stroke-width="2.6"'),
    checkBig: '<svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>',
    chat: sv('<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3h11A2.5 2.5 0 0 1 20 5.5v8a2.5 2.5 0 0 1-2.5 2.5H10l-4.5 4v-4h0A1.5 1.5 0 0 1 4 14.5z"/><path d="M8.5 8.5h7M8.5 11.5h4.5"/>', 26),
    star: '<svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor"><path d="m12 2.8 2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.2l-5.7 3.1 1.2-6.4-4.7-4.4 6.4-.8z"/></svg>',
    cartBig: sv('<path d="M2.5 3.5h2.2l2.4 11.2a2 2 0 0 0 2 1.6h8.4a2 2 0 0 0 2-1.5l1.6-6.8H6"/><circle cx="9.5" cy="20" r="1.4"/><circle cx="17" cy="20" r="1.4"/>', 54, 'stroke-width="1.6"'),
    sunSm: sv('<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/>', 14)
  };

  /* ======================= Illustrations ======================= */
  let uid = 0;
  const lerp = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
  const pt = (p) => p[0].toFixed(1) + "," + p[1].toFixed(1);

  function solarQuad(A, B, C, D, cols, rows, frame = "#cbd5e1") {
    const id = "sq" + (++uid);
    let grid = "";
    for (let i = 1; i < cols; i++) { const P = lerp(A, B, i / cols), Q = lerp(D, C, i / cols); grid += `M${pt(P)}L${pt(Q)}`; }
    for (let j = 1; j < rows; j++) { const P = lerp(A, D, j / rows), Q = lerp(B, C, j / rows); grid += `M${pt(P)}L${pt(Q)}`; }
    const S1 = lerp(A, B, .15), S2 = lerp(A, B, .45), S3 = lerp(D, C, .2), S4 = lerp(D, C, -.05);
    return `<defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2b4c9b"/><stop offset=".55" stop-color="#1a2f6b"/><stop offset="1" stop-color="#0d1a40"/></linearGradient></defs>
      <polygon points="${pt(A)} ${pt(B)} ${pt(C)} ${pt(D)}" fill="url(#${id})" stroke="${frame}" stroke-width="2.2" stroke-linejoin="round"/>
      <path d="${grid}" stroke="#8fb2ff" stroke-opacity=".35" stroke-width=".9"/>
      <polygon points="${pt(S1)} ${pt(S2)} ${pt(S3)} ${pt(S4)}" fill="#fff" opacity=".10"/>`;
  }

  function sunSvg(cx, cy, r, rays = true) {
    const id = "sn" + (++uid);
    let ray = "";
    if (rays) for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; ray += `M${(cx + Math.cos(a) * (r + 5)).toFixed(1)},${(cy + Math.sin(a) * (r + 5)).toFixed(1)}L${(cx + Math.cos(a) * (r + 11)).toFixed(1)},${(cy + Math.sin(a) * (r + 11)).toFixed(1)}`; }
    return `<defs><radialGradient id="${id}"><stop offset="0" stop-color="#fff7d1"/><stop offset=".6" stop-color="#fcd34d"/><stop offset="1" stop-color="#f59e0b"/></radialGradient></defs>
      <circle cx="${cx}" cy="${cy}" r="${r + 14}" fill="#fcd34d" opacity=".18"/>
      ${rays ? `<path d="${ray}" stroke="#f59e0b" stroke-width="3" stroke-linecap="round"/>` : ""}
      <circle cx="${cx}" cy="${cy}" r="${r}" fill="url(#${id})"/>`;
  }

  function illus(type, tone) {
    const shadow = (cx, cy, rx) => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="6" fill="#000" opacity=".12"/>`;
    if (type === "panel") {
      return `<svg viewBox="0 0 200 150">${shadow(105, 138, 70)}
        <path d="M70 118 62 136M140 112l10 24" stroke="#94a3b8" stroke-width="4" stroke-linecap="round"/>
        ${solarQuad([38, 32], [162, 18], [178, 112], [26, 124], 4 + (tone || 0) % 2, 6 + (tone === 2 ? 1 : 0))}</svg>`;
    }
    if (type === "inverter") {
      const id = "iv" + (++uid);
      const accent = ["#f59e0b", "#3b82f6", "#16a34a"][tone % 3];
      return `<svg viewBox="0 0 200 150"><defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#d7dde6"/></linearGradient></defs>
        ${shadow(100, 140, 52)}
        <rect x="58" y="14" width="84" height="120" rx="12" fill="url(#${id})" stroke="#c3cad6" stroke-width="1.5"/>
        <rect x="58" y="14" width="84" height="16" rx="8" fill="${accent}" opacity=".9"/>
        <rect x="72" y="42" width="56" height="32" rx="5" fill="#0f172a"/>
        <path d="M78 64l7-9 6 6 8-12 8 10 8-5" stroke="#4ade80" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
        <circle cx="80" cy="88" r="4" fill="#22c55e"/><circle cx="93" cy="88" r="4" fill="#cbd5e1"/><circle cx="106" cy="88" r="4" fill="#cbd5e1"/>
        <path d="M74 104h52M74 112h52M74 120h52" stroke="#c3cad6" stroke-width="3" stroke-linecap="round"/>
        <path d="M84 134v8M116 134v8" stroke="#94a3b8" stroke-width="4" stroke-linecap="round"/></svg>`;
    }
    if (type === "battery") {
      const id = "bt" + (++uid);
      const lvl = tone === 1 ? 4 : 3;
      let bars = "";
      for (let i = 0; i < 4; i++) bars += `<rect x="80" y="${104 - i * 18}" width="40" height="13" rx="3" fill="${i < lvl ? "#22c55e" : "#334155"}"/>`;
      return `<svg viewBox="0 0 200 150"><defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#475569"/><stop offset="1" stop-color="#1e293b"/></linearGradient></defs>
        ${shadow(100, 140, 46)}
        <rect x="84" y="8" width="32" height="10" rx="3" fill="#64748b"/>
        <rect x="64" y="14" width="72" height="122" rx="12" fill="url(#${id})"/>
        <rect x="72" y="22" width="56" height="106" rx="7" fill="#0f172a" opacity=".55"/>
        ${bars}
        <path d="M103 30 94 44h7l-3 11 9-14h-7z" fill="#fcd34d"/></svg>`;
    }
    // kit — uy + panellar + quyosh
    const walls = ["#fef3c7", "#e0f2fe", "#dcfce7", "#f3e8ff"][tone % 4];
    const roof = ["#b45309", "#475569", "#7c2d12", "#5b21b6"][tone % 4];
    return `<svg viewBox="0 0 200 150">${sunSvg(160, 30, 13)}
      ${shadow(96, 138, 74)}
      <rect x="38" y="78" width="118" height="58" rx="3" fill="${walls}" stroke="#00000014"/>
      <polygon points="28,82 74,40 168,40 168,82" fill="${roof}"/>
      ${solarQuad([66, 50], [160, 50], [160, 76], [48, 76], tone === 2 ? 6 : 4, 2, "#e2e8f0")}
      <rect x="54" y="96" width="24" height="20" rx="2" fill="#93c5fd" stroke="#fff" stroke-width="2"/>
      <rect x="118" y="96" width="24" height="20" rx="2" fill="#93c5fd" stroke="#fff" stroke-width="2"/>
      <rect x="88" y="100" width="20" height="36" rx="2" fill="${roof}" opacity=".85"/></svg>`;
  }

  function scene(kind, tone) {
    const skies = [["#bfe3ff", "#eaf6ff"], ["#ffd7a8", "#fff1e0"], ["#c7f0d8", "#f0fff6"], ["#d9ccff", "#f5f0ff"]];
    const [s1, s2] = skies[tone % 4];
    const id = "sk" + (++uid);
    let body = "";
    if (kind === "house") {
      body = `<rect x="90" y="96" width="140" height="64" fill="#fff7ed"/><polygon points="78,100 130,56 242,56 242,100" fill="#9a3412"/>
        ${solarQuad([126, 64], [236, 64], [236, 94], [104, 94], 6, 2, "#e2e8f0")}
        <rect x="108" y="114" width="26" height="22" fill="#93c5fd" stroke="#fff" stroke-width="2"/><rect x="186" y="114" width="26" height="22" fill="#93c5fd" stroke="#fff" stroke-width="2"/>
        <rect x="148" y="118" width="24" height="42" fill="#7c2d12"/>
        <circle cx="62" cy="128" r="18" fill="#22c55e"/><rect x="59" y="140" width="6" height="20" fill="#92400e"/>`;
    } else if (kind === "hotel") {
      let win = "";
      for (let r = 0; r < 4; r++) for (let c = 0; c < 6; c++) win += `<rect x="${102 + c * 20}" y="${62 + r * 22}" width="12" height="14" rx="1.5" fill="#bfdbfe"/>`;
      body = `<rect x="90" y="52" width="136" height="108" fill="#f1f5f9" stroke="#cbd5e1"/>${win}
        ${solarQuad([96, 36], [150, 36], [154, 50], [92, 50], 5, 1, "#e2e8f0")}${solarQuad([162, 36], [216, 36], [220, 50], [158, 50], 5, 1, "#e2e8f0")}
        <rect x="146" y="140" width="24" height="20" fill="#0f172a" opacity=".75"/>`;
    } else if (kind === "farm") {
      for (let i = 0; i < 3; i++) body += solarQuad([40 + i * 70, 96 - i * 4], [100 + i * 70, 96 - i * 4], [106 + i * 70, 126 - i * 4], [34 + i * 70, 126 - i * 4], 5, 2, "#e2e8f0");
      body += `<rect x="252" y="70" width="34" height="42" rx="4" fill="#94a3b8"/><rect x="258" y="112" width="4" height="34" fill="#64748b"/><rect x="276" y="112" width="4" height="34" fill="#64748b"/>
        <path d="M0 150 Q80 140 160 150 T320 148 V180 H0z" fill="#86efac"/>`;
    } else {
      body = `<rect x="70" y="82" width="180" height="78" fill="#fefce8" stroke="#e5e7eb"/>
        <path d="M66 102h188l-10 16H76z" fill="#ea580c"/><path d="M90 102v16M120 102v16M150 102v16M180 102v16M210 102v16" stroke="#fff" stroke-width="6" opacity=".6"/>
        ${solarQuad([84, 58], [236, 58], [244, 82], [76, 82], 8, 2, "#e2e8f0")}
        <rect x="96" y="126" width="52" height="34" fill="#bfdbfe" stroke="#fff" stroke-width="2"/><rect x="170" y="126" width="30" height="34" fill="#334155"/>`;
    }
    return `<svg viewBox="0 0 320 180" preserveAspectRatio="xMidYMid slice"><defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${s1}"/><stop offset="1" stop-color="${s2}"/></linearGradient></defs>
      <rect width="320" height="180" fill="url(#${id})"/>${sunSvg(270, 34, 14)}
      <path d="M0 140 Q90 118 180 136 T320 128 V180 H0z" fill="#bbf7d0" opacity=".9"/>
      <rect y="158" width="320" height="22" fill="#a7f3d0"/>${body}</svg>`;
  }

  /* ======================= Cart ======================= */
  const cartCount = () => Object.values(state.cart).reduce((a, b) => a + b, 0);
  const cartTotal = () => Object.entries(state.cart).reduce((s, [id, q]) => s + (productById(id) ? productById(id).price * q : 0), 0);
  function setQty(id, q, silent) {
    const prev = state.cart[id] || 0;
    q = Math.max(0, Math.min(99, q));
    if (q === 0) delete state.cart[id]; else state.cart[id] = q;
    store.set("cart", state.cart);
    if (!silent) haptic(q > prev ? "light" : "select");
    renderTabbar(q > prev);
  }

  /* ======================= Calculator ======================= */
  function computeCalc() {
    const c = state.calc, k = CFG.calc;
    const tariff = k.tariff[c.type];
    const kwh = Math.max(1, c.mode === "kwh" ? c.kwh : Math.round(c.bill / tariff));
    const kw = Math.max(1.5, Math.ceil((kwh / k.yieldPerKw) * 2) / 2);
    const panels = Math.ceil(kw * 1000 / k.panelWatt);
    const area = Math.round(panels * k.panelArea);
    const batt = c.battery ? Math.min(30, Math.max(5, Math.ceil(kwh / 30 * 0.35 / 5) * 5)) : 0;
    const cost = Math.round((kw * k.costPerKw + (c.battery ? kw * k.hybridExtraPerKw + batt * k.batteryPerKwh : 0)) / 100000) * 100000;
    const prod = kw * k.yieldPerKw;
    const covered = Math.min(prod, kwh);
    const coverage = Math.min(100, Math.round(covered / kwh * 100));
    const saveM = covered * tariff;
    const payback = cost / (saveM * 12);
    return { kwh, kw, panels, area, batt, cost, prod, coverage, saveM, payback, save25: saveM * 12 * 25 * 0.93, co2: prod * 12 * k.co2PerKwh / 1000, tariff };
  }

  /* ======================= Navigation ======================= */
  function go(tab) {
    if (state.tab === tab && !state.screen) { window.scrollTo({ top: 0, behavior: "smooth" }); return; }
    state.tab = tab; state.screen = null;
    haptic("select");
    render(true);
  }
  function openScreen(name, opts) {
    state.screen = name;
    state.errors = {};
    if (name === "lead") state.leadCalc = !!(opts && opts.withCalc);
    render(true);
  }
  function goBack() {
    if (state.sheet) return closeSheet();
    if (state.screen === "success") { state.screen = null; state.tab = "home"; return render(true); }
    if (state.screen) { state.screen = null; return render(true); }
    if (state.tab !== "home") { state.tab = "home"; return render(true); }
  }
  const canGoBack = () => !!(state.sheet || state.screen || state.tab !== "home");

  /* ======================= Rendering ======================= */
  function renderChrome() {
    document.documentElement.lang = state.lang;
    $("#brand-name").textContent = CFG.company;
    $("#brand-sub").textContent = L(CFG.slogan);
    $("#lang-btn").textContent = t("lang");
    if (inTg && tg.BackButton) { canGoBack() ? tg.BackButton.show() : tg.BackButton.hide(); }
    let bb = $("#web-back");
    if (!inTg) {
      if (canGoBack() && !bb) {
        bb = document.createElement("button");
        bb.id = "web-back"; bb.className = "lang-btn"; bb.style.cssText = "padding:0 8px;display:grid;place-items:center";
        bb.setAttribute("data-action", "back"); bb.setAttribute("aria-label", "Back"); bb.innerHTML = IC.back;
        $(".topbar").insertBefore(bb, $(".brand"));
      } else if (!canGoBack() && bb) bb.remove();
    }
  }

  function renderTabbar(bump) {
    const tabs = ["home", "catalog", "calc", "cart", "about"];
    const count = cartCount();
    const hide = state.screen !== null;
    $("#tabbar").classList.toggle("hidden", hide);
    $("#app").classList.toggle("no-tabbar", hide);
    $("#tabbar").innerHTML = tabs.map(k => {
      const active = state.tab === k && !state.screen;
      return `<button class="tab ${active ? "active" : ""}" data-action="tab" data-tab="${k}" aria-label="${esc(t("tabs")[k])}">
        ${IC[k](active)}<span>${esc(t("tabs")[k])}</span>
        ${k === "cart" && count ? `<i class="tab-badge ${bump ? "bump" : ""}">${count}</i>` : ""}</button>`;
    }).join("");
  }

  function renderCta() {
    const bar = $("#cta-bar");
    let html = "";
    if (state.screen === "order") html = `<button class="btn btn-primary btn-block" data-action="submit" ${state.sending ? "disabled" : ""}>${state.sending ? t("sending") : t("send_order") + " · " + money(cartTotal())}</button>`;
    else if (state.screen === "lead") html = `<button class="btn btn-primary btn-block" data-action="submit" ${state.sending ? "disabled" : ""}>${state.sending ? t("sending") : t("send_lead")}</button>`;
    else if (!state.screen) {
      if (state.tab === "catalog" && cartCount()) html = `<button class="btn btn-primary btn-block" data-action="tab" data-tab="cart">${IC.cart(false)} ${t("go_to_cart")} · ${money(cartTotal())}</button>`;
      else if (state.tab === "cart" && cartCount()) html = `<button class="btn btn-primary btn-block" data-action="checkout">${t("checkout")} · ${money(cartTotal())}</button>`;
      else if (state.tab === "calc") html = `<button class="btn btn-primary btn-block" data-action="lead-calc">${t("calc_cta")}</button>`;
      else if (state.tab === "about") html = `<button class="btn btn-primary btn-block" data-action="lead">${t("hero_lead")}</button>`;
    }
    bar.innerHTML = html;
    bar.classList.toggle("hidden", !html);
    $("#app").classList.toggle("has-cta", !!html && !state.screen);
  }

  function render(scrollTop) {
    renderChrome();
    renderTabbar();
    const view = $("#view");
    let html;
    if (state.screen === "order") html = viewOrder();
    else if (state.screen === "lead") html = viewLead();
    else if (state.screen === "success") html = viewSuccess();
    else html = ({ home: viewHome, catalog: viewCatalog, calc: viewCalc, cart: viewCart, about: viewAbout })[state.tab]();
    view.innerHTML = `<div class="view">${html}</div>`;
    renderCta();
    if (state.tab === "calc" && !state.screen) updateCalc();
    if (scrollTop) window.scrollTo(0, 0);
  }

  /* ---------- Cards ---------- */
  function addControl(p) {
    const q = state.cart[p.id] || 0;
    if (!q) return `<button class="add-btn" data-action="add" data-id="${p.id}" aria-label="${esc(t("add"))}">${IC.plus}</button>`;
    return `<div class="stepper"><button data-action="dec" data-id="${p.id}" aria-label="-">${IC.minus}</button><span>${q}</span><button data-action="inc" data-id="${p.id}" aria-label="+">${IC.plus}</button></div>`;
  }
  function productCard(p, wide) {
    return `<div class="p-card ${wide ? "wide" : ""}" data-action="product" data-id="${p.id}" role="button" tabindex="0">
      <div class="p-img tone-${p.tone}">${illus(p.img, p.tone)}${p.badge ? `<span class="p-badge">${esc(L(p.badge))}</span>` : ""}<span class="p-ctl" data-ctl="${p.id}">${addControl(p)}</span></div>
      <div class="p-body"><div class="p-name">${esc(L(p.name))}</div><div class="p-short">${esc(L(p.short))}</div>
        <div class="p-foot"><div class="p-price">${p.oldPrice ? `<small>${money(p.oldPrice)}</small>` : ""}${money(p.price)}</div></div>
      </div></div>`;
  }
  function projectCard(pr, full) {
    return `<div class="proj ${full ? "full" : ""}"><div class="proj-img">${scene(pr.scene, pr.tone)}<span class="proj-chip">${pr.kw} ${t("unit_kw")}</span></div>
      <div class="proj-body"><b>${esc(L(pr.title))}</b><div class="proj-place">${IC.pinSm}${esc(L(pr.place))}</div>
      <div class="proj-metrics"><div><small>${t("power")}</small><span>${pr.kw} ${t("unit_kw")}</span></div><div><small>${t("saving")}</small><span>${num(pr.save / 1000)}k</span></div><div><small>${t("year")}</small><span>${pr.year}</span></div></div></div></div>`;
  }

  /* ---------- Home ---------- */
  function viewHome() {
    const kits = PRODUCTS.filter(p => p.cat === "kits");
    const icons = { shield: IC.shield, bolt: IC.bolt, tool: IC.tool, card: IC.card };
    return `
      <section class="hero">
        <svg class="hero-sun" viewBox="0 0 200 200"><g fill="none" stroke="#fff" stroke-opacity=".35" stroke-width="2"><circle cx="100" cy="100" r="40"/><circle cx="100" cy="100" r="62" stroke-dasharray="4 8"/><circle cx="100" cy="100" r="88" stroke-dasharray="2 10"/></g><circle cx="100" cy="100" r="28" fill="#fff" fill-opacity=".35"/></svg>
        <span class="hero-kicker">${IC.sunSm} ${esc(t("hero_kicker"))}</span>
        <h1>${esc(t("hero_title"))}</h1>
        <p>${esc(t("hero_text"))}</p>
        <div class="hero-actions">
          <button class="btn btn-white" data-action="tab" data-tab="calc">${esc(t("hero_calc"))}</button>
          <button class="btn btn-light" data-action="lead">${esc(t("hero_lead"))}</button>
        </div>
      </section>
      <div class="stats">
        <div class="stat"><b>350+</b><span>${esc(t("stat_objects"))}</span></div>
        <div class="stat"><b>25</b><span>${esc(t("stat_warranty"))}</span></div>
        <div class="stat"><b>1–3</b><span>${esc(t("stat_days"))}</span></div>
      </div>

      <section class="section">
        <div class="section-head"><div><h2 class="section-title">${esc(t("kits_title"))}</h2><div class="section-sub">${esc(t("kits_sub"))}</div></div>
          <button class="link-btn" data-action="cat" data-cat="kits">${esc(t("see_all"))}</button></div>
        <div class="hscroll">${kits.map(p => productCard(p, true)).join("")}</div>
      </section>

      <section class="section">
        <div class="section-head"><h2 class="section-title">${esc(t("why_title"))}</h2></div>
        <div class="features">${t("why").map(([ic, b, s]) => `<div class="feature"><div class="feature-ico">${icons[ic]}</div><b>${esc(b)}</b><span>${esc(s)}</span></div>`).join("")}</div>
      </section>

      <section class="section">
        <div class="section-head"><h2 class="section-title">${esc(t("steps_title"))}</h2></div>
        <div class="steps">${t("steps").map(([b, s], i) => `<div class="step"><div class="step-num">${i + 1}</div><div><b>${esc(b)}</b><span>${esc(s)}</span></div></div>`).join("")}</div>
      </section>

      <section class="section">
        <div class="section-head"><h2 class="section-title">${esc(t("projects_title"))}</h2><button class="link-btn" data-action="tab" data-tab="about">${esc(t("see_all"))}</button></div>
        <div class="hscroll">${window.PROJECTS.map(pr => projectCard(pr)).join("")}</div>
      </section>

      <div class="cta-banner"><div class="cta-banner-ico">${IC.chat}</div><div><b>${esc(t("cta_banner_title"))}</b><p>${esc(t("cta_banner_text"))}</p>
        <button class="btn btn-ghost btn-sm" data-action="lead">${esc(t("cta_banner_btn"))}</button></div></div>`;
  }

  /* ---------- Catalog ---------- */
  function filteredProducts() {
    const q = state.q.trim().toLowerCase();
    return PRODUCTS.filter(p => (state.cat === "all" || p.cat === state.cat) &&
      (!q || (p.name.uz + " " + p.name.ru + " " + p.short.uz + " " + p.short.ru).toLowerCase().includes(q)));
  }
  function catalogGrid() {
    const list = filteredProducts();
    return list.length ? `<div class="grid">${list.map(p => productCard(p)).join("")}</div>` : `<div class="empty-mini">${esc(t("nothing_found"))}</div>`;
  }
  function viewCatalog() {
    const cats = ["all", "kits", "panels", "inverters", "batteries"];
    return `<h1 class="page-title">${esc(t("catalog_title"))}</h1>
      <div class="search">${IC.search}<input id="search" type="search" placeholder="${esc(t("search_ph"))}" value="${esc(state.q)}" autocomplete="off"></div>
      <div class="chips">${cats.map(c => `<button class="chip ${state.cat === c ? "active" : ""}" data-action="cat" data-cat="${c}">${esc(t("cats")[c])}</button>`).join("")}</div>
      <div id="catalog-grid">${catalogGrid()}</div>`;
  }

  /* ---------- Calculator ---------- */
  const RANGES = { kwh: { min: 100, max: 3000, step: 10, quick: [200, 400, 700, 1000, 2000] }, bill: { min: 100000, max: 3750000, step: 10000, quick: [200000, 400000, 700000, 1000000, 2000000] } };
  function viewCalc() {
    const c = state.calc, r = RANGES[c.mode], val = c[c.mode];
    return `<h1 class="page-title">${esc(t("calc_title"))}</h1><p class="page-sub">${esc(t("calc_sub"))}</p>
      <div class="card calc-card">
        <div class="seg"><button class="${c.mode === "kwh" ? "active" : ""}" data-action="calc-mode" data-v="kwh">${esc(t("mode_kwh"))}</button><button class="${c.mode === "bill" ? "active" : ""}" data-action="calc-mode" data-v="bill">${esc(t("mode_bill"))}</button></div>
        <div class="big-input"><input id="calc-input" inputmode="numeric" value="${num(val)}" aria-label="${esc(t(c.mode === "kwh" ? "mode_kwh" : "mode_bill"))}"><span>${c.mode === "kwh" ? t("unit_kwh") : t("currency")} / ${t("per_month")}</span></div>
        <input id="calc-range" type="range" min="${r.min}" max="${r.max}" step="${r.step}" value="${Math.min(r.max, Math.max(r.min, val))}">
        <div class="quick">${r.quick.map(v => `<button data-action="calc-quick" data-v="${v}" class="${v === val ? "active" : ""}">${c.mode === "kwh" ? num(v) : num(v / 1000) + "k"}</button>`).join("")}</div>
      </div>
      <div class="card calc-card">
        <span class="label">${esc(t("obj_type"))}</span>
        <div class="seg"><button class="${c.type === "home" ? "active" : ""}" data-action="calc-type" data-v="home">${esc(t("obj_home"))}</button><button class="${c.type === "business" ? "active" : ""}" data-action="calc-type" data-v="business">${esc(t("obj_business"))}</button></div>
        <div class="switch-row" style="margin-top:16px" data-action="calc-battery" role="switch" aria-checked="${c.battery}"><div><b>${esc(t("battery"))}</b><span>${esc(t("battery_hint"))}</span></div><div class="switch ${c.battery ? "on" : ""}"></div></div>
      </div>
      <div class="result" id="calc-result"></div>`;
  }
  function updateCalc() {
    const R = computeCalc();
    const box = $("#calc-result");
    if (!box) return;
    const range = $("#calc-range");
    if (range) range.style.setProperty("--p", ((range.value - range.min) / (range.max - range.min) * 100) + "%");
    box.innerHTML = `
      <div class="result-head"><small>${esc(t("res_title"))}</small><div class="big">${String(R.kw).replace(".", ",")}<span>${t("unit_kw")}</span></div>
        <div class="coverage">${esc(t("coverage").replace("{p}", R.coverage))}</div><div class="bar"><i style="width:${R.coverage}%"></i></div></div>
      <div class="res-grid">
        <div class="res-item"><small>${t("res_panels")}</small><b>${R.panels} ${t("unit_pcs")}</b></div>
        <div class="res-item"><small>${t("res_area")}</small><b>~${R.area} ${t("unit_m2")}</b></div>
        ${R.batt ? `<div class="res-item full"><small>${t("res_battery")}</small><b>${R.batt} ${t("unit_kwh")}</b></div>` : ""}
        <div class="res-item full"><small>${t("res_cost")}</small><b>~${money(R.cost)}</b></div>
        <div class="res-item hl"><small>${t("res_save_m")}</small><b>${money(R.saveM)}</b></div>
        <div class="res-item"><small>${t("res_payback")}</small><b>~${R.payback.toFixed(1).replace(".", ",")} ${t("unit_years")}</b></div>
        <div class="res-item hl"><small>${t("res_25")}</small><b>${num(R.save25 / 1e6)} mln</b></div>
        <div class="res-item"><small>${t("res_co2")}</small><b>${R.co2.toFixed(1).replace(".", ",")} ${t("unit_t_year")}</b></div>
      </div>
      <div class="note">${IC.info}<span>${esc(t("calc_note"))}</span></div>`;
  }
  function setCalcValue(v, from) {
    const c = state.calc, r = RANGES[c.mode];
    v = Math.max(0, Math.min(r.max * 10, v | 0));
    c[c.mode] = v;
    if (from !== "input") { const inp = $("#calc-input"); if (inp) inp.value = num(v); }
    if (from !== "range") { const rg = $("#calc-range"); if (rg) rg.value = Math.min(r.max, Math.max(r.min, v)); }
    document.querySelectorAll(".quick button").forEach(b => b.classList.toggle("active", +b.dataset.v === v));
    updateCalc();
  }
  function calcSummary() {
    const R = computeCalc(), c = state.calc;
    return { kwh: R.kwh, kw: R.kw, panels: R.panels, battery: R.batt, cost: R.cost, saveM: Math.round(R.saveM), payback: +R.payback.toFixed(1), type: c.type };
  }

  /* ---------- Cart ---------- */
  function viewCart() {
    const ids = Object.keys(state.cart);
    if (!ids.length) return `<h1 class="page-title">${esc(t("cart_title"))}</h1>
      <div class="empty"><div class="empty-ico">${IC.cartBig}</div><b>${esc(t("cart_empty"))}</b><p>${esc(t("cart_empty_text"))}</p>
      <button class="btn btn-primary" data-action="tab" data-tab="catalog">${esc(t("to_catalog"))}</button></div>`;
    const total = cartTotal();
    const hasComponents = ids.some(id => productById(id).cat !== "kits");
    return `<div class="section-head" style="margin-top:6px"><h1 class="page-title" style="margin:0">${esc(t("cart_title"))}</h1><button class="link-btn" data-action="clear-cart">${esc(t("clear"))}</button></div>
      <div class="cart-list">${ids.map(id => { const p = productById(id); return `
        <div class="cart-item"><div class="cart-thumb tone-${p.tone}" data-action="product" data-id="${p.id}">${illus(p.img, p.tone)}</div>
          <div class="cart-info"><b>${esc(L(p.name))}</b><span>${money(p.price * state.cart[id])}</span></div>
          <div class="stepper"><button data-action="dec" data-id="${p.id}" aria-label="-">${state.cart[id] === 1 ? IC.trash : IC.minus}</button><span>${state.cart[id]}</span><button data-action="inc" data-id="${p.id}" aria-label="+">${IC.plus}</button></div></div>`; }).join("")}</div>
      <div class="summary">
        <div class="sum-row"><span>${esc(t("items_total"))} (${cartCount()})</span><span>${money(total)}</span></div>
        <div class="sum-row"><span>${esc(t("delivery"))}</span><span class="green">${esc(t("delivery_val"))}</span></div>
        <div class="sum-row total"><span>${esc(t("total"))}</span><span>${money(total)}</span></div>
      </div>
      ${hasComponents ? `<p class="form-note" style="text-align:left">${esc(t("install_note"))}</p>` : ""}`;
  }

  /* ---------- Forms ---------- */
  const fmtPhone = (d) => { d = (d || "").replace(/\D/g, "").slice(0, 9); return [d.slice(0, 2), d.slice(2, 5), d.slice(5, 7), d.slice(7, 9)].filter(Boolean).join(" "); };
  function field(name, label, inner) {
    const err = state.errors[name];
    return `<div class="field ${err ? "error" : ""}" data-field="${name}"><label for="f-${name}">${esc(label)}</label>${inner}${err ? `<div class="err-text">${esc(err)}</div>` : ""}</div>`;
  }
  function commonFields(withAddress) {
    const f = state.form;
    const regions = window.REGIONS[state.lang];
    return field("name", t("f_name"), `<input id="f-name" data-f="name" autocomplete="name" placeholder="${esc(t("f_name_ph"))}" value="${esc(f.name)}" maxlength="80">`) +
      field("phone", t("f_phone"), `<div class="phone-wrap"><span>+998</span><input id="f-phone" data-f="phone" type="tel" inputmode="numeric" autocomplete="tel-national" placeholder="90 123 45 67" value="${esc(fmtPhone(f.phone))}"></div>
        ${tgv("6.9") ? `<button class="share-phone" data-action="share-phone">${IC.send} ${esc(t("f_share_phone"))}</button>` : ""}`) +
      field("region", t("f_region"), `<select id="f-region" data-f="region" required><option value="" disabled ${f.region === "" ? "selected" : ""}>—</option>${regions.map((r, i) => `<option value="${i}" ${String(f.region) === String(i) ? "selected" : ""}>${esc(r)}</option>`).join("")}</select>`) +
      (withAddress ? field("address", t("f_address"), `<input id="f-address" data-f="address" autocomplete="street-address" placeholder="${esc(t("f_address_ph"))}" value="${esc(f.address)}" maxlength="200">`) : "");
  }
  function viewOrder() {
    const ids = Object.keys(state.cart);
    return `<h1 class="form-title">${esc(t("form_order_title"))}</h1><p class="page-sub">${esc(CFG.company)}</p>
      <div class="sheet-h" style="margin-top:4px">${esc(t("order_summary"))}</div>
      <div class="mini-items">${ids.map(id => { const p = productById(id); return `<div class="sum-row"><span>${esc(L(p.name))} × ${state.cart[id]}</span><span>${money(p.price * state.cart[id])}</span></div>`; }).join("")}
        <div class="sum-row total"><span>${esc(t("total"))}</span><span>${money(cartTotal())}</span></div></div>
      <div class="form-group">${commonFields(true)}</div>
      <div class="form-group" style="margin-top:12px"><div class="field"><div class="switch-row" data-action="toggle-install" role="switch" aria-checked="${state.form.install}"><div><b>${esc(t("f_install"))}</b></div><div class="switch ${state.form.install ? "on" : ""}"></div></div></div>
        ${field("comment", t("f_comment"), `<textarea id="f-comment" data-f="comment" rows="2" placeholder="${esc(t("f_comment_ph"))}" maxlength="500">${esc(state.form.comment)}</textarea>`)}</div>
      <p class="form-note">${esc(t("privacy"))}</p>`;
  }
  function viewLead() {
    const f = state.form;
    return `<h1 class="form-title">${esc(t("form_lead_title"))}</h1><p class="page-sub">${esc(t("form_lead_sub"))}</p>
      ${state.leadCalc ? `<div class="attached">${IC.check}<span>${esc(t("f_calc_attached"))}: ${String(computeCalc().kw).replace(".", ",")} ${t("unit_kw")} · ~${money(computeCalc().cost)}</span></div>` : ""}
      <div class="form-group">${commonFields(false)}
        ${field("obj", t("f_obj"), `<div class="obj-chips">${t("f_objs").map((o, i) => `<button class="${f.obj === i ? "active" : ""}" data-action="obj" data-v="${i}">${esc(o)}</button>`).join("")}</div>`)}
        ${field("comment", t("f_comment"), `<textarea id="f-comment" data-f="comment" rows="2" placeholder="${esc(t("f_comment_ph"))}" maxlength="500">${esc(f.comment)}</textarea>`)}</div>
      <p class="form-note">${esc(t("privacy"))}</p>`;
  }
  function viewSuccess() {
    const s = state.success || {};
    return `<div class="success"><div class="success-ico"><div>${IC.checkBig}</div></div>
      <h2>${esc(t(s.type === "order" ? "ok_order_title" : "ok_lead_title"))}</h2>
      <p>${esc(t("ok_text").replace("{id}", s.id || ""))}</p>
      <button class="btn btn-primary" data-action="home" style="min-width:220px">${esc(t("ok_home"))}</button></div>`;
  }

  function validate() {
    const f = state.form, e = {};
    if (f.name.trim().length < 2) e.name = t("err_name");
    if (f.phone.replace(/\D/g, "").length !== 9) e.phone = t("err_phone");
    if (f.region === "") e.region = t("err_region");
    state.errors = e;
    return !Object.keys(e).length;
  }

  async function submit() {
    if (state.sending) return;
    if (!validate()) {
      haptic("error");
      render();
      const first = document.querySelector(".field.error");
      if (first) first.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    const type = state.screen === "order" ? "order" : "lead";
    const f = state.form;
    const payload = {
      type, lang: state.lang,
      initData: inTg ? tg.initData : "",
      name: f.name.trim(), phone: "+998" + f.phone.replace(/\D/g, ""),
      region: window.REGIONS.uz[+f.region] || "",
      address: type === "order" ? f.address.trim() : "",
      comment: f.comment.trim(),
      install: type === "order" ? !!f.install : undefined,
      objType: type === "lead" ? I18N.uz.f_objs[f.obj] : undefined,
      items: type === "order" ? Object.keys(state.cart).map(id => { const p = productById(id); return { id, name: p.name.uz, qty: state.cart[id], price: p.price }; }) : undefined,
      total: type === "order" ? cartTotal() : undefined,
      calc: type === "lead" && state.leadCalc ? calcSummary() : undefined
    };
    state.sending = true; renderCta();
    try {
      const res = await fetch("/api/order", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok) throw new Error(data.error || "HTTP " + res.status);
      haptic("success");
      if (type === "order") { state.cart = {}; store.set("cart", {}); }
      state.form.comment = "";
      state.success = { type, id: data.id };
      state.sending = false;
      state.screen = "success";
      render(true);
    } catch (err) {
      state.sending = false;
      renderCta();
      haptic("error");
      toast(t("err_send").replace("{phone}", CFG.phone), true, 5000);
    }
  }

  /* ---------- About ---------- */
  function viewAbout() {
    const c = CFG;
    return `<h1 class="page-title">${esc(t("about_title"))}</h1>
      <div style="display:grid;gap:12px;margin-top:10px">${window.PROJECTS.map(pr => projectCard(pr, true)).join("")}</div>
      <section class="section"><div class="section-head"><h2 class="section-title">${esc(t("reviews_title"))}</h2></div>
        <div class="hscroll">${window.REVIEWS.map(r => `<div class="review"><div class="stars">${IC.star.repeat(5)}</div><p>${esc(L(r.text))}</p>
          <div class="review-who"><div class="avatar">${esc(r.name[0])}</div><div><b>${esc(r.name)}</b><span>${esc(L(r.city))}</span></div></div></div>`).join("")}</div></section>
      <section class="section"><div class="section-head"><h2 class="section-title">${esc(t("faq_title"))}</h2></div>
        <div class="faq">${window.FAQ.map((f, i) => `<div class="faq-item ${state.faqOpen === i ? "open" : ""}"><button class="faq-q" data-action="faq" data-i="${i}" aria-expanded="${state.faqOpen === i}"><span>${esc(L(f.q))}</span>${IC.chevron}</button>
          <div class="faq-a"><div><p>${esc(L(f.a))}</p></div></div></div>`).join("")}</div></section>
      <section class="section"><div class="section-head"><h2 class="section-title">${esc(t("contacts_title"))}</h2></div>
        <div class="contact-card">
          <button class="contact-row" data-action="copy-phone"><div class="contact-ico">${IC.phone}</div><div><small>${esc(t("f_phone"))}</small><b>${esc(c.phone)}</b></div></button>
          <div class="contact-row"><div class="contact-ico">${IC.pin}</div><div><small>${esc(t("f_address"))}</small><b>${esc(L(c.address))}</b></div></div>
          <div class="contact-row"><div class="contact-ico">${IC.clock}</div><div><small>${state.lang === "ru" ? "Режим работы" : "Ish vaqti"}</small><b>${esc(L(c.workHours))}</b></div></div>
        </div>
        <div class="contact-actions"><a class="btn btn-ghost" href="tel:${esc(c.phone.replace(/\s/g, ""))}" style="text-decoration:none">${IC.phone} ${esc(t("call"))}</a>
          <button class="btn btn-ghost" data-action="tg-chat">${IC.send} ${esc(t("write_tg"))}</button></div>
      </section>`;
  }

  /* ======================= Product sheet ======================= */
  let sheetQty = 1;
  function openSheet(id) {
    const p = productById(id);
    if (!p) return;
    state.sheet = id; sheetQty = 1;
    haptic("light");
    const specs = p.specs.map(([k, v]) => `<div class="spec"><span>${esc(window.SPEC_LABELS[state.lang][k] || k)}</span><span>${esc(L(v))}</span></div>`).join("");
    $("#sheet-root").innerHTML = `<div class="sheet-backdrop" data-action="close-sheet"></div>
      <div class="sheet" role="dialog" aria-modal="true" aria-label="${esc(L(p.name))}"><div class="sheet-grab"></div>
        <div class="sheet-img tone-${p.tone}">${illus(p.img, p.tone)}<button class="sheet-close" data-action="close-sheet" aria-label="Close">${IC.close}</button>${p.badge ? `<span class="p-badge">${esc(L(p.badge))}</span>` : ""}</div>
        <div class="sheet-body"><h2>${esc(L(p.name))}</h2>
          <div class="sheet-price">${money(p.price)}${p.oldPrice ? `<s>${money(p.oldPrice)}</s>` : ""}</div>
          ${p.cat === "kits" ? `<div class="sheet-tag">${IC.check} ${esc(t("with_install"))}</div>` : ""}
          <div class="sheet-h">${esc(t("specs"))}</div><div class="specs">${specs}</div>
          <div class="sheet-h">${esc(t("about_product"))}</div><p class="sheet-desc">${esc(L(p.desc))}</p>
        </div></div>
      <div class="sheet-bar"><div class="stepper lg"><button data-action="sq-dec" aria-label="-">${IC.minus}</button><span id="sq">1</span><button data-action="sq-inc" aria-label="+">${IC.plus}</button></div>
        <button class="btn btn-primary" data-action="sheet-add" id="sheet-add">${esc(t("add_to_cart"))}</button></div>`;
    requestAnimationFrame(() => requestAnimationFrame(() => document.querySelectorAll("#sheet-root > *").forEach(el => el.classList.add("show"))));
    document.body.style.overflow = "hidden";
    renderChrome();
    bindSheetDrag();
  }
  function closeSheet() {
    if (!state.sheet) return;
    state.sheet = null;
    const els = document.querySelectorAll("#sheet-root > *");
    els.forEach(el => { el.classList.remove("show"); el.style.transform = ""; });
    document.body.style.overflow = "";
    setTimeout(() => { if (!state.sheet) $("#sheet-root").innerHTML = ""; }, 320);
    renderChrome();
  }
  function bindSheetDrag() {
    const sheet = $(".sheet");
    let y0 = null, dy = 0;
    sheet.addEventListener("touchstart", (e) => { if (sheet.scrollTop <= 0) { y0 = e.touches[0].clientY; dy = 0; sheet.style.transition = "none"; } }, { passive: true });
    sheet.addEventListener("touchmove", (e) => { if (y0 == null) return; dy = Math.max(0, e.touches[0].clientY - y0); if (dy > 0) sheet.style.transform = `translateY(${dy}px)`; }, { passive: true });
    sheet.addEventListener("touchend", () => { if (y0 == null) return; sheet.style.transition = ""; y0 = null; if (dy > 110) closeSheet(); else sheet.style.transform = ""; });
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

  /* ======================= Partial updates ======================= */
  function refreshProductControls(id) {
    document.querySelectorAll(`[data-ctl="${id}"]`).forEach(el => { el.innerHTML = addControl(productById(id)); });
    if (state.tab === "cart" && !state.screen) render();
    else renderCta();
  }

  /* ======================= Events ======================= */
  document.addEventListener("click", (e) => {
    const el = e.target.closest("[data-action]");
    if (!el) return;
    const a = el.dataset.action, id = el.dataset.id;
    switch (a) {
      case "tab": e.stopPropagation(); go(el.dataset.tab); break;
      case "home": state.screen = null; state.tab = "home"; render(true); break;
      case "back": goBack(); break;
      case "lang": state.lang = state.lang === "uz" ? "ru" : "uz"; store.set("lang", state.lang); haptic("select"); if (state.sheet) { const s = state.sheet; closeSheet(); render(); openSheet(s); } else render(); break;
      case "cat": state.cat = el.dataset.cat; if (state.tab !== "catalog" || state.screen) { state.tab = "catalog"; state.screen = null; render(true); } else { haptic("select"); render(); } break;
      case "product": openSheet(id); break;
      case "add": e.stopPropagation(); setQty(id, 1); refreshProductControls(id); toast(t("added")); break;
      case "inc": e.stopPropagation(); setQty(id, (state.cart[id] || 0) + 1); refreshProductControls(id); break;
      case "dec": e.stopPropagation(); setQty(id, (state.cart[id] || 0) - 1); refreshProductControls(id); break;
      case "clear-cart": state.cart = {}; store.set("cart", {}); haptic("warning"); render(); break;
      case "checkout": openScreen("order"); break;
      case "lead": openScreen("lead"); break;
      case "lead-calc": openScreen("lead", { withCalc: true }); break;
      case "submit": submit(); break;
      case "close-sheet": closeSheet(); break;
      case "sq-inc": sheetQty = Math.min(99, sheetQty + 1); $("#sq").textContent = sheetQty; haptic("select"); break;
      case "sq-dec": sheetQty = Math.max(1, sheetQty - 1); $("#sq").textContent = sheetQty; haptic("select"); break;
      case "sheet-add": { const pid = state.sheet; setQty(pid, (state.cart[pid] || 0) + sheetQty); closeSheet(); refreshProductControls(pid); toast(t("added")); break; }
      case "calc-mode": state.calc.mode = el.dataset.v; haptic("select"); render(); break;
      case "calc-type": state.calc.type = el.dataset.v; haptic("select"); render(); break;
      case "calc-battery": state.calc.battery = !state.calc.battery; haptic("light"); el.querySelector(".switch").classList.toggle("on", state.calc.battery); el.setAttribute("aria-checked", state.calc.battery); updateCalc(); break;
      case "calc-quick": haptic("select"); setCalcValue(+el.dataset.v); break;
      case "toggle-install": state.form.install = !state.form.install; haptic("light"); el.querySelector(".switch").classList.toggle("on", state.form.install); break;
      case "obj": state.form.obj = +el.dataset.v; haptic("select"); el.parentNode.querySelectorAll("button").forEach((b, i) => b.classList.toggle("active", i === state.form.obj)); break;
      case "faq": { const i = +el.dataset.i; state.faqOpen = state.faqOpen === i ? -1 : i; haptic("select"); document.querySelectorAll(".faq-item").forEach((it, j) => { it.classList.toggle("open", j === state.faqOpen); it.querySelector(".faq-q").setAttribute("aria-expanded", j === state.faqOpen); }); break; }
      case "copy-phone": copy(CFG.phone); break;
      case "tg-chat": { const url = "https://t.me/" + CFG.botUsername; if (inTg) tg.openTelegramLink(url); else window.open(url, "_blank"); break; }
      case "share-phone":
        e.preventDefault();
        tg.requestContact((ok, resp) => {
          const ph = ok && resp && resp.responseUnsafe && resp.responseUnsafe.contact && resp.responseUnsafe.contact.phone_number;
          if (!ph) return;
          const d = String(ph).replace(/\D/g, "");
          state.form.phone = d.startsWith("998") ? d.slice(3) : d.slice(-9);
          const inp = $("#f-phone"); if (inp) inp.value = fmtPhone(state.form.phone);
          clearError("phone");
        });
        break;
    }
  });

  document.addEventListener("keydown", (e) => {
    if ((e.key === "Enter" || e.key === " ") && e.target.matches(".p-card[data-action]")) { e.preventDefault(); openSheet(e.target.dataset.id); }
    if (e.key === "Escape") goBack();
  });

  function clearError(name) {
    if (!state.errors[name]) return;
    delete state.errors[name];
    const f = document.querySelector(`[data-field="${name}"]`);
    if (f) { f.classList.remove("error"); const et = f.querySelector(".err-text"); if (et) et.remove(); }
  }

  document.addEventListener("input", (e) => {
    const el = e.target;
    if (el.id === "search") { state.q = el.value; $("#catalog-grid").innerHTML = catalogGrid(); return; }
    if (el.id === "calc-input") {
      const digits = el.value.replace(/\D/g, "").slice(0, 8);
      const v = +digits || 0;
      el.value = digits ? num(v) : "";
      setCalcValue(v, "input");
      return;
    }
    if (el.id === "calc-range") { setCalcValue(+el.value, "range"); return; }
    if (el.dataset.f) {
      const k = el.dataset.f;
      if (k === "phone") { const d = el.value.replace(/\D/g, "").replace(/^998(?=\d{9})/, "").slice(0, 9); state.form.phone = d; el.value = fmtPhone(d); }
      else state.form[k] = el.value;
      clearError(k);
    }
  });
  document.addEventListener("change", (e) => {
    if (e.target.dataset.f === "region") { state.form.region = e.target.value; clearError("region"); }
    if (e.target.id === "calc-input" && !state.calc[state.calc.mode]) setCalcValue(RANGES[state.calc.mode].min);
  });

  function copy(text) {
    const done = () => { toast(t("copied")); haptic("light"); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, () => fallbackCopy(text, done));
    else fallbackCopy(text, done);
  }
  function fallbackCopy(text, done) {
    const ta = document.createElement("textarea"); ta.value = text; ta.style.position = "fixed"; ta.style.opacity = "0";
    document.body.appendChild(ta); ta.select();
    try { document.execCommand("copy"); done(); } catch (e) { /* ignore */ }
    ta.remove();
  }

  /* ======================= Theme & Telegram ======================= */
  function applyTheme() {
    const dark = inTg ? tg.colorScheme === "dark" : window.matchMedia("(prefers-color-scheme: dark)").matches;
    document.documentElement.classList.toggle("dark", dark);
    if (inTg) {
      try {
        if (tgv("6.1")) { tg.setHeaderColor("secondary_bg_color"); tg.setBackgroundColor("secondary_bg_color"); }
        if (tgv("7.10") && tg.setBottomBarColor) tg.setBottomBarColor("secondary_bg_color");
      } catch (e) { /* ignore */ }
    }
  }

  function init() {
    applyTheme();
    if (inTg) {
      tg.ready();
      tg.expand();
      if (tgv("7.7") && tg.disableVerticalSwipes) tg.disableVerticalSwipes();
      tg.onEvent("themeChanged", applyTheme);
      if (tg.BackButton) tg.BackButton.onClick(goBack);
      const sp = tg.initDataUnsafe && tg.initDataUnsafe.start_param;
      if (sp === "calc") state.tab = "calc";
      else if (sp === "catalog") state.tab = "catalog";
      else if (sp === "lead") state.screen = "lead";
    } else {
      window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", applyTheme);
    }
    render();
  }

  init();
})();
