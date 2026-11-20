// Music audition: real tracks for this film, several moods, nothing a previous film already used. Run from the project root.
//
//   node scripts/audition.mjs search --mood "<feel, instruments, tempo>" --mood "..." --mood "..." [--per 2]
//        [--pages "synthwave,technology"]... [--sources heygen,mixkit] [--allow-reuse] [--no-ears]
//   node scripts/audition.mjs pick <n> [--drop-beat <b>] [--keep-bpm] [--trim [--start <s>]]
//        → audio/music.wav as a bar-line edit (real-sound arrange.py: the track's top drop on the film's drop section,
//          its last bars under the end card), timeline.music + bpm (the track's), ledger, audio/CREDITS.md
//   node scripts/audition.mjs ledger                       tracks earlier films used
//   node scripts/audition.mjs clean                        free the cache (~/.motion-reel/cache), keeping picked tracks
//
// Sources, in order: HeyGen's catalog of 10k+ tracks (free HyperFrames sign-in, scripts/lib/hf.mjs), then Mixkit tag and
// genre pages (no sign-in; Mixkit Stock Music Free License: web and social, no broadcast, no Content ID). `--pages`
// names Mixkit pages for the mood in the same position; otherwise they're read from the mood's words (MIXKIT below).
// Every candidate is measured (audition_measure.py: bpm, key, best film-length window on a bar line) and, when earshot
// is installed, ranked against its mood by ear (z, verdict, what it sounds most like). Output: audio/options/NN-*.mp3
// previews cut to the film's length, audio/options/index.html to listen, docs/music_options.md, audio/options/options.json.
// The ledger (~/.motion-reel/ledger.json) remembers every pick, so the next film gets different music.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { hf } from './lib/hf.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const HOME = process.env.MOTION_REEL_HOME || path.join(os.homedir(), '.motion-reel');
const CACHE = path.join(HOME, 'cache');
const LEDGER = path.join(HOME, 'ledger.json');
const OPT = 'audio/options';
const UA = { 'User-Agent': 'Mozilla/5.0 (motion-reel audition)' };

const argv = process.argv.slice(2), cmd = argv[0];
const all = (k) => argv.flatMap((a, i) => (a === k ? [argv[i + 1]] : []));
const one = (k, d) => (argv.includes(k) ? argv[argv.indexOf(k) + 1] : d);
const has = (k) => argv.includes(k);
const readJSON = (f, d) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return d; } };
const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);
const film = path.basename(process.cwd());

// Mixkit music pages: genres at /free-stock-music/<slug>/, moods and uses at /free-stock-music/tag/<slug>/.
const MIXKIT = {
  genre: 'ambient atmospheres breakbeat chillout chiptune cinematic classical contemporary-folk deep-house disco downtempo dream-pop drum-and-bass dubstep edm electro-house electronic electronica electropop film-score folk-pop funk future-bass hip-hop house indie-folk indie-pop jazz jazz-funk latin lo-fi-beats lounge minimalism neo-soul new-age nu-jazz orchestral-hybrid orchestral-pop percussion-trailer pop post-rock rhythmic-underscore rock soul synthpop synthwave tech-house techno trance trap tropical-house underscore world-fusion'.split(' '),
  tag: 'action adventure background celebration cinematic city corporate documentary drama epic-drama fashion game-show hero instrumental intro investigation lifestyle lo-fi luxury meditation melodic motivational mystery nature news nightlife racing sci-fi science slow soft space sports spy technology thriller trailer travel wellness workout youth'.split(' '),
  // everyday words for a feel → the pages that hold it
  alias: { tense: ['rhythmic-underscore', 'investigation'], dark: ['rhythmic-underscore', 'techno'], minimal: ['minimalism'], uplifting: ['motivational'],
    inspiring: ['motivational'], warm: ['indie-folk', 'soft'], acoustic: ['indie-folk', 'contemporary-folk'], playful: ['indie-pop', 'youth'],
    tech: ['technology'], futuristic: ['sci-fi', 'synthwave'], retro: ['synthwave', 'disco'], piano: ['soft', 'melodic'], orchestral: ['orchestral-hybrid'],
    epic: ['epic-drama', 'trailer'], 'hip hop': ['hip-hop'], lofi: ['lo-fi-beats'], 'lo fi': ['lo-fi-beats'], chill: ['chillout', 'downtempo'],
    driving: ['tech-house', 'action'], pulse: ['rhythmic-underscore', 'minimalism'], luxury: ['luxury', 'lounge'], calm: ['ambient', 'soft'] },
};
function mixkitPages(mood, explicit) {
  if (explicit) return explicit.split(',').map((s) => s.trim()).filter(Boolean).map(pageURL);
  const t = ` ${mood.toLowerCase().replace(/[^a-z0-9 -]/g, ' ')} `, hits = [];
  for (const g of [...MIXKIT.genre, ...MIXKIT.tag]) if (t.includes(` ${g.replace(/-/g, ' ')} `) || t.includes(` ${g} `)) hits.push(g);
  for (const [w, pages] of Object.entries(MIXKIT.alias)) if (t.includes(` ${w} `)) hits.push(...pages);
  return [...new Set(hits.length ? hits : ['technology', 'corporate'])].slice(0, 3).map(pageURL);
}
const pageURL = (s) => (s.startsWith('http') ? s : `https://mixkit.co/free-stock-music/${MIXKIT.genre.includes(s) ? '' : 'tag/'}${s}/`);
const isoDur = (d) => { const m = /PT(?:(\d+)H)?(?:(\d+)M)?(?:([\d.]+)S)?/.exec(d || ''); return m ? (+m[1] || 0) * 3600 + (+m[2] || 0) * 60 + (+m[3] || 0) : null; };

