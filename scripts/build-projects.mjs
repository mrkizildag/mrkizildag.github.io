// Renders the public GitHub repos into the projects list and one page per
// project holding its README.
// Usage: GH_TOKEN=... node scripts/build-projects.mjs <templates-dir> <output-dir>
// <templates-dir> holds index.html (the list) and project.html (one project).

import { readFile, writeFile, mkdir } from "node:fs/promises";
import { join } from "node:path";

const OWNER = "mrkizildag";
const HIDDEN = new Set(["mrkizildag.github.io", "heimdall-oauth"]);

const [templatesDir, outputDir] = process.argv.slice(2);
if (!templatesDir || !outputDir) {
  throw new Error("usage: build-projects.mjs <templates-dir> <output-dir>");
}

const token = process.env.GH_TOKEN;

async function github(path, accept = "application/vnd.github+json") {
  const response = await fetch(`https://api.github.com${path}`, {
    headers: {
      Accept: accept,
      "X-GitHub-Api-Version": "2022-11-28",
      ...(token && { Authorization: `Bearer ${token}` }),
    },
  });
  if (response.status === 404) return null;
  if (!response.ok) {
    throw new Error(`GET ${path}: ${response.status} ${await response.text()}`);
  }
  return accept.includes("html") ? response.text() : response.json();
}

function escapeHtml(text) {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

// Values are inserted as given; callers escape anything that isn't trusted HTML.
function fill(template, values) {
  return template.replace(/\{\{(\w+)\}\}/g, (_, key) => {
    if (!(key in values)) throw new Error(`template needs {{${key}}}`);
    return values[key];
  });
}

// GitHub renders README links relative to the repo; on this site they would
// resolve against /projects/<name>/, so point them back at the repo.
function absolutizeUrls(html, fullName) {
  const raw = `https://raw.githubusercontent.com/${fullName}/HEAD/`;
  const blob = `https://github.com/${fullName}/blob/HEAD/`;
  return html.replace(/\b(src|href)="([^"]*)"/g, (match, attr, url) => {
    if (url === "" || url.startsWith("#") || /^[a-z][a-z0-9+.-]*:|^\/\//i.test(url)) {
      return match;
    }
    const base = attr === "src" ? raw : blob;
    return `${attr}="${new URL(url.replace(/^\//, ""), base)}"`;
  });
}

function renderRow(repo) {
  const description = repo.description
    ? `<p class="description">${escapeHtml(repo.description)}</p>`
    : "";
  return `<li>
        <a class="project" href="/projects/${encodeURIComponent(repo.name)}/">
          <span class="heading">
            <span class="name">${escapeHtml(repo.name)}</span>
            <span class="meta">${escapeHtml(projectMeta(repo))}</span>
          </span>
          ${description}
        </a>
      </li>`;
}

function projectMeta(repo) {
  return [repo.language, repo.pushed_at.slice(0, 7)].filter(Boolean).join(" · ");
}

const [listTemplate, projectTemplate] = await Promise.all([
  readFile(join(templatesDir, "index.html"), "utf8"),
  readFile(join(templatesDir, "project.html"), "utf8"),
]);

const repos = (await github(`/users/${OWNER}/repos?type=owner&sort=pushed&per_page=100`))
  .filter((repo) => !repo.fork && !repo.archived && !HIDDEN.has(repo.name));

await Promise.all(
  repos.map(async (repo) => {
    const readme = await github(`/repos/${repo.full_name}/readme`, "application/vnd.github.html+json");
    const page = fill(projectTemplate, {
      name: escapeHtml(repo.name),
      description: escapeHtml(repo.description ?? ""),
      meta: escapeHtml(projectMeta(repo)),
      url: escapeHtml(repo.html_url),
      readme: readme
        ? absolutizeUrls(readme, repo.full_name)
        : `<p class="empty">This project has no README.</p>`,
    });
    const dir = join(outputDir, repo.name);
    await mkdir(dir, { recursive: true });
    await writeFile(join(dir, "index.html"), page);
  }),
);

await mkdir(outputDir, { recursive: true });
await writeFile(
  join(outputDir, "index.html"),
  fill(listTemplate, { projects: repos.map(renderRow).join("\n      ") }),
);
console.log(`wrote ${repos.length} projects to ${outputDir}`);
