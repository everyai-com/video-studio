# Mix music + sfx + voiceover → audio/mix.wav at -14 LUFS integrated, ≤ -1 dBTP, 48 kHz 24-bit. Run from the project root.
#   python3 scripts/mix.py
# Inputs (any may be missing except music): audio/music.wav, audio/sfx.wav, audio/vo.wav
# Levels in dB from timeline.json "mix": { "music": 0, "sfx": -3 | "auto", "vo": 0, "duck": true, "duck_sfx": 3 }
# sfx "auto" (the default for a supplied track): the SFX bus as loud as the balance limits below allow (see there).
# The music is trimmed/padded to timeline.duration with a 0.3 s tail fade, and side-chain ducked under the VO.
# duck_sfx: under each primary hit (pop, click, thump, shutter, whoosh at gain >= 0.5; never typing ticks) the music
# dips by this many dB for ~0.2 s (5 ms in, 60 ms hold, 160 ms raised-cosine release; whooshes from 0.1 s before their
# peak), written to audio/music_ducked.wav. A full production track fills the phone band the synth score left open, so
# the dip is what lets a hit read while it still sits under the music. Default 3 dB for a supplied track (audition.mjs),
# 0 for the synth score (its gaps already make room). Deterministic: computed from cues.json, not a compressor.
import json, os, subprocess

TL = json.load(open('timeline.json'))
DUR = float(TL['duration'])
SUPPLIED = (TL.get('music') or {}).get('source', 'synth') not in ('synth', 'audition')   # 'audition' = not picked yet
LV = {'music': 0.0, 'sfx': 'auto' if SUPPLIED else -3.0, 'vo': 0.0, 'duck': True, 'duck_sfx': 3.0 if SUPPLIED else 0.0, **(TL.get('mix') or {})}
have = {k: os.path.exists(f'audio/{k}.wav') for k in ('music', 'sfx', 'vo')}
if not have['music']: raise SystemExit('audio/music.wav missing (python3 scripts/music.py, or copy the supplied track there)')
PRIMARY = ('pop', 'click', 'thump', 'shutter', 'whoosh')
CUES = json.load(open('cues.json'))['cues'] if os.path.exists('cues.json') else []
hits = [c for c in CUES if c['type'] in PRIMARY and c.get('gain', 0.8) >= 0.5]
music_src = 'music'
if os.path.exists('audio/music_ducked.wav'): os.remove('audio/music_ducked.wav')
if have['sfx'] and hits and LV['duck_sfx'] > 0:
    import numpy as np, soundfile as sf
    mus, msr = sf.read('audio/music.wav', always_2d=True, dtype='float32')
    t = np.arange(len(mus)) / msr; f = np.zeros(len(mus), dtype='float32')
    for c in hits:
        a = c['t'] - (0.1 if c['type'] == 'whoosh' else 0.005); h = c['t'] + 0.06; r = h + 0.16
        i0, i2 = (max(0, min(len(f), int(x * msr))) for x in (a - 0.005, r))
        ta = t[i0:i2]
        seg = np.where(ta < a, (ta - (a - 0.005)) / 0.005, np.where(ta < h, 1.0, 0.5 + 0.5 * np.cos(np.pi * (ta - h) / 0.16)))
        f[i0:i2] = np.maximum(f[i0:i2], np.clip(seg, 0, 1))
    sf.write('audio/music_ducked.wav', mus * (10 ** (-LV['duck_sfx'] * f / 20))[:, None], msr, subtype='FLOAT')
    music_src = 'music_ducked'


def ff(args, capture=False):
    r = subprocess.run(['ffmpeg', '-hide_banner', '-y', *args], capture_output=True, text=True)
    if r.returncode: raise SystemExit(r.stderr[-2000:])
    return r.stderr


