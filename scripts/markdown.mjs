// Parses a blog post file and renders the small Markdown subset README.md lists.
// Hand-written so the site keeps no dependencies and full control of the HTML.

import { escapeHtml } from "./html.mjs";

const HEADER_FIELDS = ["title", "date", "description"];

// A post is a `---` header of `key: value` lines, then the Markdown body.
export function parsePost(source, file) {
  const text = source.replace(/^\uFEFF/, "").replaceAll("\r\n", "\n");
  const header = /^---\n([\s\S]*?)\n---(?:\n|$)/.exec(text);
  if (!header) throw new Error(`${file}: must start with a --- header block`);

  const fields = {};
  for (const line of header[1].split("\n")) {
    if (line.trim() === "") continue;
    const field = /^(\w+):\s*(.*)$/.exec(line);
    if (!field) throw new Error(`${file}: header line "${line}" is not "key: value"`);
    fields[field[1]] = unquote(field[2].trim());
  }
  for (const key of HEADER_FIELDS) {
    if (!fields[key]) throw new Error(`${file}: header needs "${key}:"`);
  }
  if (!isCalendarDate(fields.date)) {
    throw new Error(`${file}: date "${fields.date}" is not a real YYYY-MM-DD date`);
  }

  return {
    title: fields.title,
    date: fields.date,
    description: fields.description,
    body: text.slice(header[0].length),
  };
}

function unquote(value) {
  const quoted = /^(["'])(.*)\1$/.exec(value);
  return quoted ? quoted[2] : value;
}

// Date.parse accepts 2026-02-31 and rolls it over, so compare the round trip.
function isCalendarDate(date) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  const parsed = new Date(`${date}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === date;
}

const HEADING = /^(#{1,6})\s+(.*)$/;
const BULLET = /^[-*]\s+/;
const NUMBER = /^(\d+)\.\s+/;
const IMAGE = /^!\[([^\]]*)\]\((\S+?)(?:\s+"(.*)")?\)$/;
const LINK = /\[([^\]]+)\]\(((?:[^()\s]|\([^()\s]*\))+)\)/g;

// `resolveImage(path)` returns { src, width?, height? } for an image's path as written.
export function renderMarkdown(markdown, { resolveImage }) {
  const lines = markdown.replaceAll("\r\n", "\n").split("\n");
  const blocks = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const image = IMAGE.exec(line.trim());
    if (line.trim() === "") {
      i++;
    } else if (line.startsWith("```")) {
      const end = lines.findIndex((l, n) => n > i && l.startsWith("```"));
      if (end === -1) throw new Error(`line ${i + 1}: code block is never closed with \`\`\``);
      blocks.push(`<pre><code>${escapeHtml(lines.slice(i + 1, end).join("\n"))}</code></pre>`);
      i = end + 1;
    } else if (HEADING.test(line)) {
      blocks.push(renderHeading(line, i + 1));
      i++;
    } else if (image) {
      blocks.push(renderFigure(image, resolveImage));
      i++;
    } else if (BULLET.test(line) || NUMBER.test(line)) {
      const marker = BULLET.test(line) ? BULLET : NUMBER;
      const end = listEnd(lines, i, marker);
      blocks.push(renderList(lines.slice(i, end), marker));
      i = end;
    } else if (line.startsWith(">")) {
      let end = i + 1;
      while (end < lines.length && lines[end].startsWith(">")) end++;
      const quote = lines.slice(i, end).map((l) => l.replace(/^>\s?/, "")).join("\n");
      blocks.push(`<blockquote><p>${renderInline(quote)}</p></blockquote>`);
      i = end;
    } else {
      let end = i + 1;
      while (end < lines.length && lines[end].trim() !== "" && !interruptsParagraph(lines[end])) end++;
      blocks.push(`<p>${renderInline(lines.slice(i, end).join("\n"))}</p>`);
      i = end;
    }
  }
  return blocks.join("\n\n");
}

