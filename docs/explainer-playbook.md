# Explainer video playbook

This playbook captures the production pipeline and lessons learned from building `films/pg19-in-10-minutes` (17 full cuts, 7 visual style pilots, and 3 voice casting rounds). Start here on the next explainer so the first cut lands at v8 quality instead of burning a week rediscovering these rules.

## 1. Voice & pacing

- **Use conversational realtime audio, not flat TTS.** Record in multi-turn conversational sessions with OpenAI `gpt-realtime-2.1` (`cedar`) in a calm podcast-mic register (see `films/pg19-in-10-minutes/src/record_realtime_v8_calm.py`). Standard one-shot TTS sounds robotic over a 10-minute technical script.
- **Keep natural speed (`1.00×`) and breathing pauses.** Earlier cuts sped up audio (`1.05×`) and crushed pauses above `0.36s`; the video felt rushed and tiring. Leaving `TEMPO = 1.00` with zero pause-crushing made the biggest difference in watchability.
- **Add a `1.2s` Frame 0 cover hold.** Start the audio timeline with a short silent lead-in so Frame 0 displays a clean, opaque cover image on X, Telegram, and YouTube embeds when autoplay is off.
- **Align scenes to words, not arbitrary timestamps.** Run word-level alignment to generate `slides.json` and `.srt` from the same timing table. When a single turn is re-recorded, re-running `build_v8_audio.py` shifts every downstream scene automatically.

## 2. Visual engine & rendering

- **HTML/SVG/CSS + GSAP beats hand-coded canvas for UI-heavy explainers.** Typography, SQL syntax highlighting, glass cards, real doc screenshots, and charts are much faster to iterate on in DOM/SVG than in raw Canvas 2D.
- **Drive every animation from a deterministic clock.** Expose `window.setTime(t)` so Playwright can jump to any frame (`--probe --scenes=s00,s04`) in milliseconds and render exact 60fps frames without wall-clock drift.
- **Render in parallel segments with adaptive shutter motion blur.** `render_v8.mjs` splits the timeline across 8 headless Chrome workers and averages 4 subframes during fast camera moves or transitions (`--subframes=4 --shutter=0.5`).
- **Patch single segments instead of re-rendering the whole film.** Keep segment files (`seg00.mp4`..`seg07.mp4`). A late fix in the final minute only requires re-rendering one segment (~69s) and re-concatenating with `ffmpeg -c copy`.

## 3. Design & technical accuracy rules

- **Design Frame 0 as a real cover.** Never start on a fade-in from black. Verify Frame 0 by extracting frame 0 directly from the final encoded `.mp4`.
- **Use a disciplined dark-glass palette.** Avoid rainbow palettes, fake Postgres icons, and thick one-sided colorful accent borders (`border-left: 4px solid ...`) on cards or callouts. Use subtle 4-sided 1px neutral borders, surface contrast, and typography hierarchy.
- **Follow SQL casing rules consistently.** Use lowercase SQL keywords in code blocks (Mozilla style) and UPPERCASE SQL keywords in prose, hero display cards, and `.srt` subtitles (e.g., `REPACK (CONCURRENTLY)`, `WAIT FOR LSN`, `DO SELECT`), keeping GUC names lowercase (`jit = off`).
- **Make charts honest.** Start latency axes at zero, show realistic jitter instead of smooth Bezier curves, and label units explicitly (`Latency (ms)`). For wait-event charts, use canonical ASH colors and draw the vCPU queuing line.
- **Verify every claim against upstream source.** Before final render, run an independent audit against the exact `postgres.git` release tag (e.g., `REL_19_0`) to verify every SQL syntax, GUC default, view column, and wait-event name.

## 4. Audio mix & mastering

- **Keep SFX dry and subtle.** Generate short dry effects (whoosh, click, pop, tick, thud, alert, chime, typing) and sync them from the scene timeline (`sfx_events.json`). Normalize each sample to `-1 dBFS` peak, then mix on a `-9.5 dB` SFX bus.
- **Duck the music bed under narration.** Normalize the instrumental bed to `-28 LUFS`, band-limit it (`highpass=60`, `lowpass=9000`) so it stays out of voice frequencies, and apply `sidechaincompress` keyed from the voice track.
- **Master to `-14.0 LUFS / -2.0 dBTP`.** Run the 3-pass iterative `ebur128` + `alimiter` loop in `mix.py` so loudness lands on target for YouTube, X, and mobile without clipping.

## 5. Pre-publish QA gate

Run these checks on the final encoded `.mp4` before uploading:

1. **Zero black intervals**: `ffmpeg -i film.mp4 -vf blackdetect=d=0.1:pix_th=0.05 -an -f null -` must report `0` black intervals.
2. **Frame 0 check**: extract frame 0 from the encoded `.mp4` and inspect it visually.
3. **All-scene contact sheet**: capture one frame per scene from the encoded `.mp4` and review every panel for clipped text, overlapping labels, or stale numbers.
4. **Loudness check**: confirm `I: -14.0 LUFS` and `Peak <= -2.0 dBTP`.
5. **Subtitle check**: confirm `.srt` cues match the final audio length and keep SQL keywords uppercase.
