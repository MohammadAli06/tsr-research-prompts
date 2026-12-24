import { generate, modes, prompt, reader, passage } from "./research.js";
import { sources } from "./sources.js";

const el = (id) => document.getElementById(id);
const form = el("builder");
const question = el("question");
const keywords = el("keywords");
const manual = el("manual");
const list = el("links");
const output = el("output");
const status = el("status");
let inferred = false;

for (const mode of Object.keys(modes)) el("mode").add(new Option(mode, mode));
for (const source of sources) {
  const label = document.createElement("label");
  const check = document.createElement("input");
  check.type = "checkbox";
  check.value = source.id;
  const description = document.createElement("small");
  description.textContent = source.description;
  label.append(check, " " + source.label, description);
  manual.append(label);
}

let revision = 0;
let searchRevision = 0;
let urls = [];
const selectedRecords = new Map();
function resetSearch() {
  searchRevision++;
  selectedRecords.clear();
  el("records").replaceChildren();
  el("progress").textContent = "";
  el("find").disabled = false;
}
function invalidate(target) {
  revision++;
  resetSearch();
  el("notice").textContent = "";
  el("generate").disabled = false;
  if (target === question && inferred) keywords.value = "";
  if (target === keywords || target === question) inferred = false;
  manual.hidden = form.elements.scope.value !== "Manual";
  el("result").hidden = true;
  el("error").textContent = "";
}
form.oninput = (event) => invalidate(event.target);
for (const button of document.querySelectorAll(".examples button")) {
  button.onclick = () => {
    question.value = button.textContent;
    keywords.value = "";
    invalidate(question);
    question.focus();
  };
}

function update() {
  resetSearch();
  urls = [];
  for (const row of list.children) {
    const value = row.querySelector("input").value.trim();
    const anchor = row.querySelector("a");
    anchor.removeAttribute("href");
    anchor.textContent = "Invalid link";
    if (!value.startsWith(reader + "/") || /\s/.test(value)) continue;
    const url = new URL(value);
    if (
      !/^\/(search|collections|passages\/[^/]+|verses\/\d+\/\d+\/passages)$/.test(
        url.pathname,
      )
    )
      continue;
    const id =
      url.searchParams.get("source") || url.searchParams.get("collection");
    anchor.textContent =
      (sources.find((s) => s.id === id)?.label || "Reader") + " ↗";
    anchor.href = url.href;
    urls.push(url.href);
  }
  const valid = urls.length && urls.length === list.children.length;
  el("problem").textContent = valid
    ? ""
    : "Include at least one link. Each URL must point to a TSR search, verse, passage or collections page.";
  el("selection").hidden = !el("sourceMode").checked;
  el("find").disabled = !valid;
  render(valid);
}
function render(valid = true) {
  const embedded = el("sourceMode").checked;
  const records = [...selectedRecords.values()];
  const ready = valid && (!embedded || records.length);
  output.value = ready
    ? prompt(
        question.value.trim(),
        el("mode").value,
        urls,
        embedded ? records : undefined,
      )
    : "";
  const size = output.value.length;
  el("length").textContent =
    (embedded ? records.length + " selected · " : "") +
    size.toLocaleString() +
    " characters" +
    (size > 16000 ? " · Large prompt. Check your AI app’s input limit." : "");
  el("add").disabled = list.children.length >= 8;
  for (const button of document.querySelectorAll(".actions button"))
    button.disabled = !ready;
  status.textContent = "";
}

function appendLink(value) {
  const row = document.createElement("div");
  row.className = "link";
  const anchor = document.createElement("a");
  anchor.target = "_blank";
  anchor.rel = "noopener noreferrer";
  const input = document.createElement("input");
  input.setAttribute("aria-label", "Reader URL");
  input.value = value;
  input.oninput = update;
  const remove = document.createElement("button");
  remove.textContent = "×";
  remove.setAttribute("aria-label", "Remove link");
  remove.onclick = () => {
    row.remove();
    update();
  };
  row.append(anchor, input, remove);
  list.append(row);
  return input;
}
el("add").onclick = () => {
  appendLink(reader + "/collections").select();
  update();
};

