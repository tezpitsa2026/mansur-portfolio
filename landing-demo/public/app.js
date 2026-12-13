// Landing sahifa: matnlar, kviz, kalkulyator, ariza formasi → /api/lead.
(function () {
  const S = window.SITE, L = window.LEADS, A = window.ART;
  const $ = (sel, el) => (el || document).querySelector(sel);
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  const state = {
    lang: (() => { try { return localStorage.getItem("ld_lang") || "uz"; } catch (e) { return "uz"; } })(),
    layout: 1,          // tanlangan reja (indeks)
    calc: { layout: 1, down: 40, months: 24 },
    quiz: { step: 0, answers: {} },
    modal: null         // { form, ctx }
  };
  const src = L.detectSource();
  const T = () => window.TEXTS[state.lang] || window.TEXTS.uz;
  const fill = (str, vars) => String(str).replace(/\{(\w+)\}/g, (_, k) => vars && vars[k] != null ? vars[k] : "");
  const loc = (v) => (v && typeof v === "object") ? (v[state.lang] || v.uz) : v;
  const planLabels = () => state.lang === "ru"
    ? { bed: "Спальня", living: "Гостиная", kitchen: "Кухня", bath: "С/у", hall: "Холл", balcony: "Балкон" }
    : { bed: "Yotoqxona", living: "Mehmonxona", kitchen: "Oshxona", bath: "Hammom", hall: "Dahliz", balcony: "Balkon" };

  const priceOf = (lay) => lay.area * S.pricePerM2;
  const plan = (price, downPct, months) => {
    const total = price * (1 + (S.installment.markupPercent || 0) / 100);
    const down = total * downPct / 100;
    return { total, down, monthly: (total - down) / months };
  };
  const areaTxt = (a) => String(a).replace(".", ",") + " m²";
  const layoutName = (lay) => `${T().rooms(lay.rooms)} · ${areaTxt(lay.area)}`;

  // ---------- Sahifa ----------
  function render() {
    const t = T();
    document.documentElement.lang = state.lang;
    document.title = `${S.name} — ${t.heroTitle}`;
    const tg = S.botUsername ? `https://t.me/${S.botUsername}?start=site` : "";
    $("#app").innerHTML = `
<div class="demo-strip"><b>${t.demo}</b> ${esc(t.demoNote)}</div>
<header class="top">
  <div class="wrap top-in">
    <a class="logo" href="#top"><span class="logo-mark">B</span><span><b>${esc(S.name)}</b><small>${esc(S.developer)}</small></span></a>
    <div class="top-r">
      <a class="top-phone" href="tel:${S.phoneRaw}">${esc(S.phone)}</a>
      <button class="lang" data-action="lang" aria-label="Til / Язык">${t.lang}</button>
    </div>
  </div>
</header>

<main id="top">
<section class="hero">
  <div class="wrap hero-in">
    <div class="hero-txt">
      <div class="kicker">${esc(fill(t.heroKicker, { handover: loc(S.handover) }))}</div>
      <h1>${esc(t.heroTitle)}</h1>
      <p class="lead">${esc(t.heroSub)}</p>
      <div class="price-tag">${esc(fill(t.heroPrice, { price: L.fmtNum(S.pricePerM2) }))}</div>
      <div class="cta-row">
        <button class="btn btn-main" data-action="form" data-form="price">${esc(t.ctaPrice)}</button>
        <a class="btn btn-ghost" href="#quiz">${esc(t.ctaQuiz)}<small>${esc(t.ctaQuizNote)}</small></a>
      </div>
      <div class="bonus">🎁 ${esc(loc(S.bonus))}</div>
    </div>
    <div class="hero-art">${A.hero()}</div>
  </div>
  <div class="wrap stats">${t.stats.map(([a, b]) => `<div class="stat"><b>${esc(a)}</b><span>${esc(b)}</span></div>`).join("")}</div>
</section>

<section class="sec">
  <div class="wrap">
    <h2>${esc(t.whyTitle)}</h2>
    <div class="why">${t.why.map(([i, h, p]) => `<div class="why-card"><div class="why-i">${i}</div><h3>${esc(h)}</h3><p>${esc(p)}</p></div>`).join("")}</div>
  </div>
</section>

<section class="sec sec-alt" id="layouts">
  <div class="wrap">
    <h2>${esc(t.layoutsTitle)}</h2>
    <div class="tabs" role="tablist">${S.layouts.map((l, i) => `<button role="tab" class="tab ${i === state.layout ? "on" : ""}" data-action="layout" data-i="${i}">${esc(t.rooms(l.rooms))}</button>`).join("")}</div>
    <div id="layout-card">${layoutCard()}</div>
  </div>
</section>

<section class="sec" id="calc">
  <div class="wrap calc">
    <div class="calc-l">
      <h2>${esc(t.calcTitle)}</h2>
      <p class="muted">${esc(t.calcSub)}</p>
      <label class="fld"><span>${esc(t.calcLayout)}</span>
        <select data-calc="layout">${S.layouts.map((l, i) => `<option value="${i}" ${i === state.calc.layout ? "selected" : ""}>${esc(layoutName(l))}</option>`).join("")}</select>
      </label>
      <label class="fld"><span>${esc(t.calcDown)}: <b id="c-down-p">${state.calc.down}%</b></span>
        <input type="range" min="${S.installment.minDown}" max="${S.installment.maxDown}" step="5" value="${state.calc.down}" data-calc="down">
      </label>
      <div class="fld"><span>${esc(t.calcMonths)}</span>
        <div class="seg">${S.installment.months.map(m => `<button class="${m === state.calc.months ? "on" : ""}" data-action="months" data-m="${m}">${m} ${esc(t.months)}</button>`).join("")}</div>
      </div>
    </div>
    <div class="calc-r" id="calc-res">${calcResult()}</div>
  </div>
</section>

<section class="sec sec-dark" id="quiz">
  <div class="wrap quiz-wrap">
    <div class="quiz-head">
      <h2>${esc(t.quizTitle)}</h2>
      <p>${esc(t.quizSub)}</p>
      <div class="quiz-bonus">${esc(t.quizBonus)}</div>
    </div>
    <div class="quiz-card" id="quiz-card">${quizCard()}</div>
  </div>
</section>

<section class="sec">
  <div class="wrap">
    <h2>${esc(t.locTitle)}</h2>
    <p class="muted">📍 ${esc(loc(S.address))}</p>
    <div class="loc">${t.loc.map(([i, h, p]) => `<div class="loc-i"><span>${i}</span><div><b>${esc(h)}</b><small>${esc(p)}</small></div></div>`).join("")}</div>
  </div>
</section>

<section class="sec sec-alt">
  <div class="wrap">
    <h2>${esc(t.progressTitle)}</h2>
    <div class="prog">${t.progress.map(([d, h, p]) => `<div class="prog-i ${p >= 100 ? "done" : p > 0 ? "now" : ""}"><div class="prog-dot"></div><div class="prog-b"><small>${esc(d)}</small><b>${esc(h)}</b><div class="bar"><i style="width:${p}%"></i></div></div><span class="prog-p">${p}%</span></div>`).join("")}</div>
  </div>
</section>

<section class="sec">
  <div class="wrap narrow">
    <h2>${esc(t.faqTitle)}</h2>
    <div class="faq">${t.faq.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join("")}</div>
  </div>
</section>

<section class="sec final" id="visit">
  <div class="wrap final-in">
    <div>
      <h2>${esc(t.finalTitle)}</h2>
      <p>${esc(t.finalSub)}</p>
      <div class="contacts">
        <a href="tel:${S.phoneRaw}">📞 ${esc(S.phone)}</a>
        <span>🕘 ${esc(loc(S.workHours))}</span>
        <span>📍 ${esc(loc(S.address))}</span>
      </div>
    </div>
    <div class="final-form" id="visit-form">${formHtml("visit", null)}</div>
  </div>
</section>
</main>

<footer class="foot">
  <div class="wrap foot-in">
    <span>© ${new Date().getFullYear()} ${esc(S.name)}</span>
    <a href="/crm">📋 ${esc(t.footerCrm)}</a>
    <a href="${esc(S.demoBy.url)}" target="_blank" rel="noopener">${esc(fill(t.footerDemo, { name: S.demoBy.name }))} · ${esc(S.demoBy.label)}</a>
  </div>
</footer>

<nav class="bar">
  <a href="tel:${S.phoneRaw}">📞<span>${esc(t.barCall)}</span></a>
  ${tg ? `<a href="${tg}" target="_blank" rel="noopener">✈️<span>${esc(t.barTg)}</span></a>` : ""}
  <button class="bar-main" data-action="form" data-form="price">${esc(t.barLead)}</button>
</nav>
<div id="modal"></div>`;
    renderModal();
  }

  function layoutCard() {
    const t = T(), lay = S.layouts[state.layout];
    const price = priceOf(lay);
    const p = plan(price, S.installment.minDown, Math.max(...S.installment.months));
    return `<div class="lay">
  <div class="lay-plan">${A.plan(lay.rooms, planLabels())}</div>
  <div class="lay-info">
    <h3>${esc(t.rooms(lay.rooms))}</h3>
    <dl>
      <div><dt>${esc(t.area)}</dt><dd>${esc(areaTxt(lay.area))}</dd></div>
      <div><dt>${esc(t.floors)}</dt><dd>${esc(lay.floor)}</dd></div>
      <div><dt>${esc(t.priceFrom)}</dt><dd>${state.lang === "ru" ? esc(t.from) + " " : ""}${L.fmtMln(price)} ${esc(t.mln)}${state.lang === "uz" ? " " + esc(t.from) : ""}</dd></div>
      <div><dt>${esc(t.monthlyFrom)}</dt><dd class="hl">${state.lang === "ru" ? esc(t.from) + " " : ""}${L.fmtMln(p.monthly)} ${esc(t.mln)}${state.lang === "uz" ? " " + esc(t.from) : ""}</dd></div>
    </dl>
    <button class="btn btn-main" data-action="form" data-form="layout">${esc(t.layoutCta)}</button>
  </div>
</div>`;
  }

  function calcData() {
    const lay = S.layouts[state.calc.layout];
    return { lay, ...plan(priceOf(lay), state.calc.down, state.calc.months) };
  }
  function calcResult() {
    const t = T(), d = calcData();
    return `<div class="res">
  <div class="res-row"><span>${esc(t.calcTotal)}</span><b>${L.fmtNum(d.total)} ${esc(t.soum)}</b></div>
  <div class="res-row"><span>${esc(t.calcDownSum)} (${state.calc.down}%)</span><b>${L.fmtNum(d.down)} ${esc(t.soum)}</b></div>
  <div class="res-big"><span>${esc(t.calcMonthly)} · ${state.calc.months} ${esc(t.months)}</span><b>${L.fmtNum(d.monthly)} ${esc(t.soum)}</b></div>
  <button class="btn btn-main wide" data-action="form" data-form="calc">${esc(t.calcCta)}</button>
</div>`;
  }

  function quizCard() {
    const t = T(), qs = t.quizQs, q = state.quiz;
    const total = qs.length + 1;
    if (q.step < qs.length) {
      const cur = qs[q.step];
      return `<div class="q-top"><span>${esc(fill(t.quizStep, { n: q.step + 1, total }))}</span>${q.step ? `<button class="link" data-action="quiz-back">${esc(t.quizBack)}</button>` : ""}</div>
<div class="q-bar"><i style="width:${(q.step / total) * 100}%"></i></div>
<h3>${esc(cur.q)}</h3>
<div class="q-ans">${cur.a.map((a, i) => `<button class="q-a ${q.answers[cur.key] === a ? "on" : ""}" data-action="quiz" data-i="${i}">${esc(a)}</button>`).join("")}</div>`;
    }
    return `<div class="q-top"><span>${esc(fill(t.quizStep, { n: total, total }))}</span><button class="link" data-action="quiz-back">${esc(t.quizBack)}</button></div>
<div class="q-bar"><i style="width:95%"></i></div>
<h3>${esc(t.quizFinal)}</h3>
<div class="q-sum">${qs.map(x => q.answers[x.key] ? `<span>✓ ${esc(q.answers[x.key])}</span>` : "").join("")}</div>
${formHtml("quiz", null, true)}`;
  }

  // ---------- Forma ----------
  function formHtml(form, ctx, bare) {
    const t = T();
    const uid = form + "-" + Math.random().toString(36).slice(2, 7);
    return `<form class="lead-form" data-form="${form}" novalidate>
  ${bare ? "" : `<h3>${esc(formTitle(form, ctx))}</h3><p class="muted">${esc(t.formSub)}</p>`}
  <label class="fld"><span>${esc(t.name)}</span><input name="name" id="${uid}-n" autocomplete="given-name" maxlength="60" placeholder="${esc(t.namePh)}" required></label>
  <label class="fld"><span>${esc(t.phone)}</span><input name="phone" id="${uid}-p" type="tel" inputmode="tel" autocomplete="tel" placeholder="+998 __ ___-__-__" value="+998 " required></label>
  <input name="website" class="hp" tabindex="-1" autocomplete="off" aria-hidden="true">
  <div class="err" role="alert"></div>
  <button class="btn btn-main wide" type="submit">${esc(t.send)}</button>
  <small class="consent">${esc(t.consent)}</small>
  ${S.botUsername ? `<a class="tg-alt" href="https://t.me/${S.botUsername}?start=site" target="_blank" rel="noopener">✈️ ${esc(t.tgOr)}</a>` : ""}
</form>`;
  }
  function formTitle(form, ctx) {
    const t = T();
    return fill(t.formTitle[form] || t.formTitle.price, { layout: ctx && ctx.layout ? ctx.layout : "" });
  }

  // Forma qaysi ma'lumot bilan yuborilishini yig'ish
  function contextFor(form) {
    const t = T();
    if (form === "layout") return { layout: layoutName(S.layouts[state.layout]) };
    if (form === "calc") {
      const d = calcData();
      return { layout: layoutName(d.lay), down: state.calc.down + "%", months: state.calc.months + " " + t.months, monthly: L.fmtMln(d.monthly) + " " + t.mln };
    }
    if (form === "quiz") {
      const a = {};
      t.quizQs.forEach(x => { if (state.quiz.answers[x.key]) a[x.key] = state.quiz.answers[x.key]; });
      return a;
    }
    return null;
  }

  function renderModal() {
    const box = $("#modal");
    if (!box) return;
    if (!state.modal) { box.innerHTML = ""; document.body.classList.remove("no-scroll"); return; }
    const m = state.modal, t = T();
    document.body.classList.add("no-scroll");
    box.innerHTML = `<div class="ov" data-action="close-bg"><div class="dlg" role="dialog" aria-modal="true">
  <button class="x" data-action="close" aria-label="${esc(t.close)}">×</button>
  ${m.done ? thanksHtml(m.done) : formHtml(m.form, m.ctx)}
</div></div>`;
    if (!m.done) setTimeout(() => { const i = box.querySelector("input[name=name]"); if (i) i.focus(); }, 50);
  }

  function thanksHtml(d) {
    const t = T();
    return `<div class="thanks"><div class="ok-i">✓</div>
  <h3>${esc(fill(t.thanksTitle, { name: d.name }))}</h3>
  <p>${esc(fill(t.thanksText, { phone: L.fmtPhone(d.phone) }))}</p>
  <a class="demo-link" href="/crm#${esc(d.id)}">${esc(t.thanksDemo)}</a>
  <button class="btn btn-ghost wide" data-action="close">${esc(t.close)}</button>
</div>`;
  }

  // Telefonni +998 XX XXX-XX-XX ko'rinishida yozish
  function maskPhone(v) {
    const raw = String(v);
    // "+998" prefiksini olib tashlaymiz (kursor boshida bo'lsa ham to'g'ri ishlaydi)
    let d = (raw.includes("+998") ? raw.replace("+998", "") : raw).replace(/\D/g, "");
    if (d.length > 9 && d.startsWith("998")) d = d.slice(3);
    else if (d.length > 9 && d.startsWith("8")) d = d.slice(1);
    d = d.slice(0, 9);
    let out = "+998 ";
    if (d.length) out += d.slice(0, 2);
    if (d.length > 2) out += " " + d.slice(2, 5);
    if (d.length > 5) out += "-" + d.slice(5, 7);
    if (d.length > 7) out += "-" + d.slice(7, 9);
    return out;
  }

  async function submit(formEl) {
    const t = T();
    const form = formEl.dataset.form;
    const err = $(".err", formEl), btn = $("button[type=submit]", formEl);
    const name = formEl.name.value.trim().replace(/\s+/g, " ");
    const digits = formEl.phone.value.replace(/\D/g, "");
    err.textContent = "";
    if (name.length < 2) { err.textContent = t.errName; formEl.name.focus(); return; }
    if (!/^998\d{9}$/.test(digits)) { err.textContent = t.errPhone; formEl.phone.focus(); return; }
    const ctx = (state.modal && !state.modal.done && state.modal.form === form && state.modal.ctx) || contextFor(form);
    const payload = { form, name, phone: "+" + digits, answers: ctx, lang: state.lang, source: src.source, campaign: src.campaign, website: formEl.website.value };
    btn.disabled = true; btn.textContent = t.sending;
    try {
      const r = await fetch("/api/lead", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      const data = await r.json().catch(() => ({}));
      if (r.status === 429) throw new Error(t.errLimit);
      if (!r.ok || !data.ok) throw new Error(t.errSend);
      const lead = L.add({ id: data.id || L.newId(), name, phone: payload.phone, form, source: src.source, campaign: src.campaign, status: "new", answers: ctx, note: "", createdAt: new Date().toISOString(), mine: true });
      state.modal = { form, ctx, done: lead };
      if (form === "quiz") state.quiz = { step: 0, answers: {} };
      render();
    } catch (e) {
      err.textContent = e.message || t.errSend;
      btn.disabled = false; btn.textContent = t.send;
    }
  }

  // ---------- Hodisalar ----------
  document.addEventListener("click", (e) => {
    const el = e.target.closest("[data-action]");
    if (!el) return;
    const a = el.dataset.action;
    if (a === "close-bg" && e.target !== el) return;
    if (a === "lang") {
      state.lang = state.lang === "uz" ? "ru" : "uz";
      try { localStorage.setItem("ld_lang", state.lang); } catch (x) { /* ignore */ }
      if (state.quiz.step || Object.keys(state.quiz.answers).length) state.quiz = { step: 0, answers: {} };
      render();
    } else if (a === "form") {
      const form = el.dataset.form;
      state.modal = { form, ctx: contextFor(form) };
      renderModal();
    } else if (a === "close" || a === "close-bg") {
      state.modal = null; renderModal();
    } else if (a === "layout") {
      state.layout = Number(el.dataset.i);
      document.querySelectorAll(".tab").forEach((b, i) => b.classList.toggle("on", i === state.layout));
      $("#layout-card").innerHTML = layoutCard();
    } else if (a === "months") {
      state.calc.months = Number(el.dataset.m);
      el.parentNode.querySelectorAll("button").forEach(b => b.classList.toggle("on", b === el));
      $("#calc-res").innerHTML = calcResult();
    } else if (a === "quiz") {
      const q = T().quizQs[state.quiz.step];
      state.quiz.answers[q.key] = q.a[Number(el.dataset.i)];
      state.quiz.step++;
      $("#quiz-card").innerHTML = quizCard();
    } else if (a === "quiz-back") {
      state.quiz.step = Math.max(0, state.quiz.step - 1);
      $("#quiz-card").innerHTML = quizCard();
    }
  });

  document.addEventListener("input", (e) => {
    const el = e.target;
    if (el.name === "phone") {
      const v = maskPhone(el.value);
      if (v !== el.value) el.value = v;
    } else if (el.dataset.calc === "down") {
      state.calc.down = Number(el.value);
      $("#c-down-p").textContent = state.calc.down + "%";
      $("#calc-res").innerHTML = calcResult();
    }
  });
  document.addEventListener("change", (e) => {
    if (e.target.dataset.calc === "layout") { state.calc.layout = Number(e.target.value); $("#calc-res").innerHTML = calcResult(); }
  });
  document.addEventListener("focusin", (e) => {
    const el = e.target;
    if (el.name === "phone") setTimeout(() => { const n = el.value.length; try { el.setSelectionRange(n, n); } catch (x) { /* ignore */ } }, 0);
  });
  document.addEventListener("submit", (e) => {
    const f = e.target.closest(".lead-form");
    if (!f) return;
    e.preventDefault();
    submit(f);
  });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && state.modal) { state.modal = null; renderModal(); } });

  render();
})();
