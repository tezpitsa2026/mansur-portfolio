// Rasm yuklanmasa ko'rsatiladigan chizilgan (SVG) rasmlar
(function () {
  const sh = (w) => `<ellipse cx="100" cy="176" rx="${w}" ry="7" fill="#000" opacity=".12"/>`;
  const ART = {
    tv: () => `${sh(70)}<rect x="22" y="38" width="156" height="98" rx="8" fill="#1f2937"/><rect x="28" y="44" width="144" height="86" rx="4" fill="url(#g1)"/><path d="M28 112 70 80l26 22 28-30 48 40v18H28z" fill="#fff" opacity=".22"/><circle cx="140" cy="66" r="10" fill="#fde68a" opacity=".8"/><rect x="86" y="136" width="28" height="22" fill="#374151"/><rect x="62" y="156" width="76" height="8" rx="4" fill="#4b5563"/>
      <defs><linearGradient id="g1" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#60a5fa"/><stop offset="1" stop-color="#7c3aed"/></linearGradient></defs>`,
    fridge: () => `${sh(46)}<rect x="56" y="20" width="88" height="152" rx="12" fill="#e5e7eb" stroke="#cbd5e1" stroke-width="2"/><path d="M56 78h88" stroke="#cbd5e1" stroke-width="3"/><rect x="128" y="36" width="5" height="30" rx="2.5" fill="#94a3b8"/><rect x="128" y="90" width="5" height="44" rx="2.5" fill="#94a3b8"/><rect x="70" y="34" width="30" height="20" rx="4" fill="#cbd5e1" opacity=".7"/>`,
    wash: () => `${sh(52)}<rect x="46" y="28" width="108" height="142" rx="12" fill="#f3f4f6" stroke="#d1d5db" stroke-width="2"/><rect x="46" y="28" width="108" height="26" rx="12" fill="#e5e7eb"/><circle cx="66" cy="41" r="6" fill="#9ca3af"/><rect x="104" y="37" width="38" height="8" rx="4" fill="#60a5fa"/><circle cx="100" cy="110" r="42" fill="#d1d5db"/><circle cx="100" cy="110" r="33" fill="#93c5fd"/><path d="M70 116q15-10 30 0t30 0v6a33 33 0 0 1-60 0z" fill="#3b82f6" opacity=".6"/>`,
    vacuum: () => `${sh(50)}<rect x="96" y="20" width="8" height="110" rx="4" fill="#6b7280"/><rect x="88" y="16" width="24" height="16" rx="6" fill="#111827"/><rect x="84" y="70" width="32" height="54" rx="12" fill="#7c3aed"/><rect x="90" y="78" width="20" height="26" rx="6" fill="#c4b5fd" opacity=".7"/><path d="M62 160h76a8 8 0 0 0 0-16H62a8 8 0 0 0 0 16z" fill="#374151"/><rect x="96" y="124" width="8" height="24" fill="#6b7280"/>`,
    robot: () => `${sh(64)}<circle cx="100" cy="112" r="62" fill="#f3f4f6" stroke="#d1d5db" stroke-width="2"/><circle cx="100" cy="112" r="44" fill="#e5e7eb"/><circle cx="100" cy="96" r="14" fill="#111827"/><circle cx="100" cy="96" r="6" fill="#60a5fa"/><rect x="80" y="128" width="40" height="6" rx="3" fill="#9ca3af"/>`,
    ac: () => `${sh(70)}<rect x="22" y="56" width="156" height="56" rx="14" fill="#f9fafb" stroke="#d1d5db" stroke-width="2"/><path d="M34 98h132" stroke="#d1d5db" stroke-width="3"/><circle cx="154" cy="72" r="3" fill="#22c55e"/><path d="M60 124q8 12 0 24M100 124q8 12 0 24M140 124q8 12 0 24" stroke="#93c5fd" stroke-width="4" fill="none" stroke-linecap="round"/>`,
    microwave: () => `${sh(70)}<rect x="24" y="54" width="152" height="96" rx="10" fill="#e5e7eb" stroke="#cbd5e1" stroke-width="2"/><rect x="36" y="66" width="96" height="72" rx="6" fill="#1f2937"/><rect x="44" y="74" width="80" height="56" rx="4" fill="#374151"/><rect x="142" y="68" width="24" height="12" rx="3" fill="#111827"/><circle cx="154" cy="100" r="7" fill="#9ca3af"/><circle cx="154" cy="124" r="7" fill="#9ca3af"/>`,
    stove: () => `${sh(56)}<rect x="44" y="40" width="112" height="132" rx="8" fill="#f3f4f6" stroke="#d1d5db" stroke-width="2"/><rect x="44" y="40" width="112" height="30" rx="8" fill="#374151"/>${[66, 90, 112, 134].map(x => `<circle cx="${x}" cy="55" r="8" fill="#111827"/>`).join("")}<rect x="56" y="84" width="88" height="70" rx="6" fill="#1f2937"/><rect x="66" y="94" width="68" height="42" rx="4" fill="#f97316" opacity=".25"/><rect x="66" y="80" width="68" height="4" rx="2" fill="#9ca3af"/>`,
    kettle: () => `${sh(46)}<path d="M64 70h66l8 92H56z" fill="#e5e7eb" stroke="#cbd5e1" stroke-width="2"/><path d="M130 84q30 8 18 46l-12-2q8-26-10-34z" fill="#9ca3af"/><path d="M64 70 46 56l20 2z" fill="#cbd5e1"/><rect x="70" y="60" width="54" height="12" rx="6" fill="#6b7280"/><rect x="78" y="100" width="8" height="40" rx="4" fill="#60a5fa"/><rect x="50" y="160" width="96" height="10" rx="5" fill="#374151"/>`,
    coffee: () => `${sh(56)}<rect x="50" y="28" width="100" height="140" rx="12" fill="#374151"/><rect x="60" y="40" width="80" height="22" rx="6" fill="#111827"/><circle cx="74" cy="51" r="4" fill="#22c55e"/><rect x="78" y="70" width="44" height="14" rx="4" fill="#9ca3af"/><rect x="74" y="120" width="52" height="8" rx="3" fill="#6b7280"/><path d="M84 98h32v18a10 10 0 0 1-10 10h-12a10 10 0 0 1-10-10z" fill="#fff"/><path d="M90 96q4-8 0-14M104 96q4-8 0-14" stroke="#d1d5db" stroke-width="3" fill="none"/>`,
    dryer: () => `${sh(44)}<path d="M54 60a34 34 0 0 1 34-34h40a14 14 0 0 1 14 14v40a14 14 0 0 1-14 14H88a34 34 0 0 1-34-34z" fill="#e11d48"/><circle cx="88" cy="60" r="18" fill="#fda4af"/><rect x="106" y="90" width="22" height="70" rx="10" fill="#be123c"/><path d="M150 46h18M150 60h24M150 74h18" stroke="#fda4af" stroke-width="4" stroke-linecap="round"/>`,
    iron: () => `${sh(60)}<path d="M40 140q10-60 70-62h40q10 0 12 10l6 52z" fill="#14b8a6"/><path d="M40 140h128v12H40z" fill="#9ca3af"/><path d="M92 78q4-24 30-24h24q10 0 8 12l-4 12" fill="none" stroke="#0f766e" stroke-width="10" stroke-linecap="round"/>`
  };
  window.drawnArt = (key) => `<svg viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg">${(ART[key] || ART.tv)()}</svg>`;
  const failed = new Set();
  window.productArt = function (p) {
    const key = p.art || (window.CATEGORIES.find(c => c.id === p.cat) || {}).art;
    if (p.photo && !failed.has(p.photo)) return `<img class="photo" src="${p.photo}" alt="" loading="lazy" decoding="async" data-art="${key || ""}" onload="this.classList.add('ok')" onerror="artFallback(this)">`;
    return window.drawnArt(key);
  };
  window.artFallback = function (img) {
    failed.add(img.getAttribute("src"));
    if (img.parentNode) img.parentNode.classList.add("no-photo");
    img.outerHTML = window.drawnArt(img.dataset.art);
  };
})();
