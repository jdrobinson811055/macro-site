# macro-site

Natoma Macro (natomamacro.com): static research site (pen-name brand). Builds with Python's standard library only.

## Build
    python build.py          # writes ./docs

## Publish on GitHub Pages (one-time setup)
1. Create an empty PUBLIC repo on GitHub named `macro-site` (or put it under a GitHub organization named after
   the brand, so your personal username isn't in the address - see note below).
2. In this folder:
       git init -b main
       git config user.email "<your GitHub no-reply address>"
       git add . && git commit -m "Initial site"
       git remote add origin https://github.com/<account>/macro-site.git
       git push -u origin main
3. GitHub repo > Settings > Pages > Source: "Deploy from a branch", branch `main`, folder `/docs`.
4. Custom domain natomamacro.com (base_url is already set to it; build.py writes docs/CNAME):
   - Register natomamacro.com.
   - At the registrar's DNS: four A records for @ -> 185.199.108.153, 185.199.109.153, 185.199.110.153, 185.199.111.153,
     and a CNAME record for www -> <account>.github.io
   - GitHub repo > Settings > Pages > Custom domain: natomamacro.com, then tick "Enforce HTTPS" once it's offered.
   Until the domain is live, links on <account>.github.io/macro-site won't resolve (the site expects to be at the domain root).

## Add an article
Copy any file in `content/articles/`, change the front-matter line (title, date, summary, tags, image) and body,
put images in `static/img/`, run `python build.py`, commit and push. `<!-- ad -->` marks an ad position.

## Later: AdSense
AdSense needs a custom domain (not *.github.io). Buy a domain, add it under Settings > Pages > Custom domain,
set `base_url` to it, then fill `adsense_client` (ca-pub-...) and `adsense_slot_article` in `site.json` and rebuild:
the AdSense script, in-article slots and ads.txt are added automatically. Update content/pages/privacy.html first.

## Author
Articles are bylined with `author` in site.json (Jeff Robinson, decided 2026-12-22). The model page links the
personal scorecard-calls repo; that's fine now that the site uses the real name.
