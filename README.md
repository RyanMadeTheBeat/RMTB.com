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
- Studio, News and cover art save to this browser only (localStorage). Real publishing goes through `beats.json` for now.

## Languages

English is written in the pages and scripts. The Swedish for each text is in `lang.js`, so change both. First-time visitors get Swedish if their browser is in Swedish or their device is on Swedish time, otherwise English. Link straight to a language with `book.html?lang=sv` or `beats.html?lang=en`.

## Studio calendar

`availability.json` holds the weekly times and booked times shown on `book.html`. Edit it under Studio, Bookings, download the file, replace the one here and push. Booking requests arrive by email.
