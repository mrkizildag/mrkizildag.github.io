// Renders blog/posts/*.md into one page per post, the blog list, and the
// sitemap with every post added.
// Usage: node scripts/build-blog.mjs <repo-dir> <output-dir>
// A post's URL is /blog/<file name without .md>/.

import { readFileSync } from "node:fs";
import { readFile, readdir, writeFile, mkdir } from "node:fs/promises";
import { basename, join, normalize } from "node:path";
import { escapeHtml, fill } from "./html.mjs";
import { parsePost, renderMarkdown } from "./markdown.mjs";

const SITE = "https://mrkizildag.github.io";

const [repoDir, outputDir] = process.argv.slice(2);
if (!repoDir || !outputDir) {
  throw new Error("usage: build-blog.mjs <repo-dir> <output-dir>");
}

const blogDir = join(repoDir, "blog");
const postsDir = join(blogDir, "posts");

// Images sit in blog/posts/ and are written relative to the post file, so
// editors preview them; on the site they are served from /blog/posts/.
function resolveImage(path) {
  if (/^https?:/.test(path)) return { src: path };
  let relative;
  try {
    relative = normalize(decodeURIComponent(path));
  } catch (error) {
    throw new Error(`image "${path}" has a "%" that isn't part of an escape like %20`, { cause: error });
  }
  if (relative.startsWith("..") || relative.startsWith("/")) {
    throw new Error(`image "${path}" must be inside blog/posts/`);
  }
  let bytes;
  try {
    bytes = readFileSync(join(postsDir, relative));
  } catch (error) {
    throw new Error(`image "${path}" not found in blog/posts/`, { cause: error });
  }
  return { src: `/blog/posts/${path}`, ...imageSize(bytes) };
}

// Width and height let the browser reserve the image's space before it loads.
function imageSize(bytes) {
  const isPng = bytes.readUInt32BE(0) === 0x89504e47;
  if (isPng) return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };

  const isJpeg = bytes[0] === 0xff && bytes[1] === 0xd8;
  for (let offset = 2; isJpeg && offset + 9 < bytes.length && bytes[offset] === 0xff; ) {
    const marker = bytes[offset + 1];
    const isFrameStart = marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker);
    if (isFrameStart) {
      return { height: bytes.readUInt16BE(offset + 5), width: bytes.readUInt16BE(offset + 7) };
    }
    offset += 2 + bytes.readUInt16BE(offset + 2);
  }
  return {};
}

function formatDate(date) {
  return new Date(`${date}T00:00:00Z`).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}

function renderRow(post) {
  return `<li>
          <a class="project" href="/blog/${post.slug}/">
            <span class="heading">
              <span class="name">${escapeHtml(post.title)}</span>
              <span class="meta">${formatDate(post.date)}</span>
            </span>
            <p class="description">${escapeHtml(post.description)}</p>
          </a>
        </li>`;
}

const [listTemplate, postTemplate, sitemap, files] = await Promise.all([
  readFile(join(blogDir, "index.html"), "utf8"),
  readFile(join(blogDir, "post.html"), "utf8"),
  readFile(join(repoDir, "sitemap.xml"), "utf8"),
  readdir(postsDir),
]);

const postFiles = files.filter((file) => file.endsWith(".md"));
const postNames = new Set(postFiles.map((file) => basename(file, ".md")));
const isPost = (name) => postNames.has(name);

const posts = await Promise.all(
  postFiles.map(async (file) => {
    const slug = basename(file, ".md");
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) {
      throw new Error(`${file}: name posts in lowercase words joined by dashes, like my-post.md`);
    }
    if (slug === "posts") throw new Error(`${file}: /blog/posts/ holds the images; pick another name`);
    const post = parsePost(await readFile(join(postsDir, file), "utf8"), file);
    let body;
    try {
      body = renderMarkdown(post.body, { resolveImage, isPost });
    } catch (error) {
      throw new Error(`${file}: ${error.message}`, { cause: error });
    }
    return { ...post, slug, body };
  }),
);
const newestFirst = posts.toSorted((a, b) => b.date.localeCompare(a.date) || a.slug.localeCompare(b.slug));

for (const post of newestFirst) {
  const dir = join(outputDir, "blog", post.slug);
  await mkdir(dir, { recursive: true });
  await writeFile(
    join(dir, "index.html"),
    fill(postTemplate, {
      slug: post.slug,
      title: escapeHtml(post.title),
      description: escapeHtml(post.description),
      date: post.date,
      dateLabel: formatDate(post.date),
      body: post.body,
    }),
  );
}

await writeFile(
  join(outputDir, "blog", "index.html"),
  fill(listTemplate, { posts: newestFirst.map(renderRow).join("\n        ") }),
);

if (!sitemap.includes("</urlset>")) throw new Error("sitemap.xml has no </urlset>");
const postUrls = newestFirst
  .map((post) => `  <url>\n    <loc>${SITE}/blog/${post.slug}/</loc>\n  </url>\n`)
  .join("");
await writeFile(join(outputDir, "sitemap.xml"), sitemap.replace("</urlset>", `${postUrls}</urlset>`));

console.log(`wrote ${newestFirst.length} posts to ${join(outputDir, "blog")}`);
