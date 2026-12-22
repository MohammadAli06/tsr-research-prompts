import test from "node:test";
import assert from "node:assert/strict";
import {
  detect,
  generate,
  passage,
  search,
  reader,
} from "./public/research.js";
import { sources } from "./public/sources.js";
import { JSDOM } from "jsdom";
import { readFileSync } from "node:fs";
test("form, link edits, clipboard and stale output", async (t) => {
  const { window } = new JSDOM(readFileSync("public/index.html", "utf8"));
  globalThis.document = window.document;
  globalThis.Option = window.Option;
  t.after(() => {
    delete globalThis.Option;
  });
  t.after(() => {
    delete globalThis.document;
    window.close();
  });
  let copied;
  Object.defineProperty(navigator, "clipboard", {
    configurable: true,
    value: {
      writeText: async (value) => {
        copied = value;
      },
    },
  });
  t.after(() => {
    delete navigator.clipboard;
  });
  await import("./public/app.js");
  const get = (id) => document.getElementById(id);
  document.querySelector(".examples button").click();
  get("generate").click();
  assert.equal(get("keywords").value, "الصلاة");
  const link = get("links").querySelector("input");
  link.value = passage("kol:p:abc");
  link.dispatchEvent(new window.Event("input"));
  await get("copy").onclick();
  assert.ok(copied.includes(link.value));
  link.value = "https://example.org/";
  link.dispatchEvent(new window.Event("input"));
  assert.ok(get("copy").disabled);
  get("question").dispatchEvent(new window.Event("input", { bubbles: true }));
  assert.ok(get("result").hidden);
  assert.equal(get("keywords").value, "");
});

test("terminology and unknown questions", () => {
  assert.deepEqual(detect("namaz adl imamate").keywords, [
    "الصلاة",
    "العدل",
    "الإمامة",
  ]);
  assert.throws(
    () => generate("What is the significance of this?"),
    /Arabic keyword/,
  );
  assert.throws(
    () => generate("test", "General", "Auto", [], ["whole English question"]),
    /Arabic/,
  );
  assert.deepEqual(
    generate("test", "General", "Auto", [], ["الصَّلَاة"]).keywords,
    ["الصلاة"],
  );
});
test("verse names, digits and boundaries", () => {
  for (const q of ["Ayatul Kursi", "Ayat al-Kursi", "٢:٢٥٥", "2:255"])
    assert.deepEqual(detect(q).refs, ["2:255"]);
  assert.deepEqual(detect("0:1 2:287 115:1 114:0").refs, []);
  assert.deepEqual(
    generate("tafsir of Ayatul Kursi").links,
    ["alvahy", "altafsir"].map(
      (id) => reader + "/verses/2/255/passages?source=" + id,
    ),
  );
});
test("automatic routing", () => {
  for (const [q, ids] of [
    ["Importance of Namaz", ["kol", "alvahy", "bakri"]],
    ["rulings of Namaz", ["fiqh"]],
    ["Ghadir from Sunni books", ["bakri", "kol"]],
    ["majlis about Karbala", ["youtube"]],
  ])
    assert.deepEqual(
      generate(q).links.map((url) =>
        new URL(url).searchParams.get("collection"),
      ),
      ids,
    );
});
test("selection, nested source and cap", () => {
  assert.throws(() => generate("adl", "General", "Manual"), /Select/);
  assert.match(
    generate("adl", "General", "Manual", ["altafsir"]).links[0],
    /collection=bakri&source=altafsir$/,
  );
  assert.equal(generate("adl namaz", "General", "All").links.length, 8);
  assert.equal(generate("namaz", "Majlis").links.length, 1);
});
test("UTF-8 roundtrip and colon preservation", () => {
  const term = "أهل البيت & + %";
  assert.equal(new URL(search(term, sources[0])).searchParams.get("q"), term);
  assert.equal(passage("alvahy:p:abc"), reader + "/passages/alvahy:p:abc");
});
