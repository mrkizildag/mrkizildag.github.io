// Parses a blog post file and renders the small Markdown subset README.md lists.
// Hand-written so the site keeps no dependencies and full control of the HTML.

import { escapeHtml } from "./html.mjs";

const HEADER_FIELDS = ["title", "date", "description"];

// A post is a `---` header of `key: value` lines, then the Markdown body.
export function parsePost(source, file) {
  const text = source.replaceAll("\r\n", "\n");
  const header = /^---\n([\s\S]*?)\n---\n/.exec(text);
  if (!header) throw new Error(`${file}: must start with a --- header block`);

  const fields = {};
  for (const line of header[1].split("\n")) {
    const field = /^(\w+):\s*(.*)$/.exec(line);
    if (!field) throw new Error(`${file}: header line "${line}" is not "key: value"`);
    fields[field[1]] = field[2].trim();
  }
  for (const key of HEADER_FIELDS) {
    if (!fields[key]) throw new Error(`${file}: header needs "${key}:"`);
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fields.date) || Number.isNaN(Date.parse(fields.date))) {
    throw new Error(`${file}: date "${fields.date}" is not YYYY-MM-DD`);
  }

  return {
    title: fields.title,
    date: fields.date,
    description: fields.description,
    body: text.slice(header[0].length),
  };
}

// `resolveImage(src)` returns { src, width?, height? } for an image's path as written.
export function renderMarkdown(markdown, { resolveImage }) {
  const lines = markdown.replaceAll("\r\n", "\n").split("\n");
  const blocks = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    if (line.trim() === "") {
      i++;
    } else if (line.startsWith("```")) {
      const end = lines.findIndex((l, n) => n > i && l.startsWith("```"));
      if (end === -1) throw new Error(`line ${i + 1}: code block is never closed with \`\`\``);
      blocks.push(`<pre><code>${escapeHtml(lines.slice(i + 1, end).join("\n"))}</code></pre>`);
      i = end + 1;
    } else if (isHeading(line)) {
      blocks.push(renderHeading(line, i + 1));
      i++;
    } else {
      const block = [];
      while (i < lines.length && lines[i].trim() !== "" && !lines[i].startsWith("```") && !isHeading(lines[i])) {
        block.push(lines[i]);
        i++;
      }
      blocks.push(renderBlock(block, resolveImage));
    }
  }
  return blocks.join("\n\n");
}

function isHeading(line) {
  return /^#{1,6}\s/.test(line);
}

function renderHeading(line, lineNumber) {
  const [, hashes, text] = /^(#{1,6})\s+(.*)$/.exec(line);
  if (hashes.length === 1) {
    throw new Error(`line ${lineNumber}: "# " is the post's title; start sections with "## "`);
  }
  return `<h${hashes.length}>${renderInline(text)}</h${hashes.length}>`;
}

const BULLET = /^[-*]\s+/;
const NUMBER = /^\d+\.\s+/;
const IMAGE = /^!\[([^\]]*)\]\((\S+?)(?:\s+"(.*)")?\)$/;

function renderBlock(lines, resolveImage) {
  const image = lines.length === 1 && IMAGE.exec(lines[0].trim());
  if (image) return renderFigure(image, resolveImage);
  if (BULLET.test(lines[0])) return renderList("ul", lines, BULLET);
  if (NUMBER.test(lines[0])) return renderList("ol", lines, NUMBER);
  if (lines[0].startsWith(">")) {
    const quote = lines.map((l) => l.replace(/^>\s?/, "")).join("\n");
    return `<blockquote><p>${renderInline(quote)}</p></blockquote>`;
  }
  return `<p>${renderInline(lines.join("\n"))}</p>`;
}

// A line that doesn't start with the marker continues the item above it.
function renderList(tag, lines, marker) {
  const items = [];
  for (const line of lines) {
    if (marker.test(line)) items.push(line.replace(marker, ""));
    else items[items.length - 1] += `\n${line.trim()}`;
  }
  const rendered = items.map((item) => `<li>${renderInline(item)}</li>`).join("\n");
  return `<${tag}>\n${rendered}\n</${tag}>`;
}

function renderFigure([, alt, path, caption], resolveImage) {
  checkUrl(path);
  const { src, width, height } = resolveImage(path);
  const size = width && height ? ` width="${width}" height="${height}"` : "";
  const img = `<img src="${escapeHtml(src)}"${size} alt="${escapeHtml(alt)}" loading="lazy" />`;
  const figcaption = caption ? `\n<figcaption>${renderInline(caption)}</figcaption>` : "";
  return `<figure>\n${img}${figcaption}\n</figure>`;
}

// Inline code is pulled out first so nothing inside it is treated as Markdown.
function renderInline(text) {
  const code = [];
  return escapeHtml(text)
    .replace(/`([^`]+)`/g, (_, content) => `\u0000${code.push(content) - 1}\u0000`)
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, label, url) => {
      checkUrl(url);
      return `<a href="${url}">${label}</a>`;
    })
    .replace(/\*\*(.+?)\*\*/gs, "<strong>$1</strong>")
    .replace(/\*(.+?)\*/gs, "<em>$1</em>")
    .replace(/\u0000(\d+)\u0000/g, (_, n) => `<code>${code[Number(n)]}</code>`);
}

function checkUrl(url) {
  const scheme = /^([a-z][a-z0-9+.-]*):/i.exec(url);
  if (scheme && !["http", "https", "mailto"].includes(scheme[1].toLowerCase())) {
    throw new Error(`link "${url}" uses a scheme other than http, https or mailto`);
  }
}
