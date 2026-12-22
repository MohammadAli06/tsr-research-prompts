import { mkdir, copyFile } from "node:fs/promises";

await mkdir("dist", { recursive: true });
for (const file of [
  "index.html",
  "style.css",
  "app.js",
  "research.js",
  "sources.js",
]) {
  await copyFile("public/" + file, "dist/" + file);
}
