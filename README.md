# Ryan Made The Beat

Static beat store (HTML, CSS, vanilla JS). Hosted on GitHub Pages.

## Add new beats

Log in at `studio.html`, open Beat library and drop a folder or several songs (or press ADD ONE BEAT). BPM and key come from the file name (`Name 140bpm F#m.wav`). A missing BPM is guessed from the sound; a missing key is typed in. The browser cuts a 30 second preview (128 kbps mp3) and uploads only that. Full songs never leave the computer. Beats are stored in the `beats` table in Supabase and show in the order set in the Studio.

The files in `previews/` are used by the first two beats.

## Not connected yet

- Payment (Swish), delivery of full files, accounts.

## Languages

English is written in the pages and scripts. The Swedish for each text is in `lang.js`, so change both. First-time visitors get Swedish if their browser is in Swedish or their device is on Swedish time, otherwise English. Link straight to a language with `book.html?lang=sv` or `beats.html?lang=en`.

## Studio and database

Log in at `studio.html`. Beats, website texts, news, images, covers and bookings are stored in Supabase and go live when saved. The database structure is in `supabase/migrations`; apply changes with `supabase db push`. `cloud.js` holds the project address and the publishable key, which may be public. Never put the secret key in this project.

## Beat links and search

Every beat has its own page, `beat.html?b=<id>`, with a share button. `python3 tools/build_pages.py` also refreshes `sitemap.xml` with every live beat; run it after adding beats.
