# Video Studio

**One skill that runs a whole video studio inside Claude Code.** Type `/video-studio` and describe the video. The manager asks a few questions first, shows you a one-screen plan (departments, deliverables, what costs money, where it will check in), and starts only when you say yes. Then it sends each part to the department that does it best, keeps one production ledger, holds a hard quality bar, and tells you what was delivered and where.

Launch reels, explainers, product demos, UGC ads, cinematic brand films, Shorts/Reels/TikToks, clips from long videos, talking-head edits, logo stings, data videos, app previews, montages and ad variants: one front door for all of them.

```text
/video-studio a 25-second launch film for https://yoursite.com in 16:9 and 9:16, with a voiceover in my voice
```

## The studio

```
/video-studio  (the manager)
  intake (≤ 2 rounds) → plan ⏸ yes → script ⏸ → shots (⏸ before paid or long renders) → sound → finish → critique → your notes ⏸ → deliver

  video-script     hooks, VO, on-screen text, timing
  motion-reel      films made from scratch in code (engine · Clayzo · Anatomy · Brush)
  video-edit       editing footage you already have
  ui-walkthrough   narrated training films of a real web app
  screen-demo      product demos of the real app, spring camera
  ai-footage       Seedance, Veo, Hailuo, Wan… via treg
  make-ugc*        AI creator ads
  anatomy-reel     products and mechanisms as true isometric figures
  hyperframes*     second render lane: HTML/GSAP, website-to-video, graphics over footage, rebuild a video (9 skills)
  cardboard*       timeline editing inside the Cardboard app
  video-finish     assemble, captions, reframe, mix, QC, deliver
  sound-engineer   agent: music, SFX, mix
  video-critic     agent: fresh-eyes scoring
                   (* installed from its own source)
```