# SFX balance: effects sit UNDER the music, not on top of it, and nothing is harsh. Each cue's level is measured in the
# phone band (200 Hz–6 kHz, K-weighted: the same band soundcheck.py's "hit vs bed" uses) against the music's median 400 ms
# level in that band, so a less sub-heavy score moves both checks together. Its energy above 5 kHz is measured against the
# music's full-band median 400 ms level. A cue overlapping a louder sound that is still sounding is judged with it.
#   tick (texture) ≤ 0 dB · pop ≤ +11 dB · click ≤ +4 dB · shutter ≤ +2 dB · whoosh ≤ +6 dB · riser ≤ +4 dB · thump (logo, impact) ≤ +2 dB
#   (phone band, calibrated 2026-10-16 on the four bench films with their stored scores: they pass, 0.3–0.7 dB to spare.
#   A thump is mostly sub, so it reads low here. No bench film has a riser: its limit is the whoosh's less the 1.6 dB a
#   riser loses against a whoosh when the reference moved from full band to phone band.)
#   bright energy (> 5 kHz) ≤ +3 dB for any cue; ≤ -15 dB when a type repeats 4+ times within 3 s (repeated little sounds)
# Both measures move dB for dB with the SFX bus, so one pass at 0 dB gives every cue's headroom: "sfx": "auto" (the
# default for a supplied track) sets the bus to the smallest headroom less 0.5 dB, i.e. as loud as the house rule allows.
LIM = {'tick': 0, 'pop': 11, 'click': 4, 'shutter': 2, 'whoosh': 6, 'riser': 4, 'thump': 2}
def balance0():
    import numpy as np, soundfile as sf
    from scipy import signal
    mus, sr = sf.read('audio/music.wav'); sfx, _ = sf.read('audio/sfx.wav')
    mono = lambda a: a.mean(1) if a.ndim > 1 else a
    mus = mono(mus) * 10 ** (LV['music'] / 20); sfx = mono(sfx)
    bh, ah = signal.butter(4, 5000 / (sr / 2), 'high'); sfx_hf = signal.lfilter(bh, ah, sfx)
    def band(x):   # 200 Hz–6 kHz band-pass, then BS.1770 K-weighting (as soundcheck.py)
        x = signal.sosfilt(signal.butter(4, [200, 6000], btype='band', fs=sr, output='sos'), x)
        K = np.tan(np.pi * 1681.9744509555319 / sr); Q = 0.7071752369554193; Vh = 10 ** (3.99984385397 / 20); Vb = Vh ** 0.499666774155; a0 = 1 + K / Q + K * K
        x = signal.lfilter([(Vh + Vb * K / Q + K * K) / a0, 2 * (K * K - Vh) / a0, (Vh - Vb * K / Q + K * K) / a0], [1, 2 * (K * K - 1) / a0, (1 - K / Q + K * K) / a0], x)
        K = np.tan(np.pi * 38.13547087613982 / sr); Q = 0.5003270373253953; a0 = 1 + K / Q + K * K
        return signal.lfilter([1, -2, 1], [1, 2 * (K * K - 1) / a0, (1 - K / Q + K * K) / a0], x)
    mus_b, sfx_b = band(mus), band(sfx)
    db = lambda v: float(20 * np.log10(np.sqrt(np.mean(v ** 2)) + 1e-9)) if len(v) else -120.0
    w = int(0.4 * sr); median = lambda x: float(np.median([s for s in (db(x[i:i + w]) for i in range(0, len(x) - w, w)) if s > -60] or [-20]))
    ref, ref_full = median(mus_b), median(mus)
    cues, rows = json.load(open('cues.json'))['cues'], []
    SPAN = {'click': (0, 0.06), 'tick': (0, 0.035), 'pop': (0, 0.1), 'thump': (0, 0.6), 'whoosh': (0.3, 0.14), 'riser': (2.0, 0.03), 'shutter': (0, 0.09)}   # (lead, tail) s, as sfx.mjs
    for c in cues:
        lo, hi = (c['t'] - 0.15, c['t'] + 0.02) if c['type'] in ('whoosh', 'riser') else (c['t'], c['t'] + 0.06)
        # judged together with a louder sound still sounding over this window (a thump's 0.6 s tail, a riser's build)
        if any(o is not c and o['t'] - SPAN.get(o['type'], (0, 0.1))[0] < hi and o['t'] + SPAN.get(o['type'], (0, 0.1))[1] > lo
               and (o['gain'] > c['gain'] or (o['gain'] == c['gain'] and o['t'] < c['t']) or o['type'] in ('thump', 'riser', 'whoosh') and c['type'] not in ('thump', 'riser', 'whoosh')) for o in cues): continue
        i, j = max(0, int(lo * sr)), min(len(sfx), int(hi * sr))
        rep = sum(1 for o in cues if o['type'] == c['type'] and abs(o['t'] - c['t']) <= 1.5) >= 4
        rows.append({'t': c['t'], 'type': c['type'], 'what': c.get('what', ''), 'lev0': db(sfx_b[i:j]) - ref, 'hf0': db(sfx_hf[i:j]) - ref_full,
                     'hf_lim': -15 if rep else 3})
    return rows, ref, ref_full
