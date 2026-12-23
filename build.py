"""Static site builder for the macro research site. Standard library only.

Usage:  python build.py            -> writes the site into ./docs (GitHub Pages: branch main, folder /docs)

Content:
  content/articles/*.html   one article each. First line is an HTML comment holding JSON front matter:
                            <!-- {"title": "...", "date": "YYYY-MM-DD", "summary": "...", "tags": ["..."], "image": "img/x.jpg"} -->
                            The rest is the article body (HTML). Put <!-- ad --> where an in-article ad may go.
  content/pages/*.html      plain pages (about, disclaimer, privacy). Same front matter (title only needed).
  content/model.html        the market model page body.
  static/                   copied as-is (css, js, images).
  site.json                 name, base_url, GitHub repo holding calls.csv, AdSense ids (blank = no ads).
"""
import html
import json
import re
import shutil
from datetime import date, datetime
from pathlib import Path
from urllib.parse import urlparse

HERE = Path(__file__).resolve().parent
OUT = HERE / "docs"
CFG = json.loads((HERE / "site.json").read_text(encoding="utf-8"))
ROOT = urlparse(CFG["base_url"]).path.rstrip("/")  # "" for a custom domain, "/macro-site" for a project page


def u(path=""):
    """Site-relative URL."""
    return f"{ROOT}/{path}".replace("//", "/") if path else f"{ROOT}/"


def contact_html():
    c = (CFG.get("contact") or "").strip()
    if "@" in c:
        e = html.escape(c)
        return f'<a href="mailto:{e}">{e}</a>'
    if c:
        return html.escape(c)
    return "send me a message on LinkedIn" if CFG.get("linkedin") else "coming soon"


def front(text):
    m = re.match(r"\s*<!--\s*(\{.*?\})\s*-->", text, re.S)
    if not m:
        raise ValueError("missing front matter")
    return json.loads(m.group(1)), text[m.end():].strip()


def ads_head():
    c = CFG.get("adsense_client", "").strip()
    if not c:
        return ""
    return (f'<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client={html.escape(c)}" '
            f'crossorigin="anonymous"></script>')


def ad_slot():
    c, s = CFG.get("adsense_client", "").strip(), CFG.get("adsense_slot_article", "").strip()
    if not (c and s):
        return ""
    return (f'<div class="ad"><ins class="adsbygoogle" style="display:block" data-ad-client="{html.escape(c)}" '
            f'data-ad-slot="{html.escape(s)}" data-ad-format="auto" data-full-width-responsive="true"></ins>'
            f'<script>(adsbygoogle=window.adsbygoogle||[]).push({{}});</script></div>')


MARK = '<svg viewBox="0 0 28 20" aria-hidden="true"><path d="M1 13 C6 13 8 7 13 7 S19 12 27 6" /><path class="m2" d="M1 18 C7 18 10 14 15 14 S21 17 27 13"/></svg>'


def author_box():
    return (f'<aside class="authorbox"><div class="ab-mark">{MARK}</div><div><b>About the author</b><p>{html.escape(CFG.get("author_bio", ""))} '
            f'<a href="{u("about/")}">More</a>' + (f' · <a href="{html.escape(CFG["linkedin"])}">LinkedIn</a>' if CFG.get("linkedin") else "") + '</p></div></aside>')


def subscribe_box():
    """Email signup. Buttondown embed form when buttondown_username is set in site.json (a plain HTML POST, as
    Buttondown requires; it opens in a new tab so readers stay on the page). Falls back to a link (newsletter_url)."""
    user = CFG.get("buttondown_username", "").strip()
    url = CFG.get("newsletter_url", "").strip()
    head = ('<div><b>Get new research by email</b><p>One short email when a new study is published, with the key '
            'finding and a link. Free; unsubscribe anytime.</p></div>')
    if user:
        return (f'<aside class="subbox">{head}<form class="subform" action="https://buttondown.com/api/emails/embed-subscribe/'
                f'{html.escape(user)}" method="post" target="_blank"><label class="sr" for="bd-email">Email</label>'
                f'<input id="bd-email" type="email" name="email" placeholder="you@example.com" required>'
                f'<input type="hidden" value="1" name="embed"><button class="btn" type="submit">Subscribe</button></form></aside>')
    if url:
        return f'<aside class="subbox">{head}<a class="btn" href="{html.escape(url)}">Subscribe</a></aside>'
    return ""


# Default X hashtags per article tag (used when an article has no "hashtags" list). 2-3 per post works best on X.
HASHTAGS = {
    "Volatility": ["#VIX", "#Volatility"], "Bear markets": ["#BearMarket", "#SPX"], "Central banks": ["#Fed", "#CentralBanks"],
    "Money supply": ["#M2", "#Macro"], "Valuation": ["#Valuation", "#Stocks"], "Energy & AI": ["#Energy", "#NatGas"],
    "Breadth": ["#MarketBreadth", "#Stocks"], "Rates": ["#Bonds", "#Rates"], "Inflation": ["#Inflation", "#CPI"],
    "Commodities": ["#Commodities", "#Oil"], "Sectors": ["#SectorRotation", "#Stocks"], "Gold": ["#Gold"],
}