async function cachedFetch(url, file, ttlH = 24) {
  if (fs.existsSync(file) && Date.now() - fs.statSync(file).mtimeMs < ttlH * 3600e3) return fs.readFileSync(file, 'utf8');
  const r = await fetch(url, { headers: UA });
  if (!r.ok) throw new Error(`${url} → HTTP ${r.status}`);
  const s = await r.text(); fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, s); return s;
}
async function mixkit(page) {
  const html = await cachedFetch(page, path.join(CACHE, 'mixkit', slug(page) + '.html'));
  const out = [];
  for (const m of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
    let d; try { d = JSON.parse(m[1]); } catch { continue; }
    for (const g of d['@graph'] || []) for (const it of g.itemListElement || []) {
      if (it['@type'] !== 'MusicRecording') continue;
      const id = (/\/music\/(\d+)\//.exec(it.url) || [])[1];
      if (id) out.push({ key: `mixkit:${id}`, source: 'mixkit', id, title: it.name, artist: it.byArtist, genre: it.genre, duration: isoDur(it.duration),
        url: it.url, page, licence: 'Mixkit Stock Music Free License', licence_url: 'https://mixkit.co/license/#musicFree' });
    }
  }
  return out;
}
async function heygen(h, mood) {
  const rs = await h.search(mood, 'music', 25);
  return rs.map((r) => ({ key: `heygen:${r.id ?? slug(r.name)}`, source: 'heygen', id: r.id ?? slug(r.name), title: r.name, artist: r.artist || null,
    genre: r.genre || null, description: r.description || '', duration: r.duration ?? null, url: r.audio_url, heygen_score: r.score ?? null,
    licence: 'HeyGen music catalog (HyperFrames sign-in)', licence_url: 'https://hyperframes.heygen.com' }));
}

// Orders one mood's candidates for the shortlist. `cands` arrive filtered (long enough, not in the ledger unless
// --allow-reuse) in each source's own ranking, `ctx.chosen` holds the picks other moods already made, and
// `ctx.recent` the ledger's last entries (newest first: {title, artist, genre, mood, film}).
// The ear (earshot) then re-ranks the first --pool of this order, so this decides who gets auditioned at all.
// The variety policy: each source's list starts at a point seeded by the film's name (Mixkit pages list the same
// order every time, so two films with similar moods would otherwise audition the same tracks); HeyGen's semantic
// ranking leads when signed in (it is searched first), the sources interleave, an artist enters a pool at most twice,
// and an artist another mood already pools or a genre the last 3 films used goes to the back of the queue.
// (The shortlist itself never repeats an artist: see step 4 in search().)
function rank(cands, ctx) {
  const recentGenres = new Set(ctx.recent.slice(0, 3).map((r) => (r.genre || '').toLowerCase()).filter(Boolean));
  const elsewhere = new Set(ctx.chosen.map((c) => c.artist).filter(Boolean));
  const bySource = {}; for (const c of cands) (bySource[c.source] ||= []).push(c);
  let h = 2166136261; for (const ch of `${film}|${ctx.mood}`) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
  for (const [src, l] of Object.entries(bySource)) if (src !== 'heygen' && l.length > 1) { const k = h % Math.min(l.length, 12); bySource[src] = [...l.slice(k), ...l.slice(0, k)]; }
  const interleaved = []; const lists = Object.values(bySource);
  for (let i = 0; lists.some((l) => i < l.length); i++) for (const l of lists) if (l[i]) interleaved.push(l[i]);
  const count = {}, capped = interleaved.filter((c) => !c.artist || (count[c.artist] = (count[c.artist] || 0) + 1) <= 2);
  const late = (c) => elsewhere.has(c.artist) || recentGenres.has((c.genre || '').toLowerCase());
  return [...capped.filter((c) => !late(c)), ...capped.filter(late)];
}
// Genres a launch film almost never wants; kept only when the mood itself names them.
const OFF_BRIEF = /horror|halloween|scary|christmas|lullab|nursery|child|kids|funeral|gregorian|religio/i;

function earshot() {
  const c = [process.env.EARSHOT, path.join(os.homedir(), 'tools/earshot/.venv/bin/earshot')].find((p) => p && fs.existsSync(p));
  if (c) return c;
  try { return execFileSync('sh', ['-c', 'command -v earshot']).toString().trim() || null; } catch { return null; }
}
async function download(c) {
  const ext = (/\.(mp3|wav|m4a|ogg)(\?|$)/.exec(c.url) || [, 'mp3'])[1];
  const f = path.join(CACHE, 'music', `${c.source}-${slug(c.id)}.${ext}`);
  if (!fs.existsSync(f)) {
    const r = await fetch(c.url, { headers: UA }); if (!r.ok) throw new Error(`download ${c.title}: HTTP ${r.status}`);
    fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, Buffer.from(await r.arrayBuffer()));
  }
  return f;
}