| Department | What it makes |
|---|---|
| `video-studio` | The manager: intake questions, a plan you approve, a routing table, 19 recipes, `studio.json` ledger, check-ins before paid generation and long renders, critique loop, delivery summary |
| `video-script` | Hooks (three, keep one), VO, on-screen text and a beat plan timed to the second, as `script.json` every department builds from |
| `motion-reel` | Deterministic films in code: real UI and type on springs, beat-synced score and SFX. Lanes: **engine**, **Clayzo** (glass, logo endings, shaders), **Anatomy** (physical objects that assemble and explode), **Brush** (pencil, ink, watercolour that draw themselves). 50 named styles. Crew mode. Parallel rendering. |
| `video-edit` | Editing footage that already exists: trim, cut, split, join, crop, speed, freeze; talking-head and podcast edits; silence and filler removal; transcript-aligned and beat-aware cuts; scene detection and contact sheets; frame-accurate SFX and CC0 music beds with a credits file; exports. Adapted from [playlikeboy/video-studio](https://github.com/playlikeboy/video-studio) (MIT) |
| `ui-walkthrough` | Narrated training and onboarding films of a real web app: the live UI recorded, hand-drawn marks on real buttons, quizzes, chapters, FAQ cards, every voice take checked by transcription |
| `anatomy-reel` | A physical product or mechanism from its name or a photo: a true, dense isometric figure, an interactive web page (orbit, zoom, controls, explode) and a film-ready figure for motion-reel's Anatomy lane. 8 worked figures to start from |
| `ai-footage` | Real-looking people, places and products from video and image models through treg, with a continuity bible, start frames, drafts first, and the cost before every paid step |
| `screen-demo` | Your real web app, scripted as steps, recorded at 2×, composed with a spring camera that pushes in on every action, a smooth cursor, and waits squeezed out |
| `video-finish` | Cut lists to masters (one lossy encode), word-timed captions with real fonts, spring reframing to 9:16, VO + ducked music + SFX at -14 LUFS, poster as frame 0, QC, per-platform delivery |
| `video-critic` | An agent that scores every draft on 10 criteria with timestamped evidence and names the three fixes that matter most |
| `sound-engineer` | An agent that owns the sound: music audition, a real recording on every cue, every take judged by ear, the mix analysed and scored to 8+ on six criteria |

Third-party departments are installed from their own repositories, never copied: [`anatomy`](https://github.com/wheresryan22/anatomy), [Clayzo skills](https://github.com/clayzo/agent-skills), [`make-ugc` + `treg`](https://github.com/superdesigndev/treg), [`remotion-best-practices`](https://github.com/remotion-dev/skills), the [HyperFrames family](https://github.com/heygen-com/hyperframes) (`hyperframes`, `hyperframes-cli`, `hyperframes-registry`, `media-use`, `reverse-any-video`, `style-sampling`), Cardboard (its app installs its skill) if you edit there, the sound engineer's [`earshot` + `real-sound`](https://github.com/Leonxlnx/earshot) and [`real-sfx`](https://github.com/Clipwing/skills), and the critic's motion-craft skills from [emilkowalski/skills](https://github.com/emilkowalski/skills).

Also works with, if you have them: the HeyGen avatar and video plugin, a Figma motion plugin, and `stageshow`. If one is missing, the studio routes around it.

## Install

**Everything, one command** (skills for every project, the critic agent, Playwright + Chromium, Python audio libraries, and the third-party skills):
```bash
git clone https://github.com/everyai-com/video-studio && cd video-studio && sh install.sh
```
Then start a new Claude Code session and type `/video-studio`.

**As a Claude Code plugin:**
```bash
claude plugin marketplace add everyai-com/video-studio
claude plugin install video-studio@video-studio
```
On first use the director runs `doctor.mjs`, which prints what's missing and the exact fix (`doctor.mjs --fix` installs the render engine's dependencies).

**With the skills CLI** (any agent that reads skills):
```bash
npx skills add everyai-com/video-studio -g
```

Requirements: Node 22+, ffmpeg, Python 3.9+. Optional editing tools (ffmpeg-skill, FableCut, faster-whisper, WhisperX, PySceneDetect, earshot) install from their own sources, one yes at a time: `sh ~/.claude/skills/video-edit/scripts/install-tools.sh` (every prompt defaults to No). Optional: [treg](https://treg.to) for AI footage, music and trend research; a transcription engine (whisper.cpp, faster-whisper, or an OpenAI key) for captions of recorded speech; the Fish Audio MCP for voice.

## Things to say

```text
/video-studio a 15-second launch reel for https://yoursite.com
/video-studio a 60-second explainer of how our sync engine works, hand-drawn style, with my voiceover
/video-studio a product demo of our app running on localhost:3000: sign up, create a project, invite a teammate
/video-studio 5 UGC hook variants for our app, for TikTok
/video-studio a 45-second cinematic brand film: a night-shift nurse, a city at dawn, our product as the quiet hero
/video-studio a 5-minute training film for our support team on https://localhost:3000, one per role
/video-studio cut 6 Shorts from this podcast episode, captions on: ~/Desktop/ep42.mp4
/video-studio edit my talking-head recording into a 50-second Reel with punch-ins and b-roll
/video-studio an exploded-view reveal of our hardware, 20 seconds
/video-studio a 4-second logo sting from our SVG, all formats
```

## The quality bar

- Hook by 2 s, something new every 2–4 s, no dead time (measured on the file).
- Every must-read line held for max(0.8 s, 0.3 s per word).
- Real product UI, logos and fonts. Video models never draw UI or text.
- Springs, not easing curves. Hard cuts, never crossfades. No banned clichés (centred title on a gradient, glow on UI, particle bursts, light leaks…).
- -14 LUFS, true peak ≤ -1 dBTP. SFX in the music's key, under it.
- A signature moment in every film, and the poster as frame 0.
- At least two scored critique rounds; ships at 8+ on every criterion and 9+ on hook, signature and craft. Then your notes.
- Nothing secret or personal on screen. No fabricated testimonials or numbers. Generated people are labelled illustrative.

## Fast, without losing quality

Every motion-reel frame is a pure function of time, so frames can be rendered in any order. `render.mjs --workers N` runs several Chromiums from a shared frame queue and writes frames to the encoder in order, and a rewritten PNG decoder cut per-frame cost by about a quarter. Together: about **1.85× faster on a heavy WebGL film** at 3 workers, with the same output (`--hashes` compares two renders frame by frame). `--verify` proves a film is safe to parallelize (cold, after jumps, near twins, a forward walk vs a backwards pass), and building it found and fixed two real history leaks in the engine. Measurements and caveats: [`skills/video-studio/reference/SPEED.md`](skills/video-studio/reference/SPEED.md).

The rest of the speed comes from deciding on stills and drafts and rendering the final once, running departments in parallel, a single lossy encode in finishing, and paid generation at draft resolution until a shot is approved.

## Layout

```
.claude-plugin/        plugin + marketplace manifests
skills/
  video-studio/        the manager: SKILL.md, reference/ (FORMATS, DEPARTMENTS, LEDGER, QUALITY, PLATFORMS, SPEED), scripts/ (doctor, new, ledger)
  video-script/        the writers' room
  motion-reel/         the film engine (engine/, scripts/, reference/, templates/, presets/blank)
  video-edit/          editing existing footage: references/, presets/, templates/, scripts/ (sound_design.py, install-tools.sh)
  ui-walkthrough/      training films of a real app: engine/, examples/demo, scripts/doctor.sh
  ai-footage/          generated footage
  screen-demo/         record.mjs + compose.mjs
  video-finish/        assemble, transcribe, captions, reframe, sheet, qc, deliver
agents/video-critic.md
agents/sound-engineer.md
install.sh             one-command install
test/structure.mjs     fast checks: frontmatter, routing table, optional-tool installer
test/smoke.mjs         end-to-end test of every department (npm test runs both)
```

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). The render contract is sacred: run `--verify` and the smoke test.

## License

MIT for everything in this repository (see [LICENSE](LICENSE)); third-party pieces and what's installed from elsewhere are listed in [THIRD_PARTY.md](THIRD_PARTY.md). The Clayzo SDK that motion-reel's Clayzo lane uses is proprietary and installed from npm under its own license.
