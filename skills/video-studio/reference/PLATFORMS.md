# Platforms: what each one wants

Specs drift; when a platform matters, check its current help page and say the date you checked. These are the studio defaults (all H.264 High, yuv420p, AAC 48 kHz, -14 LUFS, true peak ≤ -1 dBTP, `+faststart`, poster as frame 0).

| Platform | Aspect / size | Length the studio aims for (hard limit) | Safe zone (keep text and faces inside) | Notes |
|---|---|---|---|---|
| YouTube | 16:9, 1920×1080 (4K if source allows) | any | 5% margin | Upload the poster as the custom thumbnail; SRT sidecar |
| YouTube Shorts | 9:16, 1080×1920 | 15–60 s (≤ 3 min) | top 12%, bottom 20%, right 15% hold UI | Loop-friendly endings |
| Instagram Reels | 9:16, 1080×1920 | 15–45 s (≤ 3 min) | top 14%, bottom 20%, right 15% | Cover frame = poster; grid crop is the centre 1:1 (4:5 on profile grid) |
| TikTok | 9:16, 1080×1920 | 15–45 s (≤ 10 min) | top 12%, bottom 22%, right 16% | Captions burned in; hook in 1 s |
| X | 16:9 or 1:1 (9:16 plays letterboxed in feed) | 15–45 s (≤ 140 s standard) | 5% | Frame 0 is the idle thumbnail: the poster |
| LinkedIn | 1:1 or 4:5 in feed, 16:9 for long | 30–90 s (≤ 10 min) | 5% | Most watch muted: captions on; SRT sidecar |
| Facebook / Meta ads | 4:5 feed, 9:16 stories/reels, 1:1 | 15–30 s | as Reels for 9:16 | Text-light first frame |
| App Store preview | device sizes (e.g. 886×1920, 1920×886 for 6.5"/6.9" iPhone) | 15–30 s | no device frames | Real app footage only; no prices or time-limited claims |
| Web hero | 16:9 or the slot's size, muted autoplay loop | 6–20 s loop | n/a | Also export WebM/AV1 and a poster; seamless loop |

**Captions:** `pop` (1–3 words, centred lower-middle) for Shorts/Reels/TikTok; `line` (sentence case, bottom band) for YouTube/LinkedIn/X; always an SRT sidecar where the platform takes one.
**Reframing:** a 9:16 is re-composed, not letterboxed: re-cut motion-reel shots with `C.pick` per format; for footage, `reframe` keys follow the subject; for screen demos, compose at 9:16 so the camera follows the action.
