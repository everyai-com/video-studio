---
name: ui-walkthrough
description: Make narrated training, onboarding, how-to and UI explainer films of a REAL web app that people actually finish. It records the live app (no redrawn UI) and draws hand-made marker circles, arrows and labels on the real buttons. It adds a cold-open hook, camera zooms, "what would you do?" quiz cards with a countdown, a chapter progress bar, FAQ cards and a "you're ready" finish. Narration uses natural Indian-English (or any) Inworld voices, and every voice take is checked with whisper.cpp so no garbled audio ships. Output is an MP4 with chapters, an SRT, per-chapter clips for WhatsApp, and a transcript check. Use it when the user asks for a staff training video, a product walkthrough, an onboarding or tutorial video, a UI explainer, "how to use our app" videos, or one film per role. For a 15–60 s launch reel or promo, use motion-reel instead.
---

# ui-walkthrough

A film is a list of scenes. Each scene has narration lines and a `run(a)` function that drives the real app: click, type, zoom, draw, quiz. The engine voices the lines, times the actions to the voice, records a CDP screencast at 1920×1080 and assembles everything.

Engine: `engine/walkthrough.mjs` (`import { makeFilm } from '<skill>/engine/walkthrough.mjs'`). The demo and smoke test is `examples/demo/film.mjs`. Check the toolchain with `sh scripts/doctor.sh`.

## How to work with the user
1. **Research first, quietly.** Map the app from its code: the roles, what each role sees (menus, buttons, verbatim labels), the daily workflow end to end, statuses and colours, what is automatic versus manual, and 20+ real staff questions with answers from the code. Use a subagent; the result becomes the script. Never invent features or numbers.
2. **Ask once (one AskUserQuestion round).**
   - Audience: one film per role (best), or one film with chapters.
   - Language and voice.
   - Length: "full training without boring" means about 4–8 minutes per role.
   - Screens: a local copy with demo data (default, so no customer data appears) or the live app.
3. **Show the script before a full render.** Show the scene list with each line and what is drawn. After that, move fast: render, look at contact sheets, fix, re-render, then send the film (SendUserFile, `proactive` so it reaches the phone).
4. **Pace:** the default voice rate is natural, not fast (Inworld 0.95, 0.6 s gaps). If the user says it is too fast, lower `INWORLD_RATE` and raise `GAP`.

## Make it hook people (training people finish)
Build every film with this shape.
- **Cold open, at most 15 s.** Start with a real stake before any UI: `card({ tone: 'alert', big: '3 days', k: 'Why this matters', t: 'A customer waited. We lost the order.' })`. Then promise what the viewer will be able to do.
- **Chapters of 30–90 s.** Each one opens with a card (`card: { k: 'Chapter 2', t: 'Reply in seconds' }`) and drives the progress bar, the chapter dots across the top.
- **Show, zoom, mark.** `zoom(target, 1.5–1.8)` on small UI, then `draw('circle', target, { label })`, then `unzoom()`. Labels are 2–4 handwritten words ("oldest first", "fill every ___").
- **A quiz every 2–3 chapters.** Use `quiz({ q, options, answer, why })` with a `{ role: 'coach', text, pause: 4 }` question line, and put the answer line next. Ask about real mistakes people make.
- **Coach lines** (the second voice, with a TIP chip) carry tips and warnings: "Nothing is sent until you press Send."
- **FAQ chapter:** coach question + narrator answer pairs, and `a.faq()` makes a card per pair.
- **Finish** with `card({ tone: 'success', k: 'You are ready', t: 'Your routine', list: [...] })`: the daily routine in 4–5 lines.
- **Optional music bed:** `film.music` points to a calm track (e.g. from `~/.motion-reel/cache/music`). It dips under the voice automatically.

## Scene API (`run: async a => …`)
| Helper | What it does |
|---|---|
| `click(t)` / `type(t, text)` | Real input, with a visible cursor, click ripple and a soft click sound |
| `draw(kind, t, { label, side, color })` | Hand-drawn marker: `circle`, `underline`, `box`, `arrow` or `check`; `side` is `left`, `right`, `above` or `below` |
| `zoom(t, scale)` / `unzoom()` | Camera push-in on the real UI (resets at scene end) |
| `card(o, hold?)` / `uncard()` | Full-screen card: `k`, `t`, `s`, `list`, `big`, `tone: alert/success/dark` |
| `quiz(o)` | Question, options A/B/C, countdown, reveal and why |
| `faq()` | One card per coach-question/narrator-answer pair |
| `phone(true, label, img)` | Phone frame showing a screenshot taken at phone size (iframes are often blocked) |
| `until(s)` / `atLine(j, off)` | Wait for a time in the scene, or for narration line `j` |
| `view(name)` | Jump to a page, through `adapter.view` |
| `asUser(email, fn, ctxOpts)` | Setup as another user (not recorded) |
| `soft(promise)` | Run a step that may fail; a failure is logged as a miss, never swallowed |

