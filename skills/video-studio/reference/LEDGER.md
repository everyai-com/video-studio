# studio.json: the production ledger

One file per production, at its root. Every department reads it and updates its own shots; the director owns the rest. `ledger.mjs` validates and prints it; `ledger.mjs set <path> <json>` edits one field safely.

```json
{
  "studio": 1,
  "title": "Acme launch",
  "recipe": "hybrid-launch",
  "created": "2026-10-21",
  "formats": ["16x9", "9x16"],
  "platforms": ["youtube", "x", "linkedin", "reels"],
  "brief": { "product": "Acme", "url": "https://acme.example", "promise": "…", "audience": "…", "cta": "…", "length": 30, "voice": "fish:<voice-id> | own | none", "budget_usd": 40, "must_avoid": [] },
  "direction": { "chosen": "B", "summary": "in the user's words", "style": "Swiss Grid", "signature": "the logo locks onto the beat as the dashboard lands" },
  "gates": { "plan": "approved", "direction": "approved", "script": "pending", "storyboard": "pending", "spend": "pending", "director": "pending", "publish": "pending" },
  "shots": [
    { "id": "s1", "dept": "gen", "lane": null, "dur": 2.4, "what": "city at dawn, rain on glass", "status": "draft", "out": "footage/s1.mp4", "notes": "" },
    { "id": "s2", "dept": "reel", "lane": "engine", "dur": 3.2, "what": "dashboard lands, number counts to 2.4 s", "status": "todo", "out": "reel/renders/16x9.mp4#2.4-5.6" }
  ],
  "audio": { "music": "reel/audio/music.wav", "vo": "audio/vo.wav", "bpm": 120, "grid": "reel/beats.json" },
  "spend": [ { "what": "s1 draft, seedance-2-5 480p", "usd": 0.86, "when": "2026-10-21" } ],
  "standins": [ "jane@example.com for the real account email" ],
  "scores": [ { "round": 1, "hook": 7, "clarity": 8, "motion": 8, "signature": 6, "craft": 7, "sound": 7, "rhythm": 8, "brand": 9, "readability": 8, "platform": 8 } ],
  "deliveries": []
}
```

Shot `status`: `todo` → `draft` → `approved` → `final`. Gate values: `pending` → `shown` → `approved` (only with the user's explicit OK; never set by a department or another agent). `out` may point into a longer render with `#start-end` seconds; `video-finish` trims it.
