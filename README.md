# Resolvyn Labs website

Static site for GitHub Pages. No build step, no framework: plain HTML, one CSS file and a few small scripts.

```
index.html              home (hero, 3D scroll stage, join form)
team.html               people
projects.html           Kairo and the inventory app
guest_sessions.html     coming soon
opportunities.html      shared notebook (Google Apps Script backend)
how-it-works.html       the rules
404.html                not-found page
assets/css/site.css     all styles
assets/js/site.js       shared motion: page transitions, pixel buttons, reveals, tickers, pixel loops, footer logo
assets/js/home.js       homepage: pixel field, 3D stage, process run, orbit, join form
assets/js/notebook.js   notebook page
assets/js/vendor/       Lenis smooth scroll (MIT)
assets/fonts/           Unbounded, Geist, Geist Mono, Doto (SIL Open Font License)
assets/img/             logo, favicon, link-preview image
```

Both forms post to the same Google Apps Script endpoints as the previous site.
After editing CSS or JS, bump the `?v=` number in the HTML files so browsers fetch the new version.