B0 = balance0() if have['sfx'] and os.path.exists('cues.json') else None
if LV['sfx'] == 'auto' or (LV['sfx'] is None):
    LV['sfx'] = -3.0
    if B0 and B0[0]:
        head = min(min(LIM.get(r['type'], 3) - r['lev0'], r['hf_lim'] - r['hf0']) for r in B0[0])
        LV['sfx'] = round(max(-12.0, min(10.0, head - 0.5)) * 2) / 2


inputs, chains, labels = [], [], []
def inp(name, gain, mono_to_stereo=False, file=None):
    inputs.extend(['-i', f'audio/{file or name}.wav']); i = len(inputs) // 2 - 1
    up = ',pan=stereo|c0=c0|c1=c0' if mono_to_stereo else ',aformat=channel_layouts=stereo'
    chains.append(f'[{i}:a]aresample=48000{up},apad,atrim=0:{DUR},volume={gain}dB[{name}]')
inp('music', LV['music'], file=music_src)
chains[-1] = chains[-1].replace('[music]', f',afade=t=out:st={DUR - 0.3}:d=0.3[music]')
if have['sfx']: inp('sfx', LV['sfx'])
if have['vo']:
    inp('vo', LV['vo'], mono_to_stereo=True)
    if LV['duck']:
        chains.append('[vo]asplit[vo_out][vo_key]')
        chains.append('[music][vo_key]sidechaincompress=threshold=0.04:ratio=4:attack=15:release=280:makeup=1[music_out]')
ducked = have['vo'] and LV['duck']
labels = (['[music_out]'] if ducked else ['[music]']) + (['[sfx]'] if have['sfx'] else []) + ((['[vo_out]'] if ducked else ['[vo]']) if have['vo'] else [])
graph = ';'.join(chains) + f";{''.join(labels)}amix=inputs={len(labels)}:normalize=0:duration=first,alimiter=limit=0.95:level=false[mix]"
ff([*inputs, '-filter_complex', graph, '-map', '[mix]', '-c:a', 'pcm_f32le', 'audio/mix_raw.wav'])

# loudness: linear gain to -14 LUFS into a -1.5 dBFS limiter run at 4x oversampling (synth transients make
# inter-sample overs; a 48 kHz limiter lets true peak reach 0 dBTP), re-measured and corrected
def measure(path):
    e = ff(['-nostats', '-i', path, '-af', 'ebur128=peak=true', '-f', 'null', '-'])
    summ = e[e.rfind('Summary'):]
    get = lambda k: float(next(l.split()[1] for l in summ.splitlines() if l.strip().startswith(k)))
    return get('I:'), get('Peak:')
