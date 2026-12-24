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
  t.mock.method(globalThis, "fetch", async (_, { body }) => {
    const link = JSON.parse(body).link;
    if (!link.includes("collection=kol")) throw Error("offline");
    return Response.json({
      passages: [{ id: "kol:p:real", text: "private sample" }],
    });
  });
  await get("builder").onsubmit({ preventDefault() {} });
  const output = get("output").value;
  assert.ok(output.includes(passage("kol:p:real")));
  assert.ok(
    output.indexOf(passage("kol:p:real")) < output.indexOf(reader + "/search"),
  );
  assert.ok(output.includes("collection=bakri"));
  assert.ok(!output.includes("private sample"));
  assert.match(get("hint").textContent, /Some searches/);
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
import keywordRoute, { extract, validate } from "./api/keywords.js";
import { lookup } from "./api/passages.js";

const suggestion = {
  arabic_terms: ["الأمانة"],
  english_terms: ["trust"],
  collections: ["kol"],
  verse_refs: [],
};
test("rejects extra fields, invented verses, IDs and unknown sources", () => {
  assert.ok(validate(suggestion, "trust"));
  for (const bad of [
    { answer: "yes" },
    { verse_refs: ["2:255"] },
    { collections: ["other"] },
    { arabic_terms: ["kol:p:test"] },
    { english_terms: ["book 12:2"] },
    { english_terms: null },
  ]) {
    assert.equal(validate({ ...suggestion, ...bad }, "trust"), false);
  }
  assert.equal(
    generate("trust", "General", "Auto", [], undefined, suggestion).links
      .length,
    1,
  );
  assert.match(
    generate("trust", "Fiqh", "Auto", [], undefined, suggestion).links[0],
    /collection=fiqh/,
  );
});
test("OpenCode retries after throttling and invalid JSON, then limits requests", async (t) => {
  const original = process.env;
  process.env = {
    ...original,
    OPENCODE_API_KEY: "test",
    OPENCODE_MODELS: "a,b,c",
  };
  t.after(() => {
    process.env = original;
  });
  const models = [];
  t.mock.method(globalThis, "fetch", async (_, options) => {
    models.push(JSON.parse(options.body).model);
    if (models.length === 1) return new Response(null, { status: 429 });
    return Response.json({
      choices: [
        {
          message: {
            content:
              models.length === 2 ? "invalid" : JSON.stringify(suggestion),
          },
        },
      ],
    });
  });
  assert.deepEqual(await extract({ question: "trust" }), suggestion);
  assert.deepEqual(models, ["a", "b", "c"]);
  const res = {
    setHeader() {},
    status(n) {
      this.code = n;
      return this;
    },
    end() {},
  };
  for (let i = 0; i < 9; i++)
    await keywordRoute(
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: {},
      },
      res,
    );
  assert.equal(res.code, 429);
});
test("fixed upstream, full record only and no silent substitution", async (t) => {
  const id = "kol:p:abc";
  const requests = [];
  t.mock.method(globalThis, "fetch", async (url) => {
    requests.push(url);
    return Response.json(
      url.includes("/search?")
        ? { items: [{ id, snippets: ["preview"] }, { id: "kol:p:empty" }] }
        : url.endsWith(id)
          ? { id, text: "complete", citation: { page: 3 } }
          : { id: "kol:p:empty", text: null },
    );
  });
  assert.equal(await lookup({ link: "https://example.org/search" }), undefined);
  assert.equal(
    await lookup({ link: reader + "/passages/../../bad" }),
    undefined,
  );
  const result = await lookup({ link: generate("namaz").links[0] });
  assert.deepEqual(result, {
    passages: [{ id, text: "complete", citation: { page: 3 } }],
    missing: 1,
  });
  assert.equal(requests.length, 3);
  assert.ok(
    requests.every((url) =>
      url.startsWith("https://hadith.ahlebaytrepo.com/api/v1/"),
    ),
  );
});
test("source mode selects, deduplicates, warns, and invalidates text after edits", async (t) => {
  const { window } = new JSDOM(readFileSync("public/index.html", "utf8"));
  globalThis.document = window.document;
  globalThis.Option = window.Option;
  t.after(() => {
    delete globalThis.document;
    delete globalThis.Option;
    window.close();
  });
  const record = {
    id: "youtube:p:test",
    text: "a".repeat(17000) + "END",
    title: "Lecture",
    start_ms: 1234,
    translation: "Translated",
    translation_language: "en",
  };
  t.mock.method(globalThis, "fetch", async (url) =>
    url.endsWith("keywords")
      ? new Response(null, { status: 503 })
      : Response.json({ passages: [record], missing: 0 }),
  );
  await import("./public/app.js?source");
  const get = (id) => document.getElementById(id);
  get("question").value = "Namaz";
  get("sourceMode").click();
  get("ai").click();
  await get("builder").onsubmit({ preventDefault() {} });
  assert.match(get("notice").textContent, /dictionary/);
  assert.equal(document.querySelectorAll("article").length, 1);
  assert.ok(get("copy").disabled);
  document.querySelector("article input").click();
  const value = get("output").value;
  for (const term of [
    record.text,
    passage(record.id),
    "1234",
    "Translated",
    "Use only the supplied",
  ])
    assert.ok(value.includes(term));
  assert.match(get("length").textContent, /Large prompt/);
  assert.ok(!get("copy").disabled);
  get("links").querySelector("input").dispatchEvent(new window.Event("input"));
  assert.equal(get("output").value, "");
  assert.ok(get("copy").disabled);
});
