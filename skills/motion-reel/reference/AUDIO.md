# Audio: grid, music, SFX, voiceover, mix

All commands run from the project root.

## 0. The sound tools (real recordings, never the same film twice)
Every film's music and effects are **real recordings**, picked for that film. The synth score (`music.py`) and synth effects (`sfx.mjs`) are a scratch draft only, or for a user who asks for them: they sound the same in every film. Five tools do the work; `init.sh` warns about any that are missing.

| tool | what it does here | where |
|---|---|---|
| HyperFrames `media-use` | HeyGen's catalog: 10k+ music tracks and its sound effects, on the free sign-in | `npx hyperframes skills update`; the USER runs `! npx hyperframes auth login` (never you). `npx hyperframes auth status` says which |
| Mixkit | free music (tag and genre pages) and SFX, no sign-in. Music licence: web and social only, no broadcast, no Content ID | read by `audition.mjs` and `sfxlib.mjs` |
| earshot | the ears: ranks tracks against their mood, says what each sounds most like, gates SFX by realness | `~/tools/earshot` (`.venv`) |
| real-sound | `arrange.py` plans a bar-line music edit (the track's drop on the film's drop), its `mix.py` renders it; `audit.py` / `credits.py` for licences | `~/tools/earshot/skills/real-sound` |
| real-sfx | puts a real recording on every cue in `cues.json`: rotating takes, matched brightness, tuned to the music, levelled per role | `~/tools/clipwing-skills/skills/real-sfx`, library `~/.motion-reel/sfx` |

