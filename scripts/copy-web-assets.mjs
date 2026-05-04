import { copyFile, mkdir, rm } from "node:fs/promises";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const www = resolve(root, "www");

await rm(www, { recursive: true, force: true });
await mkdir(www, { recursive: true });

for (const file of ["index.html", "logo-2026.png"]) {
  await copyFile(resolve(root, file), resolve(www, file));
}

console.log("Copied web assets to www/");
