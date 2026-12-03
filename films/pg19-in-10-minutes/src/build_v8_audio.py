#!/usr/bin/env python3
"""Assemble the <10-min master narration (vo_norm.wav), 26-scene timeline (slides.json),
and UPPERCASE-SQL SRT subtitles (review/pg19-in-10-minutes.srt) from audio/turns_v8_calm/."""
import json
import re
import struct
import subprocess
import wave
from pathlib import Path

SRC = Path(__file__).resolve().parent
TURNS = SRC / "audio/turns_v8_calm"
OUT_AUDIO = SRC / "audio"
REVIEW = SRC.parent / "review"
REVIEW.mkdir(parents=True, exist_ok=True)

TURN_STARTS = [(f"t{i}", 0) for i in range(10)]

GAP_BETWEEN = 0.55
TAIL_PAD = 0.45
COVER_HOLD = 1.20
PAUSE_THRESH = 999.0  # ZERO pause-crushing: keep 100% natural breathing pauses!
PAUSE_TARGET = 999.0
TEMPO = 1.00  # 1.00x pure untouched calm speed!

SCENE_DEFS = [
    ("s00", "t0",   0, "Intro",          "Postgres 19 in 10 Minutes"),
    ("s01", "t1",   0, "Release",        "November 19, 2026 & Stability-First Reverts"),
    ("s02", "t2",   0, "Table Bloat",    "VACUUM FULL vs pg_repack"),
    ("s03", "t2",  73, "Table Bloat",    "Native REPACK (CONCURRENTLY) + Antonin Houska"),
    ("s04", "t2", 158, "Table Bloat",    "Multi-TiB Study & 19-Likes Challenge"),
    ("s05", "t3",   0, "Operations",     "Autovacuum Priority Scoring & Parallel Workers"),
    ("s06", "t3",  63, "Operations",     "Query Plan Advice & postgres_fdw"),
    ("s08", "t4",   0, "Replication",    "FOR ALL SEQUENCES, EXCEPT & Live Logical Slot"),
    ("s09", "t4",  82, "Replication",    "Read-Your-Writes: WAIT FOR LSN"),
    ("s10", "t5",   0, "Developer SQL",  "Get-or-Create Before 19 + Haki Benita"),
    ("s11", "t5",  70, "Developer SQL",  "ON CONFLICT DO SELECT RETURNING"),
    ("s12", "t5",  93, "Developer SQL",  "Window Functions: IGNORE NULLS"),
    ("s13", "t5", 119, "Developer SQL",  "COPY JSON, ON_ERROR SET_NULL & jsonpath"),
    ("s14", "t6",   0, "3 Rakes Gone",   "Rake #1: jit = off by Default"),
    ("s15", "t6",  72, "3 Rakes Gone",   "Rake #2: vacuumdb Partitioned Parents"),
    ("s16", "t6",  98, "3 Rakes Gone",   "Rake #3: NOT IN + Lukas Eder"),
    ("s17", "t6", 171, "Scale Ceiling",  "64-Bit MultiXact Member Offsets"),
    ("s18", "t7",   0, "Observability",  "log_lock_waits, pg_stat_lock & pg_stat_recovery"),
    ("s19", "t7",  47, "Observability",  "Vacuum Progress, Statements & EXPLAIN (IO, WAL)"),
    ("s20", "t7",  78, "Observability",  "ASH / AAS Explained & gaps.wait.events"),
    ("s21", "t8",   0, "Engine Speed",   "Major Speedups Under the Hood"),
    ("s22", "t8",  75, "Engine Speed",   "pgbench --continue-on-error"),
    ("s23", "t9",   0, "Breaking",       "Breaking Groups 1–3: io_workers, Locks & JSON_ARRAY"),
    ("s24", "t9",  59, "Breaking",       "Breaking Groups 4–5: Auth, btree_gist & Buffer Waits"),
    ("s25", "t9", 113, "Upgrading",      "Test Sooner — Upgrade Production Carefully"),
    ("s26", "t9", 137, "Outro",          "19-Likes Study & PostgresFM Guest Episodes"),
]

SR = 48000


