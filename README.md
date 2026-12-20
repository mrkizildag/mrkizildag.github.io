# mrkizildag.github.io

My personal website — [mrkizildag.github.io](https://mrkizildag.github.io).

Static pages, no dependencies. Two build steps run at deploy time: one fills
the projects pages with my public repos and their READMEs (also daily), the
other turns the blog's Markdown posts into pages.

```
index.html    the page — content and styles
projects/     list and project-page templates; scripts/build-projects.mjs fills them
blog/         list and post templates; scripts/build-blog.mjs fills them
blog/posts/   one .md file per post, plus its images
theme.js/.css light/dark toggle; every page loads both in <head>
              (scripts/check-pages.mjs fails the deploy otherwise)
404.html      not found
favicon.svg   monogram
portrait.jpg  photo
cv.pdf        CV

.github/workflows/deploy.yml   deploys to GitHub Pages on push to main
```

Run it locally with `python3 -m http.server 8000`. To see the projects filled in:
`GH_TOKEN=$(gh auth token) node scripts/build-projects.mjs projects /tmp/site/projects`.

## Blog posts

Add `blog/posts/<name>.md`; the post is served at `/blog/<name>/`. Name it in
lowercase words joined by dashes. It starts with this header:

```markdown
---
title: My post
date: 2026-12-20
description: One sentence for the blog list and search results.
---
```

The list is sorted by `date`, newest first. The body supports `##`/`###`
headings, paragraphs, `-` and `1.` lists, `**bold**`, `*italic*`, `` `code` ``,
fenced code blocks, `>` quotes and `[links](https://…)`. An image goes on its own
line, its path relative to `blog/posts/`, with an optional caption as its title:
`![Alt text](my-post/photo.png "Caption")`. Raw HTML is shown as text.

To see the blog built locally:

```sh
rsync -a --exclude .git ./ /tmp/site/ && node scripts/build-blog.mjs . /tmp/site
python3 -m http.server 8000 -d /tmp/site
```

`node --test scripts/markdown.test.mjs` tests the renderer.
