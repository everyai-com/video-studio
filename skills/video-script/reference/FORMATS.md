# Script formats

Pick the format from the brief. Each one keeps the studio's rules: real specifics only, hook by 2–3 s, `script.json` as the hand-off.

## Short (Shorts, Reels, TikTok; 30–60 s)
- Find the core first, one line each: the most surprising fact, the biggest real number, the strongest comparison, why it matters now.
- Pick an arc. News or launch: announcement, how it works, impact, what's next. Case: problem, old way, new way, result. Controversy: conflict, both sides, stakes, open question. Explainer: question, context, simple answer, takeaway.
- Write 3 hooks and keep 1: an authority line ("[Entity] just…"), a number line, a contrast line ("Remember when X took months? Now…"). The hook works muted, through on-screen text.
- Beats on a 60 s clock (scale for 30 or 45): 0–3 hook, 3–15 context and stakes, 15–35 reveal with one analogy and one sourced number, 35–50 twist, 50–60 kicker plus an optional action.
- A pattern break every 7–10 s; never the same transition phrase twice.
- Speech: grade 8, 8–15 words per sentence, about 2.5 words per second (140–160 words for 60 s). Cut to fit; never speed up. Mark `[pause]` after big numbers.
- On-screen text is 3–6 words per beat (the number or claim, not the sentence).
- Never open with "Hey guys", "So basically", "In this video". Hype words at most once. No bait the ending doesn't pay off.
- Hand back 3 titles (news, question, statement-twist), all true to the video.

## Reel built for re-watches (15–90 s)
- Ask the target viewer's real problem right now, the outcome, and one lived detail (a moment, a number, a feeling). That detail survives into the script verbatim.
- Offer 3 hooks (contrast, shocking premise, direct value) and let the user pick before writing.
- Write the last line first; it loops back to the hook.
- Loops are context then reveal, planned backwards from each reveal. Re-hook every 15–20 s.
- BUT / THEREFORE between beats, never "and then". Second person, contractions, one sentence per line.
- Close with a 4-line check: hook type, loop count, last line loops back (yes/no), the one sentence a viewer would retell.

## YouTube (long form)
Run it in stages and get an OK at each one:
1. Topic and angle: one specific promise, the exact viewer, 3 working titles.
2. Outline: sections with rough timing.
3. Script: the hook (first ~15 s, WHAT and WHY, no warm-up) first, then each section in turn.
Keep a reason to stay every 30–60 s. Close on one takeaway and a next step that isn't desperate.

## Viral remix (a topic grounded in what's getting traction)
1. Ask for the keyword and the window (default 7 days).
2. Pull recent high-engagement posts from the sources the user has connected (Reddit, X, or web search). Never invent posts; say which source came back empty.
3. Cluster into 5 angles, scored on signal, audience fit and whether it can be a real video. For each: working title, why it's hot, 2–3 evidence items with sources, what the video would teach.
4. The user picks one; write it with the Short or YouTube format above.

## AI video prompts (for `ai-footage`)
- A global style bible written once: look, grade per part, framing rule (subjects centred so a 9:16 crop works), a text rule (the model never draws text, logos or UI; every card is a post overlay), a voice sheet, a character sheet with one signature prop per character, and one negative prompt appended to everything.
- Every clip prompt is self-contained: character and voice descriptions pasted verbatim every time, never "same as above".
- Per clip: a start-frame image prompt, a second-by-second breakdown that adds up to the clip length and ends on a named cut point, the video prompt, and a POST line (VO timing, music cue, SFX, text card).
- Returning to an earlier angle opens with "Return to the established [angle] from Shot 01" and lists what must match.
- Show emotion, don't label it. Audio per clip is explicit (ambient only, or the exact line plus the voice description). Music is never generated per clip; one track is laid in post.
- Real people: archetypes only, no likeness tags, unless the user owns the rights.
- End with an edit map (continuous timecodes), the shots worth retries, and an assembly checklist.
