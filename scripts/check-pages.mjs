// Fails when an HTML page leaves out the shared theme toggle.
// Every page carries it so the light/dark switch sits top right site-wide.
// Usage: node scripts/check-pages.mjs [root]

import { readdir, readFile } from "node:fs/promises";
import { join, relative } from "node:path";

const REQUIRED = [
  '<link rel="stylesheet" href="/theme.css" />',
  '<script src="/theme.js"></script>',
];
// Same scratch folders the deploy leaves out.
const SKIPPED_DIRS = new Set([".git", "_site", "node_modules", "variants"]);

const root = process.argv[2] ?? ".";

async function findPages(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  const nested = await Promise.all(
    entries.map((entry) => {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) return SKIPPED_DIRS.has(entry.name) ? [] : findPages(path);
      // Search Console verification files must stay byte-for-byte as Google issued them.
      if (/^google[0-9a-f]+\.html$/.test(entry.name)) return [];
      return entry.name.endsWith(".html") ? [path] : [];
    }),
  );
  return nested.flat();
}

const failures = [];
for (const page of await findPages(root)) {
  const html = await readFile(page, "utf8");
  const head = html.slice(0, html.indexOf("</head>"));
  const missing = REQUIRED.filter((tag) => !head.includes(tag));
  if (missing.length > 0) failures.push(`${relative(root, page)}: missing ${missing.join(", ")} in <head>`);
}

if (failures.length > 0) {
  console.error(`Every page needs the theme toggle:\n${failures.join("\n")}`);
  process.exit(1);
}
console.log("every page has the theme toggle");
