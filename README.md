# mrkizildag.github.io

My personal website — [mrkizildag.github.io](https://mrkizildag.github.io).

Static pages, no dependencies. The one build step fills the projects pages
with my public repos and their READMEs at deploy time (and daily).

```
index.html    the page — content and styles
projects/     list and project-page templates; scripts/build-projects.mjs fills them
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