form.onsubmit = async (event) => {
  const current = ++revision;
  el("notice").textContent = "";
  el("result").hidden = true;
  el("error").textContent = "";
  event.preventDefault();
  try {
    if (!question.value.trim()) throw Error("Enter a question.");
    const selected = [...manual.querySelectorAll(":checked")].map(
      (box) => box.value,
    );
    const custom =
      keywords.value.trim() && !inferred
        ? keywords.value.split(/[,،]/)
        : undefined;
    let suggestions;
    if (el("ai").checked && !custom) {
      el("generate").disabled = true;
      el("notice").textContent = "Finding keywords with OpenCode…";
      try {
        suggestions = await request("keywords", { question: question.value });
        if (current !== revision) return;
        el("notice").textContent =
          "AI suggestions included. Review the keywords and links.";
      } catch {
        if (current !== revision) return;
        el("notice").textContent =
          "AI unavailable. Using the local dictionary.";
      } finally {
        if (current === revision) el("generate").disabled = false;
      }
    }
    const result = generate(
      question.value,
      el("mode").value,
      form.elements.scope.value,
      selected,
      custom,
      suggestions,
    );
    keywords.value = result.keywords.join("، ");
    inferred = !custom;
    let links = result.links;
    let hint = "Editing a link clears the selection. Search again to refresh.";
    if (!el("sourceMode").checked) {
      el("generate").disabled = true;
      const notice = el("notice").textContent;
      el("notice").textContent = [notice, "Finding direct passage links..."]
        .filter(Boolean)
        .join(" ");
      const results = await Promise.allSettled(
        links.map((link) => request("passages", { link })),
      );
      if (current !== revision) return;
      el("notice").textContent = notice;
      const direct = [];
      const unresolved = [];
      const searches = [];
      results.forEach((result, index) => {
        const record = result.value?.passages?.[0];
        if (record) {
          direct.push(passage(record.id));
          searches.push(links[index]);
        } else unresolved.push(links[index]);
      });
      links = [...new Set([...direct, ...unresolved, ...searches])].slice(0, 8);
      hint = direct.length
        ? "Direct links show the first available passage per search. Check relevance before copying."
        : "No direct passages loaded. Only search or verse links are available.";
      if (direct.length && unresolved.length)
        hint += " Some searches returned no full passage.";
      hint +=
        " If your AI cannot open links, choose Full passages and generate again.";
    }
    list.replaceChildren();
    links.forEach(appendLink);
    el("hint").textContent =
      (result.limited ? "Showing the first eight links. " : "") + hint;
    update();
    el("result").hidden = false;
    el("result").querySelector("h2").focus();
    if (el("sourceMode").checked) await findPassages();
  } catch (error) {
    if (current === revision) el("error").textContent = error.message;
  } finally {
    if (current === revision) el("generate").disabled = false;
  }
};

async function copy() {
  try {
    await navigator.clipboard.writeText(output.value);
    status.textContent = "Prompt copied. Paste it into your AI app.";
    return true;
  } catch {
    output.select();
    status.textContent =
      "Clipboard unavailable. Copy the selected prompt manually.";
    return false;
  }
}
el("copy").onclick = copy;
el("share").onclick = async () => {
  if (!navigator.share) {
    if (await copy())
      status.textContent =
        "Sharing is unavailable here. Prompt copied instead.";
    return;
  }
  try {
    await navigator.share({ text: output.value });
  } catch (error) {
    if (error.name !== "AbortError") await copy();
  }
};
for (const [name, url] of Object.entries({
  ChatGPT: "https://chatgpt.com/",
  Gemini: "https://gemini.google.com/app",
  Claude: "https://claude.ai/new",
})) {
  const button = document.createElement("button");
  button.textContent = name + " ↗";
  button.onclick = async () => {
    const tab = window.open("about:blank", "_blank");
    if (tab) tab.opener = null;
    if (!(await copy())) return tab?.close();
    if (tab) tab.location.replace(url);
    else location.assign(url);
  };
  el("apps").append(button);
}
async function request(endpoint, body) {
  const response = await fetch("/api/" + endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(25000),
  });
  if (response.status === 413) throw Error("Too large");
  if (!response.ok) throw Error("Request failed");
  return response.json();
}
function showRecord(record) {
  const row = document.createElement("article");
  const label = document.createElement("label");
  const check = document.createElement("input");
  check.type = "checkbox";
  check.onchange = () => {
    if (check.checked) selectedRecords.set(record.id, record);
    else selectedRecords.delete(record.id);
    render();
  };
  label.append(
    check,
    " " +
      [record.source, record.title, record.author].filter(Boolean).join(" · "),
  );
  const anchor = document.createElement("a");
  anchor.href = passage(record.id);
  anchor.target = "_blank";
  anchor.rel = "noopener";
  anchor.textContent = "Open in reader ↗";
  const details = document.createElement("details");
  const summary = document.createElement("summary");
  summary.textContent =
    "Full text · " + record.text.length.toLocaleString() + " characters";
  const text = document.createElement("div");
  text.dir = "auto";
  text.textContent = record.text;
  details.append(summary, text);
  if (record.translation) {
    const translation = document.createElement("div");
    translation.dir = "auto";
    translation.textContent = record.translation;
    details.append(translation);
  }
  const preview = document.createElement("p");
  preview.dir = "auto";
  preview.textContent =
    record.text.slice(0, 180) + (record.text.length > 180 ? "…" : "");
  row.append(label, preview, details, anchor);
  el("records").append(row);
}
async function findPassages() {
  resetSearch();
  render();
  const current = searchRevision;
  el("find").disabled = true;
  el("progress").textContent = "Loading full passages…";
  const results = await Promise.allSettled(
    urls.map((link) => request("passages", { link })),
  );
  if (current !== searchRevision) return;
  const seen = new Set();
  let failures = 0;
  let oversized = false;
  for (const result of results) {
    if (result.status === "rejected") {
      failures++;
      if (result.reason.message === "Too large") oversized = true;
      continue;
    }
    failures += result.value.missing;
    for (const record of result.value.passages) {
      if (seen.has(record.id)) continue;
      seen.add(record.id);
      showRecord(record);
    }
  }
  el("progress").textContent =
    (seen.size
      ? seen.size + " available · up to 3 per link. Select at least one."
      : "No full passages found. Try another keyword or source.") +
    (oversized ? " A response was too large. Try a direct passage link." : "") +
    (failures
      ? " Some records or links could not be loaded. Check the links and retry."
      : "");
  el("find").disabled = false;
}
el("find").onclick = findPassages;
