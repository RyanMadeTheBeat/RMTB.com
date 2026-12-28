# Ryan Made The Beat

Static beat store (HTML, CSS, vanilla JS). Hosted on GitHub Pages.

## Add new beats

1. Put the finished full beats (mp3 or wav) in any folder, for example a Google Drive folder synced to your Mac.
2. Run:

       pip install librosa
       python3 tools/add_beats.py --src "/path/to/folder" --genre Hip-hop --price 299

3. Open `beats.json` and check BPM and key (auto-detected). Change title, genre, price or mood if needed.
4. Publish:

       git add beats.json previews
       git commit -m "Add beats"
       git push

Only the 30 second preview goes into the repo (`previews/`). Full files stay on your computer.

## Not connected yet

- Payment (Swish), delivery of full files, accounts.
- Beats are added with `tools/add_beats.py`, not in the Studio.

## Languages

English is written in the pages and scripts. The Swedish for each text is in `lang.js`, so change both. First-time visitors get Swedish if their browser is in Swedish or their device is on Swedish time, otherwise English. Link straight to a language with `book.html?lang=sv` or `beats.html?lang=en`.

## Studio and database

Log in at `studio.html`. Website texts, news, images, covers and bookings are stored in Supabase and go live when saved. The database structure is in `supabase/migrations`; apply changes with `supabase db push`. `cloud.js` holds the project address and the publishable key, which may be public. Never put the secret key in this project.
