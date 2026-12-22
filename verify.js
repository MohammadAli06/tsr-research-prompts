import assert from "node:assert/strict";
import { generate, passage } from "./public/research.js";
const urls = [
  ...generate("Namaz", "General", "All").links,
  ...generate("tafsir of Ayatul Kursi").links,
  ...generate("Ghadir from Sunni books").links,
];
for (const url of urls) {
  const response = await fetch(url, { signal: AbortSignal.timeout(25000) });
  const html = await response.text();
  const hits = html.match(/href="[^"]*\/passages\/[^"]+"/g) || [];
  console.log(response.status, hits.length, decodeURI(url));
  assert(response.ok && hits.length, url);
}
const full = await fetch(passage("alvahy:p:f1cde55e6b8cb4aae777dff12e3b952a"));
assert(full.ok);
console.log("Full passage", full.status);