async function search() {
  const TL = readJSON('timeline.json'); if (!TL) throw new Error('run from the project root (no timeline.json)');
  const D = +TL.duration, moods = all('--mood'), pages = all('--pages'), per = +one('--per', 2), pool = Math.max(per, +one('--pool', 6));
  if (!moods.length) throw new Error('give 2–3 different --mood "<feel, instruments, tempo>" lines (see AUDIO.md §1)');
  const sources = one('--sources', 'heygen,mixkit').split(',');
  const ledger = readJSON(LEDGER, { music: [] }), used = new Set(has('--allow-reuse') ? [] : ledger.music.map((m) => m.key));
  const recent = [...ledger.music].reverse();
  const h = await hf();
  console.log(sources.includes('heygen') ? (h.signedIn ? 'HeyGen catalog: signed in' : `HeyGen catalog: off (${h.why})`) : 'HeyGen catalog: skipped');
  // 1. a pool per mood, in rank() order
  const pooled = [];
  for (const [i, mood] of moods.entries()) {
    let cands = [];
    if (sources.includes('heygen') && h.signedIn) try { cands.push(...await heygen(h, mood)); } catch (e) { console.log(`  heygen: ${e.message}`); }
    if (sources.includes('mixkit')) for (const p of mixkitPages(mood, pages[i])) try { cands.push(...await mixkit(p)); } catch (e) { console.log(`  mixkit: ${e.message}`); }
    const seen = new Set(pooled.map((c) => c.key));
    cands = cands.filter((c, j) => cands.findIndex((d) => d.key === c.key) === j && !seen.has(c.key) && !used.has(c.key)
      && !(c.duration != null && c.duration < D) && (OFF_BRIEF.test(mood) || !OFF_BRIEF.test(`${c.genre} ${c.title}`)));
    const p = rank(cands, { chosen: pooled, recent, mood, film: TL }).slice(0, pool);
    console.log(`mood ${i + 1} "${mood}": ${cands.length} usable, auditioning ${p.length}`);
    pooled.push(...p.map((c) => ({ ...c, mood, mood_i: i + 1 })));
  }
  if (!pooled.length) throw new Error('no candidates: widen the moods, name --pages, or sign in to HeyGen');
  // 2. download, measure, cut a film-length preview of each
  fs.mkdirSync(`${OPT}/.pool`, { recursive: true });
  for (const c of pooled) { c.file = await download(c); c.preview = `${OPT}/.pool/${slug(c.source + '-' + c.id)}.mp3`; }
  const job = path.join(OPT, '.job.json');
  fs.writeFileSync(job, JSON.stringify({ duration: D, files: pooled.map((c) => ({ key: c.key, path: c.file, preview: c.preview })) }));
  const M = JSON.parse(execFileSync('python3', [path.join(HERE, 'audition_measure.py'), job], { maxBuffer: 1 << 26 }).toString());
  for (const c of pooled) Object.assign(c, M[c.key] || {});
  // 3. by ear: each mood's pool against its own words
  const ears = !has('--no-ears') && earshot();
  if (ears) for (const [i, mood] of moods.entries()) {
    const files = pooled.filter((c) => c.mood_i === i + 1 && c.preview && fs.existsSync(c.preview));
    if (!files.length) continue;
    try {
      const R = JSON.parse(execFileSync(ears, ['rank', mood, ...files.map((c) => c.preview), '--json'], { stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 1 << 26 }).toString());
      for (const r of R.results) { const c = files.find((f) => path.resolve(f.preview) === path.resolve(r.path)); if (c) c.ears = { z: r.z, verdict: r.verdict, sounds_like: r.sounds_most_like }; }
    } catch (e) { console.log(`  earshot: ${String(e.message).split('\n')[0]}`); }
  }
  // 4. the shortlist: best `per` of each mood, by ear when we have ears, else by the window score; one track per artist
  const shortArtists = new Set(), chosen = [];
  for (const [i] of moods.entries()) {
    const best = pooled.filter((c) => c.mood_i === i + 1 && c.preview && c.start != null).sort((a, b) => (b.ears?.z ?? b.score) - (a.ears?.z ?? a.score));
    let k = 0;
    for (const c of best) {
      if (k === per) break;
      if (c.artist && shortArtists.has(c.artist)) continue;
      chosen.push(c); k++; if (c.artist) shortArtists.add(c.artist);
    }
  }
  for (const f of fs.readdirSync(OPT)) if (/^\d\d-.*\.mp3$/.test(f)) fs.rmSync(`${OPT}/${f}`);
  const rs = fs.existsSync(path.join(REAL_SOUND, 'scripts/arrange.py')) && fs.existsSync(RS_PY);
  for (const [n, c] of chosen.entries()) {
    c.n = n + 1; const p = `${OPT}/${String(c.n).padStart(2, '0')}-${slug(c.title)}.mp3`;
    fs.copyFileSync(c.preview, p); c.preview = p;
    // the grid real-sound will cut on: exact tempo, and whether its bar lines are clear enough to edit on
    if (rs) try {
      const A = JSON.parse(execFileSync(RS_PY, ['-I', path.join(REAL_SOUND, 'scripts/arrange.py'), c.file, '--film-bpm', String(TL.bpm), '--bars', '4', '--drop', 'none', '--json'], { maxBuffer: 1 << 26, stdio: ['ignore', 'pipe', 'ignore'] }).toString());
      c.bpm = +A.bpm.toFixed(2);
      c.bars = A.phase_low_confidence || A.grid_inlier_frac < 0.85 || A.local_phase_disagreements?.length ? 'ambiguous' : 'clean';
    } catch { /* keep librosa's estimate */ }
  }
  fs.writeFileSync(`${OPT}/options.json`, JSON.stringify({ film, duration: D, moods, options: chosen, auditioned: pooled.length }, null, 1));
  writeSheet(chosen, moods, D);
  console.log(`\n${chosen.length} options → docs/music_options.md · listen: ${OPT}/index.html · then: node scripts/audition.mjs pick <n>`);
  for (const c of chosen) console.log(`  ${c.n}. ${c.title} — ${c.artist || c.source} · ${c.genre || '?'} · ${c.bpm ?? '?'} bpm ${c.tone || ''} · bars ${c.bars || '?'}${c.ears ? ` · ears z ${c.ears.z} (${c.ears.sounds_like})` : ''}`);
}

