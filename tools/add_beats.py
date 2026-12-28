#!/usr/bin/env python3
"""Add beats to the store.

Usage:
  python3 tools/add_beats.py --src "/path/to/folder/with/finished/beats"
  python3 tools/add_beats.py --src ~/Google\\ Drive/RMTB/New\\ beats --genre Trap --price 299

For every new .mp3/.wav in --src it:
  1. cuts a 30 second preview (128 kbps mp3) into previews/
  2. detects BPM and key (check them, detection is not perfect)
  3. adds an entry to beats.json

The full file is NEVER copied into the repo. Only the 30 second preview is public.
Then commit and push (git add beats.json previews && git commit && git push).

Needs: ffmpeg, and `pip install librosa` for BPM/key detection.
Override per run: --bpm 94 --key Am (only sensible with a single file).
"""
import argparse, json, re, subprocess, sys, unicodedata
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
COVERS = ['art-earth', 'art-dusk', 'art-orbit', 'art-bloom', 'art-frame', 'art-sand',
          'art-violet', 'art-blue', 'art-night', 'art-rose', 'art-forest', 'art-cream']
PITCH = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']

def slugify(s):
    s = unicodedata.normalize('NFKD', s).encode('ascii', 'ignore').decode()
    return re.sub(r'[^a-z0-9]+', '-', s.lower()).strip('-') or 'beat'

def clean_title(stem):
    t = re.sub(r'\(\s*\d+\s*BPM[^)]*\)', '', stem, flags=re.I)
    t = re.sub(r'\bkey[_ :]*[A-G][#b]?m?\b', '', t, flags=re.I)
    return re.sub(r'\s+', ' ', t).strip(' -_')

def bpm_from_name(stem):
    m = re.search(r'(\d{2,3})\s*BPM', stem, re.I)
    return int(m.group(1)) if m else None

def analyse(path):
    try:
        import librosa, numpy as np
    except ImportError:
        return None, None
    y, sr = librosa.load(str(path), sr=22050, mono=True, duration=90)
    tf = getattr(librosa.feature, 'tempo', None) or getattr(getattr(librosa.feature, 'rhythm', None), 'tempo', None) or librosa.beat.tempo
    tempo = tf(y=y, sr=sr)
    bpm = int(round(float(tempo[0] if hasattr(tempo, '__len__') else tempo)))
    chroma = librosa.feature.chroma_cqt(y=librosa.effects.harmonic(y), sr=sr).mean(axis=1)
    major = np.array([6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88])
    minor = np.array([6.33, 2.68, 3.52, 5.38, 2.60, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17])
    best, name = -2, None
    for i in range(12):
        for prof, suffix in ((major, ''), (minor, 'm')):
            c = np.corrcoef(chroma, np.roll(prof, i))[0, 1]
            if c > best:
                best, name = c, PITCH[i] + suffix
    return bpm, name

def make_preview(src, dst, seconds=30):
    dur = float(subprocess.check_output(
        ['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', str(src)]).decode().strip())
    start = 0 if dur <= seconds + 5 else min(dur * 0.12, dur - seconds - 1)
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-ss', f'{start:.2f}', '-t', str(seconds), '-i', str(src),
                    '-af', f'afade=t=in:d=0.4,afade=t=out:st={seconds - 1.2}:d=1.2',
                    '-ac', '2', '-ar', '44100', '-b:a', '128k', str(dst)], check=True)
    return dur

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--src', required=True, help='folder with finished beats (mp3/wav)')
    ap.add_argument('--genre', default='Hip-hop')
    ap.add_argument('--mood', default='')
    ap.add_argument('--price', type=int, default=299, help='starting price in SEK')
    ap.add_argument('--bpm', type=int)
    ap.add_argument('--key')
    ap.add_argument('--no-detect', action='store_true')
    a = ap.parse_args()

    src = Path(a.src).expanduser()
    files = sorted(p for p in src.iterdir() if p.suffix.lower() in ('.mp3', '.wav') and not p.name.startswith('.'))
    if not files:
        sys.exit(f'No mp3/wav files in {src}')
    db_path = ROOT / 'beats.json'
    beats = json.loads(db_path.read_text(encoding='utf-8')) if db_path.exists() else []
    known = {b['id'] for b in beats}
    (ROOT / 'previews').mkdir(exist_ok=True)
    added = 0
    for f in files:
        title = clean_title(f.stem)
        bid = slugify(title)
        if bid in known:
            print(f'skip   {title} (already in beats.json)')
            continue
        dst = ROOT / 'previews' / f'{bid}.mp3'
        make_preview(f, dst)
        bpm, key = bpm_from_name(f.stem), None
        if not a.no_detect:
            d_bpm, key = analyse(f)
            bpm = bpm or d_bpm
        bpm, key = a.bpm or bpm, a.key or key
        beats.insert(0, {'id': bid, 'title': title, 'bpm': bpm, 'key': key, 'genre': a.genre, 'mood': a.mood,
                         'price': a.price, 'plays': '0', 'cover': COVERS[len(beats) % len(COVERS)],
                         'label': 'NEW', 'featured': True, 'audioUrl': f'previews/{bid}.mp3'})
        added += 1
        print(f'added  {title}  |  {bpm} BPM  |  {key}  |  previews/{bid}.mp3')
    for b in beats[added:]:
        if b.get('label') == 'NEW':
            b['label'] = ''
    db_path.write_text(json.dumps(beats, indent=2, ensure_ascii=False) + '\n', encoding='utf-8')
    print(f'\n{added} new, {len(beats)} total. Check bpm/key in beats.json, then: git add beats.json previews && git commit -m "Add beats" && git push')

if __name__ == '__main__':
    main()
