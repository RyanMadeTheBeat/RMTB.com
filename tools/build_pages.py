#!/usr/bin/env python3
"""Build the site pages from src/.

Edit the shared header/footer in src/top.html and src/bottom.html, and each page's
content in src/pages/. Then run:  python3 tools/build_pages.py
It writes index.html, beats.html, news.html, about.html, book.html and studio.html.
"""
from pathlib import Path
ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / 'src'
BASE = 'https://ryanmadethebeat.github.io/RMTB.com/'  # change when the domain is live
PAGES = {
    'home':    ('index.html',   'home',    'Ryan Made The Beat | Beats for your next song',
                'Trap, hip-hop and pop beats by Ryan. Preview instrumentals, compare licenses and find the sound for your next song.'),
    'library': ('beats.html',   'library', 'Beats | Ryan Made The Beat',
                'Listen to every beat for free and choose a license for your release.'),
    'news':    ('news.html',    'news',    'News | Ryan Made The Beat',
                'New beats, sessions and updates from the studio.'),
    'about':   ('about.html',   'about',   'About | Ryan Made The Beat',
                'Meet Ryan, the producer behind Ryan Made The Beat.'),
    'book':    ('book.html',    'book',    'Book a session | Ryan Made The Beat',
                'Book a studio session or start a project with Ryan.'),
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
    foot = bottom.replace('{{SCRIPTS}}', {'studio': '<script src="book.js?v=5"></script>\n  <script src="beatadmin.js?v=5"></script>\n  <script src="beatbatch.js?v=2"></script>\n  <script src="words.js?v=1"></script>\n  <script src="studio.js?v=3"></script>\n  ', 'book': '<script src="book.js?v=5"></script>\n  <script src="edit.js?v=6"></script>\n  '}.get(key, '<script src="edit.js?v=6"></script>\n  '))
    html = f'{h}<body data-page="{key}">\n{t}  <main>\n{page}  </main>\n{foot}'
    (ROOT / out).write_text(html, encoding='utf-8')
    print('wrote', out)
