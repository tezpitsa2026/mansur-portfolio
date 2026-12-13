// Katalog (menu.json) va mahsulot rasmlarini saqlash joyi.
// Vercel'da: Vercel Blob (BLOB_READ_WRITE_TOKEN avtomatik qo'shiladi).
// Lokal sinov uchun: LOCAL_STORE_DIR=papka — fayllar diskka yoziladi va /_local/... dan beriladi.
import fs from "node:fs/promises";
import path from "node:path";
import { put, head } from "@vercel/blob";

const LOCAL = process.env.LOCAL_STORE_DIR;
const MENU = "menu.json";

export const storeReady = () => !!(LOCAL || process.env.BLOB_READ_WRITE_TOKEN);

export async function saveFile(name, body, contentType, overwrite) {
  if (LOCAL) {
    const file = path.join(LOCAL, name);
    await fs.mkdir(path.dirname(file), { recursive: true });
    await fs.writeFile(file, body);
    return `/_local/${name}`;
  }
  const r = await put(name, body, {
    access: "public", contentType,
    addRandomSuffix: !overwrite, allowOverwrite: !!overwrite,
    cacheControlMaxAge: overwrite ? 60 : 31536000
  });
  return r.url;
}

let menuUrl = null;
export async function readMenu() {
  if (LOCAL) {
    try { return JSON.parse(await fs.readFile(path.join(LOCAL, MENU), "utf8")); } catch (e) { return null; }
  }
  if (!process.env.BLOB_READ_WRITE_TOKEN) return null;
  try {
    if (!menuUrl) menuUrl = (await head(MENU)).url;
    const r = await fetch(menuUrl + "?t=" + Math.floor(Date.now() / 15000), { cache: "no-store" });
    if (!r.ok) return null;
    return await r.json();
  } catch (e) {
    return null; // hali saqlanmagan bo'lsa — standart menyu ishlatiladi
  }
}

export const saveMenu = (obj) => saveFile(MENU, JSON.stringify(obj), "application/json", true);
