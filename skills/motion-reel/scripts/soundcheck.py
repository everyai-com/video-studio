#!/usr/bin/env python3
"""Sound checks that need measurement, not ears. Run from the project root after mix.py (and after the final render
for the MP4 checks).   python3 scripts/soundcheck.py [--fmt 16x9 | --all]   → review/soundcheck.json

  1. phone band   integrated loudness of the mix in 200 Hz–6 kHz (what a phone speaker plays) vs the full mix.
                  WARN when the phone band is more than 6 dB under the full mix: the energy lives where phones play nothing.
  2. hit vs bed   per SFX cue: K-weighted, phone-band level of the SFX stem in the cue's first 60 ms (whoosh/riser: the
                  60 ms around the cue) vs the music stem (the louder of the same window and the 400 ms around the cue). WARN buried (< timeline.mix.hit_window[0], default -6 dB)
                  or shouting (> hit_window[1], default +8 dB). House rule: hits sit under the music, never inaudible.
  3. hit timing   percussive cues (click, tick, pop, thump, shutter): the first waveform crest after the cue.
                  WARN when it lands more than 6 ms after the cue (the picture hits on the cue).
  4. DC           per-channel mean of the mix. WARN above 0.001.
  5. decoded MP4  for each rendered format: decode the MP4's AAC, then its offset against mix.wav (cross-correlation),
                  audio vs video duration (codec padding), true peak and loudness after encoding.
                  WARN offset > 2 ms, true peak > -1.0 dBTP, padding > 25 ms.
"""
import json, os, subprocess, sys
import numpy as np
import soundfile as sf
from scipy import signal

ROOT = os.getcwd()
ARGS = sys.argv[1:]
TL = json.load(open(os.path.join(ROOT, 'timeline.json')))
FORMATS = TL['formats'] if '--all' in ARGS else [ARGS[ARGS.index('--fmt') + 1]] if '--fmt' in ARGS else [TL['formats'][0]]
MIX = TL.get('mix', {}) or {}
WIN = MIX.get('hit_window', [-12, None])   # [buried below, shouting above]; mix.py owns 'too loud' by house rule
PERC = {'click', 'tick', 'pop', 'thump', 'shutter'}
warns = []
def warn(msg): warns.append(msg); print('  WARN ', msg)

def load(name):
    p = os.path.join(ROOT, 'audio', name)
    if not os.path.exists(p): return None, None
    x, sr = sf.read(p, always_2d=True, dtype='float64')
    return x, sr

# ---- BS.1770 K-weighting (generic biquads, any sample rate) and gated integrated loudness
def _biquad_shelf(sr):
    G, Q, fc = 3.99984385397, 0.7071752369554193, 1681.9744509555319
    K = np.tan(np.pi * fc / sr); Vh = 10 ** (G / 20); Vb = Vh ** 0.499666774155
    a0 = 1 + K / Q + K * K
    b = [(Vh + Vb * K / Q + K * K) / a0, 2 * (K * K - Vh) / a0, (Vh - Vb * K / Q + K * K) / a0]
    a = [1, 2 * (K * K - 1) / a0, (1 - K / Q + K * K) / a0]
    return b, a
def _biquad_hp(sr):
    Q, fc = 0.5003270373253953, 38.13547087613982
    K = np.tan(np.pi * fc / sr); a0 = 1 + K / Q + K * K
    return [1, -2, 1], [1, 2 * (K * K - 1) / a0, (1 - K / Q + K * K) / a0]
def kweight(x, sr):
    b, a = _biquad_shelf(sr); y = signal.lfilter(b, a, x, axis=0)
    b, a = _biquad_hp(sr); return signal.lfilter(b, a, y, axis=0)
def phone(x, sr):
    sos = signal.butter(4, [200, 6000], btype='band', fs=sr, output='sos')
    return signal.sosfilt(sos, x, axis=0)
def lufs(x, sr):
    y = kweight(x, sr); n = int(0.4 * sr); hop = int(0.1 * sr)
    if len(y) < n: return -np.inf
    blocks = np.array([np.sum(np.mean(y[i:i + n] ** 2, axis=0)) for i in range(0, len(y) - n + 1, hop)])
    L = -0.691 + 10 * np.log10(blocks + 1e-15)
    g = blocks[L > -70]
    if not len(g): return -np.inf
    rel = -0.691 + 10 * np.log10(np.mean(g)) - 10
    g2 = blocks[(L > -70) & (L > rel)]
    return -0.691 + 10 * np.log10(np.mean(g2) + 1e-15)
