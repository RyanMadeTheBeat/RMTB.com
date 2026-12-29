#!/usr/bin/env python3
"""Build the site pages from src/.

Edit the shared header/footer in src/top.html and src/bottom.html, and each page's
content in src/pages/. Then run:  python3 tools/build_pages.py
It writes index.html, beats.html, news.html, about.html, book.html, beat.html and studio.html,
and sitemap.xml with every live beat. Run it again after adding beats to refresh the sitemap.
"""
from pathlib import Path
import json, re, urllib.request, urllib.parse
ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / 'src'
BASE = 'https://ryanmadethebeat.github.io/RMTB.com/'  # change when the domain is live
PAGES = {
    'home':    ('index.html',   'home',    'Ryan Made The Beat | Beats for your next song',
                'Trap, hip-hop and pop beats by Ryan. Preview instrumentals, compare licenses and find the sound for your next song.'),
    'library': ('beats.html',   'library', 'Beats | Ryan Made The Beat',
                'Listen to every beat for free and choose a license for your release.'),
    'beat':    ('beat.html',    None,      'Beat | Ryan Made The Beat',
                'Listen to this beat and choose a license for your release.'),
    'news':    ('news.html',    'news',    'News | Ryan Made The Beat',
                'New beats, sessions and updates from the studio.'),
    'about':   ('about.html',   'about',   'About | Ryan Made The Beat',
                'Meet Ryan, the producer behind Ryan Made The Beat.'),
    'book':    ('book.html',    'book',    'Studio session in Kungälv | Ryan Made The Beat',
                'Book a studio session with producer Ryan in Kungälv, near Gothenburg, or start a full production.'),
    'studio':  ('studio.html',  None,      'Studio | Ryan Made The Beat',
                'Owner panel for Ryan Made The Beat.'),
}
head = (SRC / 'head.html').read_text(encoding='utf-8')
top = (SRC / 'top.html').read_text(encoding='utf-8')
bottom = (SRC / 'bottom.html').read_text(encoding='utf-8')

for key, (out, active, title, desc) in PAGES.items():
    page = (SRC / 'pages' / f'{key}.html').read_text(encoding='utf-8')
    t = top
    if active:
        t = t.replace(f'class="nav-link" href="{out}"', f'class="nav-link active" href="{out}" aria-current="page"')
    h = head.replace('{{TITLE}}', title).replace('{{DESC}}', desc).replace('{{BASE}}', BASE).replace('{{FILE}}', '' if out == 'index.html' else out)
    extra = ''
    if key == 'studio':
        extra = '  <meta name="robots" content="noindex" />\n'
    if key == 'home':
        extra = '  <script type="application/ld+json">' + json.dumps({'@context': 'https://schema.org', '@graph': [
            {'@type': 'WebSite', '@id': BASE + '#site', 'url': BASE, 'name': 'Ryan Made The Beat', 'inLanguage': ['en', 'sv']},
            {'@type': 'Person', '@id': BASE + '#ryan', 'name': 'Ryan Made The Beat', 'url': BASE, 'jobTitle': 'Music producer, guitarist and songwriter',
             'image': BASE + 'assets/brand/share-portrait.jpg',
             'address': {'@type': 'PostalAddress', 'addressLocality': 'Kungälv', 'addressCountry': 'SE'}}]}, ensure_ascii=False) + '</script>\n'
    h = h.replace('  <script src="lang.js', extra + '  <script src="lang.js')
    foot = bottom.replace('{{SCRIPTS}}', {'studio': '<script src="book.js?v=5"></script>\n  <script src="beatadmin.js?v=6"></script>\n  <script src="beatbatch.js?v=2"></script>\n  <script src="words.js?v=3"></script>\n  <script src="studio.js?v=4"></script>\n  ', 'book': '<script src="book.js?v=5"></script>\n  <script src="edit.js?v=10"></script>\n  '}.get(key, '<script src="edit.js?v=10"></script>\n  '))
    html = f'{h}<body data-page="{key}">\n{t}  <main>\n{page}  </main>\n{foot}'
    (ROOT / out).write_text(html, encoding='utf-8')
    print('wrote', out)

# Sitemap: every page in both languages, and every beat visitors can see right now.
def entry(path):
    en = BASE + path
    sv = en + ('&' if '?' in path else '?') + 'lang=sv'
    x = lambda u: u.replace('&', '&amp;')
    links = ''.join(f'<xhtml:link rel="alternate" hreflang="{l}" href="{x(u)}"/>' for l, u in (('en', en), ('sv', sv), ('x-default', en)))
    return ''.join(f'<url><loc>{x(u)}</loc>{links}</url>\n' for u in (en, sv))

try:
    cloud = (ROOT / 'cloud.js').read_text(encoding='utf-8')
    url, key = re.search(r"url:'([^']+)',key:'([^']+)'", cloud).groups()
    ask = urllib.request.Request(url + '/rest/v1/beats?select=id&status=eq.live&order=position', headers={'apikey': key})
    beats = [b['id'] for b in json.load(urllib.request.urlopen(ask, timeout=8))]
    paths = ['', 'beats.html', 'news.html', 'about.html', 'book.html'] + ['beat.html?b=' + urllib.parse.quote(i) for i in beats]
    (ROOT / 'sitemap.xml').write_text('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n' + ''.join(map(entry, paths)) + '</urlset>\n', encoding='utf-8')
    print('wrote sitemap.xml with', len(beats), 'beats')
except OSError as e:
    print('sitemap.xml kept as it was, the store could not be reached:', e)
(ROOT / 'robots.txt').write_text(f'User-agent: *\nAllow: /\nSitemap: {BASE}sitemap.xml\n', encoding='utf-8')
