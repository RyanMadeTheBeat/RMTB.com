# RYAN MADE THE BEAT — starter storefront

A responsive, dependency-free visual storefront prototype. Open `index.html` in a browser.

## Design decisions
- Dark editorial layout, cobalt-blue accents, broad geometric typography (Space Grotesk + DM Sans).
- Full brand name as the wordmark; no RMTB-only logo.
- One reserved hero-photo area for Ryan's original cloud-background portrait. The photo itself is intentionally not fabricated or replaced.
- Subtle leather-like material treatment only in one lower panel, built with CSS texture rather than stock imagery.
- Beat rows are typographic and graphic, avoiding extra AI-generated imagery.

## Current limitations
This is a front-end design prototype only. Beat previews are UI interactions, not real audio playback. Cart buttons are visual demo interactions. No checkout, Swish, database, authentication, admin, or downloads are connected yet.

## Circle of Fifths / Chord Finder
The homepage now includes an interactive Circle of Fifths. Artists can select a major or relative minor key, see its diatonic triads, choose an emotional / uplifting / dark direction, and copy a suggested chord progression. This is a front-end educational starting point, not a composition engine or audio playback feature.

### Circle of Fifths sound lab
The Circle of Fifths now includes original Web Audio instrument sketches: bright bell/pluck, wide festival-style lead, deep bass, piano and plucked guitar. Choose a preset to audition the current chord, then play the full progression. Audio is synthesized in the browser (no external samples); the lead is a broad melodic progressive-house direction rather than a recreation of any specific artist's sound. A user gesture is required before audio can play.

### Sound Lab update
- Chord tiles are now playable: clicking a chord auditions it immediately.
- Added PLAY CHORD / SINGLE NOTE audition modes.
- Reworked browser-native synth patches: metallic FM-style bell partials with rhythmic delay, detuned multi-oscillator festival lead, tighter sub bass, and separate piano/guitar-style plucks.
- Fixed chord tile and instrument control dimensions to prevent layout jumping while selecting keys or chords.

Note: these are synthesized original browser patches, not commercial instrument samples or exact artist sound-alikes. For a truly close, polished acoustic/electronic tone, the next stage is integrating licensed multisamples or professionally designed preset/sample assets.


### Instant audition
Selecting a key or mood now immediately plays the suggested progression. Selecting an instrument replays the progression with that sound. Individual chord buttons audition instantly. The former Play Sound action is no longer required; a Stop control appears only while the progression is playing.
