// Sayt sozlamalari: hamma raqam va ma'lumotlar NAMUNAVIY (demo).
// Haqiqiy loyiha uchun shu faylni o'zgartirish kifoya.
window.SITE = {
  name: "Bog'zor Residence",
  developer: "Demo Development",
  phone: "+998 71 200-00-00",
  phoneRaw: "+998712000000",
  // Telegram bot username'i (@ siz). Bo'sh bo'lsa, "Telegram orqali" tugmalari yashiriladi.
  botUsername: "",
  address: { uz: "Toshkent, Yunusobod tumani (demo manzil)", ru: "Ташкент, Юнусабадский район (демо-адрес)" },
  workHours: { uz: "Har kuni 9:00–20:00", ru: "Ежедневно 9:00–20:00" },
  handover: { uz: "2027-yil IV chorak", ru: "IV квартал 2027" },
  pricePerM2: 12900000, // so'm, 1 m² narxi (namunaviy)
  installment: { minDown: 30, maxDown: 90, months: [12, 18, 24, 36], markupPercent: 0 },
  bonus: { uz: "Ariza qoldirganlarga 2% chegirma", ru: "Скидка 2% при заявке с сайта" },
  layouts: [
    { id: "1k", rooms: 1, area: 42.5, floor: "2–12" },
    { id: "2k", rooms: 2, area: 64.8, floor: "2–14" },
    { id: "3k", rooms: 3, area: 86.2, floor: "3–14" },
    { id: "4k", rooms: 4, area: 112.4, floor: "10–16" }
  ],
  // Demo muallifi (pastki qismda ko'rinadi)
  demoBy: { name: "Mansur Kilichov", url: "https://t.me/mansur_botlar", label: "@mansur_botlar" }
};
