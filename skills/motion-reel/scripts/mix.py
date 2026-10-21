# Mix music + sfx + voiceover → audio/mix.wav at -14 LUFS integrated, ≤ -1 dBTP, 48 kHz 24-bit. Run from the project root.
#   python3 scripts/mix.py
# Inputs (any may be missing except music): audio/music.wav, audio/sfx.wav, audio/vo.wav
# Levels in dB from timeline.json "mix": { "music": 0, "sfx": -3, "vo": 0, "duck": true }
# The music is trimmed/padded to timeline.duration with a 0.3 s tail fade, and side-chain ducked under the VO.
import json, os, subprocess

TL = json.load(open('timeline.json'))
DUR = float(TL['duration'])
LV = {'music': 0.0, 'sfx': -3.0, 'vo': 0.0, 'duck': True, **(TL.get('mix') or {})}
have = {k: os.path.exists(f'audio/{k}.wav') for k in ('music', 'sfx', 'vo')}
if not have['music']: raise SystemExit('audio/music.wav missing (python3 scripts/music.py, or copy the supplied track there)')


def ff(args, capture=False):
    r = subprocess.run(['ffmpeg', '-hide_banner', '-y', *args], capture_output=True, text=True)
    if r.returncode: raise SystemExit(r.stderr[-2000:])
    return r.stderr


inputs, chains, labels = [], [], []
def inp(name, gain, mono_to_stereo=False):
    inputs.extend(['-i', f'audio/{name}.wav']); i = len(inputs) // 2 - 1
    up = ',pan=stereo|c0=c0|c1=c0' if mono_to_stereo else ',aformat=channel_layouts=stereo'
    chains.append(f'[{i}:a]aresample=48000{up},apad,atrim=0:{DUR},volume={gain}dB[{name}]')
inp('music', LV['music'])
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
print(f"audio/mix.wav  inputs: {', '.join(k for k, v in have.items() if v)}  levels music {LV['music']} / sfx {LV['sfx']} / vo {LV['vo']} dB"
      f"{'  (music ducked under VO)' if have['vo'] and LV['duck'] else ''}")
print(f'integrated {I:.1f} LUFS (target -14)   true peak {TP:.1f} dBTP (limit -1)   gain {gain:+.1f} dB into the limiter')
if abs(I + 14) > 0.5 or TP > -1: print('WARNING: off target — the limiter is working too hard; lower the loudest stem (usually sfx) and rerun')

# SFX balance: effects sit UNDER the music, not on top of it, and nothing is harsh. Each cue's level is measured in the
# phone band (200 Hz–6 kHz, K-weighted: the same band soundcheck.py's "hit vs bed" uses) against the music's median 400 ms
# level in that band, so a less sub-heavy score moves both checks together. Its energy above 5 kHz is measured against the
# music's full-band median 400 ms level. A cue overlapping a louder sound that is still sounding is judged with it.
#   tick (texture) ≤ 0 dB · pop ≤ +11 dB · click ≤ +4 dB · shutter ≤ +2 dB · whoosh ≤ +6 dB · riser ≤ +4 dB · thump (logo, impact) ≤ +2 dB
#   (phone band, calibrated 2026-10-16 on the four bench films with their stored scores: they pass, 0.3–0.7 dB to spare.
#   A thump is mostly sub, so it reads low here. No bench film has a riser: its limit is the whoosh's less the 1.6 dB a
#   riser loses against a whoosh when the reference moved from full band to phone band.)
#   bright energy (> 5 kHz) ≤ +3 dB for any cue; ≤ -15 dB when a type repeats 4+ times within 3 s (repeated little sounds)
if have['sfx'] and os.path.exists('cues.json'):
    import numpy as np, soundfile as sf
    from scipy import signal
    mus, sr = sf.read('audio/music.wav'); sfx, _ = sf.read('audio/sfx.wav')
    mono = lambda a: a.mean(1) if a.ndim > 1 else a
    mus = mono(mus) * 10 ** (LV['music'] / 20); sfx = mono(sfx) * 10 ** (LV['sfx'] / 20)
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
    LIM = {'tick': 0, 'pop': 11, 'click': 4, 'shutter': 2, 'whoosh': 6, 'riser': 4, 'thump': 2}
    cues = json.load(open('cues.json'))['cues']; rows, warn = [], []
    SPAN = {'click': (0, 0.06), 'tick': (0, 0.035), 'pop': (0, 0.1), 'thump': (0, 0.6), 'whoosh': (0.3, 0.14), 'riser': (2.0, 0.03), 'shutter': (0, 0.09)}   # (lead, tail) s, as sfx.mjs
    for k, c in enumerate(cues):
        lo, hi = (c['t'] - 0.15, c['t'] + 0.02) if c['type'] in ('whoosh', 'riser') else (c['t'], c['t'] + 0.06)
        # judged together with a louder sound still sounding over this window (a thump's 0.6 s tail, a riser's build)
        if any(o is not c and o['t'] - SPAN.get(o['type'], (0, 0.1))[0] < hi and o['t'] + SPAN.get(o['type'], (0, 0.1))[1] > lo
               and (o['gain'] > c['gain'] or (o['gain'] == c['gain'] and o['t'] < c['t']) or o['type'] in ('thump', 'riser', 'whoosh') and c['type'] not in ('thump', 'riser', 'whoosh')) for o in cues): continue
        i, j = max(0, int(lo * sr)), min(len(sfx), int(hi * sr))
        lev, hf = round(db(sfx_b[i:j]) - ref, 1), round(db(sfx_hf[i:j]) - ref_full, 1)
        rep = sum(1 for o in cues if o['type'] == c['type'] and abs(o['t'] - c['t']) <= 1.5) >= 4
        r = {'t': c['t'], 'type': c['type'], 'what': c.get('what', ''), 'level_db': lev, 'bright_db': hf}
        if lev > LIM.get(c['type'], 3): warn.append((c['type'], r['what'], 'too loud', c['t'], f"{lev:+.1f} dB vs the music (limit {LIM.get(c['type'], 3):+d}): lower its gain"))
        if hf > (-15 if rep else 3): warn.append((c['type'], r['what'], 'harsh', c['t'], f"bright energy {hf:+.1f} dB vs the music{' (repeated)' if rep else ''}: lower gain or pitch"))
        rows.append(r)
    json.dump({'music_ref_db': round(ref, 1), 'music_ref_band': '200 Hz–6 kHz, K-weighted', 'music_ref_full_db': round(ref_full, 1), 'limits_db': LIM, 'cues': rows}, open('audio/sfx_balance.json', 'w'), indent=1)
    print(f'sfx balance: {len(rows)} cues vs music → audio/sfx_balance.json' + ('' if warn else '  (all sit under the music, none harsh)'))
    if warn:
        grp = {}
        for ty, what, kind, t, msg in warn: grp.setdefault((ty, what, kind), []).append((t, msg))
        print('WARNING: sfx on top of the music or harsh:')
        for (ty, what, kind), v in grp.items():
            print(f"  {v[0][0]:6.2f}s {ty:7} {kind}: {v[0][1]}{f'  (×{len(v)})' if len(v) > 1 else ''}  — {what}")
