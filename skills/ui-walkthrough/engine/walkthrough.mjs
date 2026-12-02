// ui-walkthrough engine: records narrated training / explainer films of a REAL web app.
// Drives the app in Chromium (Playwright), draws hand-made marker marks on the real UI,
// voices every line (Inworld TTS, or macOS voices), checks each take with whisper.cpp,
// captures a CDP screencast and assembles MP4 + chapters + SRT + per-chapter clips with ffmpeg.
// Voices: role 'tara' = narrator, 'aman' = coach (tips, quiz questions, FAQ). Aliases: narrator / coach.
import { createRequire } from 'node:module';
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const VOICES = { tara: 'Tara (English (India))', aman: 'Aman' };
const RATE = { tara: 155, aman: 160 };
// Inworld voices when INWORLD_API_KEY is set (in env or the git-ignored .env next to this file); macOS voices otherwise
for (const envf of [path.join(process.cwd(), '.env'), fileURLToPath(new URL('../.env', import.meta.url))]) {
  try { for (const l of fs.readFileSync(envf, 'utf8').split('\n')) { const m = l.match(/^([A-Z_]+)=(.*)$/); if (m && !process.env[m[1]]) process.env[m[1]] = m[2].trim(); } } catch {} }
const INWORLD = { key: process.env.INWORLD_API_KEY, model: process.env.INWORLD_MODEL || 'inworld-tts-1.5-max', rate: +(process.env.INWORLD_RATE || 0.95),
  voices: { tara: process.env.INWORLD_NARRATOR || 'Anjali', aman: process.env.INWORLD_TIPS || 'Arjun' } };
let INWORLD_VOICE = INWORLD.voices;   // this film's Inworld voices: film.voices = { narrator, coach } overrides the defaults above
// Cartesia voices when CARTESIA_API_KEY is set and there is no Inworld key
const CARTESIA = { key: !process.env.INWORLD_API_KEY && process.env.CARTESIA_API_KEY, model: process.env.CARTESIA_MODEL || 'sonic-3', rate: +(process.env.CARTESIA_RATE || 0.95),
  voices: { tara: process.env.CARTESIA_NARRATOR || 'b24f41fd-00a3-4cd8-992a-a0c9f13f3ef1', aman: process.env.CARTESIA_TIPS || 'db6b0ed5-d5d3-463d-ae85-518a07d3c2b4' } };
// silence between lines (film.gap or GAP env override it). The frame is 1600x900 CSS px at 1.2x = 1920x1080;
// film.frame = { width: 1280 } shows the app bigger (1280x720 CSS px at 1.5x), still 1920x1080 out.
let GAP = 0.6;
let W = 1600, H = 900, DSF = 1.2;