function writeSheet(opts, moods, D) {
  const row = (c) => `| ${c.n} | ${c.mood_i} | ${c.title} | ${c.artist || '—'} | ${c.source} | ${c.genre || '—'} | ${c.bpm ?? '?'} | ${c.bars || '?'} | ${c.tone || '?'} | ${c.ears ? `${c.ears.z} ${c.ears.verdict}; like ${c.ears.sounds_like}` : '—'} | [preview](../${c.preview}) |`;
  fs.mkdirSync('docs', { recursive: true });
  fs.writeFileSync('docs/music_options.md', `# Music options (${D} s film)\n\nMoods:\n${moods.map((m, i) => `${i + 1}. ${m}`).join('\n')}\n\n`
    + `| # | mood | track | artist | source | genre | bpm | bars | key | ears (fit to its mood) | listen |\n|---|---|---|---|---|---|---|---|---|---|---|\n`
    + opts.map(row).join('\n') + `\n\nbars: "clean" = real-sound found one clear bar grid, so the edit can land the track's drop on the film's; "ambiguous" = its bar lines disagree somewhere (still usable, check the splice by ear). `
    + `Pick with \`node scripts/audition.mjs pick <n>\` (\`--keep-bpm\` when the picture is already timed). Licences: ${[...new Set(opts.map((c) => c.licence))].join('; ')}.\n`);
  const card = (c) => `<li><b>${c.n}. ${esc(c.title)}</b> <span>${esc(c.artist || c.source)} · ${esc(c.genre || '')} · ${c.bpm ?? '?'} bpm ${esc(c.tone || '')}${c.ears ? ` · sounds like ${esc(c.ears.sounds_like)}` : ''}</span><audio controls preload="none" src="${path.basename(c.preview)}"></audio></li>`;
  fs.writeFileSync(`${OPT}/index.html`, `<!doctype html><meta charset="utf-8"><title>Music options</title><style>body{font:15px system-ui;margin:24px;max-width:760px;background:#fff;color:#111}h2{font-size:15px;margin:28px 0 8px;color:#555}ul{list-style:none;padding:0}li{margin:0 0 14px}span{display:block;color:#666;font-size:13px;margin:2px 0 6px}audio{width:100%}@media(prefers-color-scheme:dark){body{background:#111;color:#eee}span,h2{color:#aaa}}</style>`
    + moods.map((m, i) => `<h2>Mood ${i + 1}: ${esc(m)}</h2><ul>${opts.filter((c) => c.mood_i === i + 1 && c.preview).map(card).join('')}</ul>`).join(''));
}
const esc = (s) => String(s).replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch]);