def newsletter_files(arts):
    """Write a release kit per article to ./newsletter/ (git-ignored, never published): a ready-to-paste Buttondown email (.md) and an X post with the link for the first reply (x-*.txt)."""
    out = HERE / "newsletter"
    out.mkdir(exist_ok=True)
    base = CFG["base_url"].rstrip("/")
    for a in arts:
        m = re.search(r'<div class="key">(.*?)</div>', a["body"], re.S)
        key = re.sub(r"<[^>]+>", "", m.group(1)).strip() if m else ""
        key = html.unescape(re.sub(r"\s+", " ", key))
        link = f"{base}/research/{a['slug']}/"
        txt = (f"Subject: {html.unescape(a['title'])}\n\n{html.unescape(a['summary'])}\n\n"
               + (f"**Key finding:** {key}\n\n" if key else "")
               + f"[Read the full study, with charts and data]({link})\n\n"
               f"**The market model:** a rules-based S&P 500 model publishes one call, LONG or DEFENSIVE, after every close. "
               f"Each call is timestamped on GitHub before the next session opens, and the full record is public.\n\n"
               f"A LONG call isn't a forecast that the next day will be up. It means the evidence of elevated risk isn't strong enough "
               f"to step aside. Down days are normal in any market, and sitting through them is part of earning stocks' long-run return. "
               f"DEFENSIVE means that evidence has built up enough to move to T-bills.\n\n"
               f"Today's call updates automatically on the site each weekday at about 4:45 PM Pacific (7:45 PM Eastern), "
               f"a little later if that night's update runs late.\n\n"
               f"[See today's model call]({base}/model/)\n\n"
               f"---\n*{CFG['name']} publishes research for education only. Nothing here is investment advice.*\n")
        (out / f"{a['date']}-{a['slug']}.md").write_text(txt, encoding="utf-8")
        # X (Twitter) post kit for the same article: post text with the chart, link goes in the first reply
        title = html.unescape(a["title"])
        hook = key or html.unescape(a["summary"])
        custom = a.get("x", "").strip()
        tail = "\n\nFull study, data and method in the reply."
        tags = a.get("hashtags") or list(dict.fromkeys(h for t in a.get("tags", []) for h in HASHTAGS.get(t, [])))[:3]
        tagline = ("\n\n" + " ".join(tags)) if tags else ""
        if custom:
            post = custom
        else:
            room = 280 - len(title) - 2 - len(tail) - len(tagline)
            if len(hook) > room:
                hook = hook[:room - 1].rsplit(" ", 1)[0].rstrip(",;:") + "…"
            post = f"{title}\n\n{hook}{tail}"
        while tags and len(post + tagline) > 280:   # drop hashtags (last first) rather than go over the limit
            tags = tags[:-1]
            tagline = ("\n\n" + " ".join(tags)) if tags else ""
        post += tagline
        img = f"static/{a['image']}" if a.get("image") else "none for this article (the link preview card will show the site banner)"
        kit = (f"RELEASE KIT: {title}\n"
               f"Order: 1) push the site and open {link} to confirm it is live; "
               f"2) post on X; 3) publish the Buttondown email ({a['date']}-{a['slug']}.md).\n"
               f"Only link pages that are already live.\n\n"
               f"=== X POST ({len(post)}/280 chars) ===\n{post}\n\n"
               f"Attach image: {img}\n\n"
               f"=== FIRST REPLY ===\nFull study: {link}\n"
               f"Free email list (new studies + the model's record): {base}/\n")
        (out / f"x-{a['date']}-{a['slug']}.txt").write_text(kit, encoding="utf-8")


NAV = [("", "Home"), ("model/", "Market model"), ("research/", "Research"), ("about/", "About")]


