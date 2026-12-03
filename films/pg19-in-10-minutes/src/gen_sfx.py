"""Generate the v4 sound effects with ElevenLabs sound generation (subtle, dry, no music)."""
import os, json, subprocess, urllib.request, sys
KEY = os.environ['ELEVENLABS_API_KEY']
SFX = {
  'whoosh': ('very soft short paper swipe whoosh, subtle page slide, clean, dry, no reverb', 0.7),
  'type':   ('quiet mechanical keyboard typing, fast steady keystrokes, close mic, dry', 3.0),
  'click':  ('single soft UI click, subtle tap, clean, dry', 0.5),
  'pop':    ('soft muted pop, gentle UI emphasis tick, warm, dry', 0.5),
  'tick':   ('single quiet clock tick, crisp, dry', 0.5),
  'thud':   ('soft low muffled thud, a heavy book placed on a table, dry', 0.8),
  'alert':  ('subtle low two-note warning tone, soft synth, short, minimal', 1.0),
  'chime':  ('soft clean single bell chime, gentle, short decay, minimal', 2.0),
}
only = sys.argv[1:] or SFX
for name in only:
    text, d = SFX[name]
    for v in range(2):
        req = urllib.request.Request('https://api.elevenlabs.io/v1/sound-generation?output_format=mp3_44100_128',
            data=json.dumps({'text': text, 'duration_seconds': d, 'prompt_influence': 0.6}).encode(),
            headers={'xi-api-key': KEY, 'Content-Type': 'application/json'})
        open(f'audio/sfx/{name}_{v}.mp3', 'wb').write(urllib.request.urlopen(req).read())
        print(name, v)