// captions show the real words; the voice gets spelled-out versions. LANG.say feeds the macOS voices and keys the audio cache;
// Inworld and Cartesia read the caption words themselves and get only LANG.sym (₹ and ___)
const SAY = [[/\bCRM\b/g, 'C R M'], [/\bAI\b/g, 'A I'], [/\bPODs\b/g, 'P O Ds'], [/\bCSV\b/g, 'C S V'], [/\bOK\b/g, 'O K'], [/Re-scan/g, 'Re scan'], [/\bIST\b/g, 'I S T'], [/₹/g, 'rupees '], [/___/g, 'blank']];
const swap = (rules, t) => rules.reduce((x, [a, b]) => x.replace(a, b), t);
const speak = t => swap(LANG.say, t);
const sh = (cmd, args) => execFileSync(cmd, args, { stdio: ['ignore', 'pipe', 'pipe'] }).toString();
const dur = f => parseFloat(sh('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f]));
const sleep = ms => new Promise(r => setTimeout(r, ms));
// every problem a take hits is a "miss": logged with !, counted, and FAST dry runs exit 1 when any happened
const MISSES = []; const miss = m => { MISSES.push(m); console.log('  ! ' + m); };
export const soft = p => Promise.resolve(p).catch(e => miss(String(e?.message || e).split('\n')[0]));

// ---------- voice ----------
// The Siri voices sometimes glitch (garbled syllables, a repeated phrase). Every take is
// transcribed with whisper.cpp and compared to its caption; a bad take is re-recorded.
const NUM = { zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90, hundred: 100 };
const words = t => t.toLowerCase().replace(/₹/g, ' ').replace(/(\d),(\d)/g, '$1$2').replace(/[^a-z0-9 ]+/g, ' ').split(/\s+/).filter(Boolean).map(w => NUM[w] != null ? String(NUM[w]) : w);
// one profile per narration language, chosen once per film by film.lang (default 'en')
const asset = f => fileURLToPath(new URL('../assets/' + f, import.meta.url));
// what the Hindi voice is sent (captions keep the original): Hindi puts रुपये after the amount, and the voices read
// "PODs" as a word and "AI" as "I" unless they are spelled out
const HI_SYM = [[/₹\s?([\d,]+)/g, '$1 रुपये'], [/₹\s?/g, 'रुपये '], [/___/g, 'खाली जगह'], [/\bPODs?\b/g, 'पी ओ डी'], [/\bAI\b/g, 'ए आई']];
export const LANGS = {
  en: { whisperModel: process.env.WHISPER_MODEL || path.join(process.env.HOME, '.cache/whisper-cpp/ggml-base.en.bin'), whisperArgs: [],
    tokens: words, pass: s => s.recall >= 0.8 && s.extra <= 0.3,
    say: SAY, sym: [[/₹\s?/g, 'rupees '], [/___/g, 'blank']], handFont: asset('caveat.ttf') },
  // Hinglish: Devanagari sentences with English UI words. Whisper may write those words, digits and ₹ amounts in either script,
  // so only Devanagari words are scored (nukta dropped, chandrabindu read as anusvara, long and short vowels equal, since
  // whisper writes \u090A\u092A\u0930/\u0909\u092A\u0930 and \u0926\u092C\u093E\u0907\u090F/\u0926\u092C\u093E\u0908\u090F interchangeably) and extra words never fail a take.
  hi: { whisperModel: process.env.WHISPER_MODEL_HI || path.join(process.env.HOME, '.cache/whisper-cpp/ggml-large-v3-turbo.bin'), whisperArgs: ['-l', 'hi'],
    tokens: t => t.normalize('NFC').replace(/\u093C/g, '').replace(/\u0901/g, '\u0902').replace(/\u0940/g, '\u093F').replace(/\u0942/g, '\u0941').replace(/\u0908/g, '\u0907').replace(/\u090A/g, '\u0909').toLowerCase().split(/[^\p{L}\p{M}\p{N}]+/u).filter(w => /[\u0900-\u097F]/.test(w)),
    pass: s => s.recall >= +(process.env.HI_RECALL || 0.7),
    say: [...HI_SYM, ...SAY], sym: HI_SYM, handFont: asset('kalam.ttf'), capFont: 'Kohinoor Devanagari', inworldOnly: true },
};
let LANG = LANGS.en;
let warnedNoModel = false;
function hearScore(wav, caption) {
  if (!fs.existsSync(LANG.whisperModel)) { if (!warnedNoModel) { warnedNoModel = true; miss(`voice check OFF: no whisper model at ${LANG.whisperModel} — garbled takes will NOT be caught (run scripts/doctor.sh)`); } return null; }
  const t16 = wav.replace('.wav', '.16k.wav');
  sh('ffmpeg', ['-y', '-loglevel', 'error', '-i', wav, '-ar', '16000', '-ac', '1', t16]);
  const heard = LANG.tokens(sh('whisper-cli', ['-m', LANG.whisperModel, ...LANG.whisperArgs, '-f', t16, '-nt', '-np']));
  fs.unlinkSync(t16);
  const want = LANG.tokens(caption), bag = new Map();
  heard.forEach(w => bag.set(w, (bag.get(w) || 0) + 1));
  let hit = 0; for (const w of want) if (bag.get(w) > 0) { hit++; bag.set(w, bag.get(w) - 1); }
  const recall = hit / Math.max(1, want.length), extra = (heard.length - hit) / Math.max(1, want.length);
  return { ok: LANG.pass({ recall, extra }), recall, extra, heard: heard.join(' ') };
}
function voLine(dir, i, j, voice, text, caption) {
  const h = createHash('sha1').update((INWORLD.key ? 'inworld' + INWORLD.model + INWORLD_VOICE[voice] + INWORLD.rate : CARTESIA.key ? 'cartesia' + CARTESIA.model + CARTESIA.voices[voice] + CARTESIA.rate : '') + voice + RATE[voice] + text).digest('hex').slice(0, 10);
  const f = path.join(dir, `vo_${voice}_${h}.wav`);
  const take = rate => {
    if (INWORLD.key) {   // Inworld TTS: natural Indian English voices; reads CRM / AI / PODs itself, so it gets the caption words
      const said = swap(LANG.sym, caption || text);
      const body = f + '.json', resp = f + '.resp';
      fs.writeFileSync(body, JSON.stringify({ text: said, voiceId: INWORLD_VOICE[voice], modelId: INWORLD.model,
        audioConfig: { audioEncoding: 'LINEAR16', sampleRateHertz: 48000, speakingRate: +(INWORLD.rate * rate / RATE[voice]).toFixed(3) } }));
      sh('curl', ['-s', '-X', 'POST', 'https://api.inworld.ai/tts/v1/voice', '-H', 'Authorization: Basic ' + INWORLD.key, '-H', 'Content-Type: application/json', '--data-binary', '@' + body, '-o', resp]);
      const r = JSON.parse(fs.readFileSync(resp, 'utf8')); fs.unlinkSync(body); fs.unlinkSync(resp);
      if (!r.audioContent) throw new Error('Inworld TTS: ' + JSON.stringify(r).slice(0, 200));
      const raw = f + '.raw.wav'; fs.writeFileSync(raw, Buffer.from(r.audioContent, 'base64'));
      sh('ffmpeg', ['-y', '-loglevel', 'error', '-i', raw, '-ar', '48000', '-ac', '1', f]); fs.unlinkSync(raw);
      return;
    }
    if (CARTESIA.key) {   // Cartesia TTS (sonic-3): natural US English voices
      const said = swap(LANG.sym, caption || text);
      const body = f + '.json', raw = f + '.raw.wav';
      fs.writeFileSync(body, JSON.stringify({ model_id: CARTESIA.model, transcript: said, language: 'en',
        voice: { mode: 'id', id: CARTESIA.voices[voice] },
        generation_config: { speed: +(CARTESIA.rate * rate / RATE[voice]).toFixed(3) },
        output_format: { container: 'wav', encoding: 'pcm_s16le', sample_rate: 48000 } }));
      sh('curl', ['-s', '-X', 'POST', 'https://api.cartesia.ai/tts/bytes', '-H', 'Authorization: Bearer ' + CARTESIA.key,
        '-H', 'Cartesia-Version: 2025-04-16', '-H', 'Content-Type: application/json', '--data-binary', '@' + body, '-o', raw]);
      fs.unlinkSync(body);
      if (fs.statSync(raw).size < 2000) throw new Error('Cartesia TTS: ' + fs.readFileSync(raw, 'utf8').slice(0, 200));
      sh('ffmpeg', ['-y', '-loglevel', 'error', '-i', raw, '-ar', '48000', '-ac', '1', f]); fs.unlinkSync(raw);
      return;
    }
    const aiff = f.replace('.wav', '.aiff');
    sh('say', ['-v', VOICES[voice], '-r', String(rate), '-o', aiff, text.replace(/[“”]/g, '"')]);
    sh('ffmpeg', ['-y', '-loglevel', 'error', '-i', aiff, '-ar', '48000', '-ac', '1', f]);
    fs.unlinkSync(aiff);
  };
  if (!fs.existsSync(f)) take(RATE[voice]);
  if (!fs.existsSync(f + '.ok') && !fs.existsSync(f + '.flag')) {
    let best = null;
    for (const dr of [0, -4, 4, -8, 8, -12]) {
      if (dr) take(RATE[voice] + dr);
      const s = hearScore(f, caption || text); if (!s) break;
      if (!best || s.recall - s.extra > best.s.recall - best.s.extra) { best = { s, dr }; fs.copyFileSync(f, f + '.best'); }
      if (s.ok) break;
      console.log(`  voice retake (${voice}, recall ${s.recall.toFixed(2)}, extra ${s.extra.toFixed(2)}): ${text.slice(0, 60)}`);
    }
    if (best) { fs.renameSync(f + '.best', f); if (!best.s.ok) { console.log(`  ? voice flagged (listen once; delete ${path.basename(f)}.flag to recheck): "${text.slice(0, 70)}" heard "${best.s.heard.slice(0, 90)}"`); fs.writeFileSync(f + '.flag', best.s.heard); } else fs.writeFileSync(f + '.ok', ''); }
  }
  return { f, d: dur(f) };
}

// ---------- in-page overlay (cursor, rings, captions, chapter cards) ----------
const OVERLAY = `(() => {
  if (window.__ov) return; window.__ov = 1;
  const css = \`
  #ov-cur{position:fixed;left:0;top:0;width:26px;height:26px;z-index:2147483647;pointer-events:none;transform:translate(-3px,-2px);transition:none;filter:drop-shadow(0 2px 3px rgba(0,0,0,.35))}
  .ov-rip{position:fixed;z-index:2147483646;pointer-events:none;width:14px;height:14px;margin:-7px 0 0 -7px;border-radius:50%;border:3px solid #f59e0b;animation:ovr .55s ease-out forwards}
  @keyframes ovr{to{transform:scale(4);opacity:0}}
  .ov-ring{position:fixed;z-index:2147483645;pointer-events:none;border:3px solid #f59e0b;border-radius:10px;box-shadow:0 0 0 6px rgba(245,158,11,.22);transition:opacity .3s;opacity:0}
  #ov-cap{position:fixed;left:50%;bottom:26px;transform:translateX(-50%);max-width:1180px;z-index:2147483644;pointer-events:none;background:rgba(15,23,42,.88);color:#fff;font:600 21px/1.4 Inter,system-ui,sans-serif;padding:12px 22px;border-radius:12px;text-align:center;opacity:0;transition:opacity .25s}
  #ov-cap.aman{background:rgba(30,64,175,.92)}
  #ov-cap b{color:#fbbf24}
  #ov-tag{position:fixed;right:18px;top:14px;z-index:2147483644;pointer-events:none;background:#0f172a;color:#fff;font:600 13px Inter,system-ui,sans-serif;padding:6px 12px;border-radius:999px;opacity:0;transition:opacity .3s}
  #ov-card{position:fixed;inset:0;z-index:2147483646;display:flex;flex-direction:column;justify-content:center;padding:0 140px;background:linear-gradient(135deg,#1e3a8a,#2563eb 60%,#3b82f6);color:#fff;font-family:Inter,system-ui,sans-serif;opacity:0;transition:opacity .45s;pointer-events:none}
  #ov-card .k{font:700 22px Inter,system-ui;letter-spacing:.18em;text-transform:uppercase;color:#bfdbfe}
  #ov-card .t{font:800 76px/1.05 Inter,system-ui;margin:14px 0 18px;letter-spacing:-.02em}
  #ov-card .s{font:500 28px/1.45 Inter,system-ui;color:#dbeafe;max-width:1100px}
  #ov-card ul{margin:26px 0 0;padding:0;list-style:none;font:500 26px/1.7 Inter,system-ui;color:#eff6ff}
  #ov-card li:before{content:"✓  ";color:#fbbf24;font-weight:800}
  #ov-card.alert{background:linear-gradient(135deg,#450a0a,#991b1b 60%,#dc2626)}
  #ov-card.success{background:linear-gradient(135deg,#052e16,#15803d 60%,#22c55e)}
  #ov-card.dark{background:linear-gradient(135deg,#020617,#0f172a 60%,#1e293b)}
  #ov-card .big{font:800 150px/1 Inter,system-ui;letter-spacing:-.04em;color:#fde68a;margin-bottom:6px}
  #ov-prog{position:fixed;left:0;right:0;top:0;height:5px;z-index:2147483646;display:flex;gap:3px;pointer-events:none;opacity:0;transition:opacity .4s}
  #ov-prog i{flex:1;background:rgba(148,163,184,.35)} #ov-prog i.done{background:#22c55e} #ov-prog i.now{background:#f59e0b}
  #ov-cap .chip{display:inline-block;font:800 12px Inter,system-ui;letter-spacing:.12em;background:#fbbf24;color:#1e3a8a;border-radius:6px;padding:3px 7px;margin-right:10px;vertical-align:3px}
  #ov-quiz{position:fixed;inset:0;z-index:2147483646;display:flex;flex-direction:column;justify-content:center;padding:0 160px;background:linear-gradient(135deg,#312e81,#4338ca 60%,#6366f1);color:#fff;font-family:Inter,system-ui,sans-serif;opacity:0;transition:opacity .4s;pointer-events:none}
  #ov-quiz .k{font:800 22px Inter,system-ui;letter-spacing:.18em;color:#c7d2fe}
  #ov-quiz .q{font:800 58px/1.12 Inter,system-ui;margin:16px 0 34px;max-width:min(1300px,calc(100% - 150px))}
  #ov-quiz .o{display:flex;align-items:center;gap:22px;font:600 32px/1.3 Inter,system-ui;background:rgba(255,255,255,.1);border:3px solid rgba(255,255,255,.18);border-radius:18px;padding:18px 26px;margin:0 0 16px;max-width:1150px;transition:all .35s}
  #ov-quiz .o b{display:inline-flex;align-items:center;justify-content:center;width:52px;height:52px;border-radius:50%;background:rgba(255,255,255,.18);font-weight:800;flex:none}
  #ov-quiz .o.right{background:#16a34a;border-color:#86efac;transform:scale(1.03)} #ov-quiz .o.wrong{opacity:.38}
  #ov-quiz .why{font:500 28px/1.45 Inter,system-ui;color:#e0e7ff;margin-top:14px;max-width:1150px;opacity:0;transition:opacity .4s}
  #ov-quiz .clock{position:absolute;right:150px;top:120px;width:120px;height:120px}
  #ov-quiz .clock circle{fill:none;stroke-width:10} #ov-quiz .clock .t{stroke:rgba(255,255,255,.2)} #ov-quiz .clock .r{stroke:#fbbf24;stroke-linecap:round;transform:rotate(-90deg);transform-origin:50% 50%;stroke-dasharray:314;stroke-dashoffset:0}
  #ov-quiz .clock text{fill:#fff;font:800 44px Inter,system-ui;text-anchor:middle;dominant-baseline:central}
  body.ov-zoom{transition:transform .9s cubic-bezier(.45,.05,.25,1)!important;will-change:transform}
  html.ov-big #ov-card{padding:0 90px} html.ov-big #ov-card>*,html.ov-big #ov-quiz>*:not(.clock){zoom:.8} html.ov-big #ov-quiz{padding:0 100px} html.ov-big #ov-quiz .clock{right:70px;top:60px}
  html.ov-big #ov-cap{max-width:1000px;font-size:20px}
  html.ov-safe #ov-prog{top:24px;left:30px;right:30px} html.ov-safe #ov-tag{top:36px;right:40px} html.ov-safe #ov-cap{bottom:44px}
  #ov-step{position:fixed;z-index:2147483643;pointer-events:none;display:flex;gap:18px;align-items:flex-start;opacity:0;transform:translateX(60px);transition:opacity .35s,transform .55s cubic-bezier(.34,1.56,.64,1);font-family:OvStep,Inter,system-ui,sans-serif;color:#1A2A22}
  #ov-step.on{opacity:1;transform:none}
  #ov-step .n{flex:none;width:64px;height:64px;border-radius:50%;background:var(--ov-step-bg,#1A2A22);color:#fff;font:700 32px/64px Inter,system-ui;text-align:center}
  #ov-step .t{font:700 38px/1.12 Inter,system-ui;letter-spacing:-.01em} #ov-step .s{font:500 22px/1.35 Inter,system-ui;color:#555E57;margin-top:10px}
  @font-face{font-family:OvHand;src:url(__FONT__)}
  #ov-ink{position:fixed;inset:0;width:100vw;height:100vh;z-index:2147483645;pointer-events:none;overflow:visible}
  #ov-ink path{fill:none;stroke-linecap:round;stroke-linejoin:round;stroke-dasharray:1;stroke-dashoffset:1}
  /* v3 opt-in: captions in the step column (html.ov-capside), brand palette for cards (html.ov-brand) */
  html.ov-capside #ov-cap{left:var(--ov-cap-left);top:var(--ov-cap-top);bottom:auto;width:var(--ov-cap-width);max-width:none;transform:none;text-align:left;font:600 25px/1.32 OvBody,Inter,system-ui,sans-serif;padding:16px 20px;border-radius:14px;background:var(--ov-bg,#1A2A22);color:var(--ov-ink,#F7F6F2);border-left:6px solid var(--ov-accent,#4E6F55)}
  html.ov-capside #ov-cap.aman{background:var(--ov-bg,#1A2A22);border-left-color:var(--ov-mark,#E0B93A)}
  html.ov-capside #ov-cap b{color:var(--ov-mark,#E0B93A)}
  html.ov-capside #ov-cap .chip{display:block;width:max-content;margin:0 0 8px;background:var(--ov-mark,#E0B93A);color:var(--ov-bg,#1A2A22);font:700 14px OvBody,Inter,system-ui;vertical-align:0}
  html.ov-capside.ov-covered #ov-cap{left:50%;top:auto;bottom:40px;width:auto;max-width:1100px;transform:translateX(-50%);text-align:center;border-left:0;background:rgba(0,0,0,.35)}
  html.ov-capside.ov-covered #ov-cap .chip{display:inline-block;margin:0 10px 0 0}
  html.ov-brand #ov-card,html.ov-brand #ov-quiz{background:radial-gradient(120% 90% at 85% 10%,#24382E 0%,var(--ov-bg,#1A2A22) 60%);color:var(--ov-ink,#F7F6F2);font-family:OvHead,Inter,system-ui,sans-serif}
  html.ov-brand #ov-card .k,html.ov-brand #ov-quiz .k{font-family:OvHead,Inter,system-ui;color:var(--ov-soft,#B9C7BD)}
  html.ov-brand #ov-card .t,html.ov-brand #ov-quiz .q{font-family:OvHead,Inter,system-ui;font-weight:600;letter-spacing:-.01em}
  html.ov-brand #ov-card .s,html.ov-brand #ov-card ul,html.ov-brand #ov-quiz .why{font-family:OvBody,Inter,system-ui;color:var(--ov-soft,#B9C7BD)}
  html.ov-brand #ov-card .s em,html.ov-brand #ov-card .t em,html.ov-brand #ov-quiz .q em{font-style:normal;color:var(--ov-mark,#E0B93A)}
  html.ov-brand #ov-card ul{color:var(--ov-ink,#F7F6F2)}
  html.ov-brand #ov-card li:before{color:var(--ov-mark,#E0B93A)}
  html.ov-brand #ov-card .big{color:var(--ov-mark,#E0B93A);font-family:OvHead,Inter,system-ui}
  html.ov-brand #ov-card.dark{background:var(--ov-bg,#1A2A22)}
  html.ov-brand #ov-card.success{background:linear-gradient(135deg,var(--ov-bg,#1A2A22),#2F4A38 55%,var(--ov-accent,#4E6F55))}
  html.ov-brand #ov-card.alert{background:linear-gradient(135deg,#2A1A1A,#5A2323)}
  html.ov-brand #ov-card:after,html.ov-brand #ov-quiz:after{content:"";position:absolute;left:0;right:0;bottom:0;height:10px;background:var(--ov-accent,#4E6F55)}
  html.ov-brand #ov-quiz .o{font-family:OvBody,Inter,system-ui;background:rgba(247,246,242,.06);border-color:rgba(185,199,189,.28)}
  html.ov-brand #ov-quiz .o b{background:var(--ov-accent,#4E6F55);color:var(--ov-ink,#F7F6F2)}
  html.ov-brand #ov-quiz .o.right{background:var(--ov-mark,#E0B93A);border-color:var(--ov-mark,#E0B93A);color:var(--ov-bg,#1A2A22)}
  html.ov-brand #ov-quiz .o.right b{background:var(--ov-bg,#1A2A22);color:var(--ov-mark,#E0B93A)}
  html.ov-brand #ov-quiz .clock .t{stroke:rgba(185,199,189,.25)} html.ov-brand #ov-quiz .clock .r{stroke:var(--ov-mark,#E0B93A)} html.ov-brand #ov-quiz .clock text{fill:var(--ov-ink,#F7F6F2);font-family:OvHead,Inter,system-ui}
  .ov-lab{position:fixed;z-index:2147483645;pointer-events:none;font:700 34px/1.05 OvHand,cursive;white-space:nowrap;clip-path:inset(0 100% 0 0);text-shadow:0 0 6px #fff,0 0 3px #fff,0 0 1px #fff}
  \`;
  const add = () => {
    const st = document.createElement('style'); st.textContent = css; document.documentElement.appendChild(st);
    const c = document.createElement('div'); c.id = 'ov-cur';
    c.innerHTML = '<svg viewBox="0 0 24 24" width="26" height="26"><path d="M3 2l7.5 19 2.6-7.9L21 10.5z" fill="#fff" stroke="#0f172a" stroke-width="1.6" stroke-linejoin="round"/></svg>';
    document.documentElement.appendChild(c);
    for (const id of ['ov-cap', 'ov-tag', 'ov-card', 'ov-prog', 'ov-quiz', 'ov-step']) { const e = document.createElement('div'); e.id = id; document.documentElement.appendChild(e); }
    const ink = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); ink.id = 'ov-ink'; document.documentElement.appendChild(ink);
    const p = window.__ovPos || [innerWidth / 2, innerHeight / 2]; c.style.left = p[0] + 'px'; c.style.top = p[1] + 'px';
    addEventListener('mousemove', e => { window.__ovPos = [e.clientX, e.clientY]; c.style.left = e.clientX + 'px'; c.style.top = e.clientY + 'px'; }, true);
    addEventListener('mousedown', e => { const r = document.createElement('div'); r.className = 'ov-rip'; r.style.left = e.clientX + 'px'; r.style.top = e.clientY + 'px'; document.documentElement.appendChild(r); setTimeout(() => r.remove(), 700); }, true);
  };
  if (document.documentElement) add(); else addEventListener('DOMContentLoaded', add);
  // captions in the step column must never sit on a mark: if the ink or a label overlaps the caption, move the caption to the other end of the column
  const avoid = () => { const h = document.documentElement, e = document.getElementById('ov-cap'); if (!e || !h.classList.contains('ov-capside') || h.classList.contains('ov-covered')) return;
    e.style.top = ''; const rs = [...document.querySelectorAll('#ov-ink path')].map(p => p.getBoundingClientRect()).concat([...document.querySelectorAll('.ov-lab')].map(l => l.getBoundingClientRect())).concat(window.__ovZoomRect ? [window.__ovZoomRect] : []).filter(r => r.width || r.height);
    const hit = c => rs.some(r => r.left < c.right + 12 && r.right > c.left - 12 && r.top < c.bottom + 12 && r.bottom > c.top - 12);
    let c = e.getBoundingClientRect(); if (!hit(c)) return;
    for (const top of [innerHeight - c.height - 36, 36]) { e.style.top = top + 'px'; c = e.getBoundingClientRect(); if (!hit(c)) return; }
    e.style.top = ''; e.style.opacity = 0; };
  window.__ovAvoid = avoid;
  window.__ovApi = {
    cap(html, cls, chip) { const e = document.getElementById('ov-cap'); if (!html) { e.style.opacity = 0; return; } e.className = cls || ''; e.innerHTML = (chip ? '<span class="chip">' + chip + '</span>' : '') + html; e.style.opacity = 1; avoid(); },
    prog(n, at) { const e = document.getElementById('ov-prog'); if (!n) { e.style.opacity = 0; return; } e.innerHTML = Array.from({ length: n }, (_, k) => '<i class="' + (k < at ? 'done' : k === at ? 'now' : '') + '"></i>').join(''); e.style.opacity = 1; },
    quiz(o) { const e = document.getElementById('ov-quiz'); document.documentElement.classList.toggle('ov-covered', !!o || document.getElementById('ov-card')?.style.opacity === '1'); if (!o) { e.style.opacity = 0; return; }
      e.innerHTML = '<div class="k">' + (o.k || 'QUICK CHECK') + '</div><div class="q">' + o.q + '</div>' + o.options.map((x, k) => '<div class="o"><b>' + 'ABCD'[k] + '</b>' + x + '</div>').join('') +
        '<div class="why">' + (o.why || '') + '</div><svg class="clock" viewBox="0 0 120 120"><circle class="t" cx="60" cy="60" r="50"/><circle class="r" cx="60" cy="60" r="50"/><text x="60" y="62"></text></svg>';
      e.style.opacity = 1; },
    quizClock(sec) { const r = document.querySelector('#ov-quiz .clock .r'), t = document.querySelector('#ov-quiz .clock text'); if (!r) return;
      r.style.transition = 'none'; r.style.strokeDashoffset = 0; let k = Math.round(sec); t.textContent = k;
      requestAnimationFrame(() => requestAnimationFrame(() => { r.style.transition = 'stroke-dashoffset ' + sec + 's linear'; r.style.strokeDashoffset = 314; }));
      const iv = setInterval(() => { k--; t.textContent = Math.max(k, 0); if (k <= 0) clearInterval(iv); }, 1000); },
    quizReveal(ans) { document.querySelectorAll('#ov-quiz .o').forEach((o, k) => o.classList.add(k === ans ? 'right' : 'wrong'));
      const w = document.querySelector('#ov-quiz .why'); if (w) w.style.opacity = 1; const c = document.querySelector('#ov-quiz .clock'); if (c) c.style.opacity = 0; },
    zoom(r, sc) { const b = document.body; if (!b) return; b.classList.add('ov-zoom');
      if (!r) { b.style.transform = ''; window.__ovZoomRect = null; const c = document.getElementById('ov-cap'); if (c && c.style.top) { c.style.top = ''; if (c.innerHTML) c.style.opacity = 1; } return; }
      const cx = r.x + r.width / 2, cy = r.y + r.height / 2, W = innerWidth, H = innerHeight;
      // keep the zoomed window inside the page: translate so the target sits near the centre, clamped to the edges
      let tx = W / 2 - cx * sc, ty = H / 2 - cy * sc; tx = Math.min(0, Math.max(W - W * sc, tx)); ty = Math.min(0, Math.max(H - H * sc, ty));
      b.style.transformOrigin = '0 0'; b.style.transform = 'translate(' + tx + 'px,' + ty + 'px) scale(' + sc + ')';
      const zx = r.x * sc + tx, zy = r.y * sc + ty; window.__ovZoomRect = { left: zx, top: zy, right: zx + r.width * sc, bottom: zy + r.height * sc, width: r.width * sc, height: r.height * sc }; avoid(); },
    // big step callout in an empty part of the frame (film.frame.steps = { left, top, width })
    step(o) { const e = document.getElementById('ov-step'); if (!e) return; if (!o) { e.classList.remove('on'); return; }
      const a = window.__ovStepAt || { left: innerWidth - 480, top: 200, width: 440 };
      Object.assign(e.style, { left: a.left + 'px', top: a.top + 'px', width: a.width + 'px' });
      const set = () => { e.innerHTML = (o.n != null ? '<div class="n">' + o.n + '</div>' : '') + '<div><div class="t">' + o.t + '</div>' + (o.s ? '<div class="s">' + o.s + '</div>' : '') + '</div>'; e.classList.add('on'); };
      if (e.classList.contains('on')) { e.classList.remove('on'); setTimeout(set, 260); } else set(); },
    tag(t) { const e = document.getElementById('ov-tag'); e.textContent = t || ''; e.style.opacity = t ? 1 : 0; },
    card(o) { const e = document.getElementById('ov-card'); document.documentElement.classList.toggle('ov-covered', !!o); if (!o) { e.style.opacity = 0; return; }
      e.className = o.tone || '';
      e.innerHTML = (o.big ? '<div class="big">' + o.big + '</div>' : '') + '<div class="k">' + (o.k || '') + '</div><div class="t">' + o.t + '</div>' + (o.s ? '<div class="s">' + o.s + '</div>' : '') + (o.list ? '<ul>' + o.list.map(x => '<li>' + x + '</li>').join('') + '</ul>' : '');
      e.style.opacity = 1; },
    ring(r, ms) { const e = document.createElement('div'); e.className = 'ov-ring'; const p = 6;
      Object.assign(e.style, { left: r.x - p + 'px', top: r.y - p + 'px', width: r.width + 2 * p + 'px', height: r.height + 2 * p + 'px' });
      document.documentElement.appendChild(e); requestAnimationFrame(() => e.style.opacity = 1);
      setTimeout(() => { e.style.opacity = 0; setTimeout(() => e.remove(), 400); }, ms); },
    // hand-drawn marker: kind = circle | underline | box | arrow | check ; r = target rect
    draw(kind, r, o) {
      o = o || {}; const col = o.color || '#e11d48', wgt = o.weight || 4.5, ms = o.ms || 700;
      let seed = (r.x * 7 + r.y * 13 + kind.length) | 0; const rnd = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280) - .5;
      const P = pts => 'M' + pts.map(p => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' L');
      const paths = []; const cx = r.x + r.width / 2, cy = r.y + r.height / 2;
      if (kind === 'circle') {
        const rx = r.width / 2 + 16, ry = r.height / 2 + 13, a0 = -2.2 + rnd() * .4, pts = [];
        for (let k = 0; k <= 64; k++) { const a = a0 + k / 64 * Math.PI * 2.18, j = 1 + rnd() * .035 + (k / 64) * .06; pts.push([cx + Math.cos(a) * rx * j, cy + Math.sin(a) * ry * j]); }
        paths.push(P(pts));
      } else if (kind === 'underline') {
        const y = r.y + r.height + 7, pts = []; for (let k = 0; k <= 20; k++) pts.push([r.x - 6 + k / 20 * (r.width + 12), y + Math.sin(k * .9) * 1.6 + rnd() * 1.5 + k * .12]);
        paths.push(P(pts));
      } else if (kind === 'box') {
        const p = 9, x0 = r.x - p, y0 = r.y - p, x1 = r.x + r.width + p, y1 = r.y + r.height + p, j = () => rnd() * 4;
        paths.push(P([[x0 - 6, y0 + j()], [x1 + 4, y0 + j()], [x1 + j(), y1 + 5], [x0 + j(), y1 + j()], [x0 + j(), y0 - 8]]));
      } else if (kind === 'check') {
        const s = Math.min(r.height, 40); const x = r.x + r.width + 18, y = cy;
        paths.push(P([[x, y], [x + s * .35, y + s * .4], [x + s * 1.0, y - s * .55]]));
      } else if (kind === 'arrow') {
        // from the label side toward the element edge
        const side = o.side || 'right', d = o.dist || 150; let sx, sy, ex, ey;
        if (side === 'right') { ex = r.x + r.width + 10; ey = cy; sx = ex + d; sy = cy + 50; }
        else if (side === 'left') { ex = r.x - 10; ey = cy; sx = ex - d; sy = cy + 50; }
        else if (side === 'below') { ex = cx; ey = r.y + r.height + 10; sx = cx + 60; sy = ey + d; }
        else { ex = cx; ey = r.y - 10; sx = cx + 60; sy = ey - d; }
        const mx = (sx + ex) / 2 + (sy - ey) * .25, my = (sy + ey) / 2 - (sx - ex) * .25, pts = [];
        for (let k = 0; k <= 24; k++) { const t = k / 24; pts.push([(1 - t) * (1 - t) * sx + 2 * (1 - t) * t * mx + t * t * ex, (1 - t) * (1 - t) * sy + 2 * (1 - t) * t * my + t * t * ey]); }
        paths.push(P(pts));
        const ang = Math.atan2(ey - pts[21][1], ex - pts[21][0]), h = 18;
        paths.push(P([[ex - Math.cos(ang - .5) * h, ey - Math.sin(ang - .5) * h], [ex, ey], [ex - Math.cos(ang + .5) * h, ey - Math.sin(ang + .5) * h]]));
        o.labelAt = o.labelAt || [sx, sy];
      }
      const ink = document.getElementById('ov-ink'); let delay = 0;
      for (const d of paths) {
        const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        p.setAttribute('d', d); p.setAttribute('pathLength', '1'); p.setAttribute('stroke', col); p.setAttribute('stroke-width', wgt); p.setAttribute('opacity', .92);
        p.style.transition = 'stroke-dashoffset ' + (paths.length > 1 && delay ? ms * .35 : ms) + 'ms cubic-bezier(.55,.1,.35,1) ' + delay + 'ms';
        ink.appendChild(p); requestAnimationFrame(() => requestAnimationFrame(() => p.style.strokeDashoffset = 0)); delay += ms;
      }
      if (o.label) {
        const l = document.createElement('div'); l.className = 'ov-lab'; l.textContent = o.label; l.style.color = col; document.documentElement.appendChild(l);
        const lw = l.offsetWidth, lh = l.offsetHeight; let x, y; const side = o.side || 'right';
        if (o.labelAt) { [x, y] = o.labelAt; x = side === 'left' ? x - lw - 6 : side === 'right' ? x + 6 : x - lw / 2; y = side === 'above' ? y - lh - 4 : side === 'below' ? y + 4 : y - lh / 2; }
        else if (side === 'right') { x = r.x + r.width + 30; y = cy - lh / 2; }
        else if (side === 'left') { x = r.x - lw - 30; y = cy - lh / 2; }
        else if (side === 'below') { x = cx - lw / 2; y = r.y + r.height + 24; }
        else { x = cx - lw / 2; y = r.y - lh - 22; }
        x = Math.max(10, Math.min(innerWidth - lw - 10, x)); y = Math.max(8, Math.min(innerHeight - lh - 90, y));
        l.style.left = x + 'px'; l.style.top = y + 'px';
        l.style.transition = 'clip-path ' + Math.max(500, o.label.length * 45) + 'ms linear ' + Math.min(delay, ms) + 'ms';
        requestAnimationFrame(() => requestAnimationFrame(() => l.style.clipPath = 'inset(0 0 0 0)'));
      }
      avoid();
    },
    clear() { const ink = document.getElementById('ov-ink'); if (ink) ink.innerHTML = ''; document.querySelectorAll('.ov-lab').forEach(e => e.remove()); const c = document.getElementById('ov-cap'); if (c && c.style.top) { c.style.top = ''; if (c.innerHTML) c.style.opacity = 1; } },
  };
})();`;

// ---------- film runner ----------
export async function makeFilm(film) {
  const lang = film.lang || 'en'; LANG = LANGS[lang];
  if (!LANG) throw new Error(`film.lang '${lang}' is not one of: ${Object.keys(LANGS).join(', ')}`);
  if (LANG.inworldOnly && !INWORLD.key) throw new Error(`film.lang '${lang}' needs INWORLD_API_KEY (env or .env): the macOS and Cartesia voices cannot speak it`);
  if (!fs.existsSync(LANG.handFont)) throw new Error(`handwriting font for film.lang '${lang}' is missing: ${LANG.handFont}`);
  INWORLD_VOICE = { tara: film.voices?.narrator || INWORLD.voices.tara, aman: film.voices?.coach || INWORLD.voices.aman };
  const out = path.resolve(film.out);
  const dir = path.join(out, 'work'); fs.mkdirSync(path.join(dir, 'frames'), { recursive: true });
  const only = process.env.ONLY ? process.env.ONLY.split(',').map(Number) : null;
  const stills = !!process.env.STILLS;
  // v2 options, all opt-in: frame (bigger UI), gap, drift (camera never still), opener, freezeCheck
  const fr = film.frame ? { width: 1280, ...film.frame } : null;
  if (fr) { W = fr.width; H = Math.round(fr.width * 9 / 16); DSF = 1920 / W; } else { W = 1600; H = 900; DSF = 1.2; }
  GAP = +(process.env.GAP ?? film.gap ?? 0.6);
  const drift = process.env.DRIFT === '0' ? null : process.env.DRIFT ? { ...(typeof film.drift === 'object' ? film.drift : {}) } : film.drift ? { ...(typeof film.drift === 'object' ? film.drift : {}) } : null;
  const freezeOpt = process.env.FREEZE_CHECK === '0' ? null : (film.freezeCheck || process.env.FREEZE_CHECK) ? { ...(typeof film.freezeCheck === 'object' ? film.freezeCheck : {}) } : null;

  // 1. voice for every scene
  const ROLE = { narrator: 'tara', coach: 'aman', tara: 'tara', aman: 'aman' };
  const scenes = film.scenes.map((s, i) => {
    let t = 0; const lines = (s.vo || []).map((l, j) => {
      // a line is 'text', [role, 'text'] or { role, text, pause } (pause = extra silence after it, e.g. a quiz countdown)
      const o = typeof l === 'string' ? { text: l } : Array.isArray(l) ? { role: l[0], text: l[1], pause: l[2] } : l;
      const voice = ROLE[o.role || 'tara'], text = o.text;
      const spoken = speak(text.replace(/<[^>]+>/g, ''));
      const v = voLine(path.join(out, 'work'), i, j, voice, spoken, text.replace(/<[^>]+>/g, ''));
      const r = { voice, text, at: t, ...v }; t += v.d + GAP + (o.pause || 0); return r;
    });
    return { ...s, i, lines, vd: Math.max(t, s.min || 0) };
  });
  // opener narration (placed at seconds into the opener)
  const opVo = (film.opener?.vo || []).map((l, j) => { const o = typeof l === 'string' ? { text: l, at: 1 } : l; const voice = ROLE[o.role || 'tara'];
    const v = voLine(path.join(out, 'work'), -1, j, voice, speak(o.text.replace(/<[^>]+>/g, '')), o.text.replace(/<[^>]+>/g, '')); return { voice, text: o.text, at: o.at ?? 1, ...v }; });
  console.log(`voice: ${scenes.reduce((a, s) => a + s.vd, 0).toFixed(1)}s across ${scenes.length} scenes`);
  if (process.env.VOICE_ONLY) return;
  let opener = null;
  if (film.opener) {
    const { renderOpener, openerStill } = await import('./opener.mjs');
    const o = { ...film.opener, vo: opVo.map(l => ({ at: l.at, d: l.d, text: l.text })) };
    if (process.env.FAST) { if (stills) for (const t of [2.5, 5.8, 10.5]) await openerStill(o, path.join(out, `still_op_${t}.png`), t, chromium, launchOpts()); }
    else { opener = await renderOpener(o, dir, chromium, launchOpts()); console.log(`opener: ${opener.seconds.toFixed(1)}s`); }
  }

  // 2. browser + screencast
  const AD = { nav: null, view: null, login: async (p, email, pw) => { await p.fill('input[type=email]', email); await p.fill('input[type=password]', pw); await p.click('button:has-text("Sign in")'); await p.waitForTimeout(2000); }, ...(film.adapter || {}) };
  const CHAPTERS = scenes.filter(x => x.card && x.progress !== false && !x.card.noProgress).map(x => x.i);
  const browser = await chromium.launch(launchOpts());
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: DSF, locale: 'en-IN', timezoneId: 'Asia/Kolkata' });
  const FONT = 'data:font/ttf;base64,' + fs.readFileSync(LANG.handFont).toString('base64');
  await ctx.addInitScript(OVERLAY.replace('__FONT__', FONT));
  if (fr || drift) await ctx.addInitScript(([big, safe, at]) => { const go = () => { if (big) document.documentElement.classList.add('ov-big'); if (safe) document.documentElement.classList.add('ov-safe'); };
    if (at) window.__ovStepAt = at; if (document.documentElement) go(); else addEventListener('DOMContentLoaded', go); }, [!!fr, !!drift, fr?.steps || null]);
  // v3 opt-in: film.captions = { side: true, left, top, width } puts captions in the step column, never over the app;
  // film.brand = true | { colors, font, fontBody } restyles cards and quiz in the app palette (defaults: film.opener's)
  const capSide = film.captions?.side ? { left: fr?.steps?.left ?? W - 375, top: (fr?.steps?.top ?? 150) + 230, width: fr?.steps?.width ?? 340, ...film.captions } : null;
  const brand = film.brand ? { colors: film.opener?.colors, font: film.opener?.font, fontBody: film.opener?.fontBody, ...(typeof film.brand === 'object' ? film.brand : {}) } : null;
  if (capSide || brand) {
    const c = { bg: '#1A2A22', ink: '#F7F6F2', accent: '#4E6F55', mark: '#E0B93A', soft: '#B9C7BD', ...(brand?.colors || {}) };
    const ff = (fam, f) => f && fs.existsSync(f) ? `@font-face{font-family:${fam};src:url(data:font/woff2;base64,${fs.readFileSync(f).toString('base64')})}` : '';
    const css = ff('OvHead', brand?.font || brand?.fontBody) + ff('OvBody', brand?.fontBody || brand?.font) +
      `:root{--ov-bg:${c.bg};--ov-ink:${c.ink};--ov-accent:${c.accent};--ov-mark:${c.mark};--ov-soft:${c.soft}` +
      (capSide ? `;--ov-cap-left:${capSide.left}px;--ov-cap-top:${capSide.top}px;--ov-cap-width:${capSide.width}px` : '') + '}';
    await ctx.addInitScript(([css, cls]) => { const go = () => { const st = document.createElement('style'); st.textContent = css; document.documentElement.appendChild(st); document.documentElement.classList.add(...cls); };
      if (document.documentElement) go(); else addEventListener('DOMContentLoaded', go); }, [css, [capSide && 'ov-capside', brand && 'ov-brand'].filter(Boolean)]);
  }
  // film.lang with a capFont puts it right after Inter in the caption, tag, card and quiz text (html.ov-<lang>);
  // film.tagAt: 'center' moves the chapter tag to top centre (html.ov-tagc). Each class with its CSS, added only when asked for.
  const htmlRules = [LANG.capFont && [`ov-${lang}`, ['#ov-cap', '#ov-cap *', '#ov-tag', '#ov-card *', '#ov-quiz *'].map(s => `html.ov-${lang} ${s}`).join() + `{font-family:Inter,'${LANG.capFont}',system-ui,sans-serif}`],
    film.tagAt === 'center' && ['ov-tagc', 'html.ov-tagc #ov-tag{left:50%;right:auto;transform:translateX(-50%)}']].filter(Boolean);
  if (htmlRules.length) await ctx.addInitScript(rules => { const go = () => { const st = document.createElement('style'); st.textContent = rules.map(r => r[1]).join('');
    document.documentElement.appendChild(st); document.documentElement.classList.add(...rules.map(r => r[0])); };
    if (document.documentElement) go(); else addEventListener('DOMContentLoaded', go); }, htmlRules);
  const page = await ctx.newPage();
  const cdp = await ctx.newCDPSession(page);
  const frames = []; let rec = false;
  cdp.on('Page.screencastFrame', async ({ data, sessionId, metadata }) => {
    cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {});
    if (!rec) return;
    const f = path.join(dir, 'frames', `f${String(frames.length).padStart(6, '0')}.jpg`);
    fs.writeFileSync(f, Buffer.from(data, 'base64')); frames.push({ f, t: metadata.timestamp });
  });
  await page.goto(film.url, { waitUntil: 'networkidle' });
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'networkidle' });

  const SFX = [];
  const api = mkApi(page, (kind) => rec && SFX.push({ t: Date.now() / 1000, kind }), AD);
  api.stillsDir = out; api.markN = 0;   // STILLS: a still after every mark, to check placement and captions
  // run fn(page) signed in as another user (setup only, never recorded)
  api.asUser = async (email, fn, ctxOpts = {}) => { const c2 = await browser.newContext(ctxOpts); const p2 = await c2.newPage(); await p2.goto(film.url);
    await AD.login(p2, email, film.password); const r = await fn(p2); await c2.close(); return r; };
  api.password = film.password;
  if (film.setup) await film.setup(api);
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 88, maxWidth: W * DSF, maxHeight: H * DSF, everyNthFrame: 1 });
  // a "ticker" keeps frames flowing even when nothing changes on screen
  await page.evaluate(() => { const d = document.createElement('div'); d.style.cssText = 'position:fixed;left:0;bottom:0;width:1px;height:1px;z-index:2147483647;opacity:.01;pointer-events:none'; document.documentElement.appendChild(d); let k = 0; setInterval(() => d.style.background = (k ^= 1) ? '#000' : '#111', 33); });
  const marks = [];
  const wall = () => Date.now() / 1000;
  const cuts = [];   // [from, to] wall-clock windows cut out of the film (scene.prep runs off camera)
  for (const s of scenes) {
    if (only && !only.includes(s.i)) { if (s.setup) await s.setup(api); if (s.prep) await s.prep(api); continue; }
    if (s.prep && rec) { const c0 = wall(); await s.prep(api); await sleep(300); cuts.push([c0, wall()]); }
    else if (s.prep) await s.prep(api);
    rec = true;
    const t0 = wall(); marks.push({ i: s.i, t0, s });
    console.log(`scene ${s.i} ${s.chapter || ''} — ${s.vd.toFixed(1)}s`);
    await page.evaluate(t => window.__ovApi.tag(t), s.chapter || '').catch(() => {});
    { const at = CHAPTERS.filter(c => c <= s.i).length - 1; await page.evaluate(([n, at]) => window.__ovApi.prog(n, at), [film.progress === false ? 0 : CHAPTERS.length, at]).catch(() => {}); }
    // caption scheduler runs in node so it survives page reloads
    const coachChip = s.coachChip ?? film.coachChip ?? 'TIP';
    const capTimers = s.lines.map(l => setTimeout(() => page.evaluate(([h, c, chip]) => window.__ovApi?.cap(h, c, chip), [l.text, l.voice === 'aman' ? 'aman' : '', l.voice === 'aman' ? coachChip : '']).catch(() => {}), l.at * 1000));
    api.t0 = t0; api.vd = s.vd; api.scene = s;
    try { if (s.run) await s.run(api); } catch (e) { miss(`scene ${s.i}: ${e.message.split('\n')[0]}`); }
    const left = s.vd + 0.25 - (wall() - t0); if (left > 0 && !process.env.FAST) await sleep(left * 1000);
    capTimers.forEach(clearTimeout);
    await page.evaluate(() => { window.__ovApi?.clear(); window.__ovApi?.quiz(null); window.__ovApi?.zoom(null); }).catch(() => {});
    await page.evaluate(() => window.__ovApi?.cap('')).catch(() => {});
    if (stills) await page.screenshot({ path: path.join(out, `still_${String(s.i).padStart(2, '0')}.png`) });
    marks[marks.length - 1].t1 = wall();
  }
  if (process.env.FAST) { console.log(MISSES.length ? `FAST: ${MISSES.length} miss(es) — fix before a real take` : 'FAST: 0 misses'); await browser.close(); process.exitCode = MISSES.length ? 1 : 0; return { misses: MISSES }; }
  await sleep(600); rec = false;
  await cdp.send('Page.stopScreencast');
  await browser.close();

  // 3. assemble video from timestamped frames
  const cutT = t => t - cuts.reduce((a, [c0, c1]) => a + (t >= c1 ? c1 - c0 : t > c0 ? t - c0 : 0), 0);
  const inCut = t => cuts.some(([c0, c1]) => t > c0 && t < c1);
  for (let k = frames.length - 1; k >= 0; k--) if (inCut(frames[k].t)) frames.splice(k, 1);
  frames.forEach(fr => fr.t = cutT(fr.t)); marks.forEach(m => { m.t0 = cutT(m.t0); m.t1 = cutT(m.t1); }); for (let k = SFX.length - 1; k >= 0; k--) if (inCut(SFX[k].t)) SFX.splice(k, 1); SFX.forEach(e => e.t = cutT(e.t));
  frames.sort((x, y) => x.t - y.t);
  const XF = 0.5, lead = opener ? opener.seconds - XF : 0;   // the walkthrough starts under the opener's crossfade
  const base = frames[0].t - lead;   // every time below is measured from the start of the final film
  const list = frames.map((fr, k) => `file '${fr.f}'\nduration ${Math.max(0.001, (frames[k + 1]?.t ?? fr.t + 0.04) - fr.t).toFixed(4)}`).join('\n') + `\nfile '${frames.at(-1).f}'\n`;
  fs.writeFileSync(path.join(dir, 'frames.txt'), list);
  // 4. audio: place every line at (scene start - first frame) + line offset
  const inputs = [], filters = [];
  let n = 0;
  for (const l of opVo) { if (!opener) break; const ms = Math.round(l.at * 1000); inputs.push('-i', l.f); filters.push(`[${n}:a]adelay=${ms}|${ms}[a${n}]`); n++; }
  for (const m of marks) for (const l of m.s.lines) {
    const ms = Math.max(0, Math.round((m.t0 - base + l.at) * 1000));
    inputs.push('-i', l.f); filters.push(`[${n}:a]adelay=${ms}|${ms}[a${n}]`); n++;
  }
  const SFXF = { click: ['hf-pixabay/click/hf-click-soft.wav', 0.30], pen: ['hf-pixabay/click/hf-click.wav', 0.0], whoosh: ['hf-pixabay/whoosh/hf-whoosh-short.wav', 0.22] };
  const LIB = path.join(process.env.HOME, '.motion-reel/sfx');
  // screencast timestamps and Date.now share the wall clock
  for (const e of SFX) { const [f, g] = SFXF[e.kind] || []; if (!f || !g || !fs.existsSync(path.join(LIB, f))) continue; const ms = Math.max(0, Math.round((e.t - base) * 1000));
    inputs.push('-i', path.join(LIB, f)); filters.push(`[${n}:a]aformat=channel_layouts=mono,aresample=48000,volume=${g},adelay=${ms}|${ms}[a${n}]`); n++; }
  const total = frames.at(-1).t - base + 0.5;
  if (!n) { inputs.push('-f', 'lavfi', '-i', 'anullsrc=r=48000:cl=mono'); filters.push(`[${n}:a]anull[a${n}]`); n++; }
  let graph = filters.join(';') + ';' + [...Array(n).keys()].map(k => `[a${k}]`).join('') + `amix=inputs=${n}:normalize=0:dropout_transition=0,apad,atrim=0:${total.toFixed(2)}`;
  const music = film.music && fs.existsSync(film.music) ? film.music : null;
  if (music) {   // quiet bed that dips under the voice (sidechain), fades in and out
    inputs.push('-stream_loop', '-1', '-i', music);
    // with an opener the bed plays up front (music only), then settles under the voice
    const g = film.musicGain ?? 0.16, up = opener ? `,volume='if(lt(t,${(lead - 0.5).toFixed(2)}),${(film.musicOpenerGain ?? 2.2).toFixed(2)},if(lt(t,${(lead + 1).toFixed(2)}),${(film.musicOpenerGain ?? 2.2).toFixed(2)}-(${(film.musicOpenerGain ?? 2.2).toFixed(2)}-1)*(t-${(lead - 0.5).toFixed(2)})/1.5,1))':eval=frame` : '';
    graph += `,asplit=2[vo][key];[${n}:a]aformat=channel_layouts=mono,aresample=48000,volume=${g},atrim=0:${total.toFixed(2)}${up},afade=t=in:d=${opener ? 0.6 : 2},afade=t=out:st=${Math.max(0, total - 3).toFixed(2)}:d=3[bed];[bed][key]sidechaincompress=threshold=0.02:ratio=6:attack=30:release=600[duck];[vo][duck]amix=inputs=2:normalize=0`;
  }
  fs.writeFileSync(path.join(dir, 'mix.txt'), graph + `,loudnorm=I=-16:TP=-1.5:LRA=11[out]`);
  sh('ffmpeg', ['-y', '-loglevel', 'error', ...inputs, '-filter_complex_script', path.join(dir, 'mix.txt'), '-map', '[out]', '-ar', '48000', path.join(dir, 'voice.wav')]);
  // 5. chapters metadata
  let meta = ';FFMETADATA1\ntitle=' + film.title + '\n'; const chap = [];
  const chs = marks.filter(m => m.s.card);
  chs.forEach((m, k) => { const st = opener && k === 0 ? 0 : m.t0 - base, en = (chs[k + 1] ? chs[k + 1].t0 - base : total);
    meta += `[CHAPTER]\nTIMEBASE=1/1000\nSTART=${Math.round(st * 1000)}\nEND=${Math.round(en * 1000)}\ntitle=${m.s.card.t.replace(/<[^>]+>/g, '')}\n`;
    chap.push(`${fmt(st)}  ${m.s.card.t.replace(/<[^>]+>/g, '')}`); });
  fs.writeFileSync(path.join(dir, 'chapters.txt'), meta);
  fs.writeFileSync(path.join(out, 'chapters.txt'), film.title + '\n\n' + chap.join('\n') + '\n');
  const mp4 = path.join(out, film.file);
  // picture: the walkthrough (with the camera drift, if on), joined under the opener with a crossfade
  let vg = `[0:v]fps=30,scale=1920:1080:flags=lanczos${drift ? ',' + driftFilter(drift) : ''},format=yuv420p,setsar=1[body]`;
  const vin = ['-f', 'concat', '-safe', '0', '-i', path.join(dir, 'frames.txt'), '-i', path.join(dir, 'voice.wav'), '-i', path.join(dir, 'chapters.txt')];
  if (opener) { vin.push('-i', opener.mp4); vg += `;[3:v]fps=30,scale=1920:1080,format=yuv420p,setsar=1[op];[op][body]xfade=transition=fade:duration=${XF}:offset=${lead.toFixed(3)}[v]`; }
  else vg = vg.replace('[body]', '[v]');
  fs.writeFileSync(path.join(dir, 'video.txt'), vg);
  // content holds before the drift: every one is a line with no visual change (the re-cut worklist)
  if (freezeOpt && drift) { const pre = freezeCheck(null, { ...freezeOpt, input: ['-f', 'concat', '-safe', '0', '-i', path.join(dir, 'frames.txt')] });
    fs.writeFileSync(path.join(out, 'holds-before-drift.txt'), pre.holds.map(h => `${fmt(h.start + lead)}  ${h.dur.toFixed(1)}s`).join('\n') + '\n');
    console.log(`holds before drift: ${pre.holds.length} over ${pre.max}s (longest ${pre.longest.toFixed(1)}s) → holds-before-drift.txt`); }
  sh('ffmpeg', ['-y', '-loglevel', 'error', ...vin,
    '-filter_complex_script', path.join(dir, 'video.txt'), '-map', '[v]', '-map', '1:a', '-map_metadata', '2', '-map_chapters', '2', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-profile:v', 'high', '-preset', 'medium', '-crf', '20', '-c:a', 'aac', '-b:a', '160k', '-movflags', '+faststart', '-shortest', mp4]);
  if (!process.env.KEEP) fs.rmSync(path.join(dir, 'frames'), { recursive: true, force: true });
  // captions file (same text and timing as the burned-in captions)
  const srtT = x => { const ms = Math.max(0, Math.round(x * 1000)); return new Date(ms).toISOString().slice(11, 23).replace('.', ','); };
  let k = 0; const srt = (opener ? opVo : []).map(l => `${++k}\n${srtT(l.at)} --> ${srtT(l.at + l.d)}\n${l.text.replace(/<[^>]+>/g, '')}\n`).concat(marks.flatMap(m => m.s.lines.map(l => { const a = m.t0 - base + l.at; return `${++k}\n${srtT(a)} --> ${srtT(a + l.d)}\n${l.text.replace(/<[^>]+>/g, '')}\n`; })));
  fs.writeFileSync(mp4.replace(/\.mp4$/, '.srt'), srt.join('\n'));
  // one short clip per chapter (for WhatsApp / refreshers)
  if (film.clips !== false && chs.length > 1) {
    const cdir = path.join(out, 'clips'); fs.mkdirSync(cdir, { recursive: true });
    chs.forEach((m, j) => { const st = m.t0 - base, en = chs[j + 1] ? chs[j + 1].t0 - base : total;
      const name = String(j + 1).padStart(2, '0') + '-' + m.s.card.t.replace(/<[^>]+>/g, '').toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, '-').replace(/^-|-$/g, '') + '.mp4';
      sh('ffmpeg', ['-y', '-loglevel', 'error', '-ss', st.toFixed(2), '-to', en.toFixed(2), '-i', mp4, '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-profile:v', 'high', '-preset', 'fast', '-crf', '21', '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart', path.join(cdir, name)]); });
  }
  // listen to the finished film: whole transcript vs all captions
  if (fs.existsSync(LANG.whisperModel)) {
    const w16 = path.join(dir, 'final16.wav'); sh('ffmpeg', ['-y', '-loglevel', 'error', '-i', mp4, '-ar', '16000', '-ac', '1', w16]);
    const tr = sh('whisper-cli', ['-m', LANG.whisperModel, ...LANG.whisperArgs, '-f', w16, '-np']); fs.writeFileSync(path.join(out, 'transcript.txt'), tr); fs.unlinkSync(w16);
    const heard = new Set(LANG.tokens(tr)), want = LANG.tokens([...(opener ? opVo : []), ...marks.flatMap(m => m.s.lines)].map(l => l.text.replace(/<[^>]+>/g, '')).join(' '));
    const rec = want.filter(w => heard.has(w)).length / Math.max(1, want.length);
    console.log(`final listen: ${(rec * 100).toFixed(0)}% of caption words heard${rec < 0.85 ? ' — LOW, read transcript.txt' : ''}`); if (rec < 0.85) miss('final transcript recall low');
  }
  // freeze check: no picture may hold still longer than max seconds (exit 1 when one does)
  if (freezeOpt) { const fc = freezeCheck(mp4, freezeOpt);
    fs.writeFileSync(path.join(out, 'freeze-check.txt'), `max ${fc.max}s at ${fc.noise}: ${fc.holds.length} hold(s)\n` + fc.holds.map(h => `${fmt(h.start)}  ${h.dur.toFixed(1)}s`).join('\n') + '\n');
    console.log(`freeze check: ${fc.holds.length ? `FAIL, ${fc.holds.length} hold(s) over ${fc.max}s (longest ${fc.longest.toFixed(1)}s at ${fmt(fc.holds[0].start)})` : `pass, no hold over ${fc.max}s`}`);
    if (fc.holds.length) { miss('freeze check failed'); process.exitCode = 1; } }
  console.log(`done → ${mp4} (${fmt(total)})${MISSES.length ? ` with ${MISSES.length} miss(es)` : ''}`);
  return { mp4, misses: MISSES };
}
// slow camera drift (ken burns) applied in ffmpeg with sub-pixel interpolation, so the UI and its marks move together.
// zoom breathes between ~1.01 and ~1.035 and the window wanders; o = { zoom, amp, period }
function driftFilter(o = {}) {
  const T = '(in/30)', z0 = o.zoom ?? 1.022, za = o.amp ?? 0.012, P = o.period ?? 19;
  const Z = `(${z0}+${za}*sin(2*PI*${T}/${P}))`;
  const DX = `((W-W/${Z})/2*(1+0.7*sin(2*PI*${T}/${(P * 1.42).toFixed(1)})))`, DY = `((H-H/${Z})/2*(1+0.7*sin(2*PI*${T}/${(P * 1.63).toFixed(1)}+1)))`;
  return `perspective=x0='${DX}':y0='${DY}':x1='${DX}+W/${Z}':y1='${DY}':x2='${DX}':y2='${DY}+H/${Z}':x3='${DX}+W/${Z}':y3='${DY}+H/${Z}':interpolation=cubic:eval=frame`;
}
// ffmpeg freezedetect at 480 px wide. Defaults (-50 dB, 5 s) flag 19 static holds in the v1 pilot.
export function freezeCheck(mp4, o = {}) {
  const noise = o.noise ?? '-50dB', max = o.max ?? 5;
  const r = spawnSync('ffmpeg', ['-hide_banner', '-nostats', ...(o.input || ['-i', mp4]), '-vf', `fps=30,scale=480:-2,freezedetect=n=${noise}:d=${max}`, '-map', '0:v', '-f', 'null', '-'], { encoding: 'utf8', maxBuffer: 1 << 28 });
  const st = [...r.stderr.matchAll(/freeze_start: ([\d.]+)/g)].map(m => +m[1]), du = [...r.stderr.matchAll(/freeze_duration: ([\d.]+)/g)].map(m => +m[1]);
  // a freeze that runs to the end of the file has no duration line: measure it to the end
  const end = +((r.stderr.match(/time=(\d+):(\d+):([\d.]+)/g) || []).pop() || '').replace(/time=(\d+):(\d+):([\d.]+)/, (x, h, m, s2) => String(h * 3600 + m * 60 + +s2)) || 0;
  const holds = st.map((s0, k) => ({ start: s0, dur: du[k] ?? Math.max(0, end - s0) })).filter(h => h.dur >= max);
  return { noise, max, holds, longest: Math.max(0, ...holds.map(h => h.dur)) };
}
const fmt = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