def page(title, body, path, desc=None, og_image=None, extra_head=""):
    desc = desc or CFG["description"]
    canon = CFG["base_url"].rstrip("/") + "/" + path
    nav = "".join(f'<a href="{u(p)}"{" class=on" if path.startswith(p) and (p or path == "") else ""}>{n}</a>' for p, n in NAV)
    og_image = og_image or "static/" + CFG.get("hero_image", "img/hero_natoma.jpg")
    og = (f'<meta property="og:image" content="{CFG["base_url"].rstrip("/")}/{og_image}">'
          f'<meta name="twitter:card" content="summary_large_image">')
    full_title = f"{title} | {CFG['name']}" if title != CFG["name"] else title
    return f"""<!doctype html>
<html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{html.escape(full_title)}</title>
<meta name="description" content="{html.escape(desc)}">
<meta name="author" content="{html.escape(CFG.get('author', CFG['name']))}">
<link rel="canonical" href="{canon}">
<meta property="og:title" content="{html.escape(title)}"><meta property="og:description" content="{html.escape(desc)}">
<meta property="og:type" content="website"><meta property="og:url" content="{canon}">{og}
<link rel="alternate" type="application/rss+xml" title="{html.escape(CFG['name'])}" href="{u('feed.xml')}">
<link rel="icon" href="{u('static/favicon.svg')}" type="image/svg+xml">
<link rel="stylesheet" href="{u('static/style.css')}">
{ads_head()}{extra_head}
</head><body>
<header class="top"><div class="wrap"><a class="brand" href="{u()}"><svg class="mark" viewBox="0 0 28 20" aria-hidden="true"><path d="M1 13 C6 13 8 7 13 7 S19 12 27 6" /><path class="m2" d="M1 18 C7 18 10 14 15 14 S21 17 27 13"/></svg>{html.escape(CFG['name'])}</a><nav>{nav}</nav></div></header>
<main class="wrap">{body}</main>
<footer class="foot"><div class="wrap">
<p>{html.escape(CFG['name'])} publishes research and a rules-based model's record for education. Nothing here is investment advice or a recommendation to buy or sell any security. Backtested results are hypothetical. <a href="{u('disclaimer/')}">Full disclaimer</a> · <a href="{u('privacy/')}">Privacy</a> · <a href="{u('feed.xml')}">RSS</a></p>
<p>© {CFG['year']} {html.escape(CFG.get('author', CFG['name']))} · {html.escape(CFG['name'])}</p>
</div></footer>
</body></html>
"""


def fmt_date(d):
    x = datetime.strptime(d, "%Y-%m-%d")  # no %-d: it fails on Windows
    return f"{x:%b} {x.day}, {x.year}"


def card(a):
    tags = "".join(f'<span class="tag">{html.escape(t)}</span>' for t in a["tags"])
    img = f'<img src="{u("static/" + a["image"])}" alt="" loading="lazy">' if a.get("image") else ""
    return (f'<a class="card{"" if img else " noimg"}" href="{u("research/" + a["slug"] + "/")}">{img}<div><div class="meta">{fmt_date(a["date"])} {tags}</div>'
            f'<h3>{html.escape(a["title"])}</h3><p>{html.escape(a["summary"])}</p></div></a>')


def write(rel, text):
    p = OUT / rel
    p.parent.mkdir(parents=True, exist_ok=True)
    p.write_text(text, encoding="utf-8")


