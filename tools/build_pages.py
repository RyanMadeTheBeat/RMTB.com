#!/usr/bin/env python3
"""Build the site pages from src/.

Edit the shared header/footer in src/top.html and src/bottom.html, and each page's
content in src/pages/. Then run:  python3 tools/build_pages.py
It writes index.html, beats.html, plugins.html, artists.html, news.html, about.html, book.html, collab.html, beat.html and studio.html,
and sitemap.xml with every live beat. Run it again after adding beats to refresh the sitemap.
"""
from pathlib import Path
import json, re, urllib.request, urllib.parse
ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / 'src'
BASE = 'https://ryanmadethebeat.github.io/RMTB.com/'  # change when the domain is live
PAGES = {
    'home':    ('index.html',   'home',    'Puzzle Entertainment | Beats, studio and production',
                'Beats, studio time and full production from Kungälv, Sweden. Preview every beat for free and choose a license.'),
    'library': ('beats.html',   'library', 'Beats | Puzzle Entertainment',
                'Listen to every beat for free and choose a license for your release.'),
    'beat':    ('beat.html',    None,      'Beat | Puzzle Entertainment',
                'Listen to this beat and choose a license for your release.'),
    'plugins': ('plugins.html', 'plugins', 'Plugins | Puzzle Entertainment',
                'A synth with 529 sounds, a guitar amp, a vocal compressor and a compressor in four bands. Made by Puzzle Entertainment.'),
    'artists': ('artists.html', 'artists', 'Artists | Puzzle Entertainment',
                'Artists who make their music at Puzzle Entertainment in Kungälv. Listen to their songs.'),
    'news':    ('news.html',    'news',    'News | Puzzle Entertainment',
                'New beats, sessions and updates from the studio.'),
    'about':   ('about.html',   'about',   'About | Puzzle Entertainment',
                'What Puzzle Entertainment is and who we are.'),
    'book':    ('book.html',    'book',    'Studio session in Kungälv | Puzzle Entertainment',
                'Book a studio session in Kungälv, near Gothenburg, or start a full production.'),
    'collab':  ('collab.html',  'collab',  'Work with us | Puzzle Entertainment',
                'Collaborate with Puzzle Entertainment in Kungälv: artists, producers, musicians and creators who want to help each other.'),
    'studio':  ('studio.html',  None,      'Studio | Puzzle Entertainment',
                'Owner panel for Puzzle Entertainment.'),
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
            {'@type': 'WebSite', '@id': BASE + '#site', 'url': BASE, 'name': 'Puzzle Entertainment', 'inLanguage': ['en', 'sv']},
            {'@type': 'Organization', '@id': BASE + '#puzzle', 'name': 'Puzzle Entertainment', 'url': BASE,
             'logo': BASE + 'assets/brand/puzzle-icon.png', 'member': [{'@type': 'Person', 'name': 'Ryan', 'alternateName': 'Ryan Made The Beat', 'jobTitle': 'Producer and developer'}, {'@type': 'Person', 'name': 'Kenny Hamlin', 'jobTitle': 'Producer and drummer'}],
             'address': {'@type': 'PostalAddress', 'addressLocality': 'Kungälv', 'addressCountry': 'SE'}}]}, ensure_ascii=False) + '</script>\n'
    h = h.replace('  <script src="lang.js', extra + '  <script src="lang.js')
    foot = bottom.replace('{{SCRIPTS}}', {'studio': '<script src="book.js?v=7"></script>\n  <script src="beatadmin.js?v=9"></script>\n  <script src="beatbatch.js?v=3"></script>\n  <script src="words.js?v=4"></script>\n  <script src="chat.js?v=1"></script>\n  <script src="artistadmin.js?v=2"></script>\n  <script src="covermaker.js?v=2"></script>\n  <script src="studio.js?v=9"></script>\n  ', 'book': '<script src="book.js?v=7"></script>\n  <script src="edit.js?v=16"></script>\n  '}.get(key, '<script src="edit.js?v=16"></script>\n  '))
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
    ask = urllib.request.Request(url + '/rest/v1/site_content?select=data&page=eq.artist-list', headers={'apikey': key})
    artists = [a['id'] for row in json.load(urllib.request.urlopen(ask, timeout=8)) for a in row['data'].get('list', [])]
    paths = ['', 'beats.html', 'plugins.html'] + (['artists.html'] if artists else []) + ['artists.html?a=' + urllib.parse.quote(i) for i in artists] + ['news.html', 'about.html', 'book.html', 'collab.html'] + ['beat.html?b=' + urllib.parse.quote(i) for i in beats]
    (ROOT / 'sitemap.xml').write_text('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n' + ''.join(map(entry, paths)) + '</urlset>\n', encoding='utf-8')
    print('wrote sitemap.xml with', len(beats), 'beats')
except OSError as e:
    print('sitemap.xml kept as it was, the store could not be reached:', e)
(ROOT / 'robots.txt').write_text(f'User-agent: *\nAllow: /\nSitemap: {BASE}sitemap.xml\n', encoding='utf-8')