// real-sound (earshot repo, skills/real-sound): arrange.py plans a bar-line edit, mix.py renders it. Its Python is earshot's venv.
const REAL_SOUND = process.env.REAL_SOUND_DIR || path.join(os.homedir(), 'tools/earshot/skills/real-sound');
const RS_PY = process.env.REAL_SOUND_PY || path.join(os.homedir(), 'tools/earshot/.venv/bin/python');
const beatOf = (TL, m) => (typeof m === 'number' ? m : TL.marks?.[m]);

// The track's own bars, cut at bar lines so its biggest section lands on the film's drop and its ending on the last bar.
function barEdit(c, TL, D, keepBpm) {
  // arrange.py's grid fit is the tempo to trust (librosa's quick estimate in the options table can be a few % off);
  // the film takes it, folded to the octave nearest the film's, so the edit never needs a time-stretch.
  const probe = execFileSync(RS_PY, ['-I', path.join(REAL_SOUND, 'scripts/arrange.py'), c.file, '--film-bpm', String(TL.bpm), '--bars', '4', '--drop', 'none', '--json'], { maxBuffer: 1 << 26 });
  let b = JSON.parse(probe.toString()).bpm, src = c.file;
  while (b < TL.bpm * 0.75) b *= 2; while (b > TL.bpm * 1.5) b /= 2;
  if (!keepBpm) TL.bpm = +b.toFixed(3);
  else if (Math.abs(TL.bpm / b - 1) > 0.002) {
    // the picture is already timed: bring the track to the film's tempo (ffmpeg atempo keeps the pitch; ±8 % at most)
    const r = TL.bpm / b; if (Math.abs(r - 1) > 0.08) throw new Error(`track is ${b.toFixed(2)} bpm, film ${TL.bpm}: more than 8 % apart, pick another or drop --keep-bpm`);
    src = path.join(CACHE, 'stretch', `${slug(c.key)}-${r.toFixed(5)}.wav`);
    if (!fs.existsSync(src)) { fs.mkdirSync(path.dirname(src), { recursive: true }); execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', c.file, '-filter:a', `atempo=${r.toFixed(6)}`, '-ar', '48000', src]); }
  }
  const filmBar = (beat) => Math.floor(beat / 4) + 1, bars = Math.ceil(D / (240 / TL.bpm));
  const dropSec = (TL.music?.sections || []).find((s) => s.kind === 'drop'), dropBeat = one('--drop-beat') ?? (dropSec && beatOf(TL, dropSec.at));
  const args = ['-I', path.join(REAL_SOUND, 'scripts/arrange.py'), src, '--film-bpm', String(TL.bpm), '--bars', String(bars), '--out', 'audio/music_edit.json'];
  if (dropBeat != null && filmBar(+dropBeat) <= bars) args.push('--drop-film-bar', String(filmBar(+dropBeat)));
  else args.push('--drop', 'none');
  const plan = execFileSync(RS_PY, args, { maxBuffer: 1 << 26 }).toString().trim().split('\n')[0];
  const A = readJSON('audio/music_edit.json'), segs = A.music.segments;
  segs[segs.length - 1].tail_fade = Math.min(1.5, D * 0.08);          // the last chord rings out under the end card
  fs.writeFileSync('audio/music_grid.json', JSON.stringify({ bpm: TL.bpm, offset: 0, from: 'real-sound arrange.py', grid_residual_ms: A.grid_median_residual_ms,
    phase_low: !!A.phase_low_confidence || A.grid_inlier_frac < 0.85 }));
  const design = { duration: D, music: { ...A.music, stretch: Math.abs(A.stretch_ratio_to_film - 1) < 0.002 ? 'none' : A.music.stretch, gain_db: -1 } };
  fs.writeFileSync('audio/.music_design.json', JSON.stringify(design, null, 1));
  fs.writeFileSync('audio/.no_cues.json', '{"fps":60,"events":[]}');
  execFileSync(RS_PY, ['-I', path.join(REAL_SOUND, 'scripts/mix.py'), '--root', '.', '--design', 'audio/.music_design.json', '--cues', 'audio/.no_cues.json',
    '--out', 'audio/music.wav', '--no-master', '--report', 'audio/.music_report.json', '--cues-out', 'audio/.music_cues.json', '--stems', 'audio/.music_stems',
    '--cache', path.join(CACHE, 'decode')], { stdio: ['ignore', 'ignore', 'inherit'] });
  return `${plan}\n  ${segs.map((s) => `${s.label} @ ${s.at}s`).join(' · ')}`;
}

function pick() {
  const n = +argv[1], O = readJSON(`${OPT}/options.json`), TL = readJSON('timeline.json');
  const c = O?.options.find((o) => o.n === n); if (!c) throw new Error(`no option ${n} (run search first)`);
  const D = +TL.duration, start = +one('--start', c.start ?? 0), fade = Math.min(1.5, D * 0.08);
  // The film takes the track's tempo, folded to the octave nearest the film's (a 64 bpm track under a 128 bpm cut).
  const was = TL.bpm;
  let how;
  if (!has('--trim') && fs.existsSync(path.join(REAL_SOUND, 'scripts/arrange.py')) && fs.existsSync(RS_PY)) {
    try { how = `bar-line edit (real-sound arrange.py): ${barEdit(c, TL, D, has('--keep-bpm'))}`; }
    catch (e) { TL.bpm = was; console.log(`real-sound edit failed (${String(e.message).split('\n')[0]}); trimming instead`); }
  }
  if (!how) {
    if (c.bpm && !has('--keep-bpm')) { let b = c.bpm; while (b < was * 0.75) b *= 2; while (b > was * 1.5) b /= 2; TL.bpm = +b.toFixed(3); }
    execFileSync('ffmpeg', ['-v', 'error', '-y', '-ss', String(start), '-t', String(D), '-i', c.file, '-af',
      `afade=t=in:d=0.02,afade=t=out:st=${(D - fade).toFixed(3)}:d=${fade.toFixed(3)}`, '-ar', '48000', '-ac', '2', '-c:a', 'pcm_s24le', 'audio/music.wav']);
    how = `window ${start}–${(start + D).toFixed(2)} s`;
  }
  if (TL.bpm !== was) {
    const last = Math.max(0, ...Object.values(TL.marks || {}).filter((v) => typeof v === 'number'));
    console.log(`tempo: film ${was} → ${TL.bpm} bpm (the track's). Marks are in beats: the last mark (beat ${last}) now lands at ${(last * 60 / TL.bpm).toFixed(2)} s of ${D} s.`);
  }
  const { file, preview, n: _n, mood_i, ...track } = c;
  TL.music = { ...(TL.music || {}), source: 'supplied', key: c.key_conf >= 0.5 ? c.tone : TL.music?.key, track: { ...track, start, edit: how.split(':')[0], picked: new Date().toISOString().slice(0, 10) } };
  fs.writeFileSync('timeline.json', JSON.stringify(TL, null, 2) + '\n');
  const L = readJSON(LEDGER, { music: [] });
  L.music = L.music.filter((m) => !(m.film === film && m.key === c.key));
  L.music.push({ key: c.key, title: c.title, artist: c.artist, genre: c.genre, source: c.source, mood: c.mood, bpm: c.bpm, film, date: new Date().toISOString().slice(0, 10) });
  fs.mkdirSync(HOME, { recursive: true }); fs.writeFileSync(LEDGER, JSON.stringify(L, null, 1));
  const credit = `- Music: "${c.title}"${c.artist ? ` by ${c.artist}` : ''} (${c.source}${c.id ? ` ${c.id}` : ''}), ${c.licence} ${c.licence_url || ''}`;
  const cf = 'audio/CREDITS.md', prev = fs.existsSync(cf) ? fs.readFileSync(cf, 'utf8').split('\n').filter((l) => l && !l.startsWith('- Music:')) : ['# Credits'];
  fs.writeFileSync(cf, [...prev, credit].join('\n') + '\n');
  if (!how.startsWith('bar-line')) fs.rmSync('audio/music_grid.json', { force: true });
  const grid = fs.existsSync('audio/music_grid.json') ? ' --grid audio/music_grid.json' : '';
  console.log(`audio/music.wav ← ${c.title}, ${how} · timeline: bpm ${TL.bpm}, key ${TL.music.key || 'unset (low confidence: set music.key by ear or tune_sfx false)'}\nledger + audio/CREDITS.md updated\nnext: python3 scripts/beats.py audio/music.wav${grid} && node scripts/sync.mjs`);
}

// Decodes and stretches are rebuilt on demand, and unpicked downloads are fetched again by the next search.
function clean() {
  const L = readJSON(LEDGER, { music: [] }), keep = new Set(L.music.map((m) => `${m.key.split(':')[0]}-${slug(m.key.split(':').slice(1).join(':'))}`));
  let freed = 0;
  const size = (p) => { try { return fs.statSync(p).isDirectory() ? fs.readdirSync(p).reduce((s, f) => s + size(path.join(p, f)), 0) : fs.statSync(p).size; } catch { return 0; } };
  for (const d of ['decode', 'stretch']) { const p = path.join(CACHE, d); freed += size(p); fs.rmSync(p, { recursive: true, force: true }); }
  const md = path.join(CACHE, 'music');
  for (const f of fs.existsSync(md) ? fs.readdirSync(md) : []) if (!keep.has(f.replace(/\.[a-z0-9]+$/, ''))) { freed += size(path.join(md, f)); fs.rmSync(path.join(md, f)); }
  console.log(`freed ${(freed / 1e6).toFixed(0)} MB (kept ${keep.size} picked track(s))`);
}

function showLedger() {
  const L = readJSON(LEDGER, { music: [] });
  if (!L.music.length) return console.log('ledger empty');
  for (const m of [...L.music].reverse()) console.log(`${m.date}  ${m.film.padEnd(34)} ${m.title} — ${m.artist || m.source} (${m.genre || '?'}, ${m.bpm ?? '?'} bpm)`);
}

const run = { search, pick, ledger: showLedger, clean }[cmd];
if (!run) { console.log(fs.readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').filter((l) => l.startsWith('//')).slice(0, 16).join('\n').replace(/^\/\/ ?/gm, '')); process.exit(1); }
Promise.resolve(run()).catch((e) => { console.error(e.message); process.exit(1); });