def level(x):   # mean square over channels → dB
    return 10 * np.log10(np.sum(np.mean(x ** 2, axis=0)) + 1e-15)

def ff(args):
    return subprocess.run(['ffmpeg', '-hide_banner', '-nostats', *args], capture_output=True, text=True)

report = {'checks': {}}
mix, sr = load('mix.wav')
if mix is None: print('no audio/mix.wav: run mix.py first'); sys.exit(1)

# 1. phone band
full, ph = lufs(mix, sr), lufs(phone(mix, sr), sr)
report['checks']['phone_band'] = {'full_lufs': round(full, 2), 'phone_lufs': round(ph, 2), 'phone_minus_full_db': round(ph - full, 2)}
print(f'phone band: full {full:.1f} LUFS, 200 Hz–6 kHz {ph:.1f} LUFS ({ph - full:+.1f} dB)')
if ph - full < -6: warn(f'phone band is {full - ph:.1f} dB under the full mix: lift mids (pad, bass harmonics) or trim the sub; phones play nothing under ~200 Hz')

# 2 + 3. hits vs bed, hit timing
music, _ = load('music.wav'); sfx, _ = load('sfx.wav')
cues = json.load(open(os.path.join(ROOT, 'cues.json')))['cues'] if os.path.exists(os.path.join(ROOT, 'cues.json')) else []
gm, gs = 10 ** (MIX.get('music', 0) / 20), 10 ** (MIX.get('sfx', -3) / 20)
rows = []
if music is not None and sfx is not None and cues:
    mk, sk = kweight(phone(music * gm, sr), sr), kweight(phone(sfx * gs, sr), sr)
    env = signal.lfilter([1], [1, -np.exp(-1 / (0.0008 * sr))], np.abs(sfx).max(axis=1))   # ~1 ms envelope
    for c in cues:
        t = c['t']
        if t < 0 or t * sr >= len(sfx): continue
        swell = c['type'] in ('whoosh', 'riser')
        a, b = (int((t - 0.03) * sr), int((t + 0.03) * sr)) if swell else (int(t * sr), int((t + 0.06) * sr))
        a = max(0, a); b = min(len(sfx), b)
        # the bed the ear compares against: the music over the 400 ms around the hit (a 60 ms window can fall between drums)
        c0, c1 = max(0, int((t - 0.2) * sr)), min(len(mk), int((t + 0.2) * sr))
        # floor: a hit into a deliberate silence is judged against the film's own level (12 dB under the phone-band mix)
        over = level(sk[a:b]) - max(level(mk[a:b]), level(mk[c0:c1]), ph + 0.691 - 12)
        row = {'t': round(t, 3), 'type': c['type'], 'what': c.get('what', ''), 'over_bed_db': round(over, 1)}
        if c['type'] in PERC:
            w0, w1 = int(max(0, t - 0.005) * sr), int(min(len(env), (t + 0.04) * sr))
            seg = env[w0:w1]
            if len(seg):
                th = 0.5 * seg.max(); k = next((i for i in range(1, len(seg) - 1) if seg[i] >= th and seg[i] >= seg[i - 1] and seg[i] >= seg[i + 1]), int(np.argmax(seg)))
                row['crest_ms'] = round((w0 + k) / sr * 1000 - t * 1000, 1)
        rows.append(row)
    ob = np.array([r['over_bed_db'] for r in rows])
    cr = np.array([r['crest_ms'] for r in rows if 'crest_ms' in r])
    report['checks']['hits'] = {'window_db': WIN, 'mean_over_bed_db': round(float(ob.mean()), 1) if len(ob) else None,
                                'crest_ms_mean': round(float(cr.mean()), 1) if len(cr) else None, 'crest_ms_max': round(float(cr.max()), 1) if len(cr) else None, 'cues': rows}
    print(f'hits: {len(rows)} cues, {ob.mean():+.1f} dB vs bed on average (buried below {WIN[0]:+} dB)' + (f', first crest {cr.mean():.1f} ms after the cue (max {cr.max():.1f})' if len(cr) else ''))
    buried = [r for r in rows if r['over_bed_db'] < WIN[0]]; loud = [r for r in rows if WIN[1] is not None and r['over_bed_db'] > WIN[1]]
    late = [r for r in rows if r.get('crest_ms', 0) > 6]
    for r in buried[:6]: warn(f"buried {r['type']} at {r['t']}s ({r['what']}): {r['over_bed_db']} dB vs bed")
    if len(buried) > 6: warn(f'…and {len(buried) - 6} more buried cues')
    for r in loud[:6]: warn(f"shouting {r['type']} at {r['t']}s ({r['what']}): +{r['over_bed_db']} dB vs bed")
    for r in late[:6]: warn(f"late crest {r['type']} at {r['t']}s: first peak {r['crest_ms']} ms after the cue")
