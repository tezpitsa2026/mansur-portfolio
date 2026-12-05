// Kompaniya ma'lumotlari. Hozircha NAMUNAVIY — haqiqiysi bilan almashtiring.
window.APP_CONFIG = {
  company: "Quyosh Energiya",
  slogan: { uz: "Quyosh panellari · sotuv va o'rnatish", ru: "Солнечные панели · продажа и монтаж" },
  phone: "+998 90 123 45 67",
  botUsername: "quyosh_energiya_uz_bot",
  city: { uz: "Toshkent", ru: "Ташкент" },
  address: { uz: "Toshkent, Yunusobod tumani, Amir Temur ko'chasi, 108", ru: "Ташкент, Юнусабадский р-н, ул. Амира Темура, 108" },
  workHours: { uz: "Du–Sh, 9:00–19:00", ru: "Пн–Сб, 9:00–19:00" },

  // Kalkulyator sozlamalari (taxminiy qiymatlar)
  calc: {
    tariff: { home: 1000, business: 1250 },   // 1 kVt·soat narxi, so'm
    yieldPerKw: 130,                          // 1 kVt tizim oyiga necha kVt·soat beradi (O'zbekiston o'rtachasi)
    costPerKw: 6200000,                       // 1 kVt tarmoqqa ulangan tizim narxi (o'rnatish bilan), so'm
    hybridExtraPerKw: 1500000,                // gibrid invertor uchun qo'shimcha, so'm / kVt
    batteryPerKwh: 2600000,                   // akkumulyator narxi, so'm / kVt·soat
    panelWatt: 550,
    panelArea: 2.6,                           // 1 panel maydoni, m²
    co2PerKwh: 0.5                            // kg CO₂ / kVt·soat
  }
};
