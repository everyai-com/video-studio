---
name: video-script
description: The writers' room of Video Studio. Writes hooks, scripts, voiceover, on-screen text and beat-by-beat shot plans for any video - launch reels, explainers, product demos, UGC ads, Shorts/Reels/TikToks, trailers, talking-head outlines, ad variants - timed to the second, with a script.json every other department can build from. Use when the user asks to write or fix a video script, hook, VO, captions copy or shot list, or when video-studio reaches its script step.
---

# Video script

A video script is a timing document first and prose second. Every line has a start, an end, what is heard, what is read, and what is seen. Write for the ear (VO) and the eye (on-screen text) separately: they should never say the same words at the same time.

## Before writing
Read the brief (`studio.json` if inside a production), the brand's own words (site, README, docs, past posts), and any voice file. Collect only what's missing, in ONE message:
1. What the film is for, where it runs, and the length.
2. The real specifics: numbers, names, dates, before/after, quotes, with their sources. Never invent these; ask.
3. Who speaks: nobody (music + text), the user on camera, a voiceover (whose voice), an AI presenter.
4. The one thing a viewer must remember.

## The clock
- **Hook: 0–2 s** (1 s on TikTok). The first words and the first frame do the work together: a claim, a number, a question, or an action already in motion. No logo, no "Hey guys", no title card.
- **Something new every 2–4 s.** A new picture, a new line, a turn.
- **VO speed:** ~2.5 words per second conversational, 3 fast; never more than ~150 words a minute for clarity.
- **On-screen text:** ≤ 6 words per card for social, each held max(0.8 s, 0.3 s × words) once fully on screen. Captions of the VO are separate from designed on-screen text.
- **End:** the CTA lands with ≥ 1.5 s of hold; the last frame works as a poster.

**Formats:** Shorts and Reels, re-watch Reels, long-form YouTube, viral remixes and AI-video prompt packs each have their own recipe in [reference/FORMATS.md](reference/FORMATS.md). Read the one that fits before writing.

## Structures by recipe
| Recipe | Structure |
|---|---|
| launch-reel | Hook (the result or the problem in one picture) → product in use: entry → key action → result → signature moment → name + CTA |
| explainer | A question the viewer has → why it's hard now → the mechanism, one step per beat, each with a visual verb → what it means for them → CTA |
| product-demo | The job to be done → each step as action + result (cut every wait) → the payoff screen → next step |
| ugc-ad | Stunt, claim or specific number (0–3 s) → the result → "here's how" → the product appears late as the answer → proof → CTA |
| shorts / clips | Cold-open claim → context in one line → the reveal → a twist or second-order effect → kicker question; a pattern break every 7–10 s |
| cinematic / trailer | World → want → obstacle → turn → title → promise; most lines are picture, not words |
| data-video | The headline number → what it's compared to → why → what to do; every number sourced on screen |
| ad-variants | Same body; 3–5 hooks that differ in angle (number, stunt, contrast, question, objection), same claims |

Write **3 hooks**, keep 1 (say why), and keep the other two as variants in `script.json → hooks`.

## Output
`script/script.md`: a table, one row per beat: time, VO (exact words), on-screen text (exact), visual (what is seen, which department makes it), SFX/music cue, source for any fact.

`script/script.json` (every department reads this):
```json
{ "title": "…", "length": 30, "fmt": ["16x9", "9x16"], "voice": "none|own|fish:<id>|treg",
  "hook": "…", "hooks": ["alt 1", "alt 2"],
  "beats": [
    { "id": "b1", "t": [0, 2.2], "vo": "", "onScreen": "Most launch videos die in 2 seconds.", "visual": "real dashboard, cursor already moving", "dept": "reel", "lane": "engine", "sfx": "hit", "source": "" }
  ],
  "cta": "…", "standins": [] }
```

## Rules
- Real claims only, with sources; numbers exactly as the source says them. Dated facts carry their date.
- No fabricated testimonials, customers, reviews or quotes. Generated presenters are not customers.
- The product's own words over marketing words. No "revolutionary", "game-changing", "unlock", "seamless", "excited to share".
- One idea per beat. If a line needs a comma to survive, it's two beats.
- Read every VO line aloud at the target speed; if it doesn't fit its window, cut words, not pace.
- For a voice clone, use the user's own voice only with their consent; never imitate a real person.

Show the script table and the three hooks; wait for the user's OK (video-studio's script gate) before departments start.