def load_pcm_mono(wav_path):
    raw = subprocess.check_output([
        "ffmpeg", "-v", "error", "-i", str(wav_path),
        "-f", "s16le", "-acodec", "pcm_s16le", "-ac", "1", "-ar", str(SR), "-"
    ])
    return struct.unpack(f"<{len(raw)//2}h", raw)


def write_pcm_mono(wav_path, samples):
    with wave.open(str(wav_path), "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(SR)
        wf.writeframes(struct.pack(f"<{len(samples)}h", *samples))


def find_quietest(samples, t0, t1, sr=SR):
    a = max(0, int((t0 + 0.04) * sr))
    b = min(len(samples), int((t1 - 0.04) * sr))
    win = int(0.03 * sr)
    step = int(0.008 * sr)
    if b - a <= win:
        return (t0 + t1) / 2.0
    best_t, best_e = (t0 + t1) / 2.0, float("inf")
    for pos in range(a, b - win, step):
        seg = samples[pos:pos + win]
        e = sum(x * x for x in seg) / len(seg)
        if e < best_e:
            best_e = e
            best_t = (pos + win / 2.0) / sr
    return best_t


def tighten_pauses(samples, words, t_start, t_end):
    """Trim dead-air pauses > PAUSE_THRESH down to PAUSE_TARGET with smooth 16ms crossfades.
    Returns (new_samples_list, remapped_words_list)."""
    # Build keep-intervals in seconds relative to original wav
    cuts = []  # (cut_a, cut_b) to remove
    for i in range(len(words) - 1):
        g0 = words[i]["end"]
        g1 = words[i + 1]["start"]
        gap = g1 - g0
        if gap > PAUSE_THRESH:
            remove = gap - PAUSE_TARGET
            # Center the cut inside the pause (keep ~45% before, ~55% after)
            ca = g0 + PAUSE_TARGET * 0.45
            cb = ca + remove
            if ca > t_start + 0.02 and cb < t_end - 0.02 and cb > ca + 0.02:
                cuts.append((ca, cb))

    # Build contiguous kept segments
    segs = []
    cur = t_start
    for ca, cb in cuts:
        segs.append((cur, ca))
        cur = cb
    segs.append((cur, t_end))

    # Splice PCM with 14ms linear crossfade across each cut boundary
    xfade = int(0.014 * SR)
    out = []
    seg_out_starts = []
    for si, (a, b) in enumerate(segs):
        ia = max(0, int(round(a * SR)))
        ib = min(len(samples), int(round(b * SR)))
        chunk = list(samples[ia:ib])
        if si == 0:
            seg_out_starts.append((a, b, 0.0))
            out.extend(chunk)
        else:
            xf = min(xfade, len(out), len(chunk))
            if xf > 0:
                base = len(out) - xf
                for k in range(xf):
                    w = k / xf
                    out[base + k] = int(round(out[base + k] * (1.0 - w) + chunk[k] * w))
                seg_out_starts.append((a, b, (len(out) - xf) / SR))
                out.extend(chunk[xf:])
            else:
                seg_out_starts.append((a, b, len(out) / SR))
                out.extend(chunk)

    def map_t(t):
        for a, b, os_t in seg_out_starts:
            if t <= b + 0.005:
                return max(0.0, os_t + max(0.0, t - a))
        a, b, os_t = seg_out_starts[-1]
        return max(0.0, os_t + max(0.0, t - a))

    new_words = []
    for w in words:
        nw = dict(w)
        nw["start"] = map_t(w["start"])
        nw["end"] = map_t(w["end"])
        new_words.append(nw)
    return out, new_words


DIRECT_MAP = {
    "postgres.ai": "PostgresAI", "postgres.fm": "PostgresFM", "postgres_fdw": "postgres_fdw",
    "io": "I/O", "radius": "RADIUS", "wal": "WAL", "lsn": "LSN", "lsns": "LSNs",
    "sql": "SQL", "sql/pgq": "SQL/PGQ", "ddl": "DDL", "jit": "JIT", "oltp": "OLTP",
    "llvm": "LLVM", "simd": "SIMD", "lz4": "LZ4", "pglz": "pglz", "ash": "ASH", "aas": "AAS",
    "cli": "CLI", "csv": "CSV", "json": "JSON", "md5": "MD5", "toast": "TOAST",
    "vacuum": "VACUUM", "repack": "REPACK", "repact": "REPACK", "concurrently": "CONCURRENTLY",
    "cluster": "CLUSTER", "insert": "INSERT", "conflict": "CONFLICT", "select": "SELECT",
    "returning": "RETURNING", "null": "NULL", "nulls": "NULLS", "explain": "EXPLAIN",
    "analyze": "ANALYZE", "copy": "COPY", "except": "EXCEPT", "sequences": "SEQUENCES",
    "subscription": "SUBSCRIPTION", "refresh": "REFRESH", "alter": "ALTER",
    "pg_repack": "pg_repack", "pg_squeeze": "pg_squeeze", "pg_upgrade": "pg_upgrade",
    "pg_stat_lock": "pg_stat_lock", "pg_stat_recovery": "pg_stat_recovery",
    "pg_stat_statements": "pg_stat_statements", "pg_stat_progress_vacuum": "pg_stat_progress_vacuum",
    "pg_stat_progress_repack": "pg_stat_progress_repack",
    "pg_stat_autovacuum_scores": "pg_stat_autovacuum_scores",
    "pg_stat_activity": "pg_stat_activity",
    "pg_plan_advice": "pg_plan_advice",
    "pg_stash_advice": "pg_stash_advice", "pgbench": "pgbench", "vacuumdb": "vacuumdb",
    "jooq": "jOOQ", "jook": "jOOQ", "juke": "jOOQ", "jooque": "jOOQ", "multixact": "MultiXact", "multixacts": "MultiXacts",
    "btree_gist": "btree_gist", "inet": "inet", "cidr": "cidr",
    "commit_delay": "commit_delay", "deadlock_timeout": "deadlock_timeout",
    "started_by": "started_by",
    "autovacuum_max_parallel_workers": "autovacuum_max_parallel_workers",
    "effective_wal_level": "effective_wal_level", "gaps.wait.events": "gaps.wait.events",
    "sub-query": "subquery", "plan_advice": "PLAN_ADVICE", "log_lock_waits": "log_lock_waits",
    "io_workers": "io_workers", "io_min_workers": "io_min_workers", "io_max_workers": "io_max_workers",
    "max_locks_per_transaction": "max_locks_per_transaction",
    "standard_conforming_strings": "standard_conforming_strings",
    "deeplabv4": "DBLab Forge", "cpu": "CPU", "xids": "XIDs", "xid": "XID",
    "init": "inet", "sitter": "cidr", "e-strings": "E-strings",
    "postgresql": "Postgres", "multi-accent": "MultiXact", "subplan": "SubPlan",
    "pg_stat_advice": "pg_stash_advice", "gaps-wait.events": "gaps.wait.events",
}


def clean_word_seq(raw_words):
    out = []
    n = len(raw_words)
    lows = [re.sub(r"^[(\"'`]+|[,.;:?!)\"'`]+$", "", w["text"]).lower() for w in raw_words]
    skip_until = -1
    for i, w in enumerate(raw_words):
        if i <= skip_until:
            continue
        txt = w["text"]
        m = re.match(r"^([(\"'`]*)(.*?)([,.;:?!)\"'`]*)$", txt)
        pre, core, suf = m.groups()
        low = core.lower()
        prev = lows[i - 1] if i > 0 else ""
        nxt = lows[i + 1] if i + 1 < n else ""
        nxt2 = lows[i + 2] if i + 2 < n else ""
        nxt3 = lows[i + 3] if i + 3 < n else ""

        new_core = core
        merge_n = 0

        if low == "postgres" and nxt == "fm":
            new_core = "PostgresFM"; merge_n = 1
        elif low == "postgres" and nxt == "ftw":
            new_core = "postgres_fdw"; merge_n = 1
        elif low == "sql" and nxt == "pgq":
            new_core = "SQL/PGQ"; merge_n = 1
        elif low == "pg" and nxt == "bench":
            new_core = "pgbench"; merge_n = 1
        elif low == "continue" and nxt == "on" and nxt2 == "error":
            new_core = "--continue-on-error"; merge_n = 2
        elif low == "sub" and nxt == "null" and prev == "error":
            new_core = "SET_NULL"; merge_n = 1
        elif low == "e" and nxt == "strings":
            new_core = "E-strings"; merge_n = 1
        elif low == "shifts" and (prev == "19" or prev == "command"):
            new_core = "ships"
        elif low == "know" and prev == "just":
            new_core = "note"
        elif low == "warned" and prev == "logins":
            new_core = "warn"
        elif low == "buffer" and prev in ("now", "under", "becomes"):
            new_core = "Buffer"
        elif low == "in" and prev == "full" and nxt == "cluster":
            new_core = "and"
        elif low == "explain" and i + 1 < n and raw_words[i + 1]["text"] == ",":
            new_core = "EXPLAIN PLAN_ADVICE"; merge_n = 1
        elif low == "turn" and prev == "we" and nxt == "jit":
            new_core = "turned"
        elif low == "join" and prev == "and" and nxt == "us":
            new_core = "joined"
        elif low == "cost" and nxt == "wall":
            new_core = "plus WAL"; merge_n = 1
        elif low == "it's" and nxt == "painting" and nxt2 == "green":
            new_core = "gets painted"; merge_n = 1
        elif low == "copy" and nxt in ("i/o", "io"):
            new_core = "COPY"
        elif low == "nick" and nxt == "maintains":
            new_core = "Nik"
        elif low in ("i/o", "io") and nxt == "main" and nxt2.startswith("worker"):
            new_core = "io_min_workers"; merge_n = 2
        elif low == "partition" and nxt in ("tables", "parent"):
            new_core = "partitioned"
        elif low == "explain" and prev == "let's":
            new_core = "explain"
        elif low == "db" and nxt == "lab":
            new_core = "DBLab"; merge_n = 1
        elif low == "deeplabv4" and nxt == "to":
            new_core = "DBLab Forge"; merge_n = 1
        elif low == "vacuum" and nxt == "db":
            new_core = "vacuumdb"; merge_n = 1
        elif low == "b-tree" and nxt == "gist":
            new_core = "btree_gist"; merge_n = 1
        elif low == "pg" and nxt == "upgrade":
            new_core = "pg_upgrade"; merge_n = 1
        elif low == "radius" and nxt == "off":
            new_core = "RADIUS auth"; merge_n = 1
        elif low in ("i/o", "io") and nxt == "min" and nxt2.startswith("worker"):
            new_core = "io_min_workers"; merge_n = 2
        elif low in ("i/o", "io") and nxt == "max" and nxt2.startswith("worker"):
            new_core = "io_max_workers"; merge_n = 2
        elif low in ("i/o", "io") and nxt == "workers" and prev != "async":
            new_core = "io_workers"; merge_n = 1
        elif low == "deadlock" and nxt == "timeout":
            new_core = "deadlock_timeout"; merge_n = 1
        elif low == "json" and nxt == "path":
            new_core = "jsonpath"; merge_n = 1
        elif low == "json" and nxt == "array" and prev in ("three", ""):
            new_core = "JSON_ARRAY"; merge_n = 1
        elif low == "log" and nxt == "lock" and nxt2 == "waits":
            new_core = "log_lock_waits"; merge_n = 2
        elif low == "last" and nxt == "value":
            new_core = "LAST_VALUE"; merge_n = 1
        elif low == "first" and nxt == "value":
            new_core = "FIRST_VALUE"; merge_n = 1
        elif low == "nth" and nxt == "value":
            new_core = "NTH_VALUE"; merge_n = 1
        elif low == "force" and nxt == "array":
            new_core = "FORCE_ARRAY"; merge_n = 1
        elif low == "set" and nxt == "null":
            new_core = "SET_NULL"; merge_n = 1
        elif low == "on" and nxt == "error":
            new_core = "ON_ERROR"; merge_n = 1
        elif low == "plan" and nxt == "advice":
            new_core = "PLAN_ADVICE"; merge_n = 1
        elif low == "buffer" and nxt in ("pin", "cleanup", "content", "shared", "exclusive"):
            new_core = "Buffer" + nxt.capitalize(); merge_n = 1
        elif low == "buffer" and nxt == "share" and nxt2 == "exclusive":
            new_core = "BufferShareExclusive"; merge_n = 2
        elif low == "dash" and nxt == "continue" and nxt2 == "on" and nxt3 == "error":
            new_core = "--continue-on-error"; merge_n = 3
        elif low == "analyze" and nxt == "only":
            new_core = "--analyze-only"; merge_n = 1
        elif low == "analyze" and nxt == "in" and nxt2 == "stages":
            new_core = "--analyze-in-stages"; merge_n = 2
        elif low == "wal" and nxt == "level":
            new_core = "wal_level"; merge_n = 1
        elif low == "max" and nxt == "locks" and nxt2 == "per" and nxt3 == "transaction":
            new_core = "max_locks_per_transaction"; merge_n = 3
        elif low == "standard" and nxt == "conforming" and nxt2 == "strings":
            new_core = "standard_conforming_strings"; merge_n = 2
        elif low == "for" and nxt == "share" and prev == "select":
            new_core = "FOR SHARE"; merge_n = 1
        elif low == "returning" and prev not in ("select", "update"):
            new_core = "returning"
        elif low == "select" and prev in ("plain", "the", "your", "do", "conflict", "a", "or"):
            new_core = "SELECT"
        elif low == "update" and prev in ("dummy", "do"):
            new_core = "UPDATE"
        elif low == "do" and nxt in ("update", "select"):
            new_core = "DO"
        elif low == "on" and prev == "insert" and nxt == "conflict":
            new_core = "ON"
        elif low == "full" and prev == "vacuum":
            new_core = "FULL"
        elif low == "access" and nxt == "exclusive":
            new_core = "ACCESS"
        elif low == "access-exclusive":
            new_core = "ACCESS EXCLUSIVE"
        elif low == "exclusive" and prev == "access":
            new_core = "EXCLUSIVE"
        elif low == "group" and nxt == "by":
            new_core = "GROUP"
        elif low == "by" and prev == "group":
            new_core = "BY"
        elif low == "all" and prev in ("by", "for"):
            new_core = "ALL"
        elif low == "for" and nxt == "all" and nxt2 == "sequences":
            new_core = "FOR"
        elif low == "for" and prev == "wait" and nxt == "lsn":
            new_core = "FOR"
        elif low == "wait" and ((nxt == "for" and nxt2 == "lsn") or nxt == "command"):
            new_core = "WAIT"
        elif low == "not" and nxt in ("in", "null"):
            new_core = "NOT"
        elif low == "in" and prev == "not":
            new_core = "IN"
        elif low == "is" and nxt == "not" and nxt2 == "null":
            new_core = "IS"
        elif low == "where" and nxt == "not":
            new_core = "WHERE"
        elif low == "ignore" and nxt == "nulls":
            new_core = "IGNORE"
        elif low == "format" and nxt == "json":
            new_core = "FORMAT"
        elif low == "from" and prev == "copy":
            new_core = "FROM"
        elif low == "to" and prev == "copy":
            new_core = "TO"
        elif low in ("lag", "lead") and prev in ("value", "and", "nth", "lag"):
            new_core = low.upper()
        elif low == "accept" and prev == "with":
            new_core = "EXCEPT"
        elif low in ("vacuum", "repack", "concurrently", "cluster", "insert", "conflict",
                     "returning", "null", "nulls", "explain", "analyze", "copy", "except",
                     "sequences", "subscription", "refresh", "alter"):
            if low == "sequences" and prev not in ("all", "refresh"):
                new_core = core
            elif low == "except" and prev not in ("with", "clause"):
                new_core = core
            elif low == "vacuum" and prev in ("a", "the", "triggered"):
                new_core = "vacuum"
            elif low == "copy" and nxt not in ("from", "to", "adds"):
                new_core = core
            else:
                new_core = DIRECT_MAP.get(low, core)
        elif low in DIRECT_MAP:
            new_core = DIRECT_MAP[low]

        end_t = w["end"]
        if merge_n > 0 and i + merge_n < n:
            skip_until = i + merge_n
            end_t = raw_words[i + merge_n]["end"]
            m2 = re.match(r"^([(\"'`]*)(.*?)([,.;:?!)\"'`]*)$", raw_words[i + merge_n]["text"])
            suf = m2.group(3)

        out.append({"word": pre + new_core + suf, "start": w["start"], "end": end_t, "raw_idx": i})
    return out


# Step 1: Trim preambles + gently tighten dead-air pauses > 0.36s -> 0.24s + subtle 1.05x tempo!
tight_dir = OUT_AUDIO / "turns_tight_tmp"
tight_dir.mkdir(exist_ok=True)
turn_clips = []
cursor = COVER_HOLD
all_words = []
turn_word_maps = {}

for idx, (tid, s_idx) in enumerate(TURN_STARTS):
    wav_path = TURNS / f"{tid}.wav"
    stt = json.loads((TURNS / f"{tid}.stt.json").read_text())
    words = [w for w in stt["words"] if w.get("type") == "word"]
    samples = load_pcm_mono(wav_path)
    total_wav_dur = len(samples) / SR

    if s_idx == 0:
        t_start = max(0.0, words[0]["start"] - 0.04)
    else:
        t_start = find_quietest(samples, words[s_idx - 1]["end"], words[s_idx]["start"])

    t_end = min(total_wav_dur, words[-1]["end"] + 0.12)
    trimmed_words = words[s_idx:]

    tight_pcm, remapped = tighten_pauses(samples, trimmed_words, t_start, t_end)
    tight_wav = tight_dir / f"{tid}.wav"
    write_pcm_mono(tight_wav, tight_pcm)
    tight_dur = len(tight_pcm) / SR
    scaled_dur = tight_dur / TEMPO

    cleaned = clean_word_seq(remapped)
    idx_to_time = {}
    for cw in cleaned:
        gs = round(cw["start"] / TEMPO + cursor, 3)
        ge = round(cw["end"] / TEMPO + cursor, 3)
        idx_to_time[cw["raw_idx"]] = gs
        all_words.append({"word": cw["word"], "start": gs, "end": ge, "turn": tid})
    for i, rw in enumerate(remapped):
        if i not in idx_to_time:
            idx_to_time[i] = round(rw["start"] / TEMPO + cursor, 3)
    turn_word_maps[tid] = (cursor, cursor + scaled_dur, idx_to_time)
    turn_clips.append((tid, tight_wav, scaled_dur))
    cursor += scaled_dur + (GAP_BETWEEN if idx < len(TURN_STARTS) - 1 else TAIL_PAD)

total_dur = round(cursor, 3)
print(f"Total stitched runtime: {total_dur:.2f}s ({int(total_dur//60)}:{int(total_dur%60):02d}), {len(all_words)} words")

inputs = []
fparts = [f"aevalsrc=0:d={COVER_HOLD:.4f}:s={SR}:c=stereo[lead]"]
concat_in = ["[lead]"]
for i, (tid, wav_path, cd) in enumerate(turn_clips):
    inputs += ["-i", str(wav_path)]
    fparts.append(
        f"[{i}:a]atempo={TEMPO:.4f},asetpts=PTS-STARTPTS,"
        f"aformat=sample_rates={SR}:channel_layouts=stereo,"
        f"afade=t=in:d=0.015,afade=t=out:st={max(0.0, cd - 0.03):.4f}:d=0.03[a{i}]"
    )
    concat_in.append(f"[a{i}]")
    gap_d = GAP_BETWEEN if i < len(turn_clips) - 1 else TAIL_PAD
    fparts.append(f"aevalsrc=0:d={gap_d:.4f}:s={SR}:c=stereo[g{i}]")
    concat_in.append(f"[g{i}]")

fc = ";".join(fparts) + ";" + "".join(concat_in) + f"concat=n={len(concat_in)}:v=0:a=1[o]"
vo_raw = OUT_AUDIO / "vo_raw.wav"
vo_norm = OUT_AUDIO / "vo_norm.wav"
subprocess.run(["ffmpeg", "-y", "-v", "error", *inputs, "-filter_complex", fc, "-map", "[o]", "-c:a", "pcm_s24le", str(vo_raw)], check=True)

p = subprocess.run([
    "ffmpeg", "-v", "info", "-i", str(vo_raw),
    "-af", "loudnorm=I=-14:TP=-2:LRA=7:print_format=json", "-f", "null", "-"
], capture_output=True, text=True)
ln = json.loads(p.stderr[p.stderr.rfind("{"):p.stderr.rfind("}") + 1])
subprocess.run([
    "ffmpeg", "-y", "-v", "error", "-i", str(vo_raw),
    "-af", (
        f"loudnorm=I=-14:TP=-2:LRA=7:"
        f"measured_I={ln['input_i']}:measured_TP={ln['input_tp']}:"
        f"measured_LRA={ln['input_lra']}:measured_thresh={ln['input_thresh']}:"
        f"offset={ln['target_offset']}:linear=true"
    ),
    "-ar", str(SR), "-ac", "2", "-c:a", "pcm_s24le", str(vo_norm)
], check=True)
vo_raw.unlink(missing_ok=True)
import shutil
shutil.rmtree(tight_dir, ignore_errors=True)
print("Built", vo_norm)

scenes = []
for i, (sid, tid, widx, chap, title) in enumerate(SCENE_DEFS):
    t_clip_start, _, idx_map = turn_word_maps[tid]
    if widx == 0:
        t0 = 0.0 if i == 0 else round(t_clip_start - GAP_BETWEEN * 0.45, 3)
    else:
        t0 = round(idx_map[widx] - 0.14, 3)
    scenes.append({"id": sid, "turn": tid, "chapter": chap, "title": title, "t0": max(0.0, t0)})

for i in range(len(scenes)):
    scenes[i]["t1"] = scenes[i + 1]["t0"] if i + 1 < len(scenes) else total_dur
    scenes[i]["dur"] = round(scenes[i]["t1"] - scenes[i]["t0"], 3)
    s_words = [w for w in all_words if scenes[i]["t0"] - 0.01 <= w["start"] < scenes[i]["t1"] - 0.01]
    scenes[i]["text"] = " ".join(w["word"] for w in s_words)
    print(f"  {scenes[i]['id']} [{scenes[i]['t0']:6.2f} - {scenes[i]['t1']:6.2f}] ({scenes[i]['dur']:5.1f}s) {scenes[i]['title']}")

captions = []
for sc in scenes:
    wlist = [w for w in all_words if sc["t0"] - 0.01 <= w["start"] < sc["t1"] - 0.01]
    n = len(wlist)
    i = 0
    while i < n:
        rem = n - i
        if rem <= 9:
            chunk = wlist[i:]; i = n
        elif rem <= 14:
            k = rem // 2
            for cand in range(max(4, k - 2), min(rem - 3, k + 3)):
                if wlist[i + cand - 1]["word"][-1] in ",.?!":
                    k = cand; break
            chunk = wlist[i:i + k]; i += k
        else:
            best = 8
            for cand in range(5, min(10, rem - 3)):
                if wlist[i + cand - 1]["word"][-1] in ",.?!":
                    best = cand; break
            chunk = wlist[i:i + best]; i += best
        captions.append({
            "scene": sc["id"],
            "start": chunk[0]["start"],
            "end": chunk[-1]["end"],
            "text": " ".join(x["word"] for x in chunk),
            "words": [{"word": x["word"], "start": x["start"], "end": x["end"]} for x in chunk],
        })

slides_data = {
    "dur": total_dur, "fps": 60, "cover_hold": COVER_HOLD,
    "scenes": scenes, "captions": captions,
    "words": [{"word": w["word"], "start": w["start"], "end": w["end"], "turn": w["turn"]} for w in all_words],
}
(OUT_AUDIO / "slides.json").write_text(json.dumps(slides_data, indent=1))
print(f"Wrote {OUT_AUDIO / 'slides.json'} ({len(scenes)} scenes, {len(captions)} captions)")

def fmt_srt(sec):
    ms = int(round(sec * 1000))
    h, ms = divmod(ms, 3600000); m, ms = divmod(ms, 60000); s, ms = divmod(ms, 1000)
    return f"{h:02d}:{m:02d}:{s:02d},{ms:03d}"

srt_lines = []
for idx, c in enumerate(captions, 1):
    s0 = c["start"]; s1 = c["end"] + 0.12
    if idx < len(captions): s1 = min(s1, captions[idx]["start"] - 0.04)
    s1 = max(s0 + 0.35, s1)
    srt_lines.append(f"{idx}\n{fmt_srt(s0)} --> {fmt_srt(s1)}\n{c['text']}\n")
(REVIEW / "pg19-in-10-minutes.srt").write_text("\n".join(srt_lines))
print(f"Wrote SRT ({len(captions)} cues)")