Targets can be visible text (`'Start replying'`), `css=…`, or `nav:Label`, which is the app's menu item via `adapter.navItems` or `adapter.nav`. Text matching is scoped to `<body>`, so captions never match.

**Narration line forms:** `'text'` (narrator), `['coach', 'text']`, or `{ role: 'coach', text, pause: 4 }`. The roles `narrator`/`coach` are the same as `tara`/`aman`.

**Film options:**
- **Required:** `title`, `file`, `out`, `url`, `scenes`.
- **App:** `password` (for `asUser`); `adapter: { navItems, nav(page, label), view(page, name), login(page, email, pw) }`.
- **Hooks and output:** `setup(a)`, `music`, `musicGain`, `clips: false`, `progress: false`, `coachChip`.
- **Language and voices:** `lang: 'hi'` narrates in Hindi (the default is `'en'`; see Voices). `voices: { narrator, coach }` picks this film's Inworld voices. `tagAt: 'center'` puts the chapter tag at the top centre instead of the top right.

## Voices
- **With Inworld (natural, recommended):** put `INWORLD_API_KEY=` in a git-ignored `.env` in the project folder, never in code. The defaults are `inworld-tts-1.5-max`, narrator `Anjali` and coach `Arjun` (Indian English), speed 0.95. Change them with `INWORLD_NARRATOR`, `INWORLD_TIPS`, `INWORLD_RATE` and `INWORLD_MODEL`, or for one film with `voices: { narrator, coach }`. The full voice list is at `GET https://api.inworld.ai/tts/v1/voices`.
- **Hindi (Hinglish) films:** set `lang: 'hi'` and two Hindi Inworld voices in `voices`. Write the lines in Devanagari and keep on-screen words (buttons, menu names) in English, so staff can match them to the app.
  - It needs `INWORLD_API_KEY`. The macOS and Cartesia voices cannot speak Hindi, so the film stops without a key.
  - The voice says ₹ as रुपये and ___ as खाली जगह.
  - Takes are checked with whisper `ggml-large-v3-turbo.bin` in Hindi (`WHISPER_MODEL_HI` overrides the path). Whisper may write English words, numbers and ₹ amounts in either script, so only Devanagari words are scored. A take passes when 70% of them are heard (`HI_RECALL` changes it).
  - Handwritten labels use Kalam (`assets/kalam.ttf`). Captions, cards, quizzes and the chapter tag use Kohinoor Devanagari for Hindi text.
- **Without a key:** it falls back to macOS `say` (Tara/Aman). Siri voices garble lines now and then.
- **Every take is transcribed and compared to its caption,** with numbers normalised. Bad takes are re-recorded. A line that still disagrees is flagged with `?` and written to `.flag` so it is not re-bought each run; listen to it once.
- **The finished film is transcribed again.** `final listen: N%` must be about 90% or higher; read `transcript.txt` if it is low.
- Audio is cached by text, voice and rate, so editing one line re-voices only that line.

## Run it
```sh
sh <skill>/scripts/doctor.sh                 # toolchain
FAST=1 STILLS=1 node films/<film>.mjs        # dry run: no waits, a still per scene, exit 1 on any miss
node films/<film>.mjs                        # real take → out/<film>/<file>.mp4 + .srt + chapters.txt + clips/ + transcript.txt
ONLY=0,1,2 node films/<film>.mjs             # record some scenes only (include sign-in)
VOICE_ONLY=1 node films/<film>.mjs           # generate and check every voice line, no video
```

**Before every real take set, reset the app's demo data:** recording clicks Send, saves prices and answers questions, so a second take finds different screens. Render role films back to back after one reset.

**Look before you send.**
1. Make a contact sheet: `ffmpeg -i film.mp4 -vf "fps=1/4,scale=400:-1,tile=6x8" -frames:v 1 sheet.jpg`.
2. Look for marks on the wrong element, panels left open (close them by clicking their button; Escape often doesn't), and static stretches over 10 s.
3. Fix those, then re-render only the affected films.

## What to tell the user
- Every UI change made for the film, e.g. a demo-only button relabelled to its live name, or a dev-only banner hidden.
- Demo data quirks, such as old dates.
- Which voices were used, and the music licence (Mixkit Free License for the kit's cache).
- Remaining misses.
- The output paths: MP4, SRT, clips and chapters list.
