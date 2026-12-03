"""v2 energetic mix: Joseph VO + punchy audible SFX (-9 dB bus) + sidechain-ducked minimal tech groove -> -14 LUFS / -2 dBTP."""
import json, math, os, subprocess, sys
A = 'audio/'
PICK = {'whoosh': 0, 'type': 1, 'click': 0, 'pop': 1, 'tick': 0, 'thud': 1, 'alert': 0, 'chime': 0}
ONSET = {'pop': 0.05, 'thud': 0.02, 'type': 0.06}
BUS = float(sys.argv[1]) if len(sys.argv) > 1 else -9.5   # clearly audible punchy SFX!
DUR = json.load(open(A + 'slides.json'))['dur']
ev = json.load(open(A + 'sfx_events.json'))

# 1) normalise SFX once
for n, v in PICK.items():
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-ss', str(ONSET.get(n, 0)), '-i', f'{A}sfx/{n}_{v}.mp3', '-af',
                    'aformat=channel_layouts=stereo,aresample=48000,dynaudnorm=f=500:g=3:p=0.89:m=1' if n == 'type' else
                    'aformat=channel_layouts=stereo,aresample=48000', f'{A}sfx/{n}.wav'], check=True)
    r = subprocess.run(['ffmpeg', '-hide_banner', '-i', f'{A}sfx/{n}.wav', '-af', 'volumedetect', '-f', 'null', '-'], capture_output=True, text=True).stderr
    pk = float(r.split('max_volume:')[1].split('dB')[0])
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', f'{A}sfx/{n}.wav', '-af', f'volume={-1 - pk:.2f}dB', f'{A}sfx/{n}_n.wav'], check=True)

# 2) SFX track
def place(evs, out):
    ins, ch = [], []
    for k, e in enumerate(evs):
        ins += ['-i', f"{A}sfx/{e['name']}_n.wav"]
        g = BUS + 20 * math.log10(max(e.get('gain', 0.6), 1e-3))
        f = f'[{k}]volume={g:.2f}dB'
        if e.get('dur'): f += f",atrim=end={e['dur']:.3f},afade=t=out:st={max(0, e['dur'] - 0.12):.3f}:d=0.12"
        ch.append(f + f",adelay={int(round(e['t'] * 1000))}:all=1[e{k}]")
    fc = ';'.join(ch) + f';anullsrc=r=48000:cl=stereo,atrim=end={DUR}[z];' + ''.join(f'[e{k}]' for k in range(len(evs))) + f'[z]amix=inputs={len(evs) + 1}:normalize=0:duration=longest[o]'
    subprocess.run(['ffmpeg', '-v', 'error', '-y', *ins, '-filter_complex', fc, '-map', '[o]', '-t', str(DUR), '-ar', '48000', out], check=True)

parts = []
for i in range(0, len(ev), 40):
    p = f'{A}sfx_part{i // 40}.wav'; place(ev[i:i + 40], p); parts.append(p)
if not parts:
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'lavfi', '-i', f'anullsrc=r=48000:cl=stereo:d={DUR}', A + 'sfx_track.wav'], check=True)
else:
    ins = sum((['-i', p] for p in parts), [])
    subprocess.run(['ffmpeg', '-v', 'error', '-y', *ins, '-filter_complex', ''.join(f'[{k}]' for k in range(len(parts))) + f'amix=inputs={len(parts)}:normalize=0[o]',
                    '-map', '[o]', '-t', str(DUR), A + 'sfx_track.wav'], check=True)

# 3) Mix VO + SFX + sidechain-ducked music bed (if audio/music_bed.mp3 exists)
pre = A + 'mix_pre.wav'
TP = -2.0
if os.path.exists(A + 'music_bed.mp3'):
    # Normalise music bed to -27 LUFS baseline, loop cleanly if slightly shorter, fade out last 2.2s, sidechain-duck under voice!
    r = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', A + 'music_bed.mp3', '-af', 'ebur128=framelog=quiet', '-f', 'null', '-'], capture_output=True, text=True).stderr
    mI = float(r.split('Summary:')[1].split('I:')[1].split('LUFS')[0])
    mGain = -28.0 - mI
    fc = (
        f"[0]aformat=channel_layouts=stereo,asplit=2[v][sc];"
        f"[2]aloop=loop=-1:size=2e+09,atrim=end={DUR},aresample=48000,aformat=channel_layouts=stereo,"
        f"volume={mGain:.2f}dB,highpass=f=60,lowpass=f=9000,"
        f"afade=t=in:st=0:d=0.4,afade=t=out:st={max(0, DUR - 2.4):.2f}:d=2.4[m0];"
        f"[m0][sc]sidechaincompress=threshold=0.02:ratio=5:attack=15:release=280:makeup=1[m];"
        f"[v][1][m]amix=inputs=3:normalize=0:duration=first[o]"
    )
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', A + 'vo_norm.wav', '-i', A + 'sfx_track.wav', '-i', A + 'music_bed.mp3',
                    '-filter_complex', fc, '-map', '[o]', '-t', str(DUR), '-c:a', 'pcm_f32le', pre], check=True)
else:
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', A + 'vo_norm.wav', '-i', A + 'sfx_track.wav', '-filter_complex',
                    '[0]aformat=channel_layouts=stereo[v];[v][1]amix=inputs=2:normalize=0:duration=first[o]', '-map', '[o]', '-t', str(DUR), '-c:a', 'pcm_f32le', pre], check=True)

def lufs(f):
    r = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', f, '-af', 'ebur128=framelog=quiet', '-f', 'null', '-'], capture_output=True, text=True).stderr
    return float(r.split('Summary:')[1].split('I:')[1].split('LUFS')[0])

g = -14 - lufs(pre)
for _ in range(3):
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', pre, '-af', f'aresample=192000,volume={g:.3f}dB,alimiter=limit={10 ** (TP / 20):.4f}:attack=1:release=60:level=0,aresample=48000',
                    '-c:a', 'pcm_s24le', A + 'mix_final.wav'], check=True)
    g += -14 - lufs(A + 'mix_final.wav')
r = subprocess.run(['ffmpeg', '-hide_banner', '-i', A + 'mix_final.wav', '-af', 'ebur128=peak=true', '-f', 'null', '-'], capture_output=True, text=True).stderr
print('events', len(ev), '|', ' '.join(r.split('Summary:')[1].split()))
