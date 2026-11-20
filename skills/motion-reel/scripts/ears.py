#!/usr/bin/env python3
"""Ears for sound effects: does each recording sound like what its cue needs? earshot's forced choice (github.com/
Leonxlnx/earshot), its model loaded once for the whole list. Run with earshot's venv Python:

  ~/tools/earshot/.venv/bin/python -I scripts/ears.py job.json [--out result.json]
  job: [{"file": path, "role": "pop", "start": s?, "end": s?, ...}, ...]   (extra keys are passed through)

Per item: p = the share the role's description wins against the near-miss readings below (forced choice), z and
verdict for the description alone, `like` = what it sounds most like in earshot's vocabulary. ok = p >= 0.5: it won the
choice; otherwise `lost_to` names the reading that beat it (a liquid bubble filed as a UI pop: p 0.06, lost to "liquid
bubbling underwater"). doubt = ok, yet the description alone is no match: a take that beats the wrong readings but
sounds most like something else (a "camera shutter" closest to a phone buzz), for the engineer to judge.
Only a lost choice rejects a library file; a doubt is flagged per film.
scripts/soundreview.mjs judges a film's takes with it, scripts/sfxlib.mjs `ears` the shared library.
"""
import json, sys

ROLES = {   # the sound the cue needs, and the readings a wrong take would match instead
    'pop':    ('a short clean soft pop, one single UI pop', ['liquid bubbling underwater', 'water dripping', 'a bird chirp', 'a knock on wood', 'a mouse click']),
    'click':  ('a single crisp UI click', ['a pop', 'a knock on wood', 'a gunshot', 'a footstep']),
    'camera': ('a camera shutter click', ['a door closing', 'a gun being cocked', 'a stapler', 'a phone vibration buzz', 'a pop']),
    'hit':    ('a heavy low impact hit, a deep boom', ['a slap', 'a punch to the body', 'a sword strike', 'a glass clink', 'a knock on a door', 'a footstep']),
    'whoosh': ('a fast air whoosh', ['wind blowing', 'white noise hiss', 'a laser zap', 'a car passing by']),
    'riser':  ('a rising swell building tension', ['a short whoosh', 'a laser zap', 'a big drum hit', 'a deep cinematic boom', 'a siren', 'a jet engine']),
    'chime':  ('a soft bright notification chime', ['a phone ringing', 'an alarm', 'a car horn', 'a glass clink', 'a buzzer']),
    'key':    ('a single keyboard key press', ['a mouse click', 'a pop', 'a knock on wood', 'a typewriter bell']),
}
ALIAS = {'shutter': 'camera', 'thump': 'hit', 'impact': 'hit', 'tick': 'click', 'typing': 'key', 'swoosh': 'whoosh'}


def judge(items):
    from earshot import api
    out = []
    for it in items:
        role = ALIAS.get(it['role'], it['role'])
        if role not in ROLES:
            out.append({**it, 'skipped': f'no description for role "{role}"'}); continue
        q, alts = ROLES[role]
        try:
            r = api.match(it['file'], q, alts=alts, start=it.get('start'), end=it.get('end'))
        except Exception as e:
            out.append({**it, 'error': str(e).splitlines()[0]}); continue
        p = r['p_vs_alts']
        rival = max(r.get('alts', []), key=lambda a: a['p'], default=None)
        out.append({**it, 'role': role, 'ok': p >= 0.5, 'doubt': p >= 0.5 and r['verdict'] == 'no match', 'p': p, 'z': r['z'], 'verdict': r['verdict'],
                    'like': [c['term'] for c in r['closest_vocab'][:3]],
                    'lost_to': rival['query'] if rival and p < 0.5 else None})
    return out


if __name__ == '__main__':
    args = sys.argv[1:]
    res = judge(json.load(open(args[0])))
    if '--out' in args: json.dump(res, open(args[args.index('--out') + 1], 'w'), indent=1)
    else: print(json.dumps(res, indent=1))
