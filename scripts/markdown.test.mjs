import { test } from "node:test";
import assert from "node:assert/strict";
import { parsePost, renderMarkdown } from "./markdown.mjs";

const noImages = { resolveImage: (src) => ({ src }), isPost: (name) => name === "other-post" };

test("parsePost reads the header and returns the body after it", () => {
  const post = parsePost("---\ntitle: Hi\ndate: 2026-12-20\ndescription: A post.\n---\n\nBody.\n", "hi.md");
  assert.deepEqual(post, { title: "Hi", date: "2026-12-20", description: "A post.", body: "\nBody.\n" });
});

test("parsePost rejects a header missing a field", () => {
  assert.throws(() => parsePost("---\ntitle: Hi\ndate: 2026-12-20\n---\n", "hi.md"), /needs "description:"/);
});

test("parsePost rejects a date that isn't YYYY-MM-DD", () => {
  const source = "---\ntitle: Hi\ndate: 20 Dec 2026\ndescription: A post.\n---\n";
  assert.throws(() => parsePost(source, "hi.md"), /not a real YYYY-MM-DD date/);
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
    ...noImages,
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

test("starts a list on the line after a paragraph line", () => {
  assert.equal(renderMarkdown("Steps:\n- one\n- two", noImages), "<p>Steps:</p>\n\n<ul>\n<li>one</li>\n<li>two</li>\n</ul>");
});

test("joins an unindented wrapped line to its list item", () => {
  assert.equal(renderMarkdown("- first item that wraps\nonto the next line\n- b", noImages), "<ul>\n<li>first item that wraps\nonto the next line</li>\n<li>b</li>\n</ul>");
});

test("keeps a wrapped line starting with '- ' in its paragraph", () => {
  assert.equal(renderMarkdown("I built it in a day\n- and it worked", noImages), "<p>I built it in a day\n- and it worked</p>");
});

test("keeps a wrapped '1990. ' line inside a bullet item", () => {
  assert.equal(renderMarkdown("- I was born in\n  1990. Fine year.", noImages), "<ul>\n<li>I was born in\n1990. Fine year.</li>\n</ul>");
});

test("renders an indented list as a list", () => {
  assert.equal(renderMarkdown("  - a\n  - b", noImages), "<ul>\n<li>a</li>\n<li>b</li>\n</ul>");
});

test("keeps a hard-wrapped line starting with a number in the paragraph", () => {
  assert.equal(renderMarkdown("It was the best\n2026. Really.", noImages), "<p>It was the best\n2026. Really.</p>");
});

test("numbers a list from its first item, also after a blank line", () => {
  assert.equal(
    renderMarkdown("1. one\n\n2. two", noImages),
    '<ol>\n<li>one</li>\n</ol>\n\n<ol start="2">\n<li>two</li>\n</ol>',
  );
});

test("keeps balanced parentheses in a link URL", () => {
  assert.equal(
    renderMarkdown("[AlphaFold](https://en.wikipedia.org/wiki/AlphaFold_(software)).", noImages),
    '<p><a href="https://en.wikipedia.org/wiki/AlphaFold_(software)">AlphaFold</a>.</p>',
  );
});

test("does not apply emphasis inside a link URL", () => {
  assert.equal(renderMarkdown("[x](https://a.com/*foo*)", noImages), '<p><a href="https://a.com/*foo*">x</a></p>');
});

test("leaves a lone asterisk surrounded by spaces as text", () => {
  assert.equal(renderMarkdown("Use 2 * 3 * 4 here", noImages), "<p>Use 2 * 3 * 4 here</p>");
});

test("nests bold and italic for triple asterisks", () => {
  assert.equal(renderMarkdown("***both***", noImages), "<p><strong><em>both</em></strong></p>");
});

test("splits an image line out of the text around it", () => {
  assert.equal(
    renderMarkdown("Before.\n![a](p.png)\nAfter.", noImages),
    '<p>Before.</p>\n\n<figure>\n<img src="p.png" alt="a" loading="lazy" />\n</figure>\n\n<p>After.</p>',
  );
});

test("rejects an image inside a sentence", () => {
  assert.throws(() => renderMarkdown("See ![a](p.png) here.", noImages), /line of its own/);
});

test("links another post's .md file to its page, keeping a #part", () => {
  assert.equal(
    renderMarkdown("[other](other-post.md) and [part](other-post.md#part)", noImages),
    '<p><a href="/blog/other-post/">other</a> and <a href="/blog/other-post/#part">part</a></p>',
  );
});

test("rejects a link to a post that doesn't exist", () => {
  assert.throws(() => renderMarkdown("[x](typo-post.md)", noImages), /doesn't exist/);
});

test("treats '!' glued to a link as text, not an image", () => {
  assert.equal(renderMarkdown("Wow![docs](https://x.com)", noImages), '<p>Wow!<a href="https://x.com">docs</a></p>');
});

test("parsePost rejects a date that doesn't exist", () => {
  const source = "---\ntitle: Hi\ndate: 2026-02-31\ndescription: A post.\n---\n";
  assert.throws(() => parsePost(source, "hi.md"), /not a real/);
});

test("parsePost keeps quotes that aren't wrapping the whole value", () => {
  const source = "---\ntitle: 'a' and 'b'\ndate: 2026-12-20\ndescription: A post.\n---\n";
  assert.equal(parsePost(source, "hi.md").title, "'a' and 'b'");
});

test("parsePost strips quotes, a BOM and blank header lines", () => {
  const source = '\uFEFF---\ntitle: "Quoted: yes"\n\ndate: 2026-12-20\ndescription: A post.\n---';
  assert.deepEqual(parsePost(source, "hi.md"), { title: "Quoted: yes", date: "2026-12-20", description: "A post.", body: "" });
});
