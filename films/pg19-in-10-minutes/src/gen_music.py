"""Generate crisp, modern instrumental minimal-tech groove via ElevenLabs Music API (zero vocals)."""
import os, json, urllib.request

KEY = os.environ['ELEVENLABS_API_KEY']
plan = {
    "positive_global_styles": [
        "modern minimal electronic",
        "crisp muted marimba and tight analog synth pulse",
        "124 BPM",
        "subtle tight hi-hat and soft kick groove",
        "intelligent tech explainer documentary background",
        "bright, energetic, clean, understated",
        "instrumental only",
        "sits smoothly under spoken narration",
    ],
    "negative_global_styles": [
        "vocals", "singing", "voice", "lyrics", "speech",
        "epic trailer", "orchestral brass", "dubstep", "heavy metal", "cheesy corporate ukulele",
    ],
    "sections": [
        {
            "section_name": "Hook & Launch",
            "positive_local_styles": ["tight driving muted synth pulse", "crisp shaker", "intriguing forward motion"],
            "negative_local_styles": ["slow pad", "vocals"],
            "duration_ms": 38000,
            "lines": [],
        },
        {
            "section_name": "Core Engine Groove",
            "positive_local_styles": ["interlocking bright marimba and muted bass pulse", "clean soft kick", "confident momentum"],
            "negative_local_styles": ["heavy drop", "vocals"],
            "duration_ms": 62000,
            "lines": [],
        },
        {
            "section_name": "Replication & SQL Flow",
            "positive_local_styles": ["crisp rhythmic arpeggio", "bright major-leaning harmony", "energetic and clean"],
            "negative_local_styles": ["ambient drone", "vocals"],
            "duration_ms": 58000,
            "lines": [],
        },
        {
            "section_name": "Upgrade Checklist & Finale",
            "positive_local_styles": ["focused percussive pulse", "clean resolution on warm major chord"],
            "negative_local_styles": ["abrupt cut", "vocals"],
            "duration_ms": 54000,
            "lines": [],
        },
    ],
}

body = json.dumps({"composition_plan": plan, "model_id": "music_v1"}).encode()
req = urllib.request.Request(
    "https://api.elevenlabs.io/v1/music?output_format=mp3_44100_128",
    data=body,
    headers={"xi-api-key": KEY, "Content-Type": "application/json"},
)
audio = urllib.request.urlopen(req, timeout=600).read()
open("audio/music_bed.mp3", "wb").write(audio)
print("Generated audio/music_bed.mp3:", len(audio), "bytes")