I0, _ = measure('audio/mix_raw.wav'); gain = -14 - I0
for _ in range(3):
    ff(['-i', 'audio/mix_raw.wav', '-af', f'volume={gain:.2f}dB,aresample=192000,alimiter=limit=0.841:attack=1:release=40:level=false,aresample=48000', '-ar', '48000', '-c:a', 'pcm_s24le', 'audio/mix.wav'])
    I, TP = measure('audio/mix.wav')
    if abs(I + 14) <= 0.15: break
    gain += -14 - I
dip_note = f"  (music dips {LV['duck_sfx']:g} dB under {len(hits)} hits)" if music_src == 'music_ducked' else ''
print(f"audio/mix.wav  inputs: {', '.join(k for k, v in have.items() if v)}  levels music {LV['music']} / sfx {LV['sfx']} / vo {LV['vo']} dB"
      f"{'  (music ducked under VO)' if have['vo'] and LV['duck'] else ''}"
      f"{dip_note}")
print(f'integrated {I:.1f} LUFS (target -14)   true peak {TP:.1f} dBTP (limit -1)   gain {gain:+.1f} dB into the limiter')
if abs(I + 14) > 0.5 or TP > -1: print('WARNING: off target — the limiter is working too hard; lower the loudest stem (usually sfx) and rerun')

if B0:
    rows, warn = [], []
    for r in B0[0]:
        lev, hf = round(r['lev0'] + LV['sfx'], 1), round(r['hf0'] + LV['sfx'], 1)
        rows.append({'t': r['t'], 'type': r['type'], 'what': r['what'], 'level_db': lev, 'bright_db': hf})
        if lev > LIM.get(r['type'], 3): warn.append((r['type'], r['what'], 'too loud', r['t'], f"{lev:+.1f} dB vs the music (limit {LIM.get(r['type'], 3):+d}): lower its gain"))
        if hf > r['hf_lim']: warn.append((r['type'], r['what'], 'harsh', r['t'], f"bright energy {hf:+.1f} dB vs the music{' (repeated)' if r['hf_lim'] < 0 else ''}: lower gain or pitch"))
    json.dump({'music_ref_db': round(B0[1], 1), 'music_ref_band': '200 Hz–6 kHz, K-weighted', 'music_ref_full_db': round(B0[2], 1), 'sfx_bus_db': LV['sfx'], 'limits_db': LIM, 'cues': rows}, open('audio/sfx_balance.json', 'w'), indent=1)
    print(f'sfx balance: {len(rows)} cues vs music → audio/sfx_balance.json' + ('' if warn else '  (all sit under the music, none harsh)'))
    if warn:
        grp = {}
        for ty, what, kind, t, msg in warn: grp.setdefault((ty, what, kind), []).append((t, msg))
        print('WARNING: sfx on top of the music or harsh:')
        for (ty, what, kind), v in grp.items():
            print(f"  {v[0][0]:6.2f}s {ty:7} {kind}: {v[0][1]}{f'  (×{len(v)})' if len(v) > 1 else ''}  — {what}")

# Hit density under a full track: fewer, bigger hits. Professional launch films (earshot critique's 7 references) keep
# salient hits under ~1.7/s, median 1.25/s; a dense real track masks the rest anyway. Counted on the primary hits the
# dip keys on; typing ticks and quiet texture don't count. The synth score is exempt (sparse by design).
if SUPPLIED and hits:
    ts = sorted(c['t'] for c in hits)
    rate = len(ts) / DUR
    busy = max(sum(1 for u in ts if s0 <= u < s0 + 2) for s0 in ts)
    print(f'hit density: {len(ts)} primary hits, {rate:.2f}/s, busiest 2 s holds {busy}')
    if rate > 1.5 or busy > 5:
        print(f'WARNING: too many hits for a full track ({rate:.2f}/s, limit 1.5; busiest 2 s {busy}, limit 5): keep the hits that '
              'mark a change, drop or lower secondary ones below gain 0.5, let the music carry the cuts (AUDIO.md §2)')