def main():
    if OUT.exists():
        shutil.rmtree(OUT)
    OUT.mkdir()
    shutil.copytree(HERE / "static", OUT / "static")

    arts = []
    for f in sorted((HERE / "content" / "articles").glob("*.html")):
        meta, body = front(f.read_text(encoding="utf-8"))
        meta["slug"], meta["body"] = f.stem, body
        meta.setdefault("tags", [])
        arts.append(meta)
    arts.sort(key=lambda a: a["date"], reverse=True)

    # articles
    for a in arts:
        body = a["body"].replace("<!-- ad -->", ad_slot())
        tags = "".join(f'<span class="tag">{html.escape(t)}</span>' for t in a["tags"])
        others = [x for x in arts if x is not a][:3]
        more = "".join(card(x) for x in others)
        b = (f'<article class="post"><div class="meta">By {html.escape(CFG.get("author", CFG["name"]))} · {fmt_date(a["date"])} {tags}</div><h1>{html.escape(a["title"])}</h1>'
             f'<p class="lede">{html.escape(a["summary"])}</p>{body}'
             f'{subscribe_box()}{author_box()}<p class="note">Research for education only, not investment advice. Historical and backtested results are hypothetical and do not predict future results.</p></article>'
             f'<section><h2>More research</h2><div class="cards">{more}</div></section>')
        write(f"research/{a['slug']}/index.html", page(a["title"], b, f"research/{a['slug']}/", a["summary"], "static/" + a["image"] if a.get("image") else None))

    # research index
    groups = {}
    for a in arts:
        for t in a["tags"][:1] or ["Other"]:
            groups.setdefault(t, []).append(a)
    b = '<h1>Research</h1><p class="lede">Each study states its rules before the data is looked at, reports what failed as well as what worked, and gives sample sizes.</p>'
    b += f'<div class="cards">{"".join(card(a) for a in arts)}</div>'
    write("research/index.html", page("Research", b, "research/"))

    # model page
    meta, body = front((HERE / "content" / "model.html").read_text(encoding="utf-8"))
    repo, br = CFG["calls_repo"], CFG["calls_branch"]
    js = (f'<script>window.CALLS={{repo:{json.dumps(repo)},branch:{json.dumps(br)}}};</script>'
          f'<script src="{u("static/model.js")}" defer></script><script src="{u("static/record.js")}" defer></script>')
    body = body.replace("{{REPO}}", html.escape(repo)) + subscribe_box()
    write("model/index.html", page(meta["title"], body, "model/", meta.get("summary"), extra_head=js))

    # plain pages
    for f in sorted((HERE / "content" / "pages").glob("*.html")):
        meta, body = front(f.read_text(encoding="utf-8"))
        body = body.replace("{{NAME}}", html.escape(CFG["name"])).replace("{{AUTHOR}}", html.escape(CFG.get("author", CFG["name"]))).replace("{{LINKEDIN}}", html.escape(CFG.get("linkedin", ""))).replace("{{CONTACT}}", contact_html())
        write(f"{f.stem}/index.html", page(meta["title"], body, f"{f.stem}/", meta.get("summary")))

    # home
    latest = "".join(card(a) for a in arts[:4])
    hero_img = CFG.get("hero_image", "img/hero_natoma.jpg")
    credit = CFG.get("hero_credit", "")
    credit_html = '<div class="credit">' + credit + '</div>' if credit else ""
    home = f"""
<section class="hero-photo" style="background-image:linear-gradient(90deg,rgba(10,22,34,.78) 0%,rgba(10,22,34,.55) 45%,rgba(10,22,34,.08) 100%),url('{u("static/" + hero_img)}')">
<div class="hero-in"><div class="kicker">{html.escape(CFG['name'])}</div><h1>{html.escape(CFG['tagline'])}</h1>
<p>One rules-based call after every close, logged publicly and timestamped. Plus tested studies on volatility, central banks, money, energy and breadth.</p></div>
{credit_html}</section>
<section class="hero">
<div class="callbox" id="callbox"><div class="lbl">Latest model call</div><div id="cb-call" class="big">loading…</div><div id="cb-sub" class="sub"></div><div id="cb-streak" class="streak"></div>
<a href="{u('model/')}">How the model works and the full record →</a></div></section>
<section><h2>The model vs the S&amp;P 500</h2><div id="record" class="record"><p class="meta">Loading the record…</p></div></section>
<section><h2>Latest research</h2><div class="cards">{latest}</div><p><a href="{u('research/')}">All research →</a></p></section>
{subscribe_box()}{author_box()}
"""
    js_home = (f'<script>window.CALLS={{repo:{json.dumps(repo)},branch:{json.dumps(br)},mini:true}};</script>'
               f'<script src="{u("static/model.js")}" defer></script><script src="{u("static/record.js")}" defer></script>')
    write("index.html", page(CFG["name"], home, "", extra_head=js_home))

    # 404
    write("404.html", page("Not found", f'<h1>Page not found</h1><p><a href="{u()}">Back to the home page</a></p>', "404.html"))

    # feed, sitemap, robots, ads.txt, .nojekyll
    base = CFG["base_url"].rstrip("/")
    items = "".join(
        f"<item><title>{html.escape(a['title'])}</title><link>{base}/research/{a['slug']}/</link><guid>{base}/research/{a['slug']}/</guid>"
        f"<pubDate>{datetime.strptime(a['date'], '%Y-%m-%d').strftime('%a, %d %b %Y 00:00:00 +0000')}</pubDate>"
        f"<description>{html.escape(a['summary'])}</description></item>" for a in arts)
    write("feed.xml", f'<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>{html.escape(CFG["name"])}</title>'
                      f'<link>{base}/</link><description>{html.escape(CFG["description"])}</description>{items}</channel></rss>')
    urls = ["", "model/", "research/", "about/", "disclaimer/", "privacy/"] + [f"research/{a['slug']}/" for a in arts]
    write("sitemap.xml", '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'
          + "".join(f"<url><loc>{base}/{p}</loc><lastmod>{date.today()}</lastmod></url>" for p in urls) + "</urlset>")
    write("robots.txt", f"User-agent: *\nAllow: /\nSitemap: {base}/sitemap.xml\n")
    c = CFG.get("adsense_client", "").strip()
    if c:  # AdSense needs ads.txt at the domain root (custom domain), publisher id without the "ca-" prefix
        write("ads.txt", f"google.com, {c.replace('ca-', '')}, DIRECT, f08c47fec0942fa0\n")
    write(".nojekyll", "")
    host = urlparse(CFG["base_url"]).hostname or ""
    if host and not host.endswith("github.io") and "YOUR-" not in host:
        write("CNAME", host + "\n")  # GitHub Pages custom domain
    newsletter_files(arts)
    print(f"built {len(arts)} articles into {OUT}")


if __name__ == "__main__":
    main()