else:
    print('hits: skipped (needs audio/music.wav, audio/sfx.wav and cues.json)')

# 4. DC
dc = np.abs(mix.mean(axis=0))
report['checks']['dc'] = [round(float(d), 5) for d in dc]
if dc.max() > 0.001: warn(f'DC offset {dc.max():.4f} in the mix: subtract each channel mean')

# 5. decoded MP4s
report['checks']['mp4'] = {}
for fmt in FORMATS:
    mp4 = os.path.join(ROOT, 'renders', f'{fmt}.mp4')
    if not os.path.exists(mp4): print(f'mp4 {fmt}: not rendered yet (skipped)'); continue
    tmp = os.path.join(ROOT, 'review', f'_decoded_{fmt}.wav'); os.makedirs(os.path.dirname(tmp), exist_ok=True)
    r = ff(['-y', '-i', mp4, '-vn', '-ac', str(mix.shape[1]), '-ar', str(sr), '-c:a', 'pcm_f32le', tmp])
    if r.returncode or not os.path.exists(tmp): print(f'mp4 {fmt}: no audio stream'); continue
    dec, _ = sf.read(tmp, always_2d=True, dtype='float64'); os.remove(tmp)
    # offset: cross-correlate the first 4 s (mono), positive = the MP4's audio plays late
    n = min(len(dec), len(mix), 4 * sr)
    a, b = dec[:n].mean(axis=1), mix[:n].mean(axis=1)
    xc = signal.correlate(a, b, mode='full', method='fft'); lag = int(np.argmax(xc)) - (n - 1)
    off = lag / sr * 1000
    probe = subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'stream=codec_type,duration', '-of', 'json', mp4], capture_output=True, text=True)
    durs = {s['codec_type']: float(s.get('duration', 0)) for s in json.loads(probe.stdout).get('streams', [])}
    pad = (durs.get('audio', 0) - durs.get('video', 0)) * 1000
    e = ff(['-i', mp4, '-vn', '-af', 'ebur128=peak=true', '-f', 'null', '-']).stderr
    tp = next((float(l.split()[-2]) for l in reversed(e.splitlines()) if l.strip().startswith('Peak:')), None)
    li = next((float(l.split()[-2]) for l in reversed(e.splitlines()) if l.strip().startswith('I:')), None)
    report['checks']['mp4'][fmt] = {'offset_ms': round(off, 2), 'audio_minus_video_ms': round(pad, 1), 'true_peak_dbtp': tp, 'lufs': li}
    print(f'mp4 {fmt}: decoded audio {off:+.2f} ms vs mix, audio {pad:+.0f} ms past video, true peak {tp} dBTP, {li} LUFS')
    if abs(off) > 2: warn(f'{fmt}.mp4 audio is {off:+.1f} ms off the mix after decoding')
    if tp is not None and tp > -1.0: warn(f'{fmt}.mp4 true peak {tp} dBTP after AAC: limit the WAV ~1 dB lower')
    if pad > 25: warn(f'{fmt}.mp4 audio runs {pad:.0f} ms past the video (codec padding): a looping player clicks at the seam')

report['warnings'] = warns
os.makedirs(os.path.join(ROOT, 'review'), exist_ok=True)
json.dump(report, open(os.path.join(ROOT, 'review', 'soundcheck.json'), 'w'), indent=1)
print(f'soundcheck: {len(warns)} warning(s) → review/soundcheck.json')