// ---------- helpers a scene can use ----------
function mkApi(page, sfx, AD) {
  // a box measured while the page is still scrolling, zooming or re-rendering lands in the wrong place (marks sat high):
  // scroll it into view, then measure until two readings 120 ms apart agree
  const settled = async (t, timeout = 4000) => {
    const l = loc(t); await l.waitFor({ state: 'visible', timeout }).catch(() => {}); await l.scrollIntoViewIfNeeded({ timeout: 1500 }).catch(() => {});
    let b = await l.boundingBox({ timeout }).catch(() => null);
    for (let k = 0; b && k < 15; k++) { await sleep(120); const b2 = await l.boundingBox({ timeout }).catch(() => null); if (!b2) return null;
      if (Math.abs(b2.x - b.x) < .5 && Math.abs(b2.y - b.y) < .5 && Math.abs(b2.height - b.height) < .5) return b2; b = b2; }
    return b;
  };
  // 'nav:Label' → the app's menu item (adapter.navItems selector), matched from the start of its label
  const navRe = l => new RegExp('^\\s*' + l.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
  const loc = t => typeof t === 'string' && t.startsWith('nav:') ? (AD.nav ? AD.nav(page, t.slice(4)) : page.locator(AD.navItems || 'nav a, nav button, [role=navigation] a').filter({ hasText: navRe(t.slice(4)) })).filter({ visible: true }).first() : typeof t === 'string' ? (t.startsWith('css=') || /^[#.\[]/.test(t) ? page.locator(t.replace(/^css=/, '')) : page.locator('body').getByText(t, { exact: false })).filter({ visible: true }).first() : t;
  const api = {
    page,
    wait: s => sleep(s * 1000),
    // wait until this many seconds into the scene's narration
    until: async s => { if (process.env.FAST) return; const w = api.t0 + s - Date.now() / 1000; if (w > 0) await sleep(w * 1000); },
    // wait until narration line j of this scene starts (+ offset)
    atLine: async (j, off = 0) => api.until((api.scene.lines[j]?.at ?? 0) + off),
    async move(t, ms = 650) {
      const b = await loc(t).boundingBox({ timeout: 4000 }); if (!b) throw new Error('no box ' + t);
      await loc(t).scrollIntoViewIfNeeded().catch(() => {});
      const b2 = await loc(t).boundingBox();
      await page.mouse.move(b2.x + b2.width / 2, b2.y + b2.height / 2, { steps: Math.round(ms / 16) });
      return b2;
    },
    async ring(t, s = 2.2) { const b = await settled(t); if (!b) miss('ring: no ' + t); if (b) await page.evaluate(([r, ms]) => window.__ovApi.ring(r, ms), [b, s * 1000]); return b; },
    async point(t, s = 2.2) { await api.move(t); await api.ring(t, s); },
    async click(t, { ring = true, pause = 0.25 } = {}) { await api.move(t); if (ring) await api.ring(t, 1.1); await sleep(pause * 1000); sfx('click'); await loc(t).click({ timeout: 4000 }); await sleep(350); },
    async type(t, text, delay = 55) { await api.click(t, { ring: false }); await page.keyboard.type(text, { delay }); },
    // draw a marker mark on an element. kind: circle|underline|box|arrow|check
    async draw(kind, t, o = {}) { const b = await settled(t); if (!b) { miss('draw: no ' + t); return; }
      sfx('pen'); await page.evaluate(([k, r, o]) => window.__ovApi.draw(k, r, o), [kind, b, o]); await sleep((o.ms || 700) + (kind === 'arrow' ? 250 : 0));
      if (process.env.STILLS && api.stillsDir) { await sleep(500); await page.screenshot({ path: path.join(api.stillsDir, `still_mark_${String(api.scene?.i ?? 0).padStart(2, '0')}_${String(++api.markN).padStart(2, '0')}.png`) }).catch(() => {}); } },
    clear: () => page.evaluate(() => window.__ovApi.clear()),
    // show the app as it looks on a phone, inside a phone frame (the recording stays 16:9)
    phone: (on, label, img) => page.evaluate(([on, label, img]) => {
      document.getElementById('ov-phone')?.remove(); if (!on) return;
      const d = document.createElement('div'); d.id = 'ov-phone';
      d.style.cssText = 'position:fixed;inset:0;z-index:2147483640;background:rgba(15,23,42,.72);display:flex;align-items:center;justify-content:center;gap:60px';
      d.innerHTML = '<div style="width:390px;height:800px;border:14px solid #0f172a;border-radius:46px;overflow:hidden;background:#fff;box-shadow:0 30px 80px rgba(0,0,0,.5)">' + (img ? '<img src="' + img + '" style="width:100%;display:block">' : '') + '</div>' +
        (label ? '<div style="font:700 44px/1.2 OvHand,cursive;color:#fbbf24;max-width:420px">' + label + '</div>' : '');
      document.documentElement.appendChild(d); }, [on, label || '', img || '']),
    frame: () => page.frameLocator('#ov-phone iframe'),
    async card(o, hold) { sfx('whoosh'); await page.evaluate(x => window.__ovApi.card(x), o); if (hold) { await sleep(hold * 1000); await api.uncard(); } },
    async faq(k = 'Question') { const L = api.scene.lines; const j0 = Math.max(0, L.findIndex(l => l.voice === 'aman')); for (let j = j0; j + 1 < L.length; j += 2) { await api.atLine(j, 0);
      await api.card({ k: k + ' ' + ((j - j0) / 2 + 1), t: L[j].text, s: L[j + 1].text }); } await api.atLine(L.length - 1, L.at(-1).d + .6); await api.uncard(); },
    uncard: () => page.evaluate(() => window.__ovApi.card(null)),
    // big step callout beside the UI (film.frame.steps sets where): step(1, 'Scan a label', 'or tap the load'); step(null) hides it
    step: (n, t, sub) => page.evaluate(o => window.__ovApi.step(o), n === null ? null : typeof n === 'object' ? n : { n, t, s: sub }).catch(() => {}),
    view: async v => { if (!AD.view) throw new Error('view(): set adapter.view(page, name) for this app'); await AD.view(page, v); await sleep(900); },
    // push the camera in on a target (scale 1.3–2); unzoom() or the scene end returns. Marks drawn after a zoom land on the zoomed UI.
    async zoom(t, sc = 1.6) { const b = await loc(t).boundingBox({ timeout: 4000 }).catch(() => null); if (!b) return miss('zoom: no ' + t); await page.evaluate(([r, sc]) => window.__ovApi.zoom(r, sc), [b, sc]); await sleep(950); },
    unzoom: async () => { await page.evaluate(() => window.__ovApi.zoom(null)); await sleep(950); },
    // "what would you do?" check. Scene vo: line 0 = the question (coach), line 1 = the answer (narrator), with { pause: N } on line 0 for the countdown.
    async quiz(o) { const L = api.scene.lines; await api.atLine(0, 0); sfx('whoosh'); await page.evaluate(x => window.__ovApi.quiz(x), o);
      await api.until(L[0].at + L[0].d + 0.2); await page.evaluate(s => window.__ovApi.quizClock(s), o.seconds || 4);
      await api.atLine(1, 0); sfx('click'); await page.evaluate(a => window.__ovApi.quizReveal(a), o.answer);
      await api.until(L.at(-1).at + L.at(-1).d + 0.6); await page.evaluate(() => window.__ovApi.quiz(null)); },
    scroll: async (dy, ms = 900) => { const n = Math.max(1, Math.round(ms / 30)); for (let k = 0; k < n; k++) { await page.mouse.wheel(0, dy / n); await sleep(30); } },
    loc,
  };
  return api;
}

// use whichever Chromium the Playwright cache holds (the bundled build number drifts)
export function launchOpts() {
  const root = (process.env.HOME || '') + '/Library/Caches/ms-playwright';
  try { const fs2 = fs; for (const d of fs2.readdirSync(root).filter(d => /^chromium-\d+$/.test(d)).sort().reverse()) {
    for (const sub of fs2.readdirSync(root + '/' + d)) { const app = root + '/' + d + '/' + sub; if (!fs2.statSync(app).isDirectory()) continue;
      for (const a of fs2.readdirSync(app).filter(x => x.endsWith('.app'))) { const m = app + '/' + a + '/Contents/MacOS'; const exe = fs2.readdirSync(m)[0]; if (exe) return { executablePath: m + '/' + exe }; } } } } catch {}
  return {};
}
