#!/usr/bin/env python3
"""Record 10 CALM, UNHURRIED, EASY-TO-FOLLOW podcast-mic turns (~1,325 words total -> ~9:25-9:50 at 1.0x
with ZERO pause-crushing and ZERO tempo speedup!) using OpenAI gpt-realtime-2.1 (cedar) + ElevenLabs scribe_v1."""
import asyncio, base64, json, os, subprocess, sys, uuid, urllib.request
import websockets

API_KEY = os.environ["OPENAI_API_KEY"]
EL_KEY = os.environ["ELEVENLABS_API_KEY"]
OUT = "audio/turns_v8_calm"

SYS = (
    "You're a calm, thoughtful, likable senior Postgres engineer explaining Postgres 19 to a broad audience of developers, SREs, and DBAs over a close podcast mic. "
    "PACING IS EVERYTHING: speak at a RELAXED, CLEAR, UNHURRIED pace (~135 to 142 words per minute) — like teaching a friend at a whiteboard over coffee. "
    "Leave a brief, natural breath between sentences and after every big idea so listeners have time to understand it. NEVER rush, NEVER race through lists! "
    "CRITICAL RULES: "
    "1) Start IMMEDIATELY with the first exact spoken word of the quoted text — ZERO preambles ('Alright,', 'Let me...', 'Sure!'). "
    "2) Read the quoted text faithfully word-for-word without adding extra sentences or filler. "
    "3) NEVER say 'just shipped'. "
    "4) ALWAYS say 'Postgres' (NEVER say 'PostgreSQL'!). "
    "5) NEVER mention 'Nikolay Samokhvalov', 'Xuneng Zhou', or 'Rafia Sabih'."
)

