// Demo CRM: saytdan tushgan arizalar ro'yxati, holatlar, manbalar statistikasi, CSV eksport.
// Ma'lumot faqat shu brauzerda saqlanadi (demo). Haqiqiy loyihada — Telegram + Google Sheets / amoCRM.
(function () {
  const S = window.SITE, L = window.LEADS;
  const $ = (s, el) => (el || document).querySelector(s);
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const ST = Object.fromEntries(L.STATUSES.map(s => [s.id, s]));
  const FORMS = { price: "Narxlar ro'yxati", layout: "Reja narxi", calc: "Kalkulyator", visit: "Ko'rishga yozilish", quiz: "Kviz (test)", "telegram-bot": "Telegram bot" };
  const ANS = { rooms: "Xonalar", budget: "Byudjet", payment: "To'lov", when: "Qachon", layout: "Xonadon", down: "Boshlang'ich", months: "Muddat", monthly: "Oylik" };

  const state = { filter: "all", q: "", focus: decodeURIComponent((location.hash || "").slice(1)) };

  function ago(iso) {
    const m = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
    if (m < 1) return "hozirgina";
    if (m < 60) return m + " daqiqa oldin";
    const h = Math.round(m / 60);
    if (h < 24) return h + " soat oldin";
    return Math.round(h / 24) + " kun oldin";
  }
  const srcName = (s) => L.SOURCES[s] || s || "—";

  function telegramPreview(l) {
    const ans = l.answers ? Object.entries(l.answers).map(([k, v]) => `${ANS[k] || k}: ${v}`).join(" · ") : "";
    const st = ST[l.status] || ST.new;
    return `<div class="tg-prev">
  <div class="tg-head">✈️ Egasining Telegram'iga shunday xabar keladi</div>
  <div class="tg-msg">
    <b>🔥 Yangi lid #${esc(l.id)}</b><br>
    👤 ${esc(l.name)}<br>
    📞 ${esc(L.fmtPhone(l.phone))}<br>
    📝 ${esc(FORMS[l.form] || l.form)}${ans ? `<br>🏠 ${esc(ans)}` : ""}<br>
    📍 Manba: ${esc(srcName(l.source))}${l.campaign ? " / " + esc(l.campaign) : ""}<br><br>
    📌 Holat: ${st.icon} ${esc(st.uz)}
  </div>
  <div class="tg-btns">${L.STATUSES.filter(s => s.id !== "new").map(s => `<button data-action="st" data-id="${esc(l.id)}" data-st="${s.id}">${s.icon} ${esc(s.uz)}</button>`).join("")}</div>
  <div class="tg-note">Menejer tugmani bosadi — holat Telegram'da ham, CRM'da ham yangilanadi.</div>
</div>`;
  }

  function render() {
    const all = L.load();
    const total = all.length;
    const cnt = (id) => all.filter(l => l.status === id).length;
    const deals = cnt("deal");
    const conv = total ? Math.round(deals / total * 100) : 0;

    // Manbalar bo'yicha
    const bySrc = {};
    all.forEach(l => { const k = l.source || "direct"; bySrc[k] = bySrc[k] || { n: 0, deal: 0 }; bySrc[k].n++; if (l.status === "deal") bySrc[k].deal++; });
    const srcRows = Object.entries(bySrc).sort((a, b) => b[1].n - a[1].n);
    const maxN = Math.max(1, ...srcRows.map(r => r[1].n));

    const q = state.q.toLowerCase();
    const list = all.filter(l => (state.filter === "all" || l.status === state.filter) &&
      (!q || (l.name + " " + l.phone + " " + l.id).toLowerCase().includes(q)));
    const focus = all.find(l => l.id === state.focus) || all.find(l => l.mine);

    $("#crm").innerHTML = `
<header class="crm-top"><div class="wrap crm-top-in">
  <a href="/" class="back">← Saytga qaytish</a>
  <b>📋 Lidlar<span class="hide-sm"> · ${esc(S.name)}</span></b>
  <span class="crm-tag">DEMO CRM</span>
</div></header>
<main class="wrap crm-main">
  <div class="crm-info">Bu — demo: arizalar faqat <b>sizning brauzeringizda</b> saqlanadi. Haqiqiy loyihada har bir ariza <b>egasining Telegram'iga</b> darhol keladi va <b>Google Sheets</b> yoki <b>amoCRM / Bitrix24</b>'ga avtomatik yoziladi.</div>

  <div class="kpis">
    <div class="kpi"><small>Jami lidlar</small><b>${total}</b></div>
    ${L.STATUSES.slice(0, 4).map(s => `<div class="kpi"><small>${s.icon} ${esc(s.uz)}</small><b style="color:${s.color}">${cnt(s.id)}</b></div>`).join("")}
    <div class="kpi"><small>Konversiya</small><b>${conv}%</b></div>
  </div>

  <div class="crm-grid">
    <div>
      <div class="crm-tools">
        <div class="chips">
          <button class="chip ${state.filter === "all" ? "on" : ""}" data-action="filter" data-f="all">Hammasi · ${total}</button>
          ${L.STATUSES.map(s => `<button class="chip ${state.filter === s.id ? "on" : ""}" data-action="filter" data-f="${s.id}">${s.icon} ${esc(s.uz)} · ${cnt(s.id)}</button>`).join("")}
        </div>
        <input class="search" type="search" placeholder="Ism, telefon yoki ID bo'yicha qidirish" value="${esc(state.q)}" data-action="search">
      </div>
      <div class="leads">
        ${list.length ? list.map(l => leadCard(l, focus && l.id === focus.id)).join("") : `<div class="empty">Bu filtrda ariza yo'q.</div>`}
      </div>
    </div>
    <aside class="crm-side">
      ${all.length ? telegramPreview(focus || all[0]) : ""}
      <div class="panel">
        <h3>Manbalar bo'yicha</h3>
        ${srcRows.map(([k, v]) => `<div class="src"><div class="src-t"><span>${esc(srcName(k))}</span><span>${v.n} ta · ${v.deal} shartnoma</span></div><div class="src-bar"><i style="width:${v.n / maxN * 100}%"></i></div></div>`).join("")}
        <p class="muted small">Reklama qayerdan ko'proq mijoz olib kelayotganini shu yerda ko'rasiz (UTM belgilar orqali).</p>
      </div>
      <div class="panel">
        <button class="btn btn-main wide" data-action="csv">⬇️ Excel (CSV) yuklab olish</button>
        <button class="btn btn-ghost wide mt" data-action="reset">↺ Demo ma'lumotni tiklash</button>
      </div>
    </aside>
  </div>
</main>`;
    const f = document.getElementById("lead-" + (focus && focus.id));
    if (f && state.focus && !state.scrolled) { state.scrolled = true; setTimeout(() => f.scrollIntoView({ block: "center" }), 60); }
  }

  function leadCard(l, isFocus) {
    const st = ST[l.status] || ST.new;
    const ans = l.answers ? Object.entries(l.answers).map(([k, v]) => `<span>${esc(ANS[k] || k)}: <b>${esc(v)}</b></span>`).join("") : "";
    return `<article class="lc ${isFocus ? "focus" : ""}" id="lead-${esc(l.id)}" style="--st:${st.color}">
  <div class="lc-top">
    <div><b class="lc-name">${esc(l.name)}</b> ${l.mine ? `<span class="mine">Siz yuborgan</span>` : ""}
      <div class="lc-meta">#${esc(l.id)} · ${esc(FORMS[l.form] || l.form)} · ${esc(srcName(l.source))}${l.campaign ? " / " + esc(l.campaign) : ""} · ${esc(ago(l.createdAt))}</div>
    </div>
    <select class="st-sel" data-action="status" data-id="${esc(l.id)}">${L.STATUSES.map(s => `<option value="${s.id}" ${s.id === l.status ? "selected" : ""}>${s.icon} ${esc(s.uz)}</option>`).join("")}</select>
  </div>
  <a class="lc-phone" href="tel:${esc(l.phone)}">📞 ${esc(L.fmtPhone(l.phone))}</a>
  ${ans ? `<div class="lc-ans">${ans}</div>` : ""}
  <textarea class="lc-note" rows="1" placeholder="Izoh: masalan, «shanba 11:00 ga ko'rishga keladi»" data-action="note" data-id="${esc(l.id)}">${esc(l.note || "")}</textarea>
</article>`;
  }

  function csv() {
    const rows = [["ID", "Sana", "Ism", "Telefon", "Forma", "Manba", "Kampaniya", "Holat", "Ma'lumot", "Izoh"]];
    L.load().forEach(l => rows.push([l.id, new Date(l.createdAt).toLocaleString("ru-RU"), l.name, l.phone, FORMS[l.form] || l.form, srcName(l.source), l.campaign || "",
      (ST[l.status] || ST.new).uz, l.answers ? Object.entries(l.answers).map(([k, v]) => `${ANS[k] || k}: ${v}`).join("; ") : "", l.note || ""]));
    const body = rows.map(r => r.map(c => `"${String(c).replace(/"/g, '""')}"`).join(";")).join("\r\n");
    const blob = new Blob(["﻿" + body], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "lidlar.csv";
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }

  document.addEventListener("click", (e) => {
    const el = e.target.closest("[data-action]");
    if (!el) return;
    const a = el.dataset.action;
    if (a === "filter") { state.filter = el.dataset.f; render(); }
    else if (a === "st") { L.update(el.dataset.id, { status: el.dataset.st }); render(); }
    else if (a === "csv") csv();
    else if (a === "reset") { if (confirm("Demo ma'lumot qayta tiklansinmi? Siz yuborgan arizalar o'chadi.")) { L.reset(); state.focus = ""; render(); } }
  });
  document.addEventListener("change", (e) => {
    const el = e.target;
    if (el.dataset.action === "status") { L.update(el.dataset.id, { status: el.value }); state.focus = el.dataset.id; render(); }
    else if (el.dataset.action === "note") L.update(el.dataset.id, { note: el.value.slice(0, 500) });
  });
  document.addEventListener("input", (e) => {
    const el = e.target;
    if (el.dataset.action === "search") {
      state.q = el.value;
      const pos = el.selectionStart;
      render();
      const s = $(".search"); s.focus(); s.setSelectionRange(pos, pos);
    }
  });

  render();
})();
