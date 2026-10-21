// Find reference films on What Ships (whatships.com) from the terminal.
//   node scripts/whatships.mjs                      every Motion entry (first 40 shown)
//   node scripts/whatships.mjs "dev tools" launch   entries matching every word (any category)
//   node scripts/whatships.mjs --motion ui          only the Motion category, matching "ui"
//   node scripts/whatships.mjs --show <slug>        one entry: description, duration, original X link
// Uses the site's public catalog (search-index.json and markdown pages). Read-only, no auth.
const BASE = 'https://whatships.com';
const args = process.argv.slice(2);

if (args[0] === '--show') {
  const r = await fetch(`${BASE}/videos/${args[1]}/`, { headers: { Accept: 'text/markdown' } });
  if (!r.ok) { console.error(`no entry: ${args[1]} (${r.status})`); process.exit(1); }
  console.log((await r.text()).split('\nWhat Ships (whatships.com) is')[0].trim());
  console.log(`\nDownload for study:  yt-dlp -o refs/ref.mp4 "<Original X post URL above>"`);
  process.exit(0);
}

const motionOnly = args.includes('--motion') || args.length === 0;
const words = args.filter((a) => !a.startsWith('--')).map((w) => w.toLowerCase());
const index = await (await fetch(`${BASE}/search-index.json`)).json();
const hits = index
  .filter((e) => e.kind === 'video')
  .filter((e) => !motionOnly || / · Motion$/.test(e.meta))
  .filter((e) => words.every((w) => e.searchText.includes(w)));

for (const e of hits.slice(0, 40)) console.log(`${e.slug.padEnd(36)} ${e.meta.padEnd(28)} ${e.name}`);
console.log(`\n${hits.length} match${hits.length === 1 ? '' : 'es'}. Details + X link: node scripts/whatships.mjs --show <slug>`);