// Only `1.` starts a numbered list mid-paragraph, so a hard-wrapped line that
// happens to begin with "2026. " stays prose (the CommonMark rule).
function interruptsParagraph(line) {
  return (
    line.startsWith("```") ||
    line.startsWith(">") ||
    HEADING.test(line) ||
    BULLET.test(line) ||
    /^1\.\s/.test(line) ||
    IMAGE.test(line.trim())
  );
}

function renderHeading(line, lineNumber) {
  const [, hashes, text] = HEADING.exec(line);
  if (hashes.length === 1) {
    throw new Error(`line ${lineNumber}: "# " is the post's title; start sections with "## "`);
  }
  return `<h${hashes.length}>${renderInline(text)}</h${hashes.length}>`;
}

// A list runs over its items and their indented continuation lines; a blank
// line ends it unless another item of the same kind follows.
function listEnd(lines, start, marker) {
  let i = start + 1;
  while (i < lines.length) {
    const line = lines[i];
    if (marker.test(line) || /^\s+\S/.test(line)) i++;
    else if (line.trim() === "" && marker.test(lines[i + 1] ?? "")) i++;
    else break;
  }
  return i;
}

function renderList(lines, marker) {
  const items = [];
  for (const line of lines) {
    if (line.trim() === "") continue;
    if (marker.test(line)) {
      items.push(line.replace(marker, ""));
    } else if (BULLET.test(line.trim()) || NUMBER.test(line.trim())) {
      throw new Error(`nested lists aren't supported: "${line.trim()}"`);
    } else {
      items[items.length - 1] += `\n${line.trim()}`;
    }
  }
  const rendered = items.map((item) => `<li>${renderInline(item)}</li>`).join("\n");
  if (marker === BULLET) return `<ul>\n${rendered}\n</ul>`;
  const first = Number(NUMBER.exec(lines[0])[1]);
  return `<ol${first === 1 ? "" : ` start="${first}"`}>\n${rendered}\n</ol>`;
}

function renderFigure([, alt, path, caption], resolveImage) {
  checkUrl(path);
  const { src, width, height } = resolveImage(path);
  const size = width && height ? ` width="${width}" height="${height}"` : "";
  const img = `<img src="${escapeHtml(src)}"${size} alt="${escapeHtml(alt)}" loading="lazy" />`;
  const figcaption = caption ? `\n<figcaption>${renderInline(caption)}</figcaption>` : "";
  return `<figure>\n${img}${figcaption}\n</figure>`;
}

// Code spans and link tags are held aside so emphasis can't reach into them.
function renderInline(text) {
  const held = [];
  const hold = (html) => `\u0000${held.push(html) - 1}\u0000`;
  return escapeHtml(text)
    .replace(/`([^`]+)`/g, (_, code) => hold(`<code>${code}</code>`))
    .replace(/!\[[^\]]*\]\([^)]*\)?/g, (image) => {
      throw new Error(
        `image "${image}" must be on a line of its own, with spaces in its path written as %20`,
      );
    })
    .replace(LINK, (_, label, url) => `${hold(`<a href="${linkHref(url)}">`)}${label}${hold("</a>")}`)
    .replace(/\*\*\*(?!\s)(.+?)(?<!\s)\*\*\*/gs, "<strong><em>$1</em></strong>")
    .replace(/\*\*(?!\s)(.+?)(?<!\s)\*\*/gs, "<strong>$1</strong>")
    .replace(/\*(?!\s)(.+?)(?<!\s)\*/gs, "<em>$1</em>")
    .replace(/\u0000(\d+)\u0000/g, (_, n) => held[Number(n)]);
}

// Another post linked as `other-post.md` previews in an editor; on the site it lives at /blog/other-post/.
function linkHref(url) {
  checkUrl(url);
  const post = /^(?:\.\/)?([a-z0-9]+(?:-[a-z0-9]+)*)\.md$/.exec(url);
  return post ? `/blog/${post[1]}/` : url;
}

function checkUrl(url) {
  const scheme = /^([a-z][a-z0-9+.-]*):/i.exec(url);
  if (scheme && !["http", "https", "mailto"].includes(scheme[1].toLowerCase())) {
    throw new Error(`link "${url}" uses a scheme other than http, https or mailto`);
  }
}
