import { generate, modes, prompt, reader } from "./research.js";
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

function invalidate(target) {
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
  const urls = [];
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
  output.value = valid
    ? prompt(question.value.trim(), el("mode").value, urls)
    : "";
  el("add").disabled = list.children.length >= 8;
  for (const button of document.querySelectorAll(".actions button"))
    button.disabled = !valid;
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

form.onsubmit = (event) => {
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
    const result = generate(
      question.value,
      el("mode").value,
      form.elements.scope.value,
      selected,
      custom,
    );
    keywords.value = result.keywords.join("، ");
    inferred = !custom;
    list.replaceChildren();
    result.links.forEach(appendLink);
    el("hint").textContent =
      (result.limited ? "Showing the first eight links. " : "") +
      "Edit or remove links to update the prompt.";
    update();
    el("result").hidden = false;
    el("result").querySelector("h2").focus();
  } catch (error) {
    el("error").textContent = error.message;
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
