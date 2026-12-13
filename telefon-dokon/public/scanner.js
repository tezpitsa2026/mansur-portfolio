// Kamera orqali shtrix-koddan IMEI o'qish.
// Avval brauzerning o'z BarcodeDetector'i (Android Chrome), bo'lmasa ZXing kutubxonasi (iPhone va boshqalar).
(function () {
  "use strict";
  let zxingLoading = null;
  const loadZxing = () => zxingLoading || (zxingLoading = new Promise((res, rej) => {
    if (window.ZXing) return res();
    const s = document.createElement("script");
    s.src = "/vendor/zxing.min.js"; s.onload = res; s.onerror = () => { zxingLoading = null; rej(new Error("zxing")); };
    document.head.appendChild(s);
  }));

  // Matndan to'g'ri (Luhn) IMEI ni ajratib olish
  function pickImei(text) {
    const m = String(text || "").match(/\d{15,17}/g) || [];
    for (const d of m) { const c = d.slice(0, 15); if (window.imeiValid(c)) return c; }
    return null;
  }

  let zReader = null;
  function zxingDecode(canvas) {
    const Z = window.ZXing;
    if (!zReader) {
      zReader = new Z.MultiFormatReader();
      const hints = new Map();
      hints.set(Z.DecodeHintType.POSSIBLE_FORMATS, [Z.BarcodeFormat.CODE_128, Z.BarcodeFormat.CODE_39, Z.BarcodeFormat.EAN_13, Z.BarcodeFormat.QR_CODE, Z.BarcodeFormat.DATA_MATRIX]);
      hints.set(Z.DecodeHintType.TRY_HARDER, true);
      zReader.setHints(hints);
    }
    try {
      const bmp = new Z.BinaryBitmap(new Z.HybridBinarizer(new Z.HTMLCanvasElementLuminanceSource(canvas)));
      return zReader.decodeWithState(bmp).getText();
    } catch (e) { return null; } finally { zReader.reset(); }
  }

  async function makeDetector() {
    if (!("BarcodeDetector" in window)) return null;
    try {
      const fmts = await window.BarcodeDetector.getSupportedFormats();
      if (!fmts.includes("code_128")) return null;
      return new window.BarcodeDetector({ formats: fmts.filter(f => ["code_128", "code_39", "ean_13", "qr_code", "data_matrix"].includes(f)) });
    } catch (e) { return null; }
  }

  // Test va rasm uchun: canvas dagi kodni o'qish
  window.Scanner = {
    pickImei,
    async decodeCanvas(canvas) { await loadZxing(); return zxingDecode(canvas); },

    // onResult(imei) — topilganda; onClose() — yopilganda
    async open({ title, onResult, onClose }) {
      const root = document.createElement("div");
      root.className = "scanner";
      root.innerHTML = `<video playsinline muted autoplay></video><div class="frame"></div>
        <div class="top">${title || "Qutidagi IMEI shtrix-kodini ramkaga to'g'rilang"}</div>
        <div class="found hidden"></div>
        <div class="bottom"><button class="btn" data-s="torch" hidden>🔦 Chiroq</button><button class="btn" data-s="close">✕ Yopish</button></div>`;
      document.body.appendChild(root);
      const video = root.querySelector("video"), found = root.querySelector(".found");
      let stream = null, stopped = false, timer = null, torch = false;
      const stop = () => {
        if (stopped) return; stopped = true;
        clearTimeout(timer);
        if (stream) stream.getTracks().forEach(t => t.stop());
        root.remove();
      };
      const close = () => { stop(); onClose && onClose(); };
      root.addEventListener("click", async (e) => {
        const b = e.target.closest("[data-s]"); if (!b) return;
        if (b.dataset.s === "close") close();
        if (b.dataset.s === "torch") { torch = !torch; try { await stream.getVideoTracks()[0].applyConstraints({ advanced: [{ torch }] }); } catch (err) { /* ignore */ } }
      });
      const say = (msg) => { found.textContent = msg; found.classList.remove("hidden"); clearTimeout(say.t); say.t = setTimeout(() => found.classList.add("hidden"), 1800); };

      try {
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error("no camera api");
        stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: "environment" }, width: { ideal: 1920 }, height: { ideal: 1080 } } });
      } catch (e) {
        stop();
        return { error: "camera" };
      }
      if (stopped) { stream.getTracks().forEach(t => t.stop()); return {}; }
      video.srcObject = stream;
      try { await video.play(); } catch (e) { /* ignore */ }
      try { const caps = stream.getVideoTracks()[0].getCapabilities(); if (caps && caps.torch) root.querySelector('[data-s="torch"]').hidden = false; } catch (e) { /* ignore */ }

      const detector = await makeDetector();
      if (!detector) { try { await loadZxing(); } catch (e) { close(); return { error: "lib" }; } }
      const canvas = document.createElement("canvas"), ctx = canvas.getContext("2d", { willReadFrequently: true });
      let lastMsg = "";
      const handle = (texts) => {
        for (const t of texts) {
          const imei = pickImei(t);
          if (imei) {
            if (navigator.vibrate) navigator.vibrate(60);
            stop(); onResult(imei); return true;
          }
        }
        if (texts.length && texts[0] !== lastMsg) { lastMsg = texts[0]; say("Bu IMEI emas: " + String(texts[0]).slice(0, 24) + " — IMEI yozilgan kodni tuting"); }
        return false;
      };
      const tick = async () => {
        if (stopped) return;
        const vw = video.videoWidth, vh = video.videoHeight;
        if (vw && vh) {
          try {
            if (detector) {
              const codes = await detector.detect(video);
              if (handle(codes.map(c => c.rawValue))) return;
            } else {
              // ramka atrofidagi o'rta qismni kesib olamiz (tezroq va aniqroq)
              const cw = Math.round(vw * .9), ch = Math.round(vh * .4);
              canvas.width = cw; canvas.height = ch;
              ctx.drawImage(video, (vw - cw) / 2, (vh - ch) / 2, cw, ch, 0, 0, cw, ch);
              const txt = zxingDecode(canvas);
              if (txt && handle([txt])) return;
            }
          } catch (e) { /* keyingi kadr */ }
        }
        timer = setTimeout(tick, detector ? 120 : 180);
      };
      tick();
      return {};
    }
  };
})();
