import { test } from "node:test";
import assert from "node:assert/strict";
import { parsePost, renderMarkdown } from "./markdown.mjs";

const noImages = { resolveImage: (src) => ({ src }) };

test("parsePost reads the header and returns the body after it", () => {
  const post = parsePost("---\ntitle: Hi\ndate: 2026-12-20\ndescription: A post.\n---\n\nBody.\n", "hi.md");
  assert.deepEqual(post, { title: "Hi", date: "2026-12-20", description: "A post.", body: "\nBody.\n" });
});

test("parsePost rejects a header missing a field", () => {
  assert.throws(() => parsePost("---\ntitle: Hi\ndate: 2026-12-20\n---\n", "hi.md"), /needs "description:"/);
});

test("parsePost rejects a date that isn't YYYY-MM-DD", () => {
  const source = "---\ntitle: Hi\ndate: 20 Dec 2026\ndescription: A post.\n---\n";
  assert.throws(() => parsePost(source, "hi.md"), /not YYYY-MM-DD/);
});

test("renders headings, paragraphs and inline formatting", () => {
  const html = renderMarkdown("## Part\n\nSome **bold**, *em*, `a*b` and [a link](https://x.com).", noImages);
  assert.equal(
    html,
    '<h2>Part</h2>\n\n<p>Some <strong>bold</strong>, <em>em</em>, <code>a*b</code> and <a href="https://x.com">a link</a>.</p>',
  );
});

test("escapes HTML written in the text", () => {
  assert.equal(renderMarkdown("<script>x</script> & co", noImages), "<p>&lt;script&gt;x&lt;/script&gt; &amp; co</p>");
});

test("renders a list, continuing an item on lines without a marker", () => {
  const html = renderMarkdown("- one\n  more\n- two", noImages);
  assert.equal(html, "<ul>\n<li>one\nmore</li>\n<li>two</li>\n</ul>");
});

test("renders an image on its own line as a figure with its title as caption", () => {
  const html = renderMarkdown('![Alt "x"](pic.png "See [this](https://y.com).")', {
    resolveImage: (src) => ({ src: `/blog/posts/${src}`, width: 10, height: 5 }),
  });
  assert.equal(
    html,
    '<figure>\n<img src="/blog/posts/pic.png" width="10" height="5" alt="Alt &quot;x&quot;" loading="lazy" />\n' +
      '<figcaption>See <a href="https://y.com">this</a>.</figcaption>\n</figure>',
  );
});

test("keeps a code block as written", () => {
  assert.equal(renderMarkdown("```\n**not bold** <b>\n```", noImages), "<pre><code>**not bold** &lt;b&gt;</code></pre>");
});

test("rejects a top-level heading, since the title is the h1", () => {
  assert.throws(() => renderMarkdown("# Title", noImages), /start sections with "## "/);
});

test("rejects links with a javascript: URL", () => {
  assert.throws(() => renderMarkdown("[x](javascript:alert(1))", noImages), /scheme/);
});
