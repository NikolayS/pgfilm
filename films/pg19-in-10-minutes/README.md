# Postgres 19 in 10 minutes

![Postgres 19 in 10 minutes](assets/thumbnail.png)

A 9:55, 1080p60 explainer covering Postgres 19 (`REL_19_0`, released November 19, 2026). It walks through native `REPACK (CONCURRENTLY)`, autovacuum priority scoring, query plan advice, replication improvements (`FOR ALL SEQUENCES`, `EXCEPT`, `WAIT FOR LSN`), `INSERT ... ON CONFLICT DO SELECT`, three classic traps that are finally gone, observability (including ASH/AAS), and five breaking-change groups to check before an upgrade.

Every SQL statement, GUC, system view column, and wait-event name was checked against the `REL_19_0` git tag in `postgres.git`.

## How it is made

- **Narration (`src/record_realtime_v8_calm.py`, `src/build_v8_audio.py`)**: 10 conversational turns recorded with OpenAI `gpt-realtime-2.1` (`cedar`) at natural `1.00×` speed with no pause-crushing and a 1.2s Frame 0 cover hold. Word-level alignment produces `src/audio/slides.json` (26 scenes) and `review/pg19-in-10-minutes.srt` (261 cues).
- **Visuals (`src/web/`, `src/render_v8.mjs`)**: 1920×1080 @ 60fps HTML/SVG/CSS + GSAP engine driven by a deterministic clock (`window.setTime(t)`). Playwright launches parallel Chrome workers with adaptive shutter-angle motion blur (`--subframes=4`) and pipes raw frames to `ffmpeg`.
- **Sound design & mix (`src/gen_sfx.py`, `src/gen_music.py`, `src/mix.py`)**: ElevenLabs dry SFX and instrumental music bed, synced to `src/audio/sfx_events.json` (254 events), sidechain-ducked under narration, and mastered to `-14.0 LUFS / -2.0 dBTP`.
- **Screenshots (`src/capture_real_shots.mjs`, `src/web/shots/`)**: Real captures of Postgres 19 docs, PostgresFM episodes, blog posts (Haki Benita, Lukas Eder), and `gaps.wait.events`.

## Build

Requirements: Node 20+, system Chrome, Python 3, `ffmpeg`.

```bash
npm install
cd src

# Preview probe frames for specific scenes
node render_v8.mjs --probe --scenes=s00,s02,s15

# Render thumbnail (1280x720)
node render_v8.mjs --thumb

# Export SFX cue map from the scene timeline
node render_v8.mjs --sfx

# Render 1080p60 silent video (parallel Chrome workers + adaptive motion blur)
node render_v8.mjs --video --workers=8 --fps=60 --subframes=4 --shutter=0.5

# Mix narration + SFX + ducked music bed -> audio/mix_final.wav (-14 LUFS / -2 dBTP)
python3 mix.py
```

To re-record narration or regenerate SFX/music from scratch, set `OPENAI_API_KEY` and `ELEVENLABS_API_KEY`, then run `record_realtime_v8_calm.py`, `build_v8_audio.py`, `gen_sfx.py`, and `gen_music.py`.

## Design & verification notes

See [`docs/explainer-playbook.md`](../../docs/explainer-playbook.md) for the reusable production rules we extracted from building this film.
