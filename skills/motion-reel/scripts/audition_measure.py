# Measure candidate music tracks for scripts/audition.mjs, and cut a film-length preview of each.
#   python3 scripts/audition_measure.py job.json      (job: {"duration": s, "files": [{"key", "path", "preview"}]})
# Prints JSON: per key (the track id) {bpm, tone (its musical key), length, start, score, quiet_s, preview}. librosa does the measuring; ffmpeg cuts.
#
# The preview window: candidate starts sit on every 4th tracked beat (a bar line, near enough) and must leave the
# whole film inside the track. Each is scored on what a launch film needs from its bed: energy across the window,
# a real entrance in its first 2 s (not a quiet intro), still alive in its last 3 s (under the logo), and no dead
# stretch (> 1.5 s under a quarter of the window's median level).
import json, subprocess, sys
import numpy as np, librosa

KS_MAJ = np.array([6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88])
KS_MIN = np.array([6.33, 2.68, 3.52, 5.38, 2.60, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17])
NAMES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B']


def key_of(y, sr):
    chroma = librosa.feature.chroma_cqt(y=y, sr=sr).mean(axis=1)
    best = max(((np.corrcoef(np.roll(prof, k), chroma)[0, 1], NAMES[k] + suf)
                for k in range(12) for prof, suf in ((KS_MAJ, ''), (KS_MIN, 'm'))))
    return best[1], round(float(best[0]), 2)


def measure(f, D):
    y, sr = librosa.load(f['path'], sr=22050, mono=True)
    length = len(y) / sr
    tempo, beats = librosa.beat.beat_track(y=y, sr=sr, units='time')
    bpm = float(np.atleast_1d(tempo)[0])
    key, key_conf = key_of(y[: sr * 90], sr)
    hop = 512
    rms = librosa.feature.rms(y=y, hop_length=hop)[0]
    fps = sr / hop
    at = lambda t: int(t * fps)
    starts = [b for b in beats[::4] if b + D <= length - 0.05] or ([0.0] if length >= D else [])
    best = None
    for s in starts:
        w = rms[at(s): at(s + D)]
        if len(w) < 4: continue
        med = np.median(w) + 1e-9
        quiet = w < 0.25 * med
        run, longest = 0, 0
        for q in quiet:
            run = run + 1 if q else 0; longest = max(longest, run)
        quiet_s = longest / fps
        score = (0.5 * w.mean() / (rms.max() + 1e-9)
                 + 0.3 * min(1.0, w[: at(2)].mean() / med)
                 + 0.2 * min(1.0, w[-at(3):].mean() / med)
                 - (0.3 if quiet_s > 1.5 else 0))
        if best is None or score > best[0]: best = (score, float(s), quiet_s)
    if best is None:
        return {'bpm': round(bpm, 2), 'tone': key, 'key_conf': key_conf, 'length': round(length, 2), 'start': None,
                'score': None, 'quiet_s': None, 'preview': None, 'note': f'track is shorter than the film ({length:.1f} s)'}
    score, s, quiet_s = best
    fade = min(1.0, D * 0.08)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-ss', f'{s:.3f}', '-t', f'{D:.3f}', '-i', f['path'],
                    '-af', f'afade=t=in:d=0.02,afade=t=out:st={D - fade:.3f}:d={fade:.3f}', '-ar', '48000',
                    '-b:a', '192k', f['preview']], check=True)
    return {'bpm': round(bpm, 2), 'tone': key, 'key_conf': key_conf, 'length': round(length, 2), 'start': round(s, 3),
            'score': round(float(score), 3), 'quiet_s': round(quiet_s, 2), 'preview': f['preview']}


if __name__ == '__main__':
    job = json.load(open(sys.argv[1]))
    out = {}
    for f in job['files']:
        try: out[f['key']] = measure(f, float(job['duration']))
        except Exception as e: out[f['key']] = {'error': str(e).splitlines()[0]}
    print(json.dumps(out))