TURNS = [
    (
        "t0",
        "Speak calmly and clearly at ~138 wpm with natural pauses (start immediately, zero preamble): "
        "\"Ever had a bloated table lock production at 3 a.m.? Watched a fast query suddenly run hundreds of times slower? "
        "Or stared at a CPU spike that turned out not to be CPU at all? "
        "Postgres 19 shipped on November 19th, 2026 — and it tackles all three. "
        "In the next ten minutes, you'll learn everything interesting — hand-picked, verified against the Postgres 19 source code, and organized into one fast overview. "
        "It starts simple and slow, then speeds up — so buckle up.\""
    ),
    (
        "t1",
        "Speak calmly and clearly at ~138 wpm with natural pauses (start immediately, zero preamble): "
        "\"First, quick context. November 19th came later than usual because the community put stability first — "
        "reverting several big committed features, including SQL/PGQ property graphs, partition split and merge (pulled a second time after Postgres 17), GROUP BY ALL, and online data checksums. "
        "Rock-solid core first.\""
    ),
    (
        "t2",
        "Speak calmly and clearly at ~138 wpm with natural pauses between ideas (start immediately, zero preamble): "
        "\"Let's start with table bloat. Because Postgres keeps old row versions around for active readers, heavy updates and mass deletes pile up dead tuples. "
        "Once autovacuum clears them out, you're left with pockets of empty space inside table files — bloating disk and slowing queries. "
        "VACUUM FULL reclaims that space, but grabs an ACCESS EXCLUSIVE lock, blocking everything. "
        "Teams leaned on pg_repack for years — it's solid, but needs an extension, a separate CLI, and triggers. "
        "Now Postgres 19 brings native REPACK straight into core, unifying VACUUM FULL and CLUSTER. "
        "The online mode, REPACK CONCURRENTLY, grew directly out of pg_squeeze, reading the write-ahead log instead of triggers. "
        "Its original creator, Antonin Houska, joined us on PostgresFM in our pg_squeeze episode while bringing that exact engine into core — great listen, linked below. "
        "During REPACK CONCURRENTLY, reads and writes keep flowing, with progress in pg_stat_progress_repack. "
        "Zero blocking? Almost — a light lock lets traffic through, then a brief ACCESS EXCLUSIVE lock handles the final swap. "
        "One open question: how REPACK CONCURRENTLY and pg_repack behave on huge multi-terabyte tables under heavy writes is still yet to be tested and studied. "
        "If this video reaches 19 likes, we'll run a full DBLab Forge benchmark study to find the real limits and publish the numbers.\""
    ),
    (
        "t3",
        "Speak calmly and clearly at ~138 wpm with natural pauses between ideas (start immediately, zero preamble): "
        "\"Next up: autovacuum and query planning. "
        "Autovacuum is Postgres's background cleanup crew that clears dead rows and prevents the two-billion-transaction wraparound limit. "
        "Previously, tables inside a database ran with no urgency order. "
        "In Postgres 19, workers sort tables by priority score — visible in pg_stat_autovacuum_scores — so the riskiest table goes first. "
        "It also adds parallel index vacuuming — just raise autovacuum_max_parallel_workers above zero. "
        "On query planning, everyone has seen a fast Hash Join suddenly flip into a Nested Loop hundreds of times slower when stats drift. "
        "Postgres 19 ships two contrib modules: pg_plan_advice prints a readable plan recipe with EXPLAIN PLAN_ADVICE, and pg_stash_advice pins it by query ID in shared memory — no app code changes. "
        "Keep it surgical, though; locking an entire plan can backfire as data shifts. Plus, postgres_fdw now imports remote table stats.\""
    ),
    (
        "t4",
        "Speak calmly and clearly at ~138 wpm with natural pauses between ideas (start immediately, zero preamble): "
        "\"Replication gets three clean wins in Postgres 19. "
        "First, logical publications can now include FOR ALL SEQUENCES — syncing your auto-increment counters — and skip scratch tables with EXCEPT. "
        "Run ALTER SUBSCRIPTION REFRESH SEQUENCES right before cutover. "
        "One catch: the publisher must be Postgres 19, so this helps upgrades from 19 onward — and schema-change DDL replication still isn't in core. "
        "Second, a small quality-of-life win: creating a logical slot while wal_level is replica enables logical decoding live without a restart. "
        "Third, read-your-writes on read replicas. Grab the WAL position — the LSN — right after your commit on the primary, pass it to WAIT FOR LSN on the standby, and your SELECT waits until replay catches up.\""
    ),
    (
        "t5",
        "Speak calmly and clearly at ~138 wpm with natural pauses between ideas (start immediately, zero preamble): "
        "\"On developer SQL, Postgres 19 retires years of awkward workarounds. "
        "First, atomic get-or-create. Previously, returning an existing row from INSERT ON CONFLICT meant a dummy DO UPDATE that burned write I/O and left dead rows behind. "
        "Haki Benita wrote the classic guide and joined us on PostgresFM on the concurrency races and deadlocks behind it — still gold if you're on Postgres 18 or older, both linked below. "
        "Now, INSERT ON CONFLICT DO SELECT RETURNING gives you true atomic get-or-create in one clause — zero dummy updates, zero dead rows. "
        "Second, window functions like LAST_VALUE, LAG, and LEAD now support IGNORE NULLS — carrying the last non-null value forward across sensor gaps without touching raw data. "
        "Third, COPY adds FORMAT JSON with FORCE_ARRAY, ON_ERROR SET_NULL so bad CSV values become NULL instead of killing imports, and direct COPY TO on partitioned tables — plus eight new jsonpath string methods.\""
    ),
    (
        "t6",
        "Speak calmly and clearly at ~138 wpm with natural pauses and warm humor on PostgresFM (start immediately, zero preamble; pronounce 'jook' with a clear long 'oo' sound rhyming with 'Luke'): "
        "\"Now for three classic production rakes Postgres 19 finally removes — plus one major scale ceiling. "
        "First, JIT is finally off by default. JIT compiles expressions into machine code with LLVM. Great for huge analytics, awful on fast web and OLTP apps — causing ugly latency spikes and memory bloat. "
        "At PostgresAI, we turned JIT off on every production server — never kept it on. In Postgres 19 it's off out of the box. Hooray. "
        "Second, vacuumdb with --analyze-only or --analyze-in-stages used to skip partitioned parent tables, quietly leaving them without stats after upgrades. Fixed in Postgres 19. "
        "Third, NOT IN with a subquery — keep two separate issues clear. The NULL correctness trap hasn't changed: if the subquery returns a NULL with no match, the row is dropped. "
        "Lukas Eder wrote the classic jook warnings, and joined us on PostgresFM too, linked below. "
        "What Postgres 19 fixes is speed: once the planner proves neither side can be NULL, NOT IN becomes a real anti-join instead of a slow per-row SubPlan. "
        "Beyond the rakes: when multiple transactions lock the same row — like foreign keys or SELECT FOR SHARE — Postgres groups them into a multixact. "
        "In Postgres 19, multixact member offsets move from 32-bit to 64-bit, ending member-space exhaustion. "
        "And guess what? Yep — another PostgresFM episode with engineers who hit that cliff, linked below. "
        "Note that regular transaction IDs and MultiXact IDs are still 32-bit — 64-bit XIDs remain a big community wish, not guaranteed yet — but 64-bit member offsets already remove a huge ceiling.\""
    ),
    (
        "t7",
        "Speak calmly and clearly at ~136 wpm — especially unhurried and clear when explaining ASH and AAS! Start immediately, zero preamble, ZERO author names: "
        "\"Observability has a huge release in Postgres 19. "
        "First, log_lock_waits is now on by default, logging lock waits over deadlock_timeout — one second by default. "
        "Two new views stand out: pg_stat_lock tracks those long lock waits by type, and pg_stat_recovery puts standby recovery status in one clean snapshot. "
        "Existing tools get sharper too: vacuum progress shows who triggered it and its mode, pg_stat_statements splits generic versus custom plans, and EXPLAIN ANALYZE adds IO prefetch distance plus WAL full-page bytes. "
        "Now let's pause on ASH and AAS — why they matter so much. "
        "ASH — Active Session History — is collected by external observability tools that sample active sessions periodically, say every second, recording what each one is waiting on. "
        "Average those snapshots over time and you get AAS — Average Active Sessions. "
        "Compare AAS to your CPU core count as a rough capacity reference: when active load climbs past that line, you may be hitting saturation or contention — and split by wait event, you immediately see why Postgres is slow. "
        "Here's the catch: uninstrumented work gets painted green as CPU by most tools, hiding real blind spots. "
        "Postgres 19 closes real gaps on gaps.wait.events — the list of uninstrumented wait events Nik maintains — including COPY I/O and commit delays, and the new WAIT command ships instrumented day one. "
        "More open gaps still remain, but dashboards get noticeably more honest.\""
    ),
    (
        "t8",
        "Speak calmly and clearly at ~138 wpm with natural pauses (start immediately, zero preamble): "
        "\"Under the hood, major speedups stack up. "
        "Async I/O workers auto-scale between two and eight by default. "
        "Plain SELECT scans can mark clean pages all-visible in the visibility map, letting future index-only scans skip heap fetches. "
        "GROUP BY aggregates push below joins. Foreign-key checks run faster. "
        "Default TOAST compression for large text and JSON switches from pglz to faster LZ4 for new values. "
        "And COPY FROM gets SIMD acceleration alongside faster radix sort. "
        "And if you run benchmarks all the time — like we do — you'll love this: pgbench adds --continue-on-error, so clients keep going past SQL errors instead of aborting your run.\""
    ),
    (
        "t9",
        "Speak calmly and clearly at ~138 wpm with natural pauses and a warm, grounded close (start immediately, zero preamble): "
        "\"Before upgrading to Postgres 19, check five major breaking-change groups first — besides JIT turning off. "
        "One: io_workers is removed — switch to io_min_workers and io_max_workers. "
        "Two: max_locks_per_transaction doubles from 64 to 128, so double custom values too. "
        "Three: JSON_ARRAY on zero rows now returns an empty array instead of NULL. "
        "Four: RADIUS auth is gone, MD5 logins warn by default, standard_conforming_strings is always on, and btree_gist indexes on inet or cidr columns block pg_upgrade. "
        "Five: wait-event type BufferPin becomes Buffer — BufferPin becomes BufferCleanup, and BufferContent splits into BufferShared, BufferShareExclusive, and BufferExclusive. "
        "AI tools make testing Postgres 19 in dev and staging easier than ever — just remember production upgrades still need serious testing and experienced humans. "
        "Hit like for that DBLab Forge REPACK study at 19 likes, check the links below, and tell us in the comments what to cover next.\""
    ),
]


