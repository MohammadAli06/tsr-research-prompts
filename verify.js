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
import { lookup } from "./api/passages.js";
for (const link of urls.slice(0, 8)) {
  const { passages } = await lookup({ link });
  assert(
    passages.length && passages.every((p) => p.text.trim() && !p.snippets),
  );
  console.log("Complete records", passages.length, passages[0].source);
  const original = passages[0];
  const direct = await lookup({ link: passage(original.id) });
  assert.equal(direct.passages[0].text, original.text);
}