## 1. Music → beat grid
**Audition (default).** Write three moods that are three different films' worth of sound: they differ in genre, instruments AND tempo band, and none repeats the genre of the last films (`node scripts/audition.mjs ledger`). Describe feel, instruments and tempo, not the product: "tense minimal pulse, ticking hats, building to a bright drop, 120 bpm", not "music for a CI tool". Then:
```
node scripts/audition.mjs search --mood "…" --mood "…" --mood "…"      → docs/music_options.md, audio/options/*.mp3 + index.html
```
It pulls each mood's candidates (HeyGen catalog when signed in, then Mixkit pages named by the mood's words, or `--pages synthwave,technology`), drops anything shorter than the film, off-brief genres (horror, children's, holiday…) and **every track an earlier film used** (the ledger, `~/.motion-reel/ledger.json`). It auditions 6 per mood: a film-length preview from the strongest bar-line window, measured bpm, key, whether the bars are clean enough to edit on, and earshot's rank against the mood with what it sounds like. The shortlist is the best 2 per mood by ear, one track per artist.

**STOP: the user picks.** Send the previews (SendUserFile, `audio/options/*.mp3`) and the table from `docs/music_options.md`, then ask with options (AskUserQuestion: one option per track, its line from the table as the description). Say the ear notes are measured, not heard. Not signed in to HeyGen: say in one line that signing in is free and gives 10k+ tracks, and that Mixkit alone is a smaller pool.
```
node scripts/audition.mjs pick <n> [--keep-bpm]                       → audio/music.wav, timeline.music + bpm, ledger, audio/CREDITS.md
python3 scripts/beats.py audio/music.wav --grid audio/music_grid.json
node scripts/sync.mjs
```
`pick` cuts a **bar-line edit** with real-sound: the track's top drop candidate lands on the film bar of the `drop` section in `timeline.music.sections` (or `--drop-beat`), its last bars ring out under the end card, splices only at bar lines. The film takes the track's measured tempo (folded to the octave nearest the film's), so nothing is stretched. Picture already timed (re-scoring a finished film): `--keep-bpm` time-stretches the track up to ±8 % with ffmpeg `atempo` first. `--trim [--start s]` takes a plain window instead. After a tempo change `pick` prints where the last mark now lands: re-place marks on the new `downbeats` before building on them. A track whose bars read "ambiguous" still works, but listen to the splice (earshot `timeline`, or the user). Downloads and decodes cache in `~/.motion-reel/cache`; `node scripts/audition.mjs clean` frees it (picked tracks stay).

**Supplied track** (the user's own file, or a licensed one; skip the audition): set `timeline.music.source` to `"supplied"` (it turns on the real-track mix defaults, §2), copy it to `audio/music.wav` (48 kHz WAV: `ffmpeg -i in.mp3 -ar 48000 audio/music.wav`), set `timeline.bpm` to its tempo (hint), and run `beats.py audio/music.wav`. If the track is longer than the film, pick the section first (real-sound `arrange.py <track> --film-bpm <bpm> --bars <n> --drop-film-bar <bar>` plans the edit). Put the marks on its `downbeats`.

**Synth (scratch only, or on request)** (`music.source: "synth"`): write `timeline.music.chords` (one per bar) and `sections` against the marks. Kinds: `intro` · `full` · `dark` · `build` · `gap` · `drop` · `outro`; see the header of `scripts/music.py`. Put `accents` on the logo and CTA. Change `music.seed` and the chords per film. `python3 scripts/music.py`, then `python3 scripts/beats.py audio/music.wav --stem audio/drums.wav`.

Check `beats.py` output. The max grid residual should be < 15 ms. If snapped beats are few or the BPM is off by 2×, fix the hint and rerun.

## 2. SFX
Declare every sound in `timeline.json` `sfx`, by mark or beat, with a `what`. `sync.mjs` snaps each cue to a measured hit within ±40 ms. Then:
```
node scripts/sfx-real.mjs [--video renders/draft_16x9.mp4] [--critique]    → audio/sfx.wav (real recordings, via real-sfx)
```
real-sfx gives every cue a recording from the shared library: a different take for each repeat of a kind (seeded per film, so two films start from different takes), brightness matched across the film, tonal sounds moved by whole semitones onto the music's notes, each levelled to its role against `audio/music.wav`. `--critique` prints its scorecard: **variety** below 8 means the library is thin for this film's busiest kind. Grow it: `node scripts/sfxlib.mjs grow --types pop --per 24` (Mixkit; every file gated by earshot realness), or with the HeyGen sign-in `node scripts/sfxlib.mjs heygen --type whoosh --query "short air whoosh, bright"`. Every `grow` also runs `sfxlib.mjs tidy`: a pop, click or shutter must be ONE clean hit (its peak within 25 ms of its onset, nothing earlier than 12 dB under the peak), because Mixkit's category pages mix in pours, whistles and bubbling that real-sfx's single-hit routes skip, which only narrows the takes it can rotate. Every `grow` then runs `sfxlib.mjs ears`: each pop, click, shutter, hit, whoosh, riser and chime must **sound like** its type (`scripts/ears.py`, earshot's forced choice against the readings a wrong file would match). Measured gates miss this: Mixkit's pop page holds a liquid bubble that is one clean, real hit and plays as bubbles under water (p 0.06 against "liquid bubbling"). The first pass (2026-11-06) moved 60 of 181 files: bubbles filed as pops, drum hits and short whooshes filed as risers, laser zaps filed as whooshes, sword strikes and punches filed as impacts. Only a file that loses the choice is rejected; one that wins it but matches nothing well on its own (a *doubt*) stays, and `soundreview.mjs` flags it in the film that uses it. Mixkit's free catalog holds about ten real pops, so the pop shelf stays thin until HeyGen's catalog (`sfxlib.mjs heygen --type pop`). Rejects (earshot, tidy or ears) go to `~/.motion-reel/sfx-rejected/` with the reason, outside the library real-sfx indexes, and are never fetched again. `sfxlib.mjs status` lists what the library holds. The synth (`node scripts/sfx.mjs`) is the fallback when real-sfx is missing.

**Pin a take** when the automatic one is the wrong sound for one cue: `"take": "mixkit/pop/mixkit-2358_long-pop.wav"` on the event (a file under `~/.motion-reel/sfx`, or an absolute path). `sync.mjs` carries it into `cues.json`; `sfx-real.mjs` hands real-sfx that file instead of its pick, levelled to the same role. Find candidates with real-sfx's `search.py --role pop --punchy --limit 8`, compare them with its `contact_sheet.py <ids>`, and check the one you choose with `ears.py`.
| type | use | timing |
|---|---|---|
| `pop` | something appears (word, pill, card) | on the cue |
| `click` | cursor press, button, send | on the cue |
| `tick` | typing (use `every: 0.25` over the typing window) | on the cue |
| `whoosh` | whip, morph, push-through | builds 0.3 s, PEAKS on the cue (put the cue on the landing) |
| `riser` | build into a drop | builds 2 s, PEAKS on the cue (put the cue on the drop) |
| `thump` | logo, impact | on the cue |
| `shutter` | hard cut, wipe | on the cue |
Gains: primary hits 0.7–0.9, secondary 0.45–0.6, texture 0.3–0.4. Don't stack more than two sounds on one frame.

**In key.** Effects and music are one piece. `sync.mjs` tunes every pitched effect (pop, click, tick, thump, riser) to a tone of the chord under its beat: pops and clicks walk root → 5th → 3rd, typing ticks stay on the root with a little humanising, thumps and risers land on the root. With the synth score this is automatic. For a supplied track set `music.key` (e.g. `"Am"`; `audition.mjs pick` sets it when its key estimate is confident), or `music.tune_sfx: false` to turn it off; an explicit `pitch` on an event always wins. The `sync.mjs` log shows each cue's note. With real recordings (`sfx-real.mjs`) the tuning is real-sfx's: it measures the music under each tonal sound and moves the sound by whole semitones (2.5 at most) onto a note of it, leaving noise alone.

**Under the music.** `mix.py` measures each cue against the music's median level in the phone band (200 Hz–6 kHz, K-weighted, the band `soundcheck.py` uses) and writes `audio/sfx_balance.json`. Limits: typing ticks ≤ 0 dB, pops ≤ +11 dB, clicks ≤ +4 dB, shutters ≤ +2 dB, whooshes ≤ +6 dB, risers ≤ +4 dB, logo thumps ≤ +2 dB (mostly sub, so they read low in this band), and energy above 5 kHz ≤ +3 dB against the full-band music (≤ -15 dB for a sound repeated 4+ times within 3 s). A breach prints a WARNING: lower that cue's gain (or pitch, for harshness) and rerun.
**With a real track: fewer, bigger hits** (the default since 2026-11-06). A full production track fills the phone band the synth left open, so the same cue list that worked under the synth buries half its hits. Measured re-scoring a 15 s UI film with a dense house track: 38 synth-era cues at a fixed bus level averaged −16 dB against the bed. The fix keeps the house rule (effects under the music) and works in three parts:
- **Fewer hits.** Keep the hits that mark a change: a word or card landing, a click, a cut, the logo. Drop typing ticks (the music carries typing). Cut a quick run of small pops (pills, list items) to its first and last. Drop nudges and secondary accents, or keep them under gain 0.5 as texture. `mix.py` warns above 1.5 primary hits per second, or more than 5 in any 2 s (earshot's professional references stay under about 1.7/s, median 1.25).
- **The bus as loud as the rule allows.** `timeline.mix.sfx` defaults to `"auto"` for a supplied track: `mix.py` measures every cue's headroom against its limits below and sets the SFX bus to the smallest headroom less 0.5 dB.
- **A dip under each hit.** `timeline.mix.duck_sfx` (default 3 dB for a supplied track, 0 for the synth score): the music dips by that much for about 0.2 s under each primary hit (pop, click, thump, shutter and whoosh at gain ≥ 0.5; never typing), computed from `cues.json` into `audio/music_ducked.wav`. The hit reads, and it still sits under the music.
Measured on the same film after all three: 21 cues (from 38), 1.33 primary hits per second, hits −7 dB against the bed on average, all under the music, none harsh, real-sfx sync 10/10, earshot launch-grade with realness 0.91.

## 3. Voiceover (Fish Audio MCP, when the brief asks for it)
Tools: `search_voices`, `get_voice`, `text_to_speech` (returns a permanent audio URL), `get_credit_balance`.
1. Write the script one line per shot, in the shotlist. Short lines of 2–3 s each, with the brand's punctuation.
2. Cost is 1 credit per UTF-8 byte of text, audio tags included. Put the total byte count and `get_credit_balance` in the shotlist message, so the user's OK covers the spend.
3. Choose the voice. Test the TIGHTEST line on 2–3 candidates first; most narrator voices read too slowly for 2–3 s beats. A confident, energetic narrator voice usually fits. Start with the one the user names, or search `search_voices` (language en, sort by task_count). Avoid celebrity-clone voices.
4. Generate one `text_to_speech` call per line. Add delivery tags such as `[confident]` or `[fast-paced]` in brackets; they are performed, not spoken. Download each take: `curl -L -o audio/vo/l1.mp3 "<url>"`.
5. Run `python3 scripts/vo.py --scan` to list the speech segments in every take. Write `vo.json` phrases: cut at silences, `at` = the beat or mark where the phrase starts, and `tempo` 0.85–1.2 only on a phrase that must fit.
6. Run `python3 scripts/vo.py` (→ `audio/vo.wav`, `audio/vo_placed.json`), then `node scripts/sync.mjs`. `window.VO` then holds phrase times, so kinetic words can land with the voice (`C.beatAt(p.t0)`).
7. Words on screen match the VO word-for-word, or they're a deliberate shorter caption. Never a paraphrase.

## 4. Mix and master
```
python3 scripts/mix.py            → audio/mix.wav  (-14 LUFS integrated, true peak ≤ -1 dBTP, 48 kHz 24-bit)
```
- **Levels:** set them in `timeline.mix` (dB). SFX default to -3 dB under the synth score, and to `"auto"` under a supplied track (as loud as the balance limits allow, see §2). `duck_sfx` sets the dip under each hit (3 dB under a supplied track, 0 under the synth). A number in the timeline always wins.
- **Ducking:** music ducks under the VO with a side-chain.
- **Loudness:** linear gain into a limiter at 4× oversampling (synth transients produce inter-sample overs).
- **Warnings:** if it prints a WARNING, the limiter is working too hard. Lower the loudest stem, usually SFX, and rerun.
- **Muxing:** `render.mjs` muxes `audio/mix.wav` automatically. After a remix, run `node scripts/render.mjs --mux --all` instead of re-rendering.

## 5. Sync checks (review.py)
`metrics.json.sync` lists, per cue, the visual onset minus the audio onset.
- **Target:** hits (pop, click, thump, shutter) within ±45 ms.
- **Picture late (positive):** lead the visual with `C.spHit`, or move the cue.
- **Picture early (negative, beyond -45 ms):** reduce the lead.
- **Whoosh/riser:** these build into their cue by design. Judge them by ear and eye.
- **Continuous motion fools the metric.** Where something is already moving near a hit (a needle sweeping, a camera push), the visual-onset detector latches onto that motion and reports a false offset. Hand-time those hits: step through `--at` stills around the cue a frame apart, find the frame where the hit lands on screen, and set the cue from it. Trust the stills over the number.

## 6. Measured sound checks (soundcheck.py)
`python3 scripts/soundcheck.py --all` after `mix.py`, and again after the final render. The model can't listen, so it measures:
- **Phone band:** loudness of the mix in 200 Hz–6 kHz against the full mix. More than 6 dB down means the energy sits where phone speakers play nothing (the feed plays on phones): lift the pad and bass harmonics, trim the sub.
- **Hits vs bed:** each cue's first 60 ms (K-weighted, phone band) against the music around it. Below -12 dB it is buried: nobody hears it. Loud is mix.py's call (house rule: effects sit under the music). `timeline.mix.hit_window: [lo, hi]` changes the window.
- **Crest timing:** the first waveform crest of every click, tick, pop, thump and shutter must land within 6 ms of its cue for synth effects, and within one frame for real recordings (`audio/sfx.source` = real-sfx, written by `sfx-real.mjs`): a real sound has a natural attack, and the professional placement is its peak up to a frame after the picture.
- **The bed is the music as heard:** after a dip (`duck_sfx`) the hits are measured against `audio/music_ducked.wav`, at the SFX bus level `mix.py` actually used (`audio/sfx_balance.json` → `sfx_bus_db`).
- **DC** per channel under 0.001.
- **Decoded MP4:** the AAC in each `renders/<fmt>.mp4` decoded and lined up with `mix.wav` (offset ≤ 2 ms), audio padding past the video (≤ 25 ms, or a looping player clicks), and true peak after encoding (≤ -1 dBTP: AAC can lift it).
- **Music seams:** each bar-line cut in `audio/music_edit.json`: a click (an 8 kHz+ burst more than 3× the loudest of the second around it) or a hole (the 30 ms at the cut 6 dB under both sides). The level change across a cut is reported, not warned: the drop is the edit's point.
- **Mono:** phones fold to mono. The fold may lose up to 3 dB over the film (unrelated channels lose 3) and 4 dB in any 400 ms; more means something cancels, usually a widened pad or reverb.
- **Edges:** sound from frame 0 (the first 0.5 s within 15 dB of the film's level: the hook) and no hard stop (the last 20 ms under −24 dBFS, unless `timeline.loop`).

## 7. Against professional launch films (earshot critique)
After the final mux: `~/tools/earshot/.venv/bin/earshot critique renders/16x9.mp4`. It scores the soundtrack against 7 professional launch films (loudness, arc, ending, hit density, spectrum, stereo, **realness**) and names fixes with timestamps. Ship at "launch-grade" with no critical issue; realness below 0.77 means it still sounds code-made. Its "salient hit density" counts the music's own drums too: a 128 bpm four-on-the-floor track is 2.1 kicks per second by itself, so with such a track that number can't be fixed through the effects. Judge the effects by `mix.py`'s hit density (§2) instead. Measured 2026-11-06 re-scoring a 15 s UI film: synth score + synth SFX "needs work", realness 0.22 (critical); the real track + real SFX "launch-grade", realness 0.89.

## 8. The sound engineer
Sound has one owner: the **sound engineer**, a dedicated subagent (`sound-engineer`, in `~/.claude/agents/`, installed by video-studio's `install.sh`; where it is missing, spawn a general-purpose subagent with this section as its brief). The director never mixes; the engineer never touches picture.

| owns | never touches |
|---|---|
| `audio/`, `timeline.music`, the `gain` / `nudge` / `take` of every `timeline.sfx` event (in crew mode the EDL's `sfx`), adding or dropping SFX events, `timeline.mix`, the shared library (`sfxlib.mjs`), `docs/sound_report.md`, `review/sound/` | picture, marks, the cut, text. Timing wishes (a cue that needs its picture moved, a hit with no picture to land on) go in its report to the director or editor |

**When.** (1) The music audition (§1): it writes the three moods from the brief, runs `audition.mjs search`, reads every option's measurements and ear notes, and returns the shortlist with its recommendation and why. The user still picks (the director asks). (2) The sound pass after picture lock (SKILL.md step 14). (3) Every critique round whose sound score is under 8. Resume the same engineer for fix rounds (SendMessage to its id): it keeps its reasons.

**It cannot hear.** It reads sound as numbers, words (earshot) and pictures (the sound sheet). It says what it measured, never that it listened, and names the moments a person should hear.

**The loop** (at least two rounds, until every score is 8 or more):
1. **Get the sounds.** `node scripts/sync.mjs && node scripts/sfx-real.mjs --critique`. A kind the film uses often with fewer than 8 takes on the shelf (`sfxlib.mjs status`), or variety under 8: `sfxlib.mjs grow --types <kind>` (or `heygen` when signed in). New files pass realness, tidy and ears on the way in.
2. **Check and analyse.** `node scripts/soundreview.mjs`, then read `review/sound/report.md` top to bottom. It re-mixes, runs soundcheck, real-sfx's critique and verify, judges every take by ear, and runs earshot's critique and sheet on the film as heard. LOOK at `review/sound/sheet.png`: does every visual event that matters get a sound (red diamond = a cut without one), do the hits read as what they should be, does the loudness line hold. LOOK at `review/sound/design.png`: spacing, piles of sounds, low end only on the big moments.
3. **Score** the six criteria below, each with evidence: a time, a number, what the sheet shows.
4. **Fix the three worst**, each with the lever that owns it, then go back to 1:

| problem | lever |
|---|---|
| a take sounds wrong (`ok: no`), or a doubt the sheet confirms | pin a better take (§2). A file wrong for every film: move it to the rejects (`sfxlib.mjs ears` does it for lost choices) |
| the hook's sound is weak | the best take in the film on frame 0; pin it |
| buried hit | fewer hits around it, a higher gain, a brighter take. Never widen soundcheck's window, never above the music |
| too many hits | drop secondary cues or put them under gain 0.5; let the music carry cuts |
| hit off its frame | `nudge` on the event (beats, + later) |
| repeats (a file 4+ times, variety < 8) | grow the shelf, or pin distinct takes |
| a cut with no sound that matters | add a cue on it (whoosh into it, a hit on it), or keep it as a deliberate stop-down |
| music seam click or hole, mono loss, phone band | the track's: re-cut (`pick --drop-beat`, `--trim --start`), or re-audition. Never EQ a supplied track to hide it |
| mix.py WARNING, loudness, true peak | the gain of the loudest stem, never the limiter |

5. **Report** in `docs/sound_report.md`, one section per round: the scores with evidence, what changed and why, what is still measured weak, and the moments to hear (real-sfx's listen list in the report).

**Scorecard** (1–10 each; 8 is the floor):

| criterion | 8 or more means | evidence |
|---|---|---|
| Music fit | the film's genre, energy and arc; its drop on the film's drop; rings out on the last bar; no other film in the ledger uses it; no seam click or hole | audition notes, sheet sections, seams |
| Hits heard | every primary hit audible under the music (between −12 and −2 dB against the bed, average around −7), none on top | soundcheck hits table |
| Right sounds | every take sounds like its cue (`ok`), and the hook's take is the best in the film | takes table |
| Sync | every hit on its frame (verify, crest timing), every visual event that matters has a sound | verify, sheet |
| Restraint and variety | at most 1.5 primary hits per second, no file more than 3 times, a distinct take per repeat, a stop-down before the biggest hit where it helps | mix.py density, takes table, real-sfx variety |
| Master and translation | −14 LUFS, true peak ≤ −1 dBTP after encoding, phone band within 6 dB, mono within 3 dB, sound from frame 0, a clean ending, earshot launch-grade with realness ≥ 0.77 | soundcheck, earshot |

Sound ships when every score is 8 or more, `review/sound/report.md` has no blocker, and `mix.py` prints no WARNING.

