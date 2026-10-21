---
name: screen-demo
description: Product demo and walkthrough videos from the real app. Scripts a flow in a JSON steps file, records it in headless Chromium at 2x device scale with an event log of every click and keystroke, then composes it like a pro screen recorder - brand background, rounded window, a spring camera that pushes in on each action and pulls back when things go quiet, a smooth cursor with a press on click, waits squeezed out - in 16:9, 9:16, 1:1 or 4:5. Use for product demos, tutorials, onboarding videos, feature tours, changelog clips, app previews of web apps, or when video-studio casts a shot to screen.
---

# Screen demo

The real product, recorded deterministically. You don't film a person using the app; you write the flow as steps, a browser performs it, and the compositor directs the camera. Re-record any time the UI changes: same steps, new take.

## 1. Plan the flow (with the script)
From the approved script rows, write the smallest flow that shows **entry → key action → result**. Every step must earn its seconds. Use a demo account and fictional data (`Acme`, `jane@example.com`, round believable numbers); never a real inbox, customer list, API key or internal URL. If the app needs data, seed it first (the project's seed script or fixtures).

## 2. Write `screen/steps.json`
```json
{
  "url": "http://localhost:3000",
  "viewport": [1440, 900], "scale": 2, "format": "jpeg",
  "steps": [
    { "do": "goto", "url": "/projects" },
    { "do": "click", "sel": "text=New project" },
    { "do": "type", "sel": "input[name=name]", "text": "Q4 launch", "delay": 55 },
    { "do": "press", "key": "Enter" },
    { "do": "wait", "for": "text=Q4 launch", "skip": true },
    { "do": "hover", "sel": "[data-test=chart]", "zoom": 1.3 },
    { "do": "hold", "ms": 1400 },
    { "do": "zoom", "to": 1 }
  ]
}
```
Steps: `goto`, `click`, `dblclick`, `hover`, `type` (`delay` ms per key), `press`, `scroll` (`y` px), `wait` (`for` a selector or `ms`; `skip: true` squeezes it out), `hold` (a deliberate beat, kept), `zoom` (`to`, optional `x`/`y`). Any pointer step may set `zoom` (default 1.55 on 16:9 clicks/typing, 1.25 on tall formats) and `moveMs` (default 520). Prefer `text=` and `data-test` selectors; they survive restyles.

Viewport: 1440×900 for desktop apps (the 16:10 window reads well in 16:9 with breathing room); 390×844 with `scale: 3` for mobile web, composed at 9:16.

## 3. Record
```
node <skill>/scripts/record.mjs screen/steps.json            # → screen/take/ (frames + take.json)
```
Start the app's dev server first (motion-reel's `inspect.mjs` prints the command and port for a codebase). Look at a few frames (`screen/take/frames/`) before composing: a wrong state, a cookie banner, a spinner that never ends all show up here.

## 4. Compose
```
node <skill>/scripts/compose.mjs screen/take --fmt 16x9 [--theme screen/theme.json] [--draft]
node <skill>/scripts/compose.mjs screen/take --fmt 9x16
```
`theme.json` takes the brand: `bg` (the brand's background or darkest neutral), `radius`, `shadow`, `cursor`, `cursorEdge`, `pad`. Tall formats show a slice of the window that the camera follows, so text stays readable on a phone; 16:9 shows the whole window and pushes in on actions.

Then LOOK: `node <skills>/video-finish/scripts/sheet.mjs screen/demo_16x9.mp4 --every 1` and Read the sheet. Check that every action is framed before it happens, nothing important is cropped in 9:16, and no wait drags.

## Camera grammar (house rules applied to screen recordings)
- Springs only: the camera uses the default preset (camera), the cursor its own soft spring; never linear pans or eased zooms.
- Push in **before** the action (0.1 s ahead of the pointer), so the eye arrives with it. Pull back after ~2.6 s idle, on navigation, or on a `zoom` step.
- No crossfades, no motion-blur smears, no click ripples or glows; the press is a small scale dip of the cursor.
- Waits are hard-squeezed (a jump), never sped up as a fast-forward.
- Something new every 2–4 s: if a step takes longer, split it, `skip` the wait, or cut in `video-finish`.

## Hand-off
`screen/demo_<fmt>.mp4` (no audio). `video-finish` adds VO, music, captions, motion-reel intro/outro and callouts (alpha overlays), and delivers.
