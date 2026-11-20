# Crew mode: director, artists, editor, sound engineer, critic

A studio's way of making a film, run as agents with hand-offs. Each role owns one artefact and touches nothing else. That way the edit can change without anyone rewriting a shot, and every lane's artist builds their shot in parallel.

| Role | Owns | Never touches |
|---|---|---|
| **Director** (you, the main agent) | `docs/treatment.md`: the style (reference/STYLES.md, with its `Style:` block and the bans it lifts), logline, the signature moment, the arc, one row per shot (intent, lane, hero move, exact text, hand-off), sound plan, banned list. Approves the cut. | shot code |
| **Editor** (you, after the director) | `docs/edl.json` (the edit decision list): shot order, length in beats, cut type per hand-off, local marks, SFX, music sections, L-cuts, poster. Compiles it into `timeline.json`. | shot code |
| **Lane artists** (one subagent per shot, in parallel) | `film/shots/<id>.js` plus their lane's own assets (`anatomy/<name>/`, `clayzo/<shot>/`, brush marks inside the shot file) | the EDL, the timeline, `index.html`, other shots |
| **Sound engineer** (the `sound-engineer` subagent: AUDIO.md §8; audition at the beat grid, sound pass after picture lock) | `audio/`, `music`, the EDL's `sfx` gains, nudges and takes (adding or dropping SFX events), `mix`, the shared SFX library, `docs/sound_report.md`, `review/sound/` | picture, marks, cuts, text: timing wishes go in its report |
| **Critic** (a fresh subagent) | `docs/review_log.md`, scored with `reference/CRITIQUE.md` | anything else |

## Flow
1. **Treatment** (director): `cp scripts/crew-templates/treatment.md docs/`, fill it. Pick the lane per shot by the lane rules (SKILL.md "Four lanes, one film"). **STOP for the user** exactly like the shotlist gate.
2. **Edit list** (editor): `cp scripts/crew-templates/edl.json docs/`.
   - Lay the shots on the beat grid. Cuts go on beats, scene changes on bars.
   - Pick each hand-off: `hard`, `match` (name the shape and where it sits on screen: a contract between two artists), `whip` (`dir`), `wipe`, `push`. `lead` adds an L-cut, where the next shot's music arrives first.
   - Text lines are `{ say, at, out }` so their holds can be checked.
   - Then run `node scripts/edl.mjs check`. It checks lanes, cuts on the grid, something new every 2–4 s, reading holds, the hook by beat 4, end-card length and no crossfades.
   - Then `node scripts/edl.mjs compile && node scripts/sync.mjs`. That writes the timeline's duration, every mark (`<shot>`, `<shot>_end`, `<shot>.<mark>`), music sections, SFX, the poster, and the shot `<script>` block in `film/index.html`.
   - `node scripts/edl.mjs new <id> --lane <lane>` creates each shot file from the template.
3. **Artists** (parallel): spawn one subagent per shot with the brief below. Each builds, checks and scores its own shot window. Its report names any timing change it wants. The editor decides, never the artist.
4. **Editor pass** (assembly):
   - `render.mjs --sheet`, then `--range` across every cut. Watch each hand-off: does the match land, does the whip read?
   - `--graph` on each cut: no dead start into a cut, no static run.
   - Then `--reading --audit --verify`.
   - Re-time in `docs/edl.json` (lengthen a hold, move a mark, change a cut), then `compile` and `sync` again. Shots follow, because they read every beat through `S.at()`.
5. **Sound pass** (the sound engineer, AUDIO.md §8). Gains, takes and sync live in the EDL's `sfx`; a cue takes `nudge` in beats (+ later) to sit on its picture without moving its mark (`review.py`'s `sync.cues` has each hit's visual-minus-audio offset). The engineer runs `edl.mjs compile`, `sync.mjs` and `sfx-real.mjs --critique`, then `soundreview.mjs`, and scores and fixes until every score is 8 or more. A timing wish (move a picture to its hit) comes back to the editor.
6. **Critic rounds** (SKILL.md step 12): fixes go back to the role that owns them. An artist fixes a shot, the editor fixes timing, the sound engineer fixes the sound (resume the same engineer).
7. Director's pass with the user, then the finals (SKILL.md steps 13–15).

## Writing a shot
```js
C.shot('build', {
  build(root, S) { … S.at('slide') … C.check('reading = tip', [S.at('read'), S.at('apart')], () => …); },
  run(t, b, S) { … },
});
```
- `S.at(mark)` gives a film beat. `S.b0` and `S.b1` are the shot's first and last beats. `S.local(b)` is the beat inside the shot. `S.edl` is the shot's EDL row.
- **The engine applies the cut** to the shot's root:
  - `whip`: the incoming root slides in, the outgoing slides out, on `snappy`, reading on the cut beat.
  - `push`: the incoming slides over, the outgoing recedes 35 % and scales to 94 %.
  - `wipe`: a clip.
  - `hard` and `match`: nothing to animate.

  Never animate the cut inside a shot, and never `put()` on `S.root`.
- A **match cut** is a contract: the outgoing shot ends with the named shape exactly where the EDL says, and the incoming shot starts with it there. Each side proves its half with a `C.check`.

## Artist brief (give each subagent all of this)
- Project path, and "run every command from there".
- Read: `docs/treatment.md`, `docs/edl.json` (its shot id, beats in film time and seconds, local marks, cut in and cut out), `CLAUDE.md`, the lane's reference (`BRUSH.md`, `ANATOMY.md`, `CLAYZO.md`, `ENGINE.md`), `film/crew.js`, and a finished example of the lane.
- **Its files only**, by path. Timing wishes go in the report, not in the EDL.
- The shot: intent, hero move, exact text and its placement, the accent, match-cut geometry, what must be on screen on its first and last frames.
- Rules: pure function of t, springs only, no fades as enters, reading holds, one accent. Its `C.check` facts.
- Verify: `--at` stills across its window (and LOOK at them), `--range` over its window and its cuts, `--verify` (12/12), `--audit`, `--reading`. Self-score 1–10, then fix the worst problem twice.
- Report: what it built, its scores, the check results, any geometry it promised, any timing wishes. Under 250 words.

## Rules the crew keeps
- One accent and one display face across every lane. The director sets the tokens in `film/index.html` before the artists start.
- The lane follows the content, never the artist's preference: real UI never becomes a drawing, and a mechanism never becomes kinetic type.
- **Resume the same artist for fix rounds.** Send a shot's notes to the subagent that built it (SendMessage to its id), not a fresh one: it keeps its context, its reasons and its checks. Start a new artist only when the shot is re-conceived.
- **A match cut matches what the viewer sees.** On an isometric or 3D figure, match the shape's angle and position ON SCREEN, not its angle in the object's own space (a needle at 30° on the dial face is not at 30° on screen). Prove both sides with `C.check` on screen coordinates.
- A cut is a decision. Default to `hard` on the beat; use `match` when two shots share a shape. `whip` and `push` are for energy changes, and crossfades are banned.
