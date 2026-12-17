import { readFileSync } from "node:fs";
const which = process.argv[2];
const page = Number(process.argv[3] || 0);
const data = JSON.parse(readFileSync(new URL(`./maps/${which}_fields.json`, import.meta.url), "utf8"));
const rows = data.fields.filter((field) => field.page === page).sort((a, b) => b.y - a.y || a.x - b.x);
for (const field of rows) {
  const short = field.name.split(".").slice(-2).join(".");
  console.log(`${String(field.y).padStart(4)} ${String(field.x).padStart(4)} ${field.type.slice(0, 4)} ${short}`);
}
