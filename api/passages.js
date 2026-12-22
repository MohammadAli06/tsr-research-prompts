import { route } from "../lib/route.js";
import { sources } from "../public/sources.js";
import { reader, detect } from "../public/research.js";

const validId = (id) =>
  typeof id === "string" && /^[a-z0-9_-]+:p:[a-zA-Z0-9_:-]{1,180}$/.test(id);
async function get(path) {
  const response = await fetch(
    "https://hadith.ahlebaytrepo.com/api/v1" + path,
    { signal: AbortSignal.timeout(10000), redirect: "error" },
  );
  if (!response.ok) throw Error("TSR unavailable");
  return response.json();
}
export async function lookup({ link }) {
  if (
    typeof link !== "string" ||
    link.length > 2000 ||
    !link.startsWith(reader + "/")
  )
    return;
  const { pathname, searchParams: p } = new URL(link);
  const source = sources.find(
    (s) => s.id === (p.get("source") || p.get("collection")),
  );
  const verse = pathname.match(/^\/verses\/(\d{1,3})\/(\d{1,3})\/passages$/);
  let ids;
  if (pathname.startsWith("/passages/")) {
    const id = pathname.slice(10);
    if (!validId(id)) return;
    ids = [id];
  } else {
    if (!source) return;
    const params = new URLSearchParams();
    if (
      verse &&
      source.routes.includes("verse") &&
      detect(verse[1] + ":" + verse[2]).refs.length
    ) {
      params.set("source", source.id);
      params.set("limit", "20");
    } else if (pathname === "/search") {
      const q = p.get("q")?.trim();
      if (!q || q.length > 300 || !/\p{Script=Arabic}/u.test(q)) return;
      params.set("q", q);
      params.set("collection", source.collection || source.id);
      if (source.collection) params.set("source", source.id);
      params.set("limit", "3");
    } else return;
    const { items } = await get(pathname + "?" + params);
    ids = items
      .filter((i) => validId(i.id) && (!verse || i.text?.trim()))
      .slice(0, 3)
      .map((i) => i.id);
  }
  const records = await Promise.allSettled(
    ids.map(async (id) => {
      const record = await get("/passages/" + id);
      if (record.id !== id || !record.text?.trim())
        throw Error("Missing passage");
      const { html, html_translation, snippets, href, ...full } = record;
      return full;
    }),
  );
  const passages = records
    .filter((r) => r.status === "fulfilled")
    .map((r) => r.value);
  return { passages, missing: ids.length - passages.length };
}
export default route(60, lookup);