def transcribe(mp3_path):
    b = uuid.uuid4().hex
    body = (
        f'--{b}\r\nContent-Disposition: form-data; name="model_id"\r\n\r\nscribe_v1\r\n'
        f'--{b}\r\nContent-Disposition: form-data; name="file"; filename="turn.mp3"\r\nContent-Type: audio/mpeg\r\n\r\n'
    ).encode() + open(mp3_path, "rb").read() + f"\r\n--{b}--\r\n".encode()
    req = urllib.request.Request(
        "https://api.elevenlabs.io/v1/speech-to-text",
        data=body,
        headers={"xi-api-key": EL_KEY, "Content-Type": f"multipart/form-data; boundary={b}"},
    )
    return json.loads(urllib.request.urlopen(req, timeout=300).read())


async def record(only_ids=None):
    os.makedirs(OUT, exist_ok=True)
    url = "wss://api.openai.com/v1/realtime?model=gpt-realtime-2.1"
    headers = {"Authorization": f"Bearer {API_KEY}"}
    meta = json.load(open(f"{OUT}/meta.json")) if (only_ids and os.path.exists(f"{OUT}/meta.json")) else []

    async with websockets.connect(url, additional_headers=headers, max_size=None) as ws:
        ev = json.loads(await ws.recv())
        assert ev.get("type") == "session.created", ev
        await ws.send(json.dumps({
            "type": "session.update",
            "session": {
                "type": "realtime",
                "instructions": SYS,
                "output_modalities": ["audio"],
                "audio": {"output": {"voice": "cedar", "format": {"type": "audio/pcm", "rate": 24000}}},
            },
        }))
        ev2 = json.loads(await ws.recv())
        if ev2.get("type") == "error":
            raise RuntimeError(f"session.update error: {ev2}")

        total_audio_tok = 0
        for tid, prompt in TURNS:
            if only_ids and tid not in only_ids:
                prev = next((m for m in meta if m["id"] == tid), None)
                if prev:
                    await ws.send(json.dumps({"type": "conversation.item.create", "item": {"type": "message", "role": "user", "content": [{"type": "input_text", "text": prompt}]}}))
                    await ws.send(json.dumps({"type": "conversation.item.create", "item": {"type": "message", "role": "assistant", "content": [{"type": "output_text", "text": prev["transcript"]}]}}))
                continue

            await ws.send(json.dumps({"type": "conversation.item.create", "item": {"type": "message", "role": "user", "content": [{"type": "input_text", "text": prompt}]}}))
            await ws.send(json.dumps({"type": "response.create"}))

            pcm, tr_parts = bytearray(), []
            while True:
                msg = json.loads(await ws.recv())
                t = msg.get("type")
                if t == "error":
                    raise RuntimeError(f"Realtime error on {tid}: {msg}")
                elif t in ("response.output_audio.delta", "response.audio.delta"):
                    pcm.extend(base64.b64decode(msg["delta"]))
                elif t in ("response.output_audio_transcript.delta", "response.audio_transcript.delta"):
                    tr_parts.append(msg["delta"])
                elif t == "response.done":
                    u = (msg.get("response") or {}).get("usage") or {}
                    total_audio_tok += (u.get("output_token_details") or {}).get("audio_tokens", 0)
                    break

            dur = len(pcm) / 48000.0
            pcm_p, wav_p, mp3_p = f"{OUT}/{tid}.pcm", f"{OUT}/{tid}.wav", f"{OUT}/{tid}.mp3"
            open(pcm_p, "wb").write(pcm)
            subprocess.run([
                "ffmpeg", "-v", "error", "-y",
                "-f", "s16le", "-ar", "24000", "-ac", "1", "-i", pcm_p,
                "-af", (
                    "highpass=f=70,"
                    "equalizer=f=185:t=q:w=1.1:g=1.6,"
                    "equalizer=f=6400:t=q:w=1.4:g=-2.0,"
                    "acompressor=threshold=-20dB:ratio=2.3:attack=12:release=110:makeup=1.5"
                ),
                "-ar", "48000", "-c:a", "pcm_s24le", wav_p
            ], check=True)
            subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", wav_p, "-b:a", "192k", mp3_p], check=True)
            os.remove(pcm_p)

            transcript = "".join(tr_parts).strip()
            stt = transcribe(mp3_p)
            json.dump(stt, open(f"{OUT}/{tid}.stt.json", "w"), indent=1)
            words = [w for w in stt.get("words", []) if w.get("type") == "word"]
            wpm = len(words) / max(dur, 1) * 60
            print(f"=== {tid}: {dur:5.1f}s | {len(words):3d} words ({wpm:.0f} wpm) ===", flush=True)
            print(" ", transcript, flush=True)

            rec = {"id": tid, "dur": round(dur, 3), "transcript": transcript, "n_words": len(words)}
            meta = [m for m in meta if m["id"] != tid] + [rec]

    order = {tid: i for i, (tid, _) in enumerate(TURNS)}
    meta.sort(key=lambda m: order[m["id"]])
    json.dump(meta, open(f"{OUT}/meta.json", "w"), indent=2)
    print(f"TOTAL CALM AUDIO: {sum(x['dur'] for x in meta):.1f}s | output_audio_tokens={total_audio_tok}")


if __name__ == "__main__":
    only = set(sys.argv[1:]) if len(sys.argv) > 1 else None
    asyncio.run(record(only))
