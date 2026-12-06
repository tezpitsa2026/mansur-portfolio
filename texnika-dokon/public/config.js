// Do'kon sozlamalari (namunaviy — o'zingiznikiga almashtiring)
window.APP_CONFIG = {
  name: "TexnoMarket",
  tagline: "Maishiy texnika · rasmiy kafolat",
  phone: "+998 71 200 00 00",
  delivery: { fee: 50000, freeFrom: 3000000, time: "1–2 kun" },
  pickup: { address: "Toshkent, Chilonzor tumani, Bunyodkor ko'chasi 12", time: "Bugun, 1 soatda tayyor" },
  workHours: "Har kuni 09:00–21:00",
  // Muddatli to'lov: oylar → ustama foizi
  installment: [{ m: 3, p: 0 }, { m: 6, p: 8 }, { m: 12, p: 16 }, { m: 24, p: 32 }]
};
