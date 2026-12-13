// Chizilgan (SVG) rasmlar: bosh sahifadagi bino va xonadon rejalari. Tashqi rasm kerak emas.
(function () {
  // Bosh sahifa: 3 ta bino, hovli va daraxtlar
  function hero() {
    const windows = (x, y, cols, rows, w, h, gx, gy, seed) => {
      let s = "", k = seed;
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
        k = (k * 9301 + 49297) % 233280;
        const lit = k / 233280 > 0.72;
        s += `<rect x="${x + c * (w + gx)}" y="${y + r * (h + gy)}" width="${w}" height="${h}" rx="1.5" fill="${lit ? "#fde68a" : "#cfe3ea"}" opacity="${lit ? 0.95 : 0.85}"/>`;
      }
      return s;
    };
    const tree = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})"><rect x="-3" y="0" width="6" height="22" rx="2" fill="#7c5a3a"/><circle cx="0" cy="-8" r="18" fill="#3f8f5a"/><circle cx="-11" cy="2" r="12" fill="#4fa56b"/><circle cx="11" cy="1" r="13" fill="#358451"/></g>`;
    return `<svg viewBox="0 0 560 420" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Turar-joy majmuasi">
<defs>
<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#bfe3f2"/><stop offset="1" stop-color="#eef7f1"/></linearGradient>
<linearGradient id="b1" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#f4efe6"/><stop offset="1" stop-color="#e3dbcd"/></linearGradient>
<linearGradient id="b2" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#ebe6dc"/></linearGradient>
<linearGradient id="glass" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1f6f5c"/><stop offset="1" stop-color="#155446"/></linearGradient>
</defs>
<rect width="560" height="420" rx="28" fill="url(#sky)"/>
<circle cx="470" cy="70" r="34" fill="#fff7d6"/>
<g opacity=".7" fill="#fff"><ellipse cx="120" cy="64" rx="46" ry="12"/><ellipse cx="150" cy="56" rx="30" ry="12"/><ellipse cx="360" cy="40" rx="38" ry="9"/></g>
<rect x="60" y="150" width="120" height="230" rx="6" fill="url(#b1)"/>
<rect x="60" y="150" width="120" height="14" fill="url(#glass)"/>
${windows(72, 176, 5, 11, 14, 12, 8, 6, 7)}
<rect x="200" y="78" width="150" height="302" rx="6" fill="url(#b2)"/>
<rect x="200" y="78" width="150" height="16" fill="url(#glass)"/>
<rect x="268" y="94" width="14" height="286" fill="#e5ded0"/>
${windows(212, 108, 3, 16, 14, 11, 7, 6.2, 3)}
${windows(290, 108, 3, 16, 14, 11, 7, 6.2, 11)}
<rect x="370" y="122" width="130" height="258" rx="6" fill="url(#b1)"/>
<rect x="370" y="122" width="130" height="14" fill="url(#glass)"/>
${windows(383, 148, 5, 13, 15, 12, 8, 6, 19)}
<rect x="0" y="372" width="560" height="48" fill="#cfe7c9"/>
<path d="M0 392 Q140 380 280 392 T560 390 V420 H0Z" fill="#b5d9ad"/>
<rect x="228" y="350" width="94" height="30" rx="4" fill="#155446"/>
<rect x="240" y="358" width="70" height="22" rx="3" fill="#bfe3dc"/>
${tree(40, 356, 1)}${tree(190, 360, .8)}${tree(350, 362, .85)}${tree(520, 352, 1.05)}${tree(110, 372, .7)}${tree(450, 374, .7)}
</svg>`;
  }

  // Xonadon rejasi (xonalar soniga qarab)
  function plan(rooms, labels) {
    const L = labels || {};
    const wall = "#1f2937", fill = "#fbfaf7", wet = "#e6f1f5", bal = "#eef6ea";
    const room = (x, y, w, h, name, f) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${f || fill}" stroke="${wall}" stroke-width="3"/>` +
      (name ? `<text x="${x + w / 2}" y="${y + h / 2 + 4}" text-anchor="middle" font-size="11" fill="#475569" font-family="system-ui,sans-serif">${name}</text>` : "");
    const bed = L.bed || "Yotoqxona", liv = L.living || "Mehmonxona", kit = L.kitchen || "Oshxona", bath = L.bath || "Hammom", hall = L.hall || "Dahliz", balc = L.balcony || "Balkon";
    let s = "";
    const W = 300, H = 190, X = 10, Y = 10;
    if (rooms === 1) {
      s += room(X, Y, 170, 120, liv) + room(X + 170, Y, 120, 75, kit) + room(X + 170, Y + 75, 60, 45, bath, wet) + room(X + 230, Y + 75, 60, 45, hall) + room(X, Y + 120, 290, 40, balc, bal);
    } else if (rooms === 2) {
      s += room(X, Y, 120, 110, bed) + room(X + 120, Y, 170, 110, liv) + room(X, Y + 110, 90, 50, kit) + room(X + 90, Y + 110, 70, 50, bath, wet) + room(X + 160, Y + 110, 130, 50, hall) + room(X + 120, Y + 160, 170, 20, "", bal);
    } else if (rooms === 3) {
      s += room(X, Y, 100, 95, bed) + room(X + 100, Y, 100, 95, bed + " 2") + room(X + 200, Y, 90, 95, kit) + room(X, Y + 95, 150, 85, liv) + room(X + 150, Y + 95, 70, 45, bath, wet) + room(X + 150, Y + 140, 70, 40, bath, wet) + room(X + 220, Y + 95, 70, 85, hall);
    } else {
      s += room(X, Y, 90, 90, bed) + room(X + 90, Y, 90, 90, bed + " 2") + room(X + 180, Y, 110, 90, bed + " 3") + room(X, Y + 90, 150, 90, liv) + room(X + 150, Y + 90, 70, 45, kit) + room(X + 150, Y + 135, 70, 45, bath, wet) + room(X + 220, Y + 90, 70, 90, hall);
    }
    return `<svg viewBox="0 0 ${W + 20} ${H + 10}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Reja">${s}</svg>`;
  }

  window.ART = { hero, plan };
})();
